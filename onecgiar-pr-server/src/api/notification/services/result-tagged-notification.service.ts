import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  NotificationService,
  TaggedLinkReference,
} from '../notification.service';
import { taggedLinkVisibilityFindWhere } from '../tagged-link-visibility';
import { NotificationRepository } from '../repositories/notification.respository';
import {
  NotificationLevelEnum,
  NotificationTypeEnum,
} from '../enum/notification.enum';
import { RoleByUserRepository } from '../../../auth/modules/role-by-user/RoleByUser.repository';
import { Result, SourceEnum } from '../../results/entities/result.entity';
import { ClarisaCenter } from '../../../clarisa/clarisa-centers/entities/clarisa-center.entity';
import { ClarisaProject } from '../../../clarisa/clarisa-projects/entity/clarisa-projects.entity';
import { ResultsCenter } from '../../results/results-centers/entities/results-center.entity';
import { ResultsByProjects } from '../../results/results_by_projects/entities/results_by_projects.entity';
import { ResultStatusData } from '../../../shared/constants/result-status.enum';
import {
  buildCenterIndex,
  resolveProjectOwnerCenter,
  CenterIndex,
} from '../../bilateral/utils/project-owner-center.util';

/** One centre to notify, plus why it is being notified. */
interface TaggedTarget {
  centerCode: string;
  /** Human label the message names — the centre name, or the bilateral project's name. */
  label: string;
  type: NotificationTypeEnum;
  /**
   * BPT-R-1/DD-2 — a pre-built, self-describing sentence. When set, `emitFor` stores it verbatim
   * and skips both the bare-label and the lead-in composition for this target. Only the BCT
   * project targets set it; every other target (including BCT Center targets) leaves it unset, so
   * `emitFor`'s existing composition runs byte-identically.
   */
  text?: string;
  /**
   * STN-DD-3 — the bilateral project id of a direct-flow project target, so `emitFor` can resolve
   * the active `results_by_projects` row. Unset for Center targets and for BCT targets.
   */
  projectId?: number;
  /**
   * STN-DD-3 — the link row id when the caller already holds it (BCT loads both link tables). When
   * set, `emitFor` binds it as is and does no lookup; when unset it resolves the active link by
   * (result, center code) or (result, project id).
   */
  linkId?: number | null;
}

/**
 * P2-3214 — notifies the users of a centre when a Science Program tags that centre (as lead or
 * contributor) or one of its bilateral projects on a result.
 *
 * Kept out of `NotificationService` deliberately: that class is already ~780 lines and owns the
 * generic emit/read plumbing, while everything here is about resolving *which* centre and *what
 * to call it*.
 */
@Injectable()
export class ResultTaggedNotificationService {
  private readonly logger = new Logger(ResultTaggedNotificationService.name);

  /** Both tagged types, for the "already told this user about this result" check. */
  private static readonly TAGGED_TYPES = [
    NotificationTypeEnum.RESULT_CENTER_TAGGED,
    NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED,
  ];

  constructor(
    private readonly _notificationService: NotificationService,
    private readonly _notificationRepository: NotificationRepository,
    private readonly _roleByUserRepository: RoleByUserRepository,
    @InjectRepository(Result)
    private readonly resultRepo: Repository<Result>,
    @InjectRepository(ClarisaCenter)
    private readonly centerRepo: Repository<ClarisaCenter>,
    @InjectRepository(ClarisaProject)
    private readonly projectRepo: Repository<ClarisaProject>,
    @InjectRepository(ResultsCenter)
    private readonly resultsCenterRepo: Repository<ResultsCenter>,
    @InjectRepository(ResultsByProjects)
    private readonly resultsByProjectsRepo: Repository<ResultsByProjects>,
  ) {}

  /**
   * AC1 — centres tagged as lead or contributor. Callers pass only the codes that were *newly*
   * linked, so re-saving the partners section does not notify the same centre twice.
   */
  async notifyTaggedCenters(
    resultId: number,
    emitterUserId: number,
    centerCodes: string[],
  ): Promise<void> {
    const codes = [...new Set((centerCodes ?? []).filter(Boolean))];
    if (!codes.length) return;

    const centers = await this.centerRepo.find({
      where: { code: In(codes) },
      relations: { clarisa_institution: true },
    });

    const targets: TaggedTarget[] = codes.map((code) => {
      const center = centers.find((c) => c.code === code);
      // WCT-R-8: the direct-tag label is the CLARISA institution acronym, falling back to the
      // Center's own code when the acronym is empty or missing — never the long institution name.
      return {
        centerCode: code,
        label: center?.clarisa_institution?.acronym || code,
        type: NotificationTypeEnum.RESULT_CENTER_TAGGED,
      };
    });

    await this.emitFor(resultId, emitterUserId, targets);
  }

