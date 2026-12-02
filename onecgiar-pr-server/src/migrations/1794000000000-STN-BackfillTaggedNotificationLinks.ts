// @akili-spec bugfix/itsm-1529-stale-tag-notifications
import { Logger } from '@nestjs/common';
import { MigrationInterface, QueryRunner } from 'typeorm';
import {
  CenterLink,
  ProjectLink,
  ResultLinks,
  TaggedLinkKind,
  resolveTaggedRow,
} from '../api/notification/utils/tagged-link-matcher';

type TaggedTypeDef = {
  type: string;
  kind: TaggedLinkKind;
  column: 'results_center_id' | 'result_by_project_id';
};
type TaggedTypeRef = TaggedTypeDef & { typeId: number };
type Tally = { matched: number; none: number; ambiguous: number };

/** One key shape for BOTH the `clarisa_center` index and the `results_center` lookup, so they cannot drift. */
const centerKey = (code: string | null): string =>
  String(code).trim().toUpperCase();

/**
 * `STN-T-4` - notifications/stale-tag-notifications (ITSM-1529), design section 3 "Migration B" and
 * `STN-DD-5`. DATA ONLY: no schema change (columns and indexes come from migration A,
 * `1793900000000`).
 *
 * Binds stored tagged notifications to the link row they are about, so the read-time visibility
 * predicate can hide them after an untag:
 *  - `Result Center Tagged`            -> `results_center_id`   (a `results_center.id`);
 *  - `Result Bilateral Project Tagged` -> `result_by_project_id` (a `results_by_projects.id`).
 *
 * How: result by result, the stored `text` is matched against THAT result's link rows (of any
 * state) by the pure matcher `tagged-link-matcher.ts` (frozen once this migration ships). The id is
 * written only on an unambiguous `match`; `none` and `ambiguous` rows stay unbound (visible, as
 * today). Only rows whose two link columns are both NULL are read and written, so a second run
 * changes nothing.
 *
 * Per-result commits (JD-9): TypeORM's default `migration:run` wraps the whole run in ONE outer
 * transaction and forbids a migration from overriding that mode, so each result is committed on a
 * DEDICATED query runner (its own connection, outside the outer transaction). If a later result
 * fails, earlier bindings stay committed; re-running is safe (idempotent).
 *
 * Centers are resolved in memory (`clarisa_center` is a ~15 row catalog, loaded once) instead of
 * joining `results_center.center_id` to `clarisa_center.code` in SQL: a join of two varchar
 * columns can fail with "Illegal mix of collations" on a database whose legacy tables were created
 * under different collations, and a failure here would fail the deploy. The index key and the
 * lookup key are both `trim().toUpperCase()` of the code, so a `center_id` that differs from
 * `clarisa_center.code` only by case or surrounding spaces still resolves its acronym and name.
 *
 * The log carries only counts per type (`.cursorrules`): no user ids, no text, no tokens. The
 * counts cover committed results only.
 *
 * The four futures (repo rule 25):
 *   - Applied without the new code: bound columns that nothing reads; harmless.
 *   - Code without it: rows stay NULL = visible, exactly today's behaviour.
 *   - Applied twice: the both-NULL guard in every SELECT and UPDATE makes the second run a no-op.
 *   - Reverted: `down` sets both columns back to NULL for the two tagged types only; the rows are
 *     "unbound, visible" again. Only the link is lost, never a notification.
 */
