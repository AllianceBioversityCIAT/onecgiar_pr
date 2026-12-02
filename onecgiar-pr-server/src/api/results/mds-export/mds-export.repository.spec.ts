import { MdsExportRepository } from './mds-export.repository';
import { MDS_VALUE_KEYS } from './mds-export.types';
import { ResultTypeEnum } from '../../../shared/constants/result-type.enum';

type Fixture = Record<string, any[]>;

/**
 * The query runner is mocked: this spec proves the shaping, the aggregation and the query budget,
 * NOT that the SQL runs on real tables (that is CME-T-5). Each statement carries a leading
 * `mds-export:<tag>` comment, which is how the mock tells them apart.
 */
const makeRepo = (fixture: Fixture) => {
  const query = jest.fn(async (sql: string, _params?: any[]) => {
    const tag = /mds-export:(\w+)/.exec(sql)?.[1] ?? 'UNTAGGED';
    return fixture[tag] ?? [];
  });
  const repo = new MdsExportRepository({ query } as any);
  return { repo, query };
};

const tagsOf = (query: jest.Mock): string[] =>
  query.mock.calls.map(
    ([sql]) => /mds-export:(\w+)/.exec(sql as string)?.[1] ?? 'UNTAGGED',
  );

const identity = (
  id: number,
  typeId: number,
  extra: Record<string, any> = {},
) => ({
  result_id: String(id), // mysql2 returns bigint as a string
  result_code: 5000 + id,
  title: `Title ${id}`,
  result_type_id: typeId,
  result_type: 'Type',
  status: 'Editing',
  phase_name: 'Reporting 2025',
  version_id: 7,
  source: 'API',
  description: null,
  lead_contact_person: null,
  annual_update: null,
  geo_scope: null,
  ...extra,
});