  /**
   * AC2 — bilateral projects newly associated with the result. The notification goes to the
   * centre that owns the project, so the project id has to be resolved to a centre code first.
   *
   * WPT-R-1 / DD-1 — the stored label also carries the owner Center's label, resolved from the
   * same `centerIndex` this method already loads (no extra read-time join, WPT-NFR-5): `"<code>
   * (<acronym||code>)"`. Same acronym-falls-back-to-code rule BCT already uses (NTC-R-1) — never
   * an empty `()`.
   */
  async notifyTaggedBilateralProjects(
    resultId: number,
    emitterUserId: number,
    projectIds: Array<number | string>,
  ): Promise<void> {
    const ids = [
      ...new Set(
        (projectIds ?? [])
          .map((id) => Number(id))
          .filter((id) => Number.isFinite(id) && id > 0),
      ),
    ];
    if (!ids.length) return;

    const projects = await this.projectRepo.find({ where: { id: In(ids) } });
    const centerIndex = await this.loadCenterIndex();
    const targets: TaggedTarget[] = [];

    for (const project of projects) {
      const centerCode =
        resolveProjectOwnerCenter(project, centerIndex)?.code ?? null;
      if (!centerCode) {
        this.logger.warn(
          `No owning centre resolved for bilateral project ${project.id} — skipping its tagged-project notification`,
        );
        continue;
      }
      const projectCode =
        project.shortName ?? project.fullName ?? `project ${project.id}`;
      const ownerCenterLabel =
        centerIndex.byCode.get(centerCode)?.clarisa_institution?.acronym ||
        centerCode;
      targets.push({
        centerCode,
        label: `${projectCode} (${ownerCenterLabel})`,
        type: NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED,
        projectId: Number(project.id),
      });
    }

    await this.emitFor(resultId, emitterUserId, targets);
  }

