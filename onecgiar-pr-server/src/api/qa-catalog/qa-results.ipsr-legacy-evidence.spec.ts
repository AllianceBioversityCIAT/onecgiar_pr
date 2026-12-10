// @akili-spec bugfix/itsm-1833-qa-ipsr-legacy-evidence
// LEV-R-1 / R-2 / R-3 end to end through `QaResultsService.details()` with the REAL catalog (`CODE_CATALOG`) and the real entity
// metadata, over an in-memory database: the runner evaluates the plan predicates, so a statement that is not narrowed shows in
// `run.calls`. The expected items are literals of the requirements glossary, never derived from the code under test.
import 'reflect-metadata';
import {
  HttpException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { QaCatalogService, CODE_CATALOG } from './qa-catalog.service';
import { ClassifiedResult, QaResultsRepository } from './qa-results.repository';
import { QaResultsService } from './qa-results.service';
import {
  DRIVER_LEAK,
  FixtureDb,
  failingOn,
  fixtureRunner,
} from './values/fixtures';
import { PlanQuery, PlanQueryRunner, Predicate } from './values/read-plan';
import { entityTableKeys } from './values/table-metadata';

const CORE_READINESS = 'ipsr_step_3.core.readiness_evidences';
const CORE_USE = 'ipsr_step_3.core.use_evidences';
const COMPONENTS = 'ipsr_step_3.complementary_components';
const ELEMENTS = 'result_by_innovation_package';
const FIELD_KEYS = ['general.title', CORE_READINESS, CORE_USE, COMPONENTS];

/** Synthetic ids: R1 is the package, R2 a result of another type in the same batch. */
const R1 = 5001;
const R2 = 5002;
const FIRST_OF_MANY = 6001;

const TAGS_OFF = {
  gender_related: false,
  climate_related: false,
  nutrition_related: false,
  environmental_biodiversity_related: false,
  poverty_related: false,
  innovation_use_related: false,
};

/** The legacy item of the requirements glossary, as a literal. */
const legacyItem = (link: string, description: string | null = null) => ({
  evidence_source: 0,
  link,
  is_public_file: null,
  file_name: null,
  file_url: null,
  ...TAGS_OFF,
  description,
});

/** An evidence item built from the new rows (an uploaded file's repository URL is stored in `evidence.link`). */
const newRowItem = (link: string, description: string) => ({
  evidence_source: 1,
  link,
  is_public_file: null,
  file_name: null,
  file_url: link,
  ...TAGS_OFF,
  description,
});

const evidence = (id: number, link: string, description: string) => ({
  id,
  evidence_type_id: 7,
  is_active: 1,
  is_sharepoint: 1,
  link,
  description,
  gender_related: 0,
  youth_related: 0,
  nutrition_related: 0,
  environmental_biodiversity_related: 0,
  poverty_related: 0,
  innovation_use_related: 0,
});

const element = (
  id: number,
  role: number,
  legacy: Record<string, string | null>,
  isActive = 1,
): Record<string, unknown> => ({
  result_by_innovation_package_id: id,
  result_innovation_package_id: R1,
  ipsr_role_id: role,
  is_active: isActive,
  readinees_evidence_link: null,
  readiness_details_of_evidence: null,
  use_evidence_link: null,
  use_details_of_evidence: null,
  ...legacy,
});

// rows are listed out of primary-key order on purpose (the runner orders them by `orderBy`, as the database does)
const DB: FixtureDb = {
  result: [
    { id: R1, title: 'A package' },
    { id: R2, title: 'A policy' },
  ],
  [ELEMENTS]: [
    // 2600: a second ACTIVE core row; the form loads one core row, the lowest PK (DD-6)
    element(2600, 1, {
      readinees_evidence_link: 'https://other/core-r',
      use_evidence_link: 'https://other/core',
    }),
    // 2513: legacy readiness only; its USE evidence is in the new rows (the reverse of 2510)
    element(2513, 2, {
      readinees_evidence_link: 'https://cimmyt.org/blogs/c',
      use_evidence_link: 'https://new/e2',
    }),
    // 2450: a synthetic core row (the core row of the 28866 case is rbip 2448 in PROD)
    element(2450, 1, {
      use_evidence_link: '  https://sp.example/owner/x  ',
      use_details_of_evidence: 'p. 4',
      readinees_evidence_link: 'https://sp.example/owner/r',
      readiness_details_of_evidence: '   ',
    }),
    // 2512: INACTIVE complementary element with a legacy link
    element(
      2512,
      2,
      { use_evidence_link: 'https://cimmyt.org/blogs/inactive-element' },
      0,
    ),
    // 2510: new rows for readiness (dual-written legacy copy), legacy only for use
    element(2510, 2, {
      readinees_evidence_link: 'https://new/e1',
      use_evidence_link: 'https://cimmyt.org/blogs/b-use',
    }),
    // 2509: legacy links for both levels, no new rows
    element(2509, 2, {
      readinees_evidence_link: 'https://cimmyt.org/blogs/a',
      use_evidence_link: 'https://cimmyt.org/blogs/a-use',
    }),
    // 2511: nothing in the legacy columns (NULL / whitespace), no new rows
    element(2511, 2, {
      readinees_evidence_link: null,
      use_evidence_link: '   ',
    }),
  ],
  result_ip_step_three_evidence: [
    {
      id: 1,
      evidence_id: 9001,
      result_by_innovation_package_id: 2510,
      ipsr_evidence_level: 'readiness',
      is_active: 1,
    },
    {
      id: 2,
      evidence_id: 9002,
      result_by_innovation_package_id: 2513,
      ipsr_evidence_level: 'use',
      is_active: 1,
    },
  ],
  evidence: [
    evidence(9001, 'https://new/e1', 'new e1 details'),
    evidence(9002, 'https://new/e2', 'new e2 details'),
  ],
};

const fakeRepository = () =>
  ({
    classify: jest.fn(
      async (ids: readonly number[]): Promise<ClassifiedResult[]> =>
        [...new Set(ids)].map((id) => ({
          result_id: id,
          result_code: 9000 + id,
          reason: null,
          result_type_key: id === R2 ? 'policy_change' : 'innovation_package',
        })),
    ),
  }) as unknown as QaResultsRepository;

/** The ONE statement this fix adds: the active core and complementary rows of the batch (role filter is an `in`). */
const isLegacyStatement = (query: PlanQuery) =>
  query.table === ELEMENTS &&
  query.where.some((p) => p.op === 'in' && p.column === 'ipsr_role_id');

const build = (
  db: FixtureDb = DB,
  wrap?: (run: PlanQueryRunner) => PlanQueryRunner,
) => {
  const recording = fixtureRunner(db);
  const run = wrap ? wrap(recording) : recording;
  const service = new QaResultsService(
    new QaCatalogService(),
    fakeRepository(),
    {} as DataSource,
  );
  const details = (body: Record<string, unknown> = {}) =>
    service.details(
      {
        phase_year: 2026,
        result_ids: [R1, R2],
        field_keys: FIELD_KEYS,
        ...body,
      } as never,
      { source: CODE_CATALOG, run, keys: entityTableKeys(), env: {} },
    );
  return { recording, details };
};

const legacyStatements = (calls: PlanQuery[]) =>
  calls.filter(isLegacyStatement);

const predicate = (query: PlanQuery, column: string): Predicate =>
  query.where.find((p) => 'column' in p && p.column === column);

interface Component {
  readiness_evidences: unknown[];
  use_evidences: unknown[];
}
const valuesOf = (
  res: Awaited<ReturnType<ReturnType<typeof build>['details']>>,
  id: number,
) => res.results.find((r) => r.result_id === id).values;

describe('QaResultsService.details: IPSR step 3 legacy evidence (ITSM-1833)', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  it('LEV-R-1 core: the form-shaped legacy item replaces the empty use and readiness lists (the 28866 case)', async () => {
    const res = await build().details();

    const r1 = valuesOf(res, R1);
    expect(r1[CORE_USE]).toEqual([
      legacyItem('https://sp.example/owner/x', 'p. 4'),
    ]);
    // whitespace-only details: description null
    expect(r1[CORE_READINESS]).toEqual([
      legacyItem('https://sp.example/owner/r', null),
    ]);
  });

  it('LEV-R-1 complementary: every element carries the legacy link of ITS OWN row, never the core or another element; the inactive element is absent', async () => {
    const res = await build().details();

    const components = valuesOf(res, R1)[COMPONENTS] as Component[];
    expect(components).toHaveLength(4); // 2512 is inactive: absent
    const [c2509, c2510, c2511, c2513] = components;
    expect(c2509.readiness_evidences).toEqual([
      legacyItem('https://cimmyt.org/blogs/a'),
    ]);
    expect(c2509.use_evidences).toEqual([
      legacyItem('https://cimmyt.org/blogs/a-use'),
    ]);
    expect(c2510.use_evidences).toEqual([
      legacyItem('https://cimmyt.org/blogs/b-use'),
    ]);
    // 2511: legacy columns NULL / whitespace and no new rows: neither source
    expect(c2511.readiness_evidences).toEqual([]);
    expect(c2511.use_evidences).toEqual([]);
    expect(c2513.readiness_evidences).toEqual([
      legacyItem('https://cimmyt.org/blogs/c'),
    ]);
    const exported = JSON.stringify(valuesOf(res, R1));
    expect(exported).not.toContain('inactive-element');
    expect(exported).not.toContain('https://other/core'); // the second core row is not the form's core row (DD-6)
  });

  it('LEV-R-1 complementary: a row that appears between the two reads (a lower PK the element list never saw) shifts no pairing', async () => {
    const late = element(2508, 2, {
      readinees_evidence_link: 'https://cimmyt.org/blogs/late',
      use_evidence_link: 'https://cimmyt.org/blogs/late-use',
    });
    const { details } = build(
      DB,
      (ok) => async (query) =>
        isLegacyStatement(query)
          ? [
              Object.fromEntries(query.select.map((c) => [c, late[c]])),
              ...(await ok(query)),
            ]
          : ok(query),
    );

    const res = await details();

    const [c2509, , , c2513] = valuesOf(res, R1)[COMPONENTS] as Component[];
    expect(c2509.readiness_evidences).toEqual([
      legacyItem('https://cimmyt.org/blogs/a'),
    ]);
    expect(c2513.readiness_evidences).toEqual([
      legacyItem('https://cimmyt.org/blogs/c'),
    ]);
    expect(JSON.stringify(valuesOf(res, R1))).not.toContain('/late');
  });

  it('LEV-R-2: a list with new rows is exactly what it was before this change (2510 readiness, 2513 use), not 2 items', async () => {
    const res = await build().details();

    const [, c2510, , c2513] = valuesOf(res, R1)[COMPONENTS] as Component[];
    expect(c2510.readiness_evidences).toEqual([
      newRowItem('https://new/e1', 'new e1 details'),
    ]);
    expect(c2513.use_evidences).toEqual([
      newRowItem('https://new/e2', 'new e2 details'),
    ]);
  });

  it('LEV-R-3: a legacy item has exactly the keys, in the order, of an item built from the new rows', async () => {
    const res = await build().details();

    const r1 = valuesOf(res, R1);
    const [, c2510] = r1[COMPONENTS] as Component[];
    expect(r1[CORE_USE]).toHaveLength(1);
    expect(Object.keys((r1[CORE_USE] as object[])[0])).toEqual(
      Object.keys(c2510.readiness_evidences[0] as object),
    );
  });

  it('LEV-R-3: a result that is not a package, in the same batch, keeps its values', async () => {
    const res = await build().details();

    expect(valuesOf(res, R2)).toEqual({ 'general.title': 'A policy' });
    expect(valuesOf(res, R1)['general.title']).toBe('A package');
  });

  it('LEV-R-3 labels: the only difference for the package is the evidence_sources pair 0 -> Link', async () => {
    const res = await build().details();

    // the new rows of the fixture are uploads (1 -> Upload file); the legacy item adds the pair 0 -> Link, nothing else
    expect(res.results.find((r) => r.result_id === R1).labels).toEqual({
      evidence_sources: { '0': 'Link', '1': 'Upload file' },
    });
    expect(res.results.find((r) => r.result_id === R2).labels).toEqual({});
  });

  describe('query shape (LEV-NFR-1)', () => {
    it('exactly one statement on the elements table for the batch: active rows, roles 1 and 2, the batch ids (the non-package id included)', async () => {
      const { recording, details } = build();
      await details();

      const found = legacyStatements(recording.calls);
      expect(found).toHaveLength(1);
      const [call] = found;
      expect(predicate(call, 'is_active')).toEqual({
        column: 'is_active',
        op: 'eq',
        value: 1,
      });
      expect(predicate(call, 'ipsr_role_id')).toEqual({
        column: 'ipsr_role_id',
        op: 'in',
        values: [1, 2],
      });
      expect(
        (
          predicate(call, 'result_innovation_package_id') as {
            values: number[];
          }
        ).values.sort(),
      ).toEqual([R1, R2]);
    });

    it('still one statement for 50 packages, and the same number of statements as for 1 package', async () => {
      const many = Array.from({ length: 50 }, (_, i) => FIRST_OF_MANY + i);
      const one = build();
      await one.details({ result_ids: [FIRST_OF_MANY] });
      const fifty = build();
      await fifty.details({ result_ids: many });

      expect(legacyStatements(one.recording.calls)).toHaveLength(1);
      expect(legacyStatements(fifty.recording.calls)).toHaveLength(1);
      expect(fifty.recording.calls).toHaveLength(one.recording.calls.length);
    });

    it('no extra statement when field_keys holds no step 3 evidence field', async () => {
      const titleOnly = build();
      await titleOnly.details({ field_keys: ['general.title'] });
      const level = build();
      await level.details({ field_keys: ['ipsr_step_3.core.use_level'] });

      expect(titleOnly.recording.calls.map((c) => c.table)).toEqual(['result']);
      expect(legacyStatements(titleOnly.recording.calls)).toHaveLength(0);
      expect(legacyStatements(level.recording.calls)).toHaveLength(0);
    });

    it('no statement at all on the elements table when the batch holds no package', async () => {
      const { recording, details } = build();
      await details({ result_ids: [R2] });

      expect(recording.calls.filter((c) => c.table === ELEMENTS)).toHaveLength(
        0,
      );
    });
  });

  describe('LEV-R-3: a failing read is the generic 500 and the log carries no SQL, id, value or URL', () => {
    const FORBIDDEN = new RegExp(
      `${ELEMENTS}|prdb_secret|toc_secret_db|doesn't exist|https?://|cimmyt|sp\\.example|\\b${R1}\\b`,
      'i',
    );

    const expectGeneric500 = async (call: Promise<unknown>) => {
      const logError = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation();
      const error = (await call.catch((e) => e)) as HttpException;
      expect(error).toBeInstanceOf(InternalServerErrorException);
      expect(error.message).toBe('The QA results could not be read');
      expect(JSON.stringify([error.message, error.getResponse()])).not.toMatch(
        FORBIDDEN,
      );
      return logError.mock.calls.map((c) => String(c[0])).join('\n');
    };

    it('the legacy statement itself fails: the log names the evidence field keys of that stage', async () => {
      const { details } = build(
        DB,
        (ok) => (query) =>
          isLegacyStatement(query)
            ? Promise.reject(new Error(DRIVER_LEAK))
            : ok(query),
      );

      const logged = await expectGeneric500(details());

      expect(logged).toMatch(
        / fields=ipsr_step_3\.core\.readiness_evidences,ipsr_step_3\.core\.use_evidences,ipsr_step_3\.complementary_components$/,
      );
      expect(logged).not.toMatch(FORBIDDEN);
    });

    it('every statement on the elements table fails (the earlier plans fail first): same generic 500, same clean log', async () => {
      const { details } = build(DB, () => failingOn(ELEMENTS, DB));

      const logged = await expectGeneric500(details());

      expect(logged).toMatch(/ fields=/);
      expect(logged).not.toMatch(FORBIDDEN);
    });
  });
});
