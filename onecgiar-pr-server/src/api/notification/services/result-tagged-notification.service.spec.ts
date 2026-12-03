import { ResultTaggedNotificationService } from './result-tagged-notification.service';
import {
  NotificationLevelEnum,
  NotificationTypeEnum,
} from '../enum/notification.enum';
import { SourceEnum } from '../../results/entities/result.entity';
import { FindOperator } from 'typeorm';

describe('ResultTaggedNotificationService', () => {
  let service: ResultTaggedNotificationService;
  let notificationService: { emitResultNotification: jest.Mock };
  let notificationRepo: { find: jest.Mock };
  let roleByUserRepo: { getUserIdsByCenter: jest.Mock };
  let resultRepo: { findOne: jest.Mock };
  let centerRepo: { find: jest.Mock; findOne: jest.Mock };
  let projectRepo: { find: jest.Mock };
  let resultsCenterRepo: { find: jest.Mock };
  let resultsByProjectsRepo: { find: jest.Mock };

  const RESULT_ID = 77;
  const EMITTER = 9;

  /** A result owned by SP04, which is what AC3's `[SP_NumberSP]` renders from. */
  const resultOwnedBySp04 = {
    id: RESULT_ID,
    result_code: 4321,
    title: 'A pooled funding result',
    obj_result_by_initiatives: [
      {
        initiative_role_id: 2,
        is_active: true,
        obj_initiative: { official_code: 'SP99' },
      },
      {
        initiative_role_id: 1,
        is_active: true,
        obj_initiative: { official_code: 'SP04' },
      },
    ],
  };

  beforeEach(() => {
    notificationService = {
      emitResultNotification: jest.fn().mockResolvedValue(undefined),
    };
    notificationRepo = { find: jest.fn().mockResolvedValue([]) };
    roleByUserRepo = { getUserIdsByCenter: jest.fn().mockResolvedValue([]) };
    resultRepo = { findOne: jest.fn().mockResolvedValue(resultOwnedBySp04) };
    centerRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
    };
    projectRepo = { find: jest.fn().mockResolvedValue([]) };
    resultsCenterRepo = { find: jest.fn().mockResolvedValue([]) };
    resultsByProjectsRepo = { find: jest.fn().mockResolvedValue([]) };

    service = new ResultTaggedNotificationService(
      notificationService as any,
      notificationRepo as any,
      roleByUserRepo as any,
      resultRepo as any,
      centerRepo as any,
      projectRepo as any,
      resultsCenterRepo as any,
      resultsByProjectsRepo as any,
    );
  });

  const lastEmitCall = () =>
    notificationService.emitResultNotification.mock.calls.at(-1);

  describe('notifyTaggedCenters (AC1, amended by WCT-R-8)', () => {
    // WCT-R-8 falsifier: Center ABC (acronym ABC) tagged with no leadIn stores exactly 'ABC'.
    it('stores the bare acronym as the notification text', async () => {
      centerRepo.find.mockResolvedValueOnce([
        {
          code: 'ABC',
          clarisa_institution: { acronym: 'ABC', name: 'A Long Center Name' },
        },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([11, 12]);

      await service.notifyTaggedCenters(RESULT_ID, EMITTER, ['ABC']);

      const [level, type, userIds, emitter, resultId, text] = lastEmitCall();
      expect(level).toBe(NotificationLevelEnum.RESULT);
      expect(type).toBe(NotificationTypeEnum.RESULT_CENTER_TAGGED);
      expect(userIds).toEqual([11, 12]);
      expect(emitter).toBe(EMITTER);
      expect(resultId).toBe(RESULT_ID);
      expect(text).toBe('ABC');
    });

    // WCT-R-8 falsifier: a center with a null acronym is stored as something other than its code.
    it('falls back to the centre code when the institution acronym is null', async () => {
      centerRepo.find.mockResolvedValueOnce([
        {
          code: 'C1',
          clarisa_institution: { acronym: null, name: 'Centre One' },
        },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([11]);

      await service.notifyTaggedCenters(RESULT_ID, EMITTER, ['C1']);

      expect(lastEmitCall()[5]).toBe('C1');
    });

    it('falls back to the centre code when there is no clarisa_institution at all', async () => {
      centerRepo.find.mockResolvedValueOnce([{ code: 'C1' }]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([11]);

      await service.notifyTaggedCenters(RESULT_ID, EMITTER, ['C1']);

      expect(lastEmitCall()[5]).toBe('C1');
    });

    it('does nothing when no centre codes are given', async () => {
      await service.notifyTaggedCenters(RESULT_ID, EMITTER, []);
      expect(notificationService.emitResultNotification).not.toHaveBeenCalled();
      expect(resultRepo.findOne).not.toHaveBeenCalled();
    });

    it('skips a centre with no users rather than emitting an empty notification', async () => {
      centerRepo.find.mockResolvedValueOnce([
        { code: 'C1', clarisa_institution: { name: 'Centre One' } },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([]);

      await service.notifyTaggedCenters(RESULT_ID, EMITTER, ['C1']);

      expect(notificationService.emitResultNotification).not.toHaveBeenCalled();
    });

    it('does not emit when the result no longer exists', async () => {
      resultRepo.findOne.mockResolvedValueOnce(null);
      await service.notifyTaggedCenters(RESULT_ID, EMITTER, ['C1']);
      expect(notificationService.emitResultNotification).not.toHaveBeenCalled();
    });
  });

  // RSF-T-3 / RSF-R-3 — the owner named in "created by {code} has tagged…" is the ACTIVE role-1
  // Science Program only, with no fallback to another row. The composed lead-in is not reachable
  // through the public flows today (the direct flows store a bare label for their types and the
  // BCT flow passes its own `leadIn`), so the resolver is exercised directly; the caller's
  // `?? 'a Science Program'` is what renders its `undefined`.
  describe('owner program in the tagged lead-in (RSF-R-3)', () => {
    const row = (
      code: string,
      overrides: Record<string, any> = {},
    ): Record<string, any> => ({
      initiative_role_id: 1,
      is_active: true,
      obj_initiative: { official_code: code },
      ...overrides,
    });

    const resolve = (initiatives: Record<string, any>[]) =>
      (service as any).resolveOwnerProgramCode({
        id: RESULT_ID,
        obj_result_by_initiatives: initiatives,
      });

    it('returns the active role-1 SP when a retired role-1 SP comes first in the array', () => {
      expect(resolve([row('SP09', { is_active: false }), row('SP11')])).toBe(
        'SP11',
      );
    });

    // Tagged-text falsifier: the old `?? initiatives[0]` fallback returned the contributor's
    // code (or the retired owner's), so the text printed it instead of "a Science Program".
    it('returns undefined when the only role-1 row is inactive and an active role-2 contributor exists', () => {
      expect(
        resolve([
          row('SP09', { is_active: false }),
          row('SP22', { initiative_role_id: 2 }),
        ]),
      ).toBeUndefined();
    });

    it('returns undefined when the result has only an active role-2 contributor', () => {
      expect(resolve([row('SP22', { initiative_role_id: 2 })])).toBeUndefined();
    });
  });

  describe('notifyTaggedBilateralProjects (AC2)', () => {
    it('routes to the centre that owns the project, via organization_code', async () => {
      projectRepo.find.mockResolvedValueOnce([
        { id: 1962, shortName: 'P-1568-WBS0', organizationCode: 67 },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        { code: 'CENTER-06', institutionId: 67 },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([21]);

      await service.notifyTaggedBilateralProjects(RESULT_ID, EMITTER, [1962]);

      expect(centerRepo.find).toHaveBeenCalled();
      expect(roleByUserRepo.getUserIdsByCenter).toHaveBeenCalledWith(
        'CENTER-06',
      );
      const [, type, , , , text] = lastEmitCall();
      expect(type).toBe(NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED);
      // NOTIF-T-12: the composed sentence moved to the client — the default lead-in flow now
      // stores just the project label. WPT-R-1/D-6: it also carries the owner Center's label,
      // falling back to the Center's code when (as here) its institution has no acronym.
      expect(text).toBe('P-1568-WBS0 (CENTER-06)');
    });

    // WPT-R-1 case 1 — acronym available: the stored label is exactly `<code> (<acronym>)`.
    it('stores the project code with the owner Center acronym (WPT-R-1 case 1)', async () => {
      projectRepo.find.mockResolvedValueOnce([
        { id: 1042, shortName: 'B-A1080', organizationCode: 67 },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        {
          code: 'CENTER-06',
          institutionId: 67,
          clarisa_institution: { acronym: 'ABC' },
        },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([21]);

      await service.notifyTaggedBilateralProjects(RESULT_ID, EMITTER, [1042]);

      expect(lastEmitCall()[5]).toBe('B-A1080 (ABC)');
    });

    // WPT-R-1 case 2 — null acronym falls back to the Center code, and MUST NOT store `()`.
    it.each([
      ['no institution', undefined],
      ['an institution without acronym', { name: 'No Acronym Institution' }],
      ['a null acronym', { acronym: null, name: 'Null Acronym' }],
      ['an empty acronym', { acronym: '', name: 'Empty' }],
    ])(
      'falls back to the Center code when there is %s, never rendering () (WPT-R-1 case 2)',
      async (_label, institution) => {
        projectRepo.find.mockResolvedValueOnce([
          { id: 1042, shortName: 'B-A1080', organizationCode: 67 },
        ]);
        centerRepo.find.mockResolvedValueOnce([
          {
            code: 'CENTER-07',
            institutionId: 67,
            clarisa_institution: institution,
          },
        ]);
        roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([21]);

        await service.notifyTaggedBilateralProjects(RESULT_ID, EMITTER, [1042]);

        const text = lastEmitCall()[5] as string;
        expect(text).toBe('B-A1080 (CENTER-07)');
        expect(text).not.toContain('()');
      },
    );

    // WPT-R-1 case 3 — no `short_name`: the project code falls back to `full_name`.
    it('falls back to full_name when the project has no short_name (WPT-R-1 case 3)', async () => {
      projectRepo.find.mockResolvedValueOnce([
        {
          id: 1042,
          shortName: null,
          fullName: 'Bilateral Alpha Project',
          organizationCode: 67,
        },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        {
          code: 'CENTER-06',
          institutionId: 67,
          clarisa_institution: { acronym: 'ABC' },
        },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([21]);

      await service.notifyTaggedBilateralProjects(RESULT_ID, EMITTER, [1042]);

      expect(lastEmitCall()[5]).toBe('Bilateral Alpha Project (ABC)');
    });

    // CLARISA leaves the Alliance-descended institutions with organization_code = NULL; those
    // rows carry the acronym instead. Same fallback BilateralProjectsService relies on.
    it('falls back to the acronym alias map when organization_code is null', async () => {
      projectRepo.find.mockResolvedValueOnce([
        {
          id: 5,
          shortName: 'B-123',
          organizationCode: null,
          sourceCenterAcronym: 'BIOVERSITY',
        },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([31]);

      await service.notifyTaggedBilateralProjects(RESULT_ID, EMITTER, [5]);

      // BCT-T-1 forward pointer #2: `centerRepo.findOne` is never called by this path any more
      // (the resolver reads the alias map in memory), so that assertion could never fail.
      // Replaced with a meaningful one: the Center table is still loaded, exactly once.
      expect(centerRepo.find).toHaveBeenCalledTimes(1);
      expect(roleByUserRepo.getUserIdsByCenter).toHaveBeenCalledWith(
        'CENTER-02',
      );
    });

    // BCT-T-4 forward pointer #1 (BCT-NFR-5): the Center index must be loaded once per call,
    // never once per project.
    it('loads the Center index once per call, not once per project', async () => {
      projectRepo.find.mockResolvedValueOnce([
        { id: 1, shortName: 'P1', organizationCode: 67 },
        { id: 2, shortName: 'P2', organizationCode: 68 },
        { id: 3, shortName: 'P3', organizationCode: 69 },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        { code: 'CENTER-06', institutionId: 67 },
        { code: 'CENTER-07', institutionId: 68 },
        { code: 'CENTER-08', institutionId: 69 },
      ]);
      // Distinct recipients per Center — same user id on every target would get deduped by
      // `emitFor`'s per-user set and mask the call count this test is actually checking.
      roleByUserRepo.getUserIdsByCenter
        .mockResolvedValueOnce([1])
        .mockResolvedValueOnce([2])
        .mockResolvedValueOnce([3]);

      await service.notifyTaggedBilateralProjects(
        RESULT_ID,
        EMITTER,
        [1, 2, 3],
      );

      expect(centerRepo.find).toHaveBeenCalledTimes(1);
      expect(notificationService.emitResultNotification).toHaveBeenCalledTimes(
        3,
      );
    });

    it('skips a project whose owning centre cannot be resolved', async () => {
      projectRepo.find.mockResolvedValueOnce([
        { id: 5, shortName: 'X', organizationCode: null },
      ]);

      await service.notifyTaggedBilateralProjects(RESULT_ID, EMITTER, [5]);

      expect(notificationService.emitResultNotification).not.toHaveBeenCalled();
    });

    it('ignores non-numeric and non-positive project ids', async () => {
      await service.notifyTaggedBilateralProjects(RESULT_ID, EMITTER, [
        0,
        -3,
        'abc' as any,
      ]);
      expect(projectRepo.find).not.toHaveBeenCalled();
      expect(notificationService.emitResultNotification).not.toHaveBeenCalled();
    });

    // WPT-R-5 case 6 — several projects of the same Center on one call still produce one row.
    it('sends one project emit for two projects owned by the same Center on one call (WPT-R-5 case 6)', async () => {
      projectRepo.find.mockResolvedValueOnce([
        { id: 10, shortName: 'B-A1080', organizationCode: 67 },
        { id: 11, shortName: 'B-A1099', organizationCode: 67 },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        {
          code: 'ABC-CENTER',
          institutionId: 67,
          clarisa_institution: { acronym: 'ABC' },
        },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValue([21, 22]);

      await service.notifyTaggedBilateralProjects(RESULT_ID, EMITTER, [10, 11]);

      expect(notificationService.emitResultNotification).toHaveBeenCalledTimes(
        1,
      );
    });
  });

  // BR4, as decided: one notification per affected organisation, not one per link.
  describe('de-duplication (BR4)', () => {
    it('does not notify the same users twice when a centre appears twice in one call', async () => {
      centerRepo.find.mockResolvedValueOnce([
        { code: 'C1', clarisa_institution: { name: 'Centre One' } },
        { code: 'C1', clarisa_institution: { name: 'Centre One' } },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValue([11, 12]);

      // The same code twice — a centre that is both lead and contributor.
      await service.notifyTaggedCenters(RESULT_ID, EMITTER, ['C1', 'C1']);

      expect(notificationService.emitResultNotification).toHaveBeenCalledTimes(
        1,
      );
    });

    // Rewritten per WPT-R-5/D-6 (design §10.1): the direct-tag flow dedups per type now, so this
    // used to say "by either tagged type" — it is kept, naming the SAME type, not deleted. The
    // cross-type case (a prior row of the OTHER type does NOT block) is covered below, case 4.
    it('drops users already told about this result by the same tagged type (D-6)', async () => {
      notificationRepo.find.mockResolvedValueOnce([
        {
          target_user: 11,
          obj_notification_type: {
            type: NotificationTypeEnum.RESULT_CENTER_TAGGED,
          },
        },
        {
          target_user: 12,
          obj_notification_type: {
            type: NotificationTypeEnum.RESULT_CENTER_TAGGED,
          },
        },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        { code: 'C1', clarisa_institution: { name: 'Centre One' } },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([11, 12, 13]);

      await service.notifyTaggedCenters(RESULT_ID, EMITTER, ['C1']);

      expect(lastEmitCall()[2]).toEqual([13]);
    });

    it('suppresses the emit entirely when every recipient was already notified (same type)', async () => {
      notificationRepo.find.mockResolvedValueOnce([
        {
          target_user: 11,
          obj_notification_type: {
            type: NotificationTypeEnum.RESULT_CENTER_TAGGED,
          },
        },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        { code: 'C1', clarisa_institution: { name: 'Centre One' } },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([11]);

      await service.notifyTaggedCenters(RESULT_ID, EMITTER, ['C1']);

      expect(notificationService.emitResultNotification).not.toHaveBeenCalled();
    });

    it('looks the already-notified set up against both tagged types', async () => {
      centerRepo.find.mockResolvedValueOnce([{ code: 'C1' }]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([11]);

      await service.notifyTaggedCenters(RESULT_ID, EMITTER, ['C1']);

      const where = notificationRepo.find.mock.calls[0][0].where;
      expect(where.result_id).toBe(RESULT_ID);
      expect(where.obj_notification_type.type._value).toEqual([
        NotificationTypeEnum.RESULT_CENTER_TAGGED,
        NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED,
      ]);
    });
  });

  // WPT-T-1 — per-type dedup in the direct-tag flow only (WPT-R-5, D-6). BCT keeps its
  // cross-type set, proven here too (cases 7, 8) so the per-type change cannot leak into it.
  describe('per-type dedup (WPT-R-5, D-6)', () => {
    // Case 4 — falsifier: fails against today's code (one shared cross-type set) because a prior
    // RESULT_BILATERAL_PROJECT_TAGGED row would wrongly block this RESULT_CENTER_TAGGED emit.
    it('notifyTaggedCenters still notifies U despite a prior project-tagged row (case 4)', async () => {
      notificationRepo.find.mockResolvedValueOnce([
        {
          target_user: 11,
          obj_notification_type: {
            type: NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED,
          },
        },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        { code: 'C1', clarisa_institution: { name: 'Centre One' } },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([11]);

      await service.notifyTaggedCenters(RESULT_ID, EMITTER, ['C1']);

      expect(lastEmitCall()[2]).toEqual([11]);
    });

    // Case 5 — the direct flow still dedups within the SAME type (unchanged by D-6).
    it('notifyTaggedBilateralProjects does not re-notify U for a prior project-tagged row (case 5)', async () => {
      notificationRepo.find.mockResolvedValueOnce([
        {
          target_user: 11,
          obj_notification_type: {
            type: NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED,
          },
        },
      ]);
      projectRepo.find.mockResolvedValueOnce([
        { id: 10, shortName: 'B-A1080', organizationCode: 67 },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        {
          code: 'ABC-CENTER',
          institutionId: 67,
          clarisa_institution: { acronym: 'ABC' },
        },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([11]);

      await service.notifyTaggedBilateralProjects(RESULT_ID, EMITTER, [10]);

      expect(notificationService.emitResultNotification).not.toHaveBeenCalled();
    });

    // Case 7 — BCT: a Center that is both tagged (hand or derived) and the owner of a tagged
    // project still gets only the project emit (BCT-R-9/DD-5), never leaking per-type dedup in.
    it('BCT: a Center that is both tagged and project owner gets only the project emit (case 7)', async () => {
      resultRepo.findOne.mockResolvedValue({
        id: RESULT_ID,
        status_id: 5,
        source: SourceEnum.Bilateral,
        obj_result_by_initiatives: [],
      });
      resultsCenterRepo.find.mockResolvedValueOnce([
        {
          center_id: 'AR',
          is_leading_result: true,
          is_active: true,
          clarisa_center_object: {
            code: 'AR',
            clarisa_institution: { acronym: 'AR' },
          },
        },
        {
          center_id: 'ABC-CENTER',
          is_leading_result: false,
          is_active: true,
          clarisa_center_object: {
            code: 'ABC-CENTER',
            clarisa_institution: { name: 'ABC Full Name' },
          },
        },
      ]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([
        {
          project_id: 200,
          is_lead: false,
          obj_clarisa_project: {
            id: 200,
            shortName: 'B-A1080',
            organizationCode: 67,
          },
        },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        {
          code: 'ABC-CENTER',
          institutionId: 67,
          clarisa_institution: { acronym: 'ABC' },
        },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValue([21]);

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      expect(notificationService.emitResultNotification).toHaveBeenCalledTimes(
        1,
      );
      expect(lastEmitCall()[1]).toBe(
        NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED,
      );
    });

    // Case 8 (AC32) — a prior DIRECT RESULT_CENTER_TAGGED row for user 21 still blocks them in
    // BCT against a PROJECT target (cross-type): the only BCT target here is the non-lead project
    // owned by CIP (RESULT_BILATERAL_PROJECT_TAGGED), with no hand-tagged Center target at all.
    // This is deliberately cross-type — reviewer-flagged attempt 1 used a same-type Center target
    // (CIP -> RESULT_CENTER_TAGGED), which a leaked per-type rule would also have blocked, so it
    // could never fail. Falsifier: forcing `unionNotified` to `null` makes the project target read
    // `notifiedByType.get(RESULT_BILATERAL_PROJECT_TAGGED)`, an empty set, so user 21 is NOT
    // filtered and the emit fires — red. With the real code (BCT's union set), user 21 is in the
    // merged set via their prior RESULT_CENTER_TAGGED row, so the emit is suppressed — green.
    it('BCT: a prior direct RESULT_CENTER_TAGGED row still blocks the user against a cross-type project target (case 8, AC32)', async () => {
      notificationRepo.find.mockResolvedValueOnce([
        {
          target_user: 21,
          obj_notification_type: {
            type: NotificationTypeEnum.RESULT_CENTER_TAGGED,
          },
        },
      ]);
      resultRepo.findOne.mockResolvedValue({
        id: RESULT_ID,
        status_id: 5,
        source: SourceEnum.Bilateral,
        obj_result_by_initiatives: [],
      });
      resultsCenterRepo.find.mockResolvedValueOnce([
        {
          center_id: 'AR',
          is_leading_result: true,
          is_active: true,
          clarisa_center_object: {
            code: 'AR',
            clarisa_institution: { acronym: 'AR' },
          },
        },
      ]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([
        {
          project_id: 200,
          is_lead: false,
          obj_clarisa_project: {
            id: 200,
            shortName: 'P-CIP',
            organizationCode: 67,
          },
        },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        {
          code: 'CIP',
          institutionId: 67,
          clarisa_institution: { acronym: 'CIP' },
        },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([21]);

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      expect(roleByUserRepo.getUserIdsByCenter).toHaveBeenCalledWith('CIP');
      expect(notificationService.emitResultNotification).not.toHaveBeenCalled();
    });
  });

  // BCT-T-4 — bilateral tagging emitter (BCT-R-7..R-12).
  describe('notifyBilateralContributorsOnSubmission (BCT-R-7..R-12)', () => {
    const pendingReviewBilateralResult = {
      id: RESULT_ID,
      status_id: 5,
      source: SourceEnum.Bilateral,
      obj_result_by_initiatives: [],
    };

    const leadingCenterRow = (acronym: string | undefined = 'AR') => ({
      center_id: 'AR',
      is_leading_result: true,
      is_active: true,
      clarisa_center_object: {
        code: 'AR',
        clarisa_institution: acronym
          ? { acronym, name: 'Africa Rice Center Full Name' }
          : undefined,
      },
    });

    const centerRow = (code: string, name: string) => ({
      center_id: code,
      is_leading_result: false,
      is_active: true,
      clarisa_center_object: {
        code,
        clarisa_institution: { name },
      },
    });

    it.each([1, 8, 7])(
      'does nothing when the result status is %i (not Pending Review)',
      async (statusId) => {
        resultRepo.findOne.mockResolvedValueOnce({
          id: RESULT_ID,
          status_id: statusId,
          source: SourceEnum.Bilateral,
        });

        await service.notifyBilateralContributorsOnSubmission(
          RESULT_ID,
          EMITTER,
        );

        expect(resultsCenterRepo.find).not.toHaveBeenCalled();
        expect(
          notificationService.emitResultNotification,
        ).not.toHaveBeenCalled();
      },
    );

    it('does nothing when the result is Pending Review but not bilateral', async () => {
      resultRepo.findOne.mockResolvedValueOnce({
        id: RESULT_ID,
        status_id: 5,
        source: SourceEnum.Result,
      });

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      expect(resultsCenterRepo.find).not.toHaveBeenCalled();
      expect(notificationService.emitResultNotification).not.toHaveBeenCalled();
    });

    it('notifies the project owner first, skipping the lead project itself and never sending a Center-tagged message to the leading Center, using the acronym in the lead-in', async () => {
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockResolvedValueOnce([leadingCenterRow('AR')]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([
        {
          project_id: 100,
          is_lead: true,
          obj_clarisa_project: {
            id: 100,
            shortName: 'LeadProj',
            organizationCode: 1,
          },
        },
        {
          project_id: 200,
          is_lead: false,
          obj_clarisa_project: {
            id: 200,
            shortName: 'P-CIP',
            organizationCode: 67,
          },
        },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        {
          code: 'AR',
          institutionId: 1,
          clarisa_institution: { acronym: 'AR' },
        },
        {
          code: 'CIP',
          institutionId: 67,
          clarisa_institution: { acronym: 'CIP' },
        },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([21]);

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      expect(notificationService.emitResultNotification).toHaveBeenCalledTimes(
        1,
      );
      expect(roleByUserRepo.getUserIdsByCenter).toHaveBeenCalledWith('CIP');
      expect(roleByUserRepo.getUserIdsByCenter).not.toHaveBeenCalledWith('AR');
      const [, type, userIds, , , suffix] = lastEmitCall();
      expect(type).toBe(NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED);
      expect(userIds).toEqual([21]);
      // Acronym, not the full institution name — and the project text carries the owner Center
      // (BPT-R-1: the Center-reported sentence, not the old composed lead-in form).
      expect(suffix).toBe(
        'AR has tagged the bilateral project P-CIP from your center (CIP)',
      );
    });

    // NTC-R-1 / S1 — the acronym differs from the code, so a code/acronym mix-up fails. The text
    // names only the owner Center: exactly one parenthesis group.
    it('names the owner Center by its institution acronym, not its code (NTC S1)', async () => {
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockResolvedValueOnce([leadingCenterRow('AR')]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([
        {
          project_id: 300,
          is_lead: false,
          obj_clarisa_project: {
            id: 300,
            shortName: 'S-YAU44',
            organizationCode: 88,
          },
        },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        {
          code: 'IC-CODE',
          institutionId: 88,
          clarisa_institution: { acronym: 'ICRISAT' },
        },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([21]);

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      const suffix = lastEmitCall()[5] as string;
      // BPT-R-1: the Center-reported sentence, not the old composed lead-in form.
      expect(suffix).toBe(
        'AR has tagged the bilateral project S-YAU44 from your center (ICRISAT)',
      );
      expect(suffix.match(/\(/g)).toHaveLength(1);
      expect(centerRepo.find).toHaveBeenCalledTimes(1);
    });

    // NTC-R-2 / S2 — no institution acronym: fall back to the Center code, never `()`.
    it.each([
      ['no institution', undefined],
      ['an institution without acronym', { name: 'No Acronym Institution' }],
      ['an empty acronym', { acronym: '', name: 'Empty' }],
    ])(
      'falls back to the owner Center code when there is %s, never rendering () (NTC S2)',
      async (_label, institution) => {
        resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
        resultsCenterRepo.find.mockResolvedValueOnce([leadingCenterRow('AR')]);
        resultsByProjectsRepo.find.mockResolvedValueOnce([
          {
            project_id: 301,
            is_lead: false,
            obj_clarisa_project: {
              id: 301,
              shortName: 'S-YAU44',
              organizationCode: 99,
            },
          },
        ]);
        centerRepo.find.mockResolvedValueOnce([
          {
            code: 'AR-CODE-Z',
            institutionId: 99,
            clarisa_institution: institution,
          },
        ]);
        roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([21]);

        await service.notifyBilateralContributorsOnSubmission(
          RESULT_ID,
          EMITTER,
        );

        const suffix = lastEmitCall()[5] as string;
        // BPT-R-1: the Center-reported sentence, not the old composed lead-in form.
        expect(suffix).toBe(
          'AR has tagged the bilateral project S-YAU44 from your center (AR-CODE-Z)',
        );
        expect(suffix).not.toContain('()');
      },
    );

    // Reviewer FAIL issue 1 (attempt 2) — AC36: a project owned by the *reporting* Center is a
    // legitimate project target (only the lead PROJECT and the leading Center's own Center-tagged
    // row are excluded). Proves the emitter id travels through to `emitResultNotification`
    // untouched; the actual submitter-exclusion filtering is `notification.service.spec.ts`'s job,
    // per the DoD, so this test does not assert on which of EMITTER/42 ends up notified.
    it('notifies the other AfricaRice Center Users for an AfricaRice-owned project, passing the emitter id through (AC36)', async () => {
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockResolvedValueOnce([leadingCenterRow('AR')]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([
        {
          project_id: 400,
          is_lead: false,
          obj_clarisa_project: {
            id: 400,
            shortName: 'P-AR',
            organizationCode: 1,
          },
        },
      ]);
      centerRepo.find.mockResolvedValueOnce([{ code: 'AR', institutionId: 1 }]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([EMITTER, 42]);

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      expect(roleByUserRepo.getUserIdsByCenter).toHaveBeenCalledWith('AR');
      const [, type, , emitter] = lastEmitCall();
      expect(type).toBe(NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED);
      expect(emitter).toBe(EMITTER);
    });

    // Reviewer FAIL issue 3 (attempt 2) — the Center-code fallback (`acronym || code`). The
    // Leader note: the fixture's code ('AR-CODE-Z') deliberately differs from every acronym used
    // elsewhere in this describe block ('AR'), so an acronym/code mix-up in the implementation
    // could not pass this test by accident.
    it("falls back to the Center's code when the leading Center's institution has no acronym", async () => {
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockResolvedValueOnce([
        {
          center_id: 'AR-CODE-Z',
          is_leading_result: true,
          is_active: true,
          clarisa_center_object: {
            code: 'AR-CODE-Z',
            clarisa_institution: { name: 'Some Institution Without Acronym' },
          },
        },
        centerRow('CIP', 'CIP Name'),
      ]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([]);
      centerRepo.find.mockResolvedValueOnce([]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([21]);

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      expect(lastEmitCall()[5]).toBe(
        'reported by AR-CODE-Z has tagged the CIP Name. Click to see the result.',
      );
    });

    // Reviewer FAIL issue 3 (attempt 2) — the fully degraded lead-in when no leading Center row
    // resolves at all, plus issue 2's ids-only log assertion for that same warning.
    it('falls back to "a CGIAR Center" when there is no leading Center row, and logs only the result id', async () => {
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockResolvedValueOnce([
        centerRow('CIP', 'CIP Name'),
      ]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([]);
      centerRepo.find.mockResolvedValueOnce([]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([21]);
      const warnSpy = jest.spyOn((service as any).logger, 'warn');

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      expect(lastEmitCall()[5]).toBe(
        'reported by a CGIAR Center has tagged the CIP Name. Click to see the result.',
      );
      expect(warnSpy).toHaveBeenCalledWith(
        `No reporting Center resolved for bilateral result ${RESULT_ID} — using the degraded lead-in`,
      );
    });

    it('notifies three hand-tagged Centers, one call per Center naming that Center, and never the reporting Center', async () => {
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockResolvedValueOnce([
        leadingCenterRow('AR'),
        centerRow('CIP', 'CIP Name'),
        centerRow('IITA', 'IITA Name'),
        centerRow('ICRISAT', 'ICRISAT Name'),
      ]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([]);
      centerRepo.find.mockResolvedValueOnce([]);
      roleByUserRepo.getUserIdsByCenter
        .mockResolvedValueOnce([1])
        .mockResolvedValueOnce([2])
        .mockResolvedValueOnce([3]);

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      expect(notificationService.emitResultNotification).toHaveBeenCalledTimes(
        3,
      );
      expect(roleByUserRepo.getUserIdsByCenter).not.toHaveBeenCalledWith('AR');
      const labels = notificationService.emitResultNotification.mock.calls.map(
        (call) => call[5],
      );
      expect(labels[0]).toContain('CIP Name');
      expect(labels[1]).toContain('IITA Name');
      expect(labels[2]).toContain('ICRISAT Name');
    });

    it('sends one notification with the project text when a Center is both derived and a project owner (AC37)', async () => {
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockResolvedValueOnce([
        leadingCenterRow('AR'),
        centerRow('CIP', 'CIP Name'),
      ]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([
        {
          project_id: 200,
          is_lead: false,
          obj_clarisa_project: {
            id: 200,
            shortName: 'P-CIP',
            organizationCode: 67,
          },
        },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        {
          code: 'CIP',
          institutionId: 67,
          clarisa_institution: { acronym: 'CIP' },
        },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValue([21]);

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      expect(notificationService.emitResultNotification).toHaveBeenCalledTimes(
        1,
      );
      expect(lastEmitCall()[1]).toBe(
        NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED,
      );
      // BPT-R-1: the Center-reported sentence, not the old composed lead-in form.
      expect(lastEmitCall()[5]).toContain('P-CIP from your center (CIP)');
    });

    it('does not re-notify a user already told about this result (AC32)', async () => {
      notificationRepo.find.mockResolvedValueOnce([
        {
          target_user: 21,
          obj_notification_type: {
            type: NotificationTypeEnum.RESULT_CENTER_TAGGED,
          },
        },
      ]);
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockResolvedValueOnce([
        leadingCenterRow('AR'),
        centerRow('CIP', 'CIP Name'),
      ]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([]);
      centerRepo.find.mockResolvedValueOnce([]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([21]);

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      expect(notificationService.emitResultNotification).not.toHaveBeenCalled();
    });

    it('does notify a Center newly added before re-submission, while an already-notified Center stays silent (AC32)', async () => {
      notificationRepo.find.mockResolvedValueOnce([
        {
          target_user: 21,
          obj_notification_type: {
            type: NotificationTypeEnum.RESULT_CENTER_TAGGED,
          },
        },
      ]);
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockResolvedValueOnce([
        leadingCenterRow('AR'),
        centerRow('CIP', 'CIP Name'),
        centerRow('IITA', 'IITA Name'),
      ]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([]);
      centerRepo.find.mockResolvedValueOnce([]);
      roleByUserRepo.getUserIdsByCenter
        .mockResolvedValueOnce([21])
        .mockResolvedValueOnce([99]);

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      expect(notificationService.emitResultNotification).toHaveBeenCalledTimes(
        1,
      );
      expect(lastEmitCall()[2]).toEqual([99]);
      expect(lastEmitCall()[5]).toContain('IITA Name');
    });

    it('skips a Center with zero Center Users without throwing, and still notifies the others (AC31)', async () => {
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockResolvedValueOnce([
        leadingCenterRow('AR'),
        centerRow('CIP', 'CIP Name'),
        centerRow('IITA', 'IITA Name'),
      ]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([]);
      centerRepo.find.mockResolvedValueOnce([]);
      roleByUserRepo.getUserIdsByCenter
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([5]);

      await expect(
        service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER),
      ).resolves.toBeUndefined();

      expect(notificationService.emitResultNotification).toHaveBeenCalledTimes(
        1,
      );
      expect(lastEmitCall()[5]).toContain('IITA Name');
    });

    it('skips a project whose owner cannot be resolved and still notifies the remaining targets (AC38)', async () => {
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsByProjectsRepo.find.mockResolvedValueOnce([
        {
          project_id: 300,
          is_lead: false,
          obj_clarisa_project: {
            id: 300,
            shortName: 'Unresolvable',
            organizationCode: null,
            sourceCenterAcronym: null,
          },
        },
      ]);
      resultsCenterRepo.find.mockResolvedValueOnce([
        leadingCenterRow('AR'),
        centerRow('IITA', 'IITA Name'),
      ]);
      centerRepo.find.mockResolvedValueOnce([]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([5]);
      const warnSpy = jest.spyOn((service as any).logger, 'warn');

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      expect(notificationService.emitResultNotification).toHaveBeenCalledTimes(
        1,
      );
      expect(lastEmitCall()[1]).toBe(NotificationTypeEnum.RESULT_CENTER_TAGGED);
      expect(lastEmitCall()[5]).toContain('IITA Name');
      // BCT-NFR-6: ids only — the result id and the project id, never the label or a user id
      // from the fixture (e.g. 'IITA', 'IITA Name', the recipient id 5).
      expect(warnSpy).toHaveBeenCalledWith(
        `No owning centre resolved for bilateral project 300 on result ${RESULT_ID} — skipping its tagged-project notification`,
      );
      const [loggedMessage] = warnSpy.mock.calls[0];
      expect(loggedMessage).not.toContain('IITA');
      expect(loggedMessage).not.toContain('5');
    });

    it('swallows a thrown repository error rather than letting it escape (BCT-NFR-1), logging only the result id', async () => {
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockRejectedValueOnce(new Error('boom'));
      const warnSpy = jest.spyOn((service as any).logger, 'warn');

      await expect(
        service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER),
      ).resolves.toBeUndefined();

      expect(notificationService.emitResultNotification).not.toHaveBeenCalled();
      // BCT-NFR-6: the catch-all log carries the result id and the (generic, non-PII) error
      // message only — nothing from any fixture's users or labels, because none were reached.
      expect(warnSpy).toHaveBeenCalledWith(
        `Failed to emit bilateral tagging notifications for result ${RESULT_ID}: boom`,
      );
    });

    // BCT-NFR-2: no dependency on user_notification_settings exists on the constructor at all
    // (see the `service = new ResultTaggedNotificationService(...)` call above) — every other
    // test in this describe block would already fail if the method tried to read one, since it
    // is not among the injected repositories.
    it('completes using only the repositories the constructor declares (no notification-settings read, BCT-NFR-2)', async () => {
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockResolvedValueOnce([leadingCenterRow('AR')]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([]);

      await expect(
        service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER),
      ).resolves.toBeUndefined();
    });
  });

  // BPT-T-1 — BPT-R-1: Center-reported text at emit time. New self-describing sentence stored on
  // project targets only; Center targets and every other BCT behaviour stay byte-identical.
  describe('notifyBilateralContributorsOnSubmission — Center-reported project text (BPT-R-1)', () => {
    const pendingReviewBilateralResult = {
      id: RESULT_ID,
      status_id: 5,
      source: SourceEnum.Bilateral,
      obj_result_by_initiatives: [],
    };

    const leadingCenterRow = (acronym: string | undefined = 'AR') => ({
      center_id: 'AR',
      is_leading_result: true,
      is_active: true,
      clarisa_center_object: {
        code: 'AR',
        clarisa_institution: acronym
          ? { acronym, name: 'Africa Rice Center Full Name' }
          : undefined,
      },
    });

    const centerRow = (code: string, name: string) => ({
      center_id: code,
      is_leading_result: false,
      is_active: true,
      clarisa_center_object: {
        code,
        clarisa_institution: { name },
      },
    });

    // Scenario: Acronyms resolve (requirements.md BPT-R-1) — exact text, no leftovers from the
    // old composed sentence, no empty `()`.
    it('stores the exact Center-reported sentence for a project target when acronyms resolve', async () => {
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockResolvedValueOnce([
        leadingCenterRow('ICRISAT'),
      ]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([
        {
          project_id: 300,
          is_lead: false,
          obj_clarisa_project: {
            id: 300,
            shortName: 'B-A1187',
            organizationCode: 67,
          },
        },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        {
          code: 'ABC-CENTER',
          institutionId: 67,
          clarisa_institution: { acronym: 'ABC' },
        },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([21]);

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      const text = lastEmitCall()[5] as string;
      expect(text).toBe(
        'ICRISAT has tagged the bilateral project B-A1187 from your center (ABC)',
      );
      expect(text).not.toContain('reported by');
      expect(text).not.toContain('of your center');
      expect(text).not.toContain('Click to see the result.');
      expect(text).not.toContain('()');
    });

    // Scenario: Fallbacks — owner acronym null or empty falls to the owner Center's own code.
    it.each([
      ['a null owner acronym', { acronym: null, name: 'No Acronym' }],
      ['an empty owner acronym', { acronym: '', name: 'Empty' }],
    ])(
      'falls back to the owner Center code when there is %s',
      async (_label, institution) => {
        resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
        resultsCenterRepo.find.mockResolvedValueOnce([
          leadingCenterRow('ICRISAT'),
        ]);
        resultsByProjectsRepo.find.mockResolvedValueOnce([
          {
            project_id: 301,
            is_lead: false,
            obj_clarisa_project: {
              id: 301,
              shortName: 'B-A1187',
              organizationCode: 67,
            },
          },
        ]);
        centerRepo.find.mockResolvedValueOnce([
          {
            code: 'ABC-CODE',
            institutionId: 67,
            clarisa_institution: institution,
          },
        ]);
        roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([21]);

        await service.notifyBilateralContributorsOnSubmission(
          RESULT_ID,
          EMITTER,
        );

        const text = lastEmitCall()[5] as string;
        expect(text).toBe(
          'ICRISAT has tagged the bilateral project B-A1187 from your center (ABC-CODE)',
        );
        expect(text).not.toContain('()');
      },
    );

    // Scenario: Fallbacks — reporter acronym empty falls to the leading Center's code.
    it('falls back to the leading Center code when its institution acronym is empty', async () => {
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockResolvedValueOnce([
        {
          center_id: 'AR-CODE',
          is_leading_result: true,
          is_active: true,
          clarisa_center_object: {
            code: 'AR-CODE',
            clarisa_institution: { acronym: '', name: 'Africa Rice' },
          },
        },
      ]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([
        {
          project_id: 302,
          is_lead: false,
          obj_clarisa_project: {
            id: 302,
            shortName: 'B-A1187',
            organizationCode: 67,
          },
        },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        {
          code: 'ABC-CENTER',
          institutionId: 67,
          clarisa_institution: { acronym: 'ABC' },
        },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([21]);

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      const text = lastEmitCall()[5] as string;
      expect(text).toBe(
        'AR-CODE has tagged the bilateral project B-A1187 from your center (ABC)',
      );
    });

    // Scenario: Fallbacks — no leading Center resolves at all: reporter is `A CGIAR Center`, and
    // the existing degraded-lead-in warning is still logged (unchanged by this task).
    it('falls back to "A CGIAR Center" when no leading Center row resolves, still logging the warning', async () => {
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockResolvedValueOnce([
        centerRow('CIP', 'CIP Name'),
      ]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([
        {
          project_id: 303,
          is_lead: false,
          obj_clarisa_project: {
            id: 303,
            shortName: 'B-A1187',
            organizationCode: 67,
          },
        },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        {
          code: 'ABC-CENTER',
          institutionId: 67,
          clarisa_institution: { acronym: 'ABC' },
        },
      ]);
      // Two recipients so both the project target (CIP is the reporting-ineligible lead fallback
      // path) and the Center target (CIP itself) get distinct user ids.
      roleByUserRepo.getUserIdsByCenter
        .mockResolvedValueOnce([21])
        .mockResolvedValueOnce([22]);
      const warnSpy = jest.spyOn((service as any).logger, 'warn');

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      const projectText =
        notificationService.emitResultNotification.mock.calls.find(
          (call) =>
            call[1] === NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED,
        )?.[5];
      expect(projectText).toBe(
        'A CGIAR Center has tagged the bilateral project B-A1187 from your center (ABC)',
      );
      expect(warnSpy).toHaveBeenCalledWith(
        `No reporting Center resolved for bilateral result ${RESULT_ID} — using the degraded lead-in`,
      );
    });

    // Scenario: Center targets and BCT behavior unchanged — the Center-tagged row for a non-lead
    // contributing Center on the SAME submission is byte-identical to today's composed sentence.
    it('leaves the Center-tagged row text byte-identical to today while the project row gets the new sentence', async () => {
      resultRepo.findOne.mockResolvedValue(pendingReviewBilateralResult);
      resultsCenterRepo.find.mockResolvedValueOnce([
        leadingCenterRow('ICRISAT'),
        centerRow('CIP', 'CIP Name'),
      ]);
      resultsByProjectsRepo.find.mockResolvedValueOnce([
        {
          project_id: 304,
          is_lead: false,
          obj_clarisa_project: {
            id: 304,
            shortName: 'B-A1187',
            organizationCode: 67,
          },
        },
      ]);
      centerRepo.find.mockResolvedValueOnce([
        {
          code: 'ABC-CENTER',
          institutionId: 67,
          clarisa_institution: { acronym: 'ABC' },
        },
      ]);
      roleByUserRepo.getUserIdsByCenter
        .mockResolvedValueOnce([21])
        .mockResolvedValueOnce([22]);

      await service.notifyBilateralContributorsOnSubmission(RESULT_ID, EMITTER);

      const calls = notificationService.emitResultNotification.mock.calls;
      const projectCall = calls.find(
        (call) =>
          call[1] === NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED,
      );
      const centerCall = calls.find(
        (call) => call[1] === NotificationTypeEnum.RESULT_CENTER_TAGGED,
      );
      expect(projectCall?.[5]).toBe(
        'ICRISAT has tagged the bilateral project B-A1187 from your center (ABC)',
      );
      expect(centerCall?.[5]).toBe(
        'reported by ICRISAT has tagged the CIP Name. Click to see the result.',
      );
    });
  });

  // STN-T-1 — dedup visibility (STN-R-8, AC-13), seam level. This case pins only that the
  // already-notified lookup carries the visibility predicate on BOTH link columns; TypeORM is
  // mocked, so it proves wiring, not that SQL hides rows.
  describe('STN — tagged notification visibility', () => {
    it('getAlreadyNotifiedUserIds filters through both link columns with Raw operators (STN-R-8)', async () => {
      await (service as any).getAlreadyNotifiedUserIds(RESULT_ID);

      // Presence: the lookup ran (passes on today's code).
      expect(notificationRepo.find).toHaveBeenCalledTimes(1);

      const where = notificationRepo.find.mock.calls[0][0].where;
      expect(where).toHaveProperty('results_center_id');
      expect(where).toHaveProperty('result_by_project_id');
      expect((where.results_center_id as FindOperator<unknown>).type).toBe(
        'raw',
      );
      expect((where.result_by_project_id as FindOperator<unknown>).type).toBe(
        'raw',
      );
    });

    // --- STN-T-2: emit-time binding (STN-R-5, AC-7) and dedup behaviour (STN-R-8, AC-13/14) ---

    const centerTaggedCall = () =>
      notificationService.emitResultNotification.mock.calls.find(
        (call) => call[1] === NotificationTypeEnum.RESULT_CENTER_TAGGED,
      );
    const projectTaggedCall = () =>
      notificationService.emitResultNotification.mock.calls.find(
        (call) =>
          call[1] === NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED,
      );

    const arrangeDirectProject = () => {
      projectRepo.find.mockResolvedValue([
        { id: 1962, shortName: 'P-1568-WBS0', organizationCode: 67 },
      ]);
      centerRepo.find.mockResolvedValue([
        { code: 'CENTER-06', institutionId: 67 },
      ]);
      roleByUserRepo.getUserIdsByCenter.mockResolvedValue([21]);
    };

    describe('emit-time binding (STN-R-5, AC-7)', () => {
      // AC-7, emitters: partners save / IPSR contributors save / framework (all via notifyTaggedCenters).
      it('binds a direct Center tag to its active results_center link', async () => {
        centerRepo.find.mockResolvedValueOnce([{ code: 'C1' }]);
        roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([11]);
        resultsCenterRepo.find.mockResolvedValueOnce([{ id: 501 }]);

        await service.notifyTaggedCenters(RESULT_ID, EMITTER, ['C1']);

        expect(centerTaggedCall()?.[7]).toEqual({ resultsCenterId: 501 });
        // The lookup is by (result, center code) among ACTIVE rows.
        expect(resultsCenterRepo.find.mock.calls[0][0].where).toEqual({
          result_id: RESULT_ID,
          center_id: 'C1',
          is_active: true,
        });
      });

      // AC-7, emitters: partners save / framework for bilateral projects (notifyTaggedBilateralProjects).
      it('binds a direct project tag to its active results_by_projects link', async () => {
        arrangeDirectProject();
        resultsByProjectsRepo.find.mockResolvedValueOnce([{ id: 601 }]);

        await service.notifyTaggedBilateralProjects(RESULT_ID, EMITTER, [1962]);

        expect(projectTaggedCall()?.[7]).toEqual({ resultByProjectId: 601 });
        expect(resultsByProjectsRepo.find.mock.calls[0][0].where).toEqual({
          result_id: RESULT_ID,
          project_id: 1962,
          is_active: true,
        });
      });

      const arrangeBct = () => {
        resultRepo.findOne.mockResolvedValue({
          id: RESULT_ID,
          status_id: 5,
          source: SourceEnum.Bilateral,
          obj_result_by_initiatives: [],
        });
        resultsCenterRepo.find.mockResolvedValueOnce([
          {
            id: 500,
            center_id: 'LEAD',
            is_leading_result: true,
            is_active: true,
            clarisa_center_object: {
              code: 'LEAD',
              clarisa_institution: { acronym: 'LD' },
            },
          },
          {
            id: 503,
            center_id: 'CIP',
            is_leading_result: false,
            is_active: true,
            clarisa_center_object: {
              code: 'CIP',
              clarisa_institution: { name: 'CIP Name' },
            },
          },
        ]);
        resultsByProjectsRepo.find.mockResolvedValueOnce([
          {
            id: 603,
            project_id: 304,
            is_lead: false,
            obj_clarisa_project: {
              id: 304,
              shortName: 'B-A1187',
              organizationCode: 67,
            },
          },
        ]);
        centerRepo.find.mockResolvedValue([
          {
            code: 'ABC-CENTER',
            institutionId: 67,
            clarisa_institution: { acronym: 'ABC' },
          },
        ]);
        roleByUserRepo.getUserIdsByCenter
          .mockResolvedValueOnce([21])
          .mockResolvedValueOnce([22]);
      };

      // AC-7, emitter: the Pending Review announcement (BCT) — the project target uses the ids it loaded.
      it('BCT binds a project target to the results_by_projects row it loaded', async () => {
        arrangeBct();

        await service.notifyBilateralContributorsOnSubmission(
          RESULT_ID,
          EMITTER,
        );

        expect(projectTaggedCall()?.[7]).toEqual({ resultByProjectId: 603 });
      });

      it('BCT binds a Center target to the results_center row it loaded', async () => {
        arrangeBct();

        await service.notifyBilateralContributorsOnSubmission(
          RESULT_ID,
          EMITTER,
        );

        expect(centerTaggedCall()?.[7]).toEqual({ resultsCenterId: 503 });
        // BCT already holds the ids, so it must not look the links up again.
        expect(resultsCenterRepo.find).toHaveBeenCalledTimes(1);
        expect(resultsByProjectsRepo.find).toHaveBeenCalledTimes(1);
      });

      it('binds the lowest id and logs a count when several active links match (STN-P-5)', async () => {
        centerRepo.find.mockResolvedValueOnce([{ code: 'C1' }]);
        roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([11]);
        // Not in id order, so "first row" and "lowest id" differ.
        resultsCenterRepo.find.mockResolvedValueOnce([{ id: 9 }, { id: 4 }]);
        const warnSpy = jest.spyOn((service as any).logger, 'warn');

        await service.notifyTaggedCenters(RESULT_ID, EMITTER, ['C1']);

        expect(centerTaggedCall()?.[7]).toEqual({ resultsCenterId: 4 });
        expect(warnSpy).toHaveBeenCalledWith(
          `2 active results_center links match a tagged notification on result ${RESULT_ID} — binding the lowest id`,
        );
      });

      it('leaves the row unbound and logs when no active link matches (JD-5)', async () => {
        arrangeDirectProject();
        resultsByProjectsRepo.find.mockResolvedValueOnce([]);
        const warnSpy = jest.spyOn((service as any).logger, 'warn');

        await service.notifyTaggedBilateralProjects(RESULT_ID, EMITTER, [1962]);

        expect(projectTaggedCall()?.[7]).toEqual({ resultByProjectId: null });
        expect(warnSpy).toHaveBeenCalledWith(
          `No active results_by_projects link found for a tagged notification on result ${RESULT_ID} — leaving it unbound`,
        );
      });
    });

    describe('dedup reads through the visibility predicate (STN-R-8, AC-13, AC-14)', () => {
      type StoredRow = {
        target_user: number;
        type: NotificationTypeEnum;
        result_by_project_id?: number | null;
        results_center_id?: number | null;
      };

      /**
       * A `find` mock that HONOURS the predicate keys (the cases near :400/425/465/485 ignore
       * `where`, so they cannot show hidden-row behaviour). When the `where` carries a Raw key for a
       * link column, it first checks the Raw SQL really tests existence and activity of the right
       * link table, then applies those semantics: a bound row is returned only while its link is
       * present and active in `links`. Without the key, every row is returned.
       */
      const honouringFind = (
        rows: StoredRow[],
        links: {
          centers?: Record<number, boolean>;
          projects?: Record<number, boolean>;
        },
      ) =>
        jest.fn().mockImplementation(async ({ where }) => {
          const rawKey = (op: unknown, column: string, table: string) => {
            if (!(op instanceof FindOperator) || op.type !== 'raw') return null;
            const sql = op.getSql(column);
            expect(sql).toContain(`FROM ${table} `);
            expect(sql).toContain('is_active = 1');
            expect(sql).toContain('IS NULL');
            return op;
          };
          const centerKey = rawKey(
            where.results_center_id,
            'n.results_center_id',
            'results_center',
          );
          const projectKey = rawKey(
            where.result_by_project_id,
            'n.result_by_project_id',
            'results_by_projects',
          );
          return rows
            .filter((row) => {
              const centerOk =
                !centerKey ||
                row.results_center_id == null ||
                links.centers?.[row.results_center_id] === true;
              const projectOk =
                !projectKey ||
                row.result_by_project_id == null ||
                links.projects?.[row.result_by_project_id] === true;
              return centerOk && projectOk;
            })
            .map((row) => ({
              target_user: row.target_user,
              obj_notification_type: { type: row.type },
            }));
        });

      const p1Row: StoredRow = {
        target_user: 21,
        type: NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED,
        result_by_project_id: 601,
      };

      // AC-13: the 31436 case. U holds a hidden row naming P1 (inactive); P2 is newly tagged.
      it('a hidden row naming an inactive link does not block a newly tagged project (AC-13)', async () => {
        arrangeDirectProject();
        notificationRepo.find = honouringFind([p1Row], {
          projects: { 601: false },
        });
        resultsByProjectsRepo.find.mockResolvedValueOnce([{ id: 602 }]);

        await service.notifyTaggedBilateralProjects(RESULT_ID, EMITTER, [1962]);

        expect(projectTaggedCall()?.[2]).toEqual([21]);
        expect(projectTaggedCall()?.[7]).toEqual({ resultByProjectId: 602 });
      });

      // AC-13, second half: with a visible row instead, nothing new is created.
      it('a visible row still blocks a new tag (AC-13)', async () => {
        arrangeDirectProject();
        notificationRepo.find = honouringFind([p1Row], {
          projects: { 601: true },
        });
        resultsByProjectsRepo.find.mockResolvedValueOnce([{ id: 602 }]);

        await service.notifyTaggedBilateralProjects(RESULT_ID, EMITTER, [1962]);

        expect(
          notificationService.emitResultNotification,
        ).not.toHaveBeenCalled();
      });

      // An unbound (legacy) row is visible, so it blocks exactly as today.
      it('an unbound row still blocks (STN-R-8)', async () => {
        arrangeDirectProject();
        notificationRepo.find = honouringFind(
          [{ ...p1Row, result_by_project_id: null }],
          {},
        );

        await service.notifyTaggedBilateralProjects(RESULT_ID, EMITTER, [1962]);

        expect(
          notificationService.emitResultNotification,
        ).not.toHaveBeenCalled();
      });

      // A hidden Center row does not block a new Center tag either.
      it('a hidden Center row does not block a newly tagged Center (AC-13)', async () => {
        centerRepo.find.mockResolvedValueOnce([{ code: 'C2' }]);
        roleByUserRepo.getUserIdsByCenter.mockResolvedValueOnce([11]);
        notificationRepo.find = honouringFind(
          [
            {
              target_user: 11,
              type: NotificationTypeEnum.RESULT_CENTER_TAGGED,
              results_center_id: 501,
            },
          ],
          { centers: { 501: false } },
        );
        resultsCenterRepo.find.mockResolvedValueOnce([{ id: 502 }]);

        await service.notifyTaggedCenters(RESULT_ID, EMITTER, ['C2']);

        expect(centerTaggedCall()?.[2]).toEqual([11]);
        expect(centerTaggedCall()?.[7]).toEqual({ resultsCenterId: 502 });
      });

      // AC-14 / STN-R-3: P1's link is active again, so its old row is visible again and blocks the
      // re-tag of the same link: no second row naming P1.
      it('re-activating the same link creates no new row (AC-14, STN-R-3)', async () => {
        arrangeDirectProject();
        resultsByProjectsRepo.find.mockResolvedValue([{ id: 601 }]);

        // While P1 is inactive its row is hidden ...
        notificationRepo.find = honouringFind([p1Row], {
          projects: { 601: false },
        });
        const hidden = await (service as any).getAlreadyNotifiedUserIds(
          RESULT_ID,
        );
        expect(
          hidden.get(NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED).size,
        ).toBe(0);

        // ... and once it is active again the same row is back, so re-tagging P1 emits nothing.
        notificationRepo.find = honouringFind([p1Row], {
          projects: { 601: true },
        });
        await service.notifyTaggedBilateralProjects(RESULT_ID, EMITTER, [1962]);

        expect(
          notificationService.emitResultNotification,
        ).not.toHaveBeenCalled();
      });
    });
  });
});