  /**
   * BCT-T-4 (forward pointer from BCT-T-1) — notifies the Center Users of every owning Center of
   * a bilateral result's contributing bilateral projects and hand-tagged contributing Centers,
   * once the result reaches Pending Review (BCT-R-7..R-11). Projects are targeted first so a
   * Center that is both a derived contributing Center and a project owner gets the project text,
   * never both (BCT-R-9, DD-5) — `emitFor`'s existing per-user dedup enforces that from ordering
   * alone.
   *
   * BPT-R-1/DD-2 — project targets now also carry a pre-built `text`: `"<reporter> has tagged the
   * bilateral project <code> from your center (<owner>)"`, each part trimmed. `emitFor` stores it
   * verbatim. `leadIn` is still passed unconditionally (project and Center targets alike), so the
   * cross-type dedup (BCT-R-9/AC32) and project-before-Center ordering are unaffected — dropping
   * it for project targets would switch them onto the direct flow's per-type dedup set instead
   * (design §10, DD-2's rejected alternative). Center targets are untouched: no `text`, same
   * composed sentence as before.
   *
   * Never throws (BCT-NFR-1): a failure here must not affect the submit or ingest that already
   * committed the status change.
   */
  // @akili-spec notifications/bilateral-contributor-tagging
  async notifyBilateralContributorsOnSubmission(
    resultId: number,
    emitterUserId: number,
  ): Promise<void> {
    try {
      const result = await this.resultRepo.findOne({
        where: { id: resultId },
        select: ['id', 'status_id', 'source'],
      });
      if (
        !result ||
        Number(result.status_id) !== ResultStatusData.PendingReview.value ||
        result.source !== SourceEnum.Bilateral
      ) {
        return;
      }

      const centerRows = await this.resultsCenterRepo.find({
        where: { result_id: resultId, is_active: true },
        relations: { clarisa_center_object: { clarisa_institution: true } },
      });
      const leadingRow = centerRows.find((row) => row.is_leading_result);

      const reportingCenterLabel =
        leadingRow?.clarisa_center_object?.clarisa_institution?.acronym ||
        leadingRow?.clarisa_center_object?.code ||
        null;
      if (!reportingCenterLabel) {
        this.logger.warn(
          `No reporting Center resolved for bilateral result ${resultId} — using the degraded lead-in`,
        );
      }
      const leadIn = `reported by ${reportingCenterLabel || 'a CGIAR Center'}`;

      const targets: TaggedTarget[] = [];

      // Project targets first (BCT-R-7, DD-5): active, non-lead bilateral projects, resolved to
      // their owning Center via the shared BCT-DD-1 resolver.
      const projectRows = await this.resultsByProjectsRepo.find({
        where: { result_id: resultId, is_active: true },
        relations: { obj_clarisa_project: true },
      });
      const centerIndex = await this.loadCenterIndex();

      for (const projectRow of projectRows.filter((row) => !row.is_lead)) {
        const project = projectRow.obj_clarisa_project;
        const centerCode = project
          ? (resolveProjectOwnerCenter(project, centerIndex)?.code ?? null)
          : null;
        if (!centerCode) {
          this.logger.warn(
            `No owning centre resolved for bilateral project ${projectRow.project_id} on result ${resultId} — skipping its tagged-project notification`,
          );
          continue;
        }
        // NTC-R-1/R-2: name the owner Center by institution acronym, else its code — never `()`.
        const ownerCenterLabel =
          centerIndex.byCode.get(centerCode)?.clarisa_institution?.acronym ||
          centerCode;
        const projectCode =
          project.shortName ?? project.fullName ?? `project ${project.id}`;
        // BPT-R-1/DD-1 — a self-describing sentence, built once at emit time (BPT-NFR-1), so the
        // read path needs no join. Each part trimmed per BPT-R-1; `reportingCenterLabel` keeps its
        // existing `||` fallback chain (acronym → code → degraded label).
        const reporterLabel = (reportingCenterLabel || 'A CGIAR Center').trim();
        targets.push({
          centerCode,
          label: `${projectCode} of your center (${ownerCenterLabel})`,
          type: NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED,
          text: `${reporterLabel} has tagged the bilateral project ${projectCode.trim()} from your center (${ownerCenterLabel.trim()})`,
          linkId: projectRow.id ?? null,
        });
      }

      // Center targets (BCT-R-8): active, non-leading contributing Centers, tagged by hand or
      // derived — same label rule as `notifyTaggedCenters`.
      for (const centerRow of centerRows.filter(
        (row) => !row.is_leading_result,
      )) {
        targets.push({
          centerCode: centerRow.center_id,
          label:
            centerRow.clarisa_center_object?.clarisa_institution?.name ??
            centerRow.center_id,
          type: NotificationTypeEnum.RESULT_CENTER_TAGGED,
          linkId: centerRow.id ?? null,
        });
      }

      await this.emitFor(resultId, emitterUserId, targets, leadIn);
    } catch (error) {
      this.logger.warn(
        `Failed to emit bilateral tagging notifications for result ${resultId}: ${
          error instanceof Error ? error.message : JSON.stringify(error)
        }`,
      );
    }
  }

  /**
   * Loads the small `clarisa_center` table (~15 rows) once and builds the in-memory index the
   * BCT-DD-1 resolver reads from. Never call this inside a per-project loop (BCT-NFR-5).
   */
  private async loadCenterIndex(): Promise<CenterIndex> {
    const centers = await this.centerRepo.find({
      relations: { clarisa_institution: true },
    });
    return buildCenterIndex(centers);
  }