export class STNBackfillTaggedNotificationLinks1794000000000
  implements MigrationInterface
{
  name = 'STNBackfillTaggedNotificationLinks1794000000000';

  private readonly logger = new Logger('STNBackfillTaggedNotificationLinks');

  private static readonly TYPES: ReadonlyArray<TaggedTypeDef> = [
    {
      type: 'Result Center Tagged',
      kind: 'center',
      column: 'results_center_id',
    },
    {
      type: 'Result Bilateral Project Tagged',
      kind: 'project',
      column: 'result_by_project_id',
    },
  ];

  public async up(queryRunner: QueryRunner): Promise<void> {
    const types = await this.loadTypeIds(queryRunner);
    if (!types.length) return;
    const typeIds = types.map((t) => t.typeId);
    const byTypeId = new Map(types.map((t) => [t.typeId, t]));
    const counts = new Map<string, Tally>(
      types.map((t) => [t.type, { matched: 0, none: 0, ambiguous: 0 }]),
    );

    const centers = await this.loadCenterIndex(queryRunner);
    const results: Array<{ result_id: number | string }> =
      await queryRunner.query(
        `SELECT DISTINCT result_id FROM notifications
         WHERE notification_type IN (${typeIds.map(() => '?').join(',')})
           AND results_center_id IS NULL AND result_by_project_id IS NULL
           AND result_id IS NOT NULL
         ORDER BY result_id`,
        typeIds,
      );

    // Own connection: commits per result even inside TypeORM's outer migration transaction.
    const worker = queryRunner.connection.createQueryRunner();
    try {
      await worker.connect();
      for (const { result_id } of results) {
        const perResult = await this.backfillResult(
          worker,
          Number(result_id),
          typeIds,
          byTypeId,
          centers,
        );
        for (const [type, tally] of perResult) {
          const total = counts.get(type);
          total.matched += tally.matched;
          total.none += tally.none;
          total.ambiguous += tally.ambiguous;
        }
      }
    } finally {
      await worker.release();
      for (const [type, tally] of counts) {
        this.logger.log(JSON.stringify({ type, ...tally }));
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const types = await this.loadTypeIds(queryRunner);
    if (!types.length) return;
    await queryRunner.query(
      `UPDATE notifications SET results_center_id = NULL, result_by_project_id = NULL
       WHERE notification_type IN (${types.map(() => '?').join(',')})`,
      types.map((t) => t.typeId),
    );
  }

  /** One result in one short transaction: read its links and tagged rows, bind the unique matches. */
  private async backfillResult(
    worker: QueryRunner,
    resultId: number,
    typeIds: number[],
    byTypeId: ReadonlyMap<number, TaggedTypeRef>,
    centers: ReadonlyMap<string, { acronym: string; name: string }>,
  ): Promise<Map<string, Tally>> {
    const perResult = new Map<string, Tally>();
    await worker.startTransaction();
    try {
      const links = await this.loadLinks(worker, resultId, centers);
      const linksByResult = new Map<number, ResultLinks>([[resultId, links]]);
      const rows: Array<{
        notification_id: number | string;
        notification_type: number | string;
        text: string | null;
      }> = await worker.query(
        `SELECT notification_id, notification_type, \`text\` FROM notifications
         WHERE result_id = ? AND notification_type IN (${typeIds
           .map(() => '?')
           .join(',')})
           AND results_center_id IS NULL AND result_by_project_id IS NULL`,
        [resultId, ...typeIds],
      );

      for (const row of rows) {
        const def = byTypeId.get(Number(row.notification_type))!;
        const tally = perResult.get(def.type) ?? {
          matched: 0,
          none: 0,
          ambiguous: 0,
        };
        perResult.set(def.type, tally);

        const outcome = resolveTaggedRow(
          { resultId, kind: def.kind, text: row.text },
          linksByResult,
        );
        if (outcome.outcome === 'match') {
          await worker.query(
            `UPDATE notifications SET ${def.column} = ?
             WHERE notification_id = ?
               AND results_center_id IS NULL AND result_by_project_id IS NULL`,
            [outcome.linkId, row.notification_id],
          );
          tally.matched++;
        } else if (outcome.outcome === 'ambiguous') {
          tally.ambiguous++;
        } else {
          tally.none++;
        }
      }
      await worker.commitTransaction();
    } catch (error) {
      await worker.rollbackTransaction();
      throw error;
    }
    return perResult;
  }

  private async loadTypeIds(
    queryRunner: QueryRunner,
  ): Promise<TaggedTypeRef[]> {
    const defs = STNBackfillTaggedNotificationLinks1794000000000.TYPES;
    const rows: Array<{ id: number | string; type: string }> =
      await queryRunner.query(
        `SELECT notifications_type_id AS id, type FROM notifications_type
         WHERE type IN (${defs.map(() => '?').join(',')})`,
        defs.map((d) => d.type),
      );
    return rows.flatMap((row) => {
      const def = defs.find((d) => d.type === row.type);
      return def ? [{ ...def, typeId: Number(row.id) }] : [];
    });
  }

  /** `clarisa_center.code` -> the institution acronym and name the tagged text was built from. */
  private async loadCenterIndex(
    queryRunner: QueryRunner,
  ): Promise<Map<string, { acronym: string; name: string }>> {
    const rows: Array<{ code: string; acronym: string; name: string }> =
      await queryRunner.query(
        `SELECT cc.code AS code, ci.acronym AS acronym, ci.name AS name
         FROM clarisa_center cc
         LEFT JOIN clarisa_institutions ci ON ci.id = cc.institutionId`,
      );
    return new Map(
      rows.map((r) => [
        centerKey(r.code),
        { acronym: r.acronym, name: r.name },
      ]),
    );
  }

  /** One result's link rows, of any state (`is_active` is deliberately not filtered). */
  private async loadLinks(
    queryRunner: QueryRunner,
    resultId: number,
    centers: ReadonlyMap<string, { acronym: string; name: string }>,
  ): Promise<ResultLinks> {
    const centerRows: Array<{ id: number | string; center_id: string | null }> =
      await queryRunner.query(
        `SELECT id, center_id FROM results_center WHERE result_id = ?`,
        [resultId],
      );
    const centerLinks: CenterLink[] = centerRows.map((r) => {
      const institution = centers.get(centerKey(r.center_id));
      return {
        id: Number(r.id),
        centerCode: r.center_id,
        acronym: institution?.acronym,
        name: institution?.name,
      };
    });

    const projectRows: Array<{
      id: number | string;
      projectId: number | string;
      shortName: string | null;
      fullName: string | null;
    }> = await queryRunner.query(
      `SELECT rbp.id AS id, rbp.project_id AS projectId,
              p.short_name AS shortName, p.full_name AS fullName
       FROM results_by_projects rbp
       LEFT JOIN clarisa_projects p ON p.id = rbp.project_id
       WHERE rbp.result_id = ?`,
      [resultId],
    );
    const projectLinks: ProjectLink[] = projectRows.map((r) => ({
      id: Number(r.id),
      projectId: r.projectId,
      shortName: r.shortName,
      fullName: r.fullName,
    }));

    return { centers: centerLinks, projects: projectLinks };
  }
}
