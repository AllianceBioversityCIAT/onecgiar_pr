// @akili-spec quality-assurance/ppu-admin-unsubmit-in-qa
import { HttpStatus } from '@nestjs/common';
import { QaIntakeRepository } from './qa-intake.repository';
import { QaIntakeService } from './qa-intake.service';
import { ResultRepository } from '../results/result.repository';
import { SubmissionsService } from '../results/submissions/submissions.service';

/**
 * PAU-R-3 "Resubmit and final release", end to end on one result row, both unsubmit/submit paths:
 * R In QA (status 3, in_qa 1) -> global admin (PPU) unsubmits -> PPU submits again -> QA releases
 * it `qaed` -> R ends Quality Assessed (status 2, in_qa 0). Plus the window (J-7): while the PPU
 * has it unsubmitted (status 1, in_qa 1) a `qaed` release is refused and the row does not move.
 *
 * The row lives in a fake database that applies the REAL statements: the unsubmit UPDATE
 * (`ResultRepository.unsubmitAsAdmin` / `unsubmitUnlessUnderQaReview`), the release's locked read
 * and CAS UPDATE (`QaIntakeRepository`), and the submit's `update(id, patch)`. Each SET / WHERE is
 * read from the statement, so a path that writes `in_qa`, or a release that loses its predicate,
 * changes the outcome here the way it would in MySQL.
 *
 * Expected values copied from requirements.md section 6 PAU-R-3 and section 7 PAU-NFR-2/4
 * (spec commit 819fe48ee).
 */