  /**
   * Resolves recipients, drops anyone already told about this result, and emits one notification
   * per remaining centre.
   *
   * BR4 is implemented as "one per affected organisation", not one per link: a centre that is both
   * the lead and the owner of a tagged project hears once. The de-duplication is done on the
   * recipient rather than on the centre because that is the unit that actually matters for the
   * bell, and because it also covers the case of a second tag arriving in a later request.
   *
   * WPT-R-5 / DD-4 (D-6) — dedup is gated on `leadIn`: when it is **absent** (the direct-tag
   * flow, AC1/AC2), a target is checked against, and recorded into, **its own type's** set only —
   * a user can hold one `RESULT_CENTER_TAGGED` row and one `RESULT_BILATERAL_PROJECT_TAGGED` row
   * for the same result. When `leadIn` **is** passed (BCT submission, BCT-T-4), every target is
   * checked against, and recorded into, one shared cross-type set — today's behaviour byte for
   * byte, so BCT-R-9/DD-5 (the owner Center gets the project text, never both) and AC32 (a prior
   * row of *either* type blocks a re-notify) still hold. So "a centre that is both the lead and
   * the owner of a tagged project hears once" now holds **per call, per type** in the direct flow
   * (two different-type rows for the same result are both allowed), and unchanged (once overall)
   * in the BCT flow.
   *
   * BCT-R-12 / design §5.4 — `leadIn` is an optional last parameter. When it is absent, the text
   * is exactly what it always was: `created by ${programCode ?? 'a Science Program'}`, with
   * `programCode` computed only in that branch. When a caller passes one (bilateral submissions,
   * BCT-R-7/R-8), it replaces that whole clause verbatim — the suffix template past it is
   * unchanged either way.
   *
   * BPT-R-1/DD-2 — a target's own `text`, when set, is stored verbatim ahead of all of the above:
   * neither the bare-label branch nor the lead-in composition runs for that target. Only BCT
   * project targets set it today; every other target is unaffected.
   */
  private async emitFor(
    resultId: number,
    emitterUserId: number,
    targets: TaggedTarget[],
    leadIn?: string,
  ): Promise<void> {
    if (!targets.length) return;

    const result = await this.resultRepo.findOne({
      where: { id: resultId },
      relations: { obj_result_by_initiatives: { obj_initiative: true } },
    });
    if (!result) {
      this.logger.warn(
        `Result ${resultId} not found — skipping tagged notifications`,
      );
      return;
    }

    const resolvedLeadIn =
      leadIn ??
      `created by ${this.resolveOwnerProgramCode(result) ?? 'a Science Program'}`;
    const notifiedByType = await this.getAlreadyNotifiedUserIds(resultId);
    // BCT (leadIn passed) keeps one cross-type set shared by every target in this call — today's
    // behaviour byte for byte (BCT-R-9, AC32). The direct flow (no leadIn) never builds this; each
    // target reads and writes its own type's set from `notifiedByType` instead (WPT-R-5/D-6).
    const unionNotified = leadIn
      ? new Set<number>([...notifiedByType.values()].flatMap((set) => [...set]))
      : null;

    for (const target of targets) {
      const notifiedSet = unionNotified ?? notifiedByType.get(target.type);

      const userIds = (
        await this._roleByUserRepository.getUserIdsByCenter(target.centerCode)
      ).filter((id) => !notifiedSet.has(id));

      if (!userIds.length) continue;

      // AC3, minus the identity the readers prepend themselves.
      //
      // BPT-R-1/DD-2 — when the target carries its own pre-built `text` (BCT project targets
      // only), it is stored verbatim: both the bare-label and the lead-in composition below are
      // skipped entirely for that target. Every other target (absent `text`) is byte-identical to
      // before this change.
      //
      // NOTIF-T-12: the composed sentence for RESULT_BILATERAL_PROJECT_TAGGED moved to the client
      // (`getResultNotificationTextParts()`, `notification-type.constants.ts`) — through the
      // default lead-in path (AC1/AC2's direct-tag flow, `leadIn` absent) this now stores just the
      // project label, not the whole sentence.
      //
      // WCT-R-8: RESULT_CENTER_TAGGED joins the same bare-label shape through the same default
      // lead-in path (W1/W2 partners save, IPSR contributors save, SP review of a bilateral
      // result — none of which pass `leadIn`). The BCT-T-4 submission flow always passes an
      // explicit `leadIn` and keeps the composed sentence unchanged (WCT-R-7) for Center targets.
      const text =
        target.text ??
        (!leadIn &&
        (target.type === NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED ||
          target.type === NotificationTypeEnum.RESULT_CENTER_TAGGED)
          ? target.label
          : `${resolvedLeadIn} has tagged the ${target.label}. Click to see the result.`);

      const taggedLink = await this.resolveTaggedLink(resultId, target);

      await this._notificationService.emitResultNotification(
        NotificationLevelEnum.RESULT,
        target.type,
        userIds,
        emitterUserId,
        resultId,
        text,
        undefined,
        taggedLink,
      );

      // Within one call, a centre that appears twice (lead + project owner) must not notify the
      // same people again — scoped to the same set the check above read from (own-type in the
      // direct flow, the shared cross-type set in BCT).
      userIds.forEach((id) => notifiedSet.add(id));
    }
  }

