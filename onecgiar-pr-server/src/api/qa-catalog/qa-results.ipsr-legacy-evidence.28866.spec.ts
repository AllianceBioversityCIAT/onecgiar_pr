// @akili-spec bugfix/itsm-1833-qa-ipsr-legacy-evidence
// LEV-R-1 "Legacy only" and "Complementary elements, each matched to its own row" on rows that reproduce the SHAPE of
// PROD result 28866 (result_id 32222, version 9): core rbip 2448 + complementary rbip 2509..2517, no new rows.
// The real links are replaced by placeholders; the real-data evidence is in the spec's execution.md (LEV-T-3).
// Run through `QaResultsService.details()` with the real catalog and entity metadata over an in-memory database.
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { QaCatalogService, CODE_CATALOG } from './qa-catalog.service';
import { ClassifiedResult, QaResultsRepository } from './qa-results.repository';
import { QaResultsService } from './qa-results.service';
import { FixtureDb, fixtureRunner } from './values/fixtures';
import { entityTableKeys } from './values/table-metadata';

const CORE_READINESS = 'ipsr_step_3.core.readiness_evidences';
const CORE_USE = 'ipsr_step_3.core.use_evidences';
const COMPONENTS = 'ipsr_step_3.complementary_components';
const ELEMENTS = 'result_by_innovation_package';
const FIELD_KEYS = [CORE_READINESS, CORE_USE, COMPONENTS];

const RESULT_ID = 32222;
const RESULT_CODE = 28866;

const CORE_LINK =
  'https://example.sharepoint.com/:b:/g/personal/owner/core-evidence';
const CIMMYT_BLOG = 'https://example.org/blogs/complementary-evidence-blog';
const TBS_NEWS = 'https://example.org/news/complementary-evidence-news';

const TAGS_OFF = {
  gender_related: false,
  climate_related: false,
  nutrition_related: false,
  environmental_biodiversity_related: false,
  poverty_related: false,
  innovation_use_related: false,
};

/** The legacy item of the requirements glossary (details are empty for every row of 28866: description null). */
const legacyItem = (link: string) => ({
  evidence_source: 0,
  link,
  is_public_file: null,
  file_name: null,
  file_url: null,
  ...TAGS_OFF,
  description: null,
});

/** The 4 legacy columns of one row, as in PROD (details are empty). */
const row = (
  id: number,
  role: number,
  readiness: string,
  use: string,
): Record<string, unknown> => ({
  result_by_innovation_package_id: id,
  result_innovation_package_id: RESULT_ID,
  ipsr_role_id: role,
  is_active: 1,
  readinees_evidence_link: readiness,
  readiness_details_of_evidence: null,
  use_evidence_link: use,
  use_details_of_evidence: null,
});

const SHAPED_ROWS = (): Record<string, unknown>[] => [
  row(2448, 1, CORE_LINK, CORE_LINK),
  row(2509, 2, CIMMYT_BLOG, TBS_NEWS),
  row(2510, 2, CIMMYT_BLOG, CIMMYT_BLOG),
  row(2511, 2, CIMMYT_BLOG, CIMMYT_BLOG),
  row(2512, 2, CIMMYT_BLOG, CIMMYT_BLOG),
  row(2513, 2, CIMMYT_BLOG, CIMMYT_BLOG),
  row(2514, 2, CIMMYT_BLOG, CIMMYT_BLOG),
  row(2515, 2, CIMMYT_BLOG, CIMMYT_BLOG),
  row(2516, 2, CIMMYT_BLOG, CIMMYT_BLOG),
  row(2517, 2, CIMMYT_BLOG, CIMMYT_BLOG),
];

const dbOf = (rows: Record<string, unknown>[]): FixtureDb => ({
  result: [{ id: RESULT_ID, title: 'Result 28866' }],
  [ELEMENTS]: rows,
  result_ip_step_three_evidence: [],
  evidence: [],
});

const repository = () =>
  ({
    classify: jest.fn(
      async (ids: readonly number[]): Promise<ClassifiedResult[]> =>
        [...new Set(ids)].map((id) => ({
          result_id: id,
          result_code: RESULT_CODE,
          reason: null,
          result_type_key: 'innovation_package',
        })),
    ),
  }) as unknown as QaResultsRepository;

const detailsOf = async (rows: Record<string, unknown>[]) => {
  const service = new QaResultsService(
    new QaCatalogService(),
    repository(),
    {} as DataSource,
  );
  const res = await service.details(
    {
      phase_year: 2026,
      result_ids: [RESULT_ID],
      field_keys: FIELD_KEYS,
    } as never,
    {
      source: CODE_CATALOG,
      run: fixtureRunner(dbOf(rows)),
      keys: entityTableKeys(),
      env: {},
    },
  );
  return res.results.find((r) => r.result_id === RESULT_ID).values;
};

interface Component {
  readiness_evidences: unknown[];
  use_evidences: unknown[];
}

describe('QaResultsService.details: result 28866 on rows shaped like its PROD rows (ITSM-1833)', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  it('LEV-R-1 legacy only: the core readiness and use are the shared core link, one item each', async () => {
    const values = await detailsOf(SHAPED_ROWS());

    expect(values[CORE_READINESS]).toEqual([legacyItem(CORE_LINK)]);
    expect(values[CORE_USE]).toEqual([legacyItem(CORE_LINK)]);
  });

  it('LEV-R-1 complementary: elements 2509..2517 each carry the links of THEIR OWN row', async () => {
    const values = await detailsOf(SHAPED_ROWS());

    const components = values[COMPONENTS] as Component[];
    expect(components).toHaveLength(9);
    // the use link of 2509 (the news link) is the only one that differs from the rest: it must sit on the first element
    const expectedUse = [TBS_NEWS, ...Array(8).fill(CIMMYT_BLOG)];
    expect(components.map((c) => c.readiness_evidences)).toEqual(
      Array(9).fill([legacyItem(CIMMYT_BLOG)]),
    );
    expect(components.map((c) => c.use_evidences)).toEqual(
      expectedUse.map((link) => [legacyItem(link)]),
    );
  });
});