describe('MdsExportRepository.getMdsRows', () => {
  it('returns an empty map and runs no query for an empty id list', async () => {
    const { repo, query } = makeRepo({});
    const rows = await repo.getMdsRows([]);
    expect(rows.size).toBe(0);
    expect(query).not.toHaveBeenCalled();
  });

  describe('falsifier: 2 results x 3 countries and 2 ToC mappings', () => {
    const fixture: Fixture = {
      identity: [
        identity(101, ResultTypeEnum.OTHER_OUTPUT),
        identity(102, ResultTypeEnum.OTHER_OUTPUT),
      ],
      // the SQL orders by name; the repository must join ALL of them, in the order received
      countries: [
        { result_id: '101', name: 'A' },
        { result_id: '101', name: 'B' },
        { result_id: '101', name: 'C' },
        { result_id: '102', name: 'D' },
        { result_id: '102', name: 'E' },
        { result_id: '102', name: 'F' },
      ],
      // two mappings of the owner initiative on result 101; the first has two indicators and the
      // second has none. One row per mapping x indicator x target, so mapping 1 repeats.
      toc: [
        {
          result_id: '101',
          result_toc_result_id: 11,
          planned_result: 1,
          level_name: 'Outcome',
          toc_result_name: 'ToC result one',
          result_toc_result_indicator_id: 21,
          indicator_description: 'Indicator one',
          indicators_targets: 31,
          contributing_indicator: 10,
        },
        {
          result_id: '101',
          result_toc_result_id: 11,
          planned_result: 1,
          level_name: 'Outcome',
          toc_result_name: 'ToC result one',
          result_toc_result_indicator_id: 22,
          indicator_description: 'Indicator two',
          indicators_targets: 32,
          contributing_indicator: 20,
        },
        {
          result_id: '101',
          result_toc_result_id: 12,
          planned_result: 1,
          level_name: 'Output',
          toc_result_name: 'ToC result two',
          result_toc_result_indicator_id: null,
          indicator_description: null,
          indicators_targets: null,
          contributing_indicator: null,
        },
      ],
    };

    it('joins every country with "; " and every ToC mapping in id order, one row per result', async () => {
      const { repo } = makeRepo(fixture);
      const rows = await repo.getMdsRows([101, 102]);

      expect(rows.size).toBe(2);
      expect(rows.get(101)!.values.countries).toBe('A; B; C');
      expect(rows.get(102)!.values.countries).toBe('D; E; F');

      const v = rows.get(101)!.values;
      expect(v.toc_planned).toBe('Yes');
      expect(v.toc_level).toBe('Outcome; Output');
      expect(v.toc_result).toBe('ToC result one; ToC result two');
      expect(v.toc_indicator).toBe('Indicator one; Indicator two');
      expect(v.toc_contribution).toBe('10; 20');

      // result 102 has no ToC rows at all: blank, never an invented value
      expect(rows.get(102)!.values.toc_result).toBeNull();
      expect(rows.get(102)!.values.toc_planned).toBeNull();
    });
  });

  describe('N-independence (NFR Performance)', () => {
    const ids = (n: number) => Array.from({ length: n }, (_, i) => 1000 + i);
    const fixtureFor = (list: number[]): Fixture => ({
      identity: list.map((id) =>
        identity(id, ResultTypeEnum.INNOVATION_DEVELOPMENT),
      ),
      countries: list.map((id) => ({ result_id: String(id), name: 'Kenya' })),
    });

    it('runs the same number of queries for 3 ids as for 30 ids', async () => {
      const small = makeRepo(fixtureFor(ids(3)));
      await small.repo.getMdsRows(ids(3));
      const large = makeRepo(fixtureFor(ids(30)));
      await large.repo.getMdsRows(ids(30));

      expect(small.query.mock.calls.length).toBe(large.query.mock.calls.length);
      expect(tagsOf(small.query)).toEqual(tagsOf(large.query));
    });

    it('stays within 11 always-on queries plus one per type group present (maximum 19)', async () => {
      const list = [1, 2, 3, 4, 5];
      const all = makeRepo({
        identity: [
          identity(1, ResultTypeEnum.KNOWLEDGE_PRODUCT),
          identity(2, ResultTypeEnum.INNOVATION_DEVELOPMENT),
          identity(3, ResultTypeEnum.INNOVATION_USE),
          identity(4, ResultTypeEnum.POLICY_CHANGE),
          identity(5, ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT),
        ],
      });
      await all.repo.getMdsRows(list);
      expect(all.query.mock.calls.length).toBe(19);

      const none = makeRepo({
        identity: [identity(1, ResultTypeEnum.OTHER_OUTPUT)],
      });
      await none.repo.getMdsRows([1]);
      expect(none.query.mock.calls.length).toBe(11);
    });

    it('runs a type query only when that type is present', async () => {
      const { repo, query } = makeRepo({
        identity: [identity(2, ResultTypeEnum.INNOVATION_DEVELOPMENT)],
      });
      await repo.getMdsRows([2]);
      const tags = tagsOf(query);
      expect(tags).toContain('innodev');
      expect(tags).not.toContain('kp');
      expect(tags).not.toContain('capdev');
      expect(tags).not.toContain('policy');
      expect(tags).not.toContain('innouse_actors');
    });
  });

  describe('shape', () => {
    it('gives every row every catalog key, null by default', async () => {
      const { repo } = makeRepo({
        identity: [
          identity(1, ResultTypeEnum.OTHER_OUTPUT),
          identity(2, ResultTypeEnum.POLICY_CHANGE),
        ],
      });
      const rows = await repo.getMdsRows([1, 2]);
      for (const row of rows.values()) {
        expect(Object.keys(row.values).sort()).toEqual(
          [...MDS_VALUE_KEYS].sort(),
        );
        for (const key of MDS_VALUE_KEYS) expect(row.values[key]).toBeNull();
      }
    });

    it('keys rows by numeric result_id and carries identity from the plain version phase name', async () => {
      const { repo } = makeRepo({
        identity: [
          identity(42, ResultTypeEnum.OTHER_OUTPUT, {
            phase_name: 'Reporting 2025',
            status: 'Submitted',
          }),
        ],
      });
      const row = (await repo.getMdsRows([42])).get(42)!;
      expect(row.result_id).toBe(42);
      expect(row.result_code).toBe(5042);
      expect(row.phase_name).toBe('Reporting 2025');
      expect(row.status).toBe('Submitted');
      expect(row.version_id).toBe(7);
    });

    it('ignores rows of results that are not in the identity set', async () => {
      const { repo } = makeRepo({
        identity: [identity(1, ResultTypeEnum.OTHER_OUTPUT)],
        countries: [{ result_id: '999', name: 'Ghost' }],
      });
      const rows = await repo.getMdsRows([1]);
      expect([...rows.keys()]).toEqual([1]);
      expect(rows.get(1)!.values.countries).toBeNull();
    });
  });

  describe('blank, not invented (CME-R-5)', () => {
    it('keeps a real 0 as 0 and never writes "null", "undefined" or "N/A"', async () => {
      const { repo } = makeRepo({
        identity: [
          identity(5, ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT),
        ],
        capdev: [
          {
            result_id: '5',
            female: 0,
            male: '3',
            non_binary: null,
            unknown: 0,
            delivery_method: 'In person',
            length: null,
          },
        ],
      });
      const v = (await repo.getMdsRows([5])).get(5)!.values;
      expect(v.capdev_female).toBe(0);
      expect(v.capdev_male).toBe(3);
      expect(v.capdev_non_binary).toBeNull();
      expect(v.capdev_unknown).toBe(0);
      expect(v.capdev_delivery_method).toBe('In person');
      expect(v.capdev_length).toBeNull();
      for (const value of Object.values(v)) {
        expect(value).not.toBe('null');
        expect(value).not.toBe('undefined');
        expect(value).not.toBe('N/A');
      }
    });

    it('treats blank strings as no value', async () => {
      const { repo } = makeRepo({
        identity: [
          identity(1, ResultTypeEnum.OTHER_OUTPUT, { description: '   ' }),
        ],
        evidence: [
          { result_id: '1', link: '' },
          { result_id: '1', link: '  ' },
        ],
      });
      const v = (await repo.getMdsRows([1])).get(1)!.values;
      expect(v.description).toBeNull();
      expect(v.evidence).toBeNull();
    });
  });

  describe('multi-value groups', () => {
    it('joins evidence links, contributing centers, lead center, partners and policy orgs', async () => {
      const { repo } = makeRepo({
        identity: [identity(1, ResultTypeEnum.POLICY_CHANGE)],
        evidence: [
          { result_id: '1', link: 'https://a.example/1' },
          { result_id: '1', link: 'https://a.example/2' },
        ],
        centers: [
          {
            result_id: '1',
            is_lead: 1,
            name: 'CIP - International Potato Center',
          },
          {
            result_id: '1',
            is_lead: 0,
            name: 'ILRI - International Livestock Research Institute',
          },
          { result_id: '1', is_lead: 0, name: 'WorldFish' },
        ],
        institutions: [
          { result_id: '1', role_id: 2, name: 'Partner A' },
          { result_id: '1', role_id: 2, name: 'Partner B' },
          { result_id: '1', role_id: 4, name: 'Ministry X' },
        ],
        lead_project: [{ result_id: '1', name: 'Project Z' }],
      });
      const v = (await repo.getMdsRows([1])).get(1)!.values;
      expect(v.evidence).toBe('https://a.example/1; https://a.example/2');
      expect(v.lead_center).toBe('CIP - International Potato Center');
      expect(v.contributing_centers).toBe(
        'ILRI - International Livestock Research Institute; WorldFish',
      );
      expect(v.external_partners).toBe('Partner A; Partner B');
      expect(v.policy_implementing_orgs).toBe('Ministry X');
      expect(v.lead_project).toBe('Project Z');
    });

    it('reads only the role 8 rows of a Knowledge Product into external_partners (role 2 is not shown by the form)', async () => {
      const { repo } = makeRepo({
        identity: [identity(1, ResultTypeEnum.KNOWLEDGE_PRODUCT)],
        institutions: [
          { result_id: '1', role_id: 2, name: 'Partner A' },
          { result_id: '1', role_id: 8, name: 'Partner B' },
          { result_id: '1', role_id: 4, name: 'Ministry X' },
        ],
      });
      const v = (await repo.getMdsRows([1])).get(1)!.values;
      expect(v.external_partners).toBe('Partner B');
      expect(v.policy_implementing_orgs).toBe('Ministry X');
    });

    it('reads only the role 2 rows of a non-Knowledge-Product into external_partners, and role 4 into policy_implementing_orgs', async () => {
      const { repo } = makeRepo({
        identity: [identity(1, ResultTypeEnum.POLICY_CHANGE)],
        institutions: [
          { result_id: '1', role_id: 2, name: 'Partner A' },
          { result_id: '1', role_id: 8, name: 'Partner B' },
          { result_id: '1', role_id: 4, name: 'Ministry X' },
        ],
      });
      const v = (await repo.getMdsRows([1])).get(1)!.values;
      expect(v.external_partners).toBe('Partner A');
      expect(v.policy_implementing_orgs).toBe('Ministry X');
    });

    it('asks the institutions query for roles 2, 4 and 8', async () => {
      const { repo, query } = makeRepo({
        identity: [identity(1, ResultTypeEnum.KNOWLEDGE_PRODUCT)],
      });
      await repo.getMdsRows([1]);
      const call = query.mock.calls.find(([s]) =>
        String(s).includes('mds-export:institutions'),
      );
      const sql = String(call![0]).replace(/\s+/g, ' ');
      expect(sql).toContain('institution_roles_id IN (2, 4, 8)');
    });

    it('formats sub-national as "Country: area" and annual-update groups', async () => {
      const { repo } = makeRepo({
        identity: [
          identity(1, ResultTypeEnum.INNOVATION_DEVELOPMENT, {
            annual_update: 'Yes',
          }),
        ],
        sub_national: [
          { result_id: '1', country_name: 'Kenya', area_name: 'Nakuru' },
          { result_id: '1', country_name: 'Kenya', area_name: 'Kisumu' },
        ],
        discontinued_reasons: [
          { result_id: '1', reason: 'Funding ended', description: null },
          {
            result_id: '1',
            reason: 'Other (please specify)',
            description: 'Partner left',
          },
        ],
        merge_split: [
          { result_id: '1', target_code: 6001 },
          { result_id: '1', target_code: 6002 },
        ],
      });
      const v = (await repo.getMdsRows([1])).get(1)!.values;
      expect(v.sub_national).toBe('Kenya: Nakuru; Kenya: Kisumu');
      expect(v.annual_update).toBe('Yes');
      expect(v.annual_update_reasons).toBe(
        'Funding ended; Other (please specify): Partner left',
      );
      expect(v.annual_update_targets).toBe('6001; 6002');
    });

    it('resolves toc_planned: any 1 is Yes, only 0 is No, none is blank', async () => {
      const tocRow = (id: string, planned: number | null) => ({
        result_id: id,
        result_toc_result_id: Number(id),
        planned_result: planned,
        level_name: null,
        toc_result_name: null,
        result_toc_result_indicator_id: null,
        indicator_description: null,
        indicators_targets: null,
        contributing_indicator: null,
      });
      const { repo } = makeRepo({
        identity: [
          identity(1, ResultTypeEnum.OTHER_OUTPUT),
          identity(2, ResultTypeEnum.OTHER_OUTPUT),
          identity(3, ResultTypeEnum.OTHER_OUTPUT),
        ],
        toc: [tocRow('1', 0), tocRow('2', 1), tocRow('3', null)],
      });
      const rows = await repo.getMdsRows([1, 2, 3]);
      expect(rows.get(1)!.values.toc_planned).toBe('No');
      expect(rows.get(2)!.values.toc_planned).toBe('Yes');
      expect(rows.get(3)!.values.toc_planned).toBeNull();
    });
  });

  describe('type groups', () => {
    it('maps knowledge product booleans to Yes/No and keeps the handle', async () => {
      const { repo } = makeRepo({
        identity: [identity(1, ResultTypeEnum.KNOWLEDGE_PRODUCT)],
        kp: [
          {
            result_id: '1',
            handle: '10568/12345',
            is_melia: 1,
            melia_planned: 0,
            melia_type: 'Impact assessment',
            melia_study_toc: null,
            melia_study_ost: null,
          },
        ],
      });
      const v = (await repo.getMdsRows([1])).get(1)!.values;
      expect(v.kp_handle).toBe('10568/12345');
      expect(v.kp_is_melia).toBe('Yes');
      expect(v.kp_melia_planned).toBe('No');
      expect(v.kp_melia_type).toBe('Impact assessment');
      expect(v.kp_melia_study_toc).toBeNull();
    });

    it('builds innovation use actors, measures and investment elements', async () => {
      const { repo } = makeRepo({
        identity: [identity(1, ResultTypeEnum.INNOVATION_USE)],
        innouse_current: [{ result_id: '1', current_use: 'Use grew in 2025' }],
        innouse_actors: [
          {
            result_id: '1',
            actor_type: 'Farmers',
            other_actor_type: null,
            how_many: 1200,
          },
          {
            result_id: '1',
            actor_type: 'Other',
            other_actor_type: 'Cooperatives',
            how_many: null,
          },
        ],
        innouse_measures: [{ result_id: '1', unit: 'Hectares', quantity: 450 }],
        innouse_investment: [
          {
            result_id: '1',
            project_name: 'Project A',
            kind_cash: 5000,
            is_determined: 0,
          },
          {
            result_id: '1',
            project_name: 'Project B',
            kind_cash: null,
            is_determined: 1,
          },
          {
            result_id: '1',
            project_name: 'Project C',
            kind_cash: null,
            is_determined: null,
          },
        ],
      });
      const v = (await repo.getMdsRows([1])).get(1)!.values;
      expect(v.innouse_current_use).toBe('Use grew in 2025');
      expect(v.innouse_actors).toBe('Farmers: 1200; Other (Cooperatives)');
      expect(v.innouse_measures).toBe('Hectares: 450');
      expect(v.innouse_investment).toBe(
        'Project A: 5000; Project B: yet to be determined; Project C',
      );
    });

    it('maps policy change and innovation development scalars', async () => {
      const { repo } = makeRepo({
        identity: [
          identity(1, ResultTypeEnum.POLICY_CHANGE),
          identity(2, ResultTypeEnum.INNOVATION_DEVELOPMENT),
        ],
        policy: [
          {
            result_id: '1',
            policy_type: 'Policy or Strategy',
            policy_stage: 'Stage 2',
          },
        ],
        innodev: [
          {
            result_id: '2',
            typology: 'Technological',
            readiness: 'Level 4',
            short_title: null,
          },
        ],
      });
      const rows = await repo.getMdsRows([1, 2]);
      expect(rows.get(1)!.values.policy_type).toBe('Policy or Strategy');
      expect(rows.get(1)!.values.policy_stage).toBe('Stage 2');
      expect(rows.get(2)!.values.innodev_typology).toBe('Technological');
      expect(rows.get(2)!.values.innodev_readiness).toBe('Level 4');
      expect(rows.get(2)!.values.innodev_short_title).toBeNull();
    });
  });

  describe('SQL contract (text checks; the SQL itself runs on real tables in CME-T-5)', () => {
    const sqlOf = async (tag: string) => {
      const all = [
        ResultTypeEnum.KNOWLEDGE_PRODUCT,
        ResultTypeEnum.INNOVATION_DEVELOPMENT,
        ResultTypeEnum.INNOVATION_USE,
        ResultTypeEnum.POLICY_CHANGE,
        ResultTypeEnum.CAPACITY_SHARING_FOR_DEVELOPMENT,
      ];
      const { repo, query } = makeRepo({
        identity: all.map((t, i) => identity(i + 1, t)),
      });
      await repo.getMdsRows([1, 2, 3, 4, 5]);
      const call = query.mock.calls.find(([sql]) =>
        (sql as string).includes(`mds-export:${tag}`),
      );
      expect(call).toBeDefined();
      return {
        sql: (call![0] as string).replace(/\s+/g, ' '),
        params: call![1] as any[],
      };
    };

    it('binds ids as parameters, never in the SQL text', async () => {
      const { sql, params } = await sqlOf('identity');
      expect(params).toEqual([1, 2, 3, 4, 5]);
      expect(sql).toContain('IN (?,?,?,?,?)');
      expect(sql).toContain('r.id IN (?,?,?,?,?)');
      expect(sql).not.toMatch(/r\.id IN \([0-9]/);
    });

    it('applies the version filter on result only: child queries never mention version_id', async () => {
      for (const tag of [
        'centers',
        'countries',
        'regions',
        'evidence',
        'toc',
        'sub_national',
      ]) {
        const { sql } = await sqlOf(tag);
        expect(sql).not.toContain('version_id');
      }
      const identitySql = (await sqlOf('identity')).sql;
      expect(identitySql).toContain('version v ON v.id = r.version_id');
      expect(identitySql).toContain('v.phase_name');
    });

    it('reads the sub-national table the form writes (P-19)', async () => {
      const { sql } = await sqlOf('sub_national');
      expect(sql).toContain('result_country_subnational');
      expect(sql).not.toContain('result_countries_sub_national');
    });

    it('scopes ToC to the owner initiative and reads names across schemas', async () => {
      const { sql } = await sqlOf('toc');
      expect(sql).toContain('initiative_role_id = 1');
      expect(sql).toContain('rtr.initiative_id = rbi.inititiative_id');
      expect(sql).toMatch(/toc_results tr ON tr\.id = rtr\.toc_result_id/);
      expect(sql).toContain('toc_results_indicators');
      expect(sql).toContain('ORDER BY');
    });

    it('orders multi-value groups deterministically and does not use GROUP_CONCAT', async () => {
      for (const tag of [
        'countries',
        'regions',
        'evidence',
        'centers',
        'institutions',
      ]) {
        const { sql } = await sqlOf(tag);
        expect(sql).toContain('ORDER BY');
        expect(sql).not.toContain('GROUP_CONCAT');
      }
    });

    it('filters evidence to the main, active, non-supplementary links', async () => {
      const { sql } = await sqlOf('evidence');
      expect(sql).toContain('e.evidence_type_id = 1');
      expect(sql).toContain('e.is_supplementary = 0');
      expect(sql).toContain('e.is_active = 1');
    });
  });
});