  /**
   * STN-DD-3 — the link row this target's notification is about, as the reference `emitResultNotification`
   * stores. BCT already holds the id (`target.linkId`). The direct flows look the ACTIVE link up by
   * (result, center code) or (result, project id): one match binds it; several (the link tables
   * carry no unique key, STN-P-5) bind the lowest `id`; none leaves the row unbound, which is
   * today's visible behaviour. The two odd outcomes log a count only, never user ids (JD-5).
   */
  private async resolveTaggedLink(
    resultId: number,
    target: TaggedTarget,
  ): Promise<TaggedLinkReference> {
    const isCenter = target.type === NotificationTypeEnum.RESULT_CENTER_TAGGED;
    const asReference = (id: number | null): TaggedLinkReference =>
      isCenter ? { resultsCenterId: id } : { resultByProjectId: id };

    if (target.linkId !== undefined) return asReference(target.linkId);

    let ids: number[];
    if (isCenter) {
      const rows = await this.resultsCenterRepo.find({
        where: {
          result_id: resultId,
          center_id: target.centerCode,
          is_active: true,
        },
        select: { id: true },
      });
      ids = (rows ?? []).map((row) => Number(row.id));
    } else {
      if (!target.projectId) return asReference(null);
      const rows = await this.resultsByProjectsRepo.find({
        where: {
          result_id: resultId,
          project_id: target.projectId,
          is_active: true,
        },
        select: { id: true },
      });
      ids = (rows ?? []).map((row) => Number(row.id));
    }

    const table = isCenter ? 'results_center' : 'results_by_projects';
    if (!ids.length) {
      this.logger.warn(
        `No active ${table} link found for a tagged notification on result ${resultId} — leaving it unbound`,
      );
      return asReference(null);
    }
    if (ids.length > 1) {
      this.logger.warn(
        `${ids.length} active ${table} links match a tagged notification on result ${resultId} — binding the lowest id`,
      );
    }
    return asReference(Math.min(...ids));
  }

  /**
   * Groups every existing `RESULT_CENTER_TAGGED` / `RESULT_BILATERAL_PROJECT_TAGGED` row for this
   * result by its type (WPT-R-5/D-6) — `emitFor` reads each target's own type's set in the direct
   * flow, and the union of both in BCT. One query for both types, same `where` as before this
   * change (the dedup contract moved into how the result is grouped, not what is queried).
   */
  private async getAlreadyNotifiedUserIds(
    resultId: number,
  ): Promise<Map<NotificationTypeEnum, Set<number>>> {
    const existing = await this._notificationRepository.find({
      select: { target_user: true, obj_notification_type: { type: true } },
      where: {
        result_id: resultId,
        obj_notification_type: {
          type: In(ResultTaggedNotificationService.TAGGED_TYPES),
        },
        // STN-DD-4 — a row whose link is no longer active is hidden from every reader, so it must
        // not block a new notification either. Two `Raw` keys on the same object, never an OR array.
        ...taggedLinkVisibilityFindWhere(),
      },
      relations: { obj_notification_type: true },
    });

    const grouped = new Map<NotificationTypeEnum, Set<number>>(
      ResultTaggedNotificationService.TAGGED_TYPES.map((type) => [
        type,
        new Set<number>(),
      ]),
    );

    for (const row of existing) {
      const userId = Number(row.target_user);
      const type = row.obj_notification_type?.type as NotificationTypeEnum;
      if (!Number.isFinite(userId) || !type) continue;
      if (!grouped.has(type)) grouped.set(type, new Set());
      grouped.get(type).add(userId);
    }

    return grouped;
  }

  private resolveOwnerProgramCode(result: Result): string | undefined {
    const initiatives = result?.obj_result_by_initiatives;
    if (!Array.isArray(initiatives)) return undefined;

    // `initiative_role_id = 1` is the owning entity; the same row the notification read paths
    // filter on. `RSF-R-3`: only an ACTIVE one, and no fallback to another row — a result with no
    // active owner takes the caller's "a Science Program" wording instead of naming a contributor
    // or a retired owner.
    const owner = initiatives.find(
      (i) => Number(i?.initiative_role_id) === 1 && i?.is_active,
    );
    return owner?.obj_initiative?.official_code ?? undefined;
  }
}