describe('PPU admin path: unsubmit, resubmit, then qaed release (PAU-R-3)', () => {
  const RESULT_ID = 8591;
  const RESULT_CODE = 8591;
  const PHASE_YEAR = 2025;
  const PPU = { id: 4242 } as any;
  const PLATFORM = { id: 9, acronym: 'QA' } as any;
  const PHASE_OPEN = 1;

  const GLOBAL_ADMIN_ROWS = [
    {
      user_active: 1,
      role: 1,
      rbu_active: 1,
      initiative_id: null,
      action_area_id: null,
      center_id: null,
    },
  ];

  type Row = { in_qa: number; status_id: number; is_active: number };

  const normalize = (sql: string) => sql.replace(/\s+/g, ' ').trim();

  function whereMatches(where: string, row: Row): boolean {
    const expr = where
      .replace(/(r\.)?id IN \([?, ]+\)/gi, 'true')
      .replace(/r\.id = \?/gi, 'true')
      .replace(/(r\.)?is_active/gi, String(row.is_active))
      .replace(/(r\.)?status_id/gi, String(row.status_id))
      .replace(/(r\.)?in_qa/gi, String(row.in_qa))
      .replace(/v\.status/gi, String(PHASE_OPEN))
      .replace(/ = /g, ' === ')
      .replace(/ and /gi, ' && ')
      .replace(/not /gi, '!');
    return Function(`return (${expr});`)() as boolean;
  }

  function applySet(set: string, row: Row) {
    for (const part of set.split(',')) {
      const m = /^\s*(?:r\.)?(\w+)\s*=\s*(\d+)\s*$/.exec(part);
      if (!m) throw new Error(`unexpected SET part: ${part}`);
      if (m[1] in row) (row as any)[m[1]] = Number(m[2]);
    }
  }

  function makeDb(row: Row) {
    const audit: any[][] = [];
    const query = jest.fn(async (sql: string, params?: any[]) => {
      const s = normalize(sql);
      if (/^SELECT .* FOR UPDATE$/i.test(s)) {
        return [
          {
            id: RESULT_ID,
            in_qa: row.in_qa,
            status_id: row.status_id,
            in_phase: 1,
          },
        ];
      }
      if (/^INSERT INTO `result_qa_intake_log`/i.test(s)) {
        audit.push(params ?? []);
        return { affectedRows: (params ?? []).length / 5 };
      }
      const m = /^UPDATE .*? SET (.+?) WHERE (.+)$/i.exec(s);
      if (!m) throw new Error(`unexpected statement: ${s}`);
      if (!whereMatches(m[2], row)) return { affectedRows: 0 };
      applySet(m[1], row);
      return { affectedRows: 1 };
    });
    return { query, audit };
  }

  /** SubmissionsService wired to the fake row; the user is an active global admin (DD-1 rows). */
  function makeSubmissions(row: Row, db: { query: jest.Mock }) {
    const service: any = Object.create(SubmissionsService.prototype);
    const resultRepository: any = Object.create(ResultRepository.prototype);
    resultRepository.getResultById = jest.fn(async () => ({
      id: RESULT_ID,
      result_type_id: 1,
    }));
    resultRepository.query = db.query;
    // submit's write: TypeORM `update(id, patch)`, applied to the row column by column.
    resultRepository.update = jest.fn(async (_id: number, patch: any) => {
      for (const [k, v] of Object.entries(patch)) {
        if (k in row) (row as any)[k] = Number(v);
      }
      return { affected: 1 };
    });
    resultRepository.getResultInnovationDevelopmentByResultId = jest.fn(
      async () => null,
    );
    service._resultRepository = resultRepository;
    service._roleByUserRepository = {
      validationRolePermissions: jest.fn(async () => true),
      query: jest.fn(async () => GLOBAL_ADMIN_ROWS),
    };
    service._submissionRepository = { save: jest.fn(async (s: any) => s) };
    service._generalInformationIpsrService = {
      findInnovationDetail: jest.fn(async () => ({
        response: { id: RESULT_ID },
      })),
    };
    service._resultInnovationPackageValidationService = {
      getGreenchecksByinnovationPackageSPV2: jest.fn(async () => ({
        response: { validResult: true },
      })),
    };
    service._handlersError = {
      returnErrorRes: jest.fn(({ error }) => ({
        message: error?.message,
        status: HttpStatus.INTERNAL_SERVER_ERROR,
      })),
    };
    service._logger = { warn: jest.fn(), error: jest.fn(), log: jest.fn() };
    return service;
  }

  /** QA's release transaction body, on the fake row (the classify read is not under test). */
  function releaseQaed(row: Row, db: { query: jest.Mock }) {
    const service: any = Object.create(QaIntakeService.prototype);
    service.qaIntakeRepository = new QaIntakeRepository();
    service.qaResultsRepository = {
      classify: jest.fn(async (ids: number[]) =>
        ids.map((id) => ({
          result_id: id,
          result_code: RESULT_CODE,
          reason: row.status_id === 3 ? null : 'not_submitted',
        })),
      ),
    };
    return service.applyRelease(
      [{ result_id: RESULT_ID, outcome: 'qaed' }],
      PHASE_YEAR,
      PLATFORM,
      db,
    );
  }

  describe.each([
    ['Reporting', 'unsubmitFunction', 'submitFunction'],
    ['IPSR', 'unsubmitFunctionIPSR', 'submitFunctionIPSR'],
  ])('%s path', (_label, unsubmitMethod, submitMethod) => {
    it('In QA -> admin unsubmit -> admin submit keeps in_qa = 1 -> qaed release ends status 2, in_qa 0', async () => {
      const row: Row = { in_qa: 1, status_id: 3, is_active: 1 };
      const db = makeDb(row);
      const submissions = makeSubmissions(row, db);

      const unsub = await submissions[unsubmitMethod](RESULT_ID, PPU, {
        comment: 'PPU changes requested by QA',
      });
      expect(unsub.status).toBe(HttpStatus.OK);
      expect(row).toEqual({ in_qa: 1, status_id: 1, is_active: 1 });

      const sub = await submissions[submitMethod](RESULT_ID, PPU, {
        comment: 'PPU changes applied',
      });
      expect(sub.status).toBe(HttpStatus.OK);
      // PAU-R-3: Submitted again and still In QA.
      expect(row).toEqual({ in_qa: 1, status_id: 3, is_active: 1 });

      // PAU-NFR-2: the submit write does not carry in_qa at all.
      expect(submissions._resultRepository.update).toHaveBeenCalledTimes(1);
      const [, patch] = submissions._resultRepository.update.mock.calls[0];
      expect(patch).toEqual({ status: 1, status_id: 3 });
      expect(patch).not.toHaveProperty('in_qa');

      // PAU-NFR-4: one submission row per action, the second records the PPU submitting.
      const saved = submissions._submissionRepository.save.mock.calls.map(
        (c: any[]) => c[0],
      );
      expect(saved).toHaveLength(2);
      expect(saved[0]).toMatchObject({
        user_id: PPU.id,
        status_id: 1,
        results_id: RESULT_ID,
        comment: 'PPU changes requested by QA',
      });
      expect(saved[1]).toMatchObject({
        user_id: PPU.id,
        status: true,
        status_id: 3,
        results_id: RESULT_ID,
        comment: 'PPU changes applied',
      });

      // QA's final release applies: Quality Assessed and out of QA.
      const released = await releaseQaed(row, db);
      expect(released.released).toEqual([
        { result_id: RESULT_ID, result_code: RESULT_CODE, outcome: 'qaed' },
      ]);
      expect(released.not_released).toEqual([]);
      expect(row).toEqual({ in_qa: 0, status_id: 2, is_active: 1 });
      expect(db.audit).toHaveLength(1);
    });
  });

  it('window (J-7): while the PPU has it unsubmitted, a qaed release is refused as not_submitted and the row is unchanged', async () => {
    const row: Row = { in_qa: 1, status_id: 3, is_active: 1 };
    const db = makeDb(row);
    const submissions = makeSubmissions(row, db);

    await submissions.unsubmitFunction(RESULT_ID, PPU, {
      comment: 'PPU changes requested by QA',
    });
    expect(row).toEqual({ in_qa: 1, status_id: 1, is_active: 1 });

    const released = await releaseQaed(row, db);
    expect(released.released).toEqual([]);
    expect(released.not_released).toEqual([
      {
        result_id: RESULT_ID,
        result_code: RESULT_CODE,
        reason: 'not_submitted',
      },
    ]);
    expect(row).toEqual({ in_qa: 1, status_id: 1, is_active: 1 });
    // No audit row for a refused release.
    expect(db.audit).toHaveLength(0);
  });

  it('the release CAS itself also refuses the unsubmitted row (0 rows matched)', async () => {
    const row: Row = { in_qa: 1, status_id: 1, is_active: 1 };
    const db = makeDb(row);
    expect(
      await new QaIntakeRepository().releaseQaed([RESULT_ID], db as any),
    ).toBe(0);
    expect(row).toEqual({ in_qa: 1, status_id: 1, is_active: 1 });
  });
});
