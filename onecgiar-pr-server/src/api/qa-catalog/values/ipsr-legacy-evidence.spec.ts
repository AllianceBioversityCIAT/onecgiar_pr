// @akili-spec bugfix/itsm-1833-qa-ipsr-legacy-evidence
// LEV-R-1 / R-2 / R-3 at the unit seam: `applyIpsrLegacyEvidence(fields, ids, values, { run, keys })` over an in-memory
// `result_by_innovation_package`. The expected items are literals of the requirements glossary ("Legacy item"), never derived
// from the code under test; the real catalog and the real entity metadata are only used to prove the item keys and the 8 column
// names are the ones the catalog and the entity declare.
import { CATALOG_FIELDS } from '../definitions/sections';
import { FixtureDb, failingOn, fixtureRunner } from './fixtures';
import { applyIpsrLegacyEvidence } from './ipsr-legacy-evidence';
import {
  ELEMENT_ROWS,
  PlanQueryRunner,
  PlanReadError,
  SqlRow,
} from './read-plan';
import { columnNamesByTable, entityTableKeys } from './table-metadata';

const CORE_READINESS = 'ipsr_step_3.core.readiness_evidences';
const CORE_USE = 'ipsr_step_3.core.use_evidences';
const COMPONENTS = 'ipsr_step_3.complementary_components';
const TABLE = 'result_by_innovation_package';
const PK = 'result_by_innovation_package_id';
const KEYS = entityTableKeys();

const fieldsOf = (...keys: string[]) =>
  CATALOG_FIELDS.filter((f) => keys.includes(f.key));
const ALL_THREE = fieldsOf(CORE_READINESS, CORE_USE, COMPONENTS);

interface Legacy {
  readinees_evidence_link?: string | null;
  readiness_details_of_evidence?: string | null;
  use_evidence_link?: string | null;
  use_details_of_evidence?: string | null;
}

/** One `result_by_innovation_package` row; the legacy columns default to NULL. */
const row = (
  id: number,
  resultId: number,
  role: number,
  legacy: Legacy = {},
  isActive = 1,
): SqlRow => ({
  [PK]: id,
  result_innovation_package_id: resultId,
  ipsr_role_id: role,
  is_active: isActive,
  readinees_evidence_link: null,
  readiness_details_of_evidence: null,
  use_evidence_link: null,
  use_details_of_evidence: null,
  ...legacy,
});

/** The legacy item of the requirements glossary, as a literal. */
const legacyItem = (link: string, description: string | null = null) => ({
  evidence_source: 0,
  link,
  is_public_file: null,
  file_name: null,
  file_url: null,
  gender_related: false,
  climate_related: false,
  nutrition_related: false,
  environmental_biodiversity_related: false,
  poverty_related: false,
  innovation_use_related: false,
  description,
});

/** An evidence item as the new rows produce it (any shape: the step must leave it alone). */
const newItem = (link: string) => ({
  evidence_source: 1,
  link,
  description: 'from the new rows',
});

/** A complementary element object, registered with its row the way the relation resolver does. */
const component = (
  id: number,
  readiness: unknown[] = [],
  use: unknown[] = [],
) => {
  const item = { readiness_evidences: readiness, use_evidences: use };
  ELEMENT_ROWS.set(item, { [PK]: id });
  return item;
};

const own = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  [CORE_READINESS]: [],
  [CORE_USE]: [],
  [COMPONENTS]: [],
  ...over,
});

const apply = async (
  db: FixtureDb,
  values: Map<number, Record<string, unknown>>,
  options: { fields?: typeof ALL_THREE; run?: PlanQueryRunner } = {},
) => {
  const run = fixtureRunner(db);
  await applyIpsrLegacyEvidence(
    options.fields ?? ALL_THREE,
    [...values.keys()],
    values,
    { run: options.run ?? run, keys: KEYS },
  );
  return run;
};

describe('applyIpsrLegacyEvidence (ITSM-1833)', () => {
  describe('LEV-R-1: legacy link used when the list is empty', () => {
    it('core: one legacy item per empty level, link trimmed, details unchanged, whitespace-only details null (the 28866 case)', async () => {
      const db: FixtureDb = {
        [TABLE]: [
          row(2450, 1, 1, {
            use_evidence_link: '  https://sp.example/b_parupalli/x  ',
            use_details_of_evidence: 'p. 4',
            readinees_evidence_link: 'https://sp.example/b_parupalli/r',
            readiness_details_of_evidence: '   ',
          }),
        ],
      };
      const values = new Map([[1, own()]]);

      await apply(db, values);

      expect(values.get(1)[CORE_USE]).toEqual([
        legacyItem('https://sp.example/b_parupalli/x', 'p. 4'),
      ]);
      expect(values.get(1)[CORE_READINESS]).toEqual([
        legacyItem('https://sp.example/b_parupalli/r', null),
      ]);
    });

    it.each([
      ['  p. 4  ', '  p. 4  '],
      ['p. 4', 'p. 4'],
      [null, null],
      ['', null],
      ['   ', null],
      ['\t\n', null],
    ])(
      'a stored details value %p is exported as %p (non-blank unchanged, not trimmed)',
      async (stored, exported) => {
        const db: FixtureDb = {
          [TABLE]: [
            row(2450, 1, 1, {
              use_evidence_link: 'https://sp.example/x',
              use_details_of_evidence: stored,
            }),
          ],
        };
        const values = new Map([[1, own()]]);

        await apply(db, values);

        expect(values.get(1)[CORE_USE]).toEqual([
          legacyItem('https://sp.example/x', exported),
        ]);
      },
    );

    it('complementary: each element gets the legacy link of ITS OWN row, whatever the order of the list, never the core or another element', async () => {
      const db: FixtureDb = {
        [TABLE]: [
          row(2511, 1, 2, {
            readinees_evidence_link: 'https://cimmyt.org/blogs/c',
            use_evidence_link: 'https://cimmyt.org/blogs/c-use',
          }),
          row(2450, 1, 1, {
            readinees_evidence_link: 'https://sp.example/core-r',
            use_evidence_link: 'https://sp.example/core-u',
          }),
          row(2509, 1, 2, {
            readinees_evidence_link: 'https://cimmyt.org/blogs/a',
            use_evidence_link: 'https://cimmyt.org/blogs/a-use',
          }),
          row(2510, 1, 2, {
            readinees_evidence_link: 'https://cimmyt.org/blogs/b',
            use_evidence_link: 'https://cimmyt.org/blogs/b-use',
          }),
        ],
      };
      // list order is NOT primary-key order: a position-based pairing cannot pass
      const e2510 = component(2510);
      const e2509 = component(2509);
      const e2511 = component(2511);
      const values = new Map([
        [1, own({ [COMPONENTS]: [e2510, e2509, e2511] })],
      ]);

      await apply(db, values);

      expect(e2509.readiness_evidences).toEqual([
        legacyItem('https://cimmyt.org/blogs/a'),
      ]);
      expect(e2509.use_evidences).toEqual([
        legacyItem('https://cimmyt.org/blogs/a-use'),
      ]);
      expect(e2510.readiness_evidences).toEqual([
        legacyItem('https://cimmyt.org/blogs/b'),
      ]);
      expect(e2510.use_evidences).toEqual([
        legacyItem('https://cimmyt.org/blogs/b-use'),
      ]);
      expect(e2511.readiness_evidences).toEqual([
        legacyItem('https://cimmyt.org/blogs/c'),
      ]);
      expect(e2511.use_evidences).toEqual([
        legacyItem('https://cimmyt.org/blogs/c-use'),
      ]);
      // BUT the core keeps ITS own link: complementary rows never feed the core
      expect(values.get(1)[CORE_READINESS]).toEqual([
        legacyItem('https://sp.example/core-r'),
      ]);
    });

    it('core: the lowest-PK active core row only; a core row of a higher PK, a complementary row and a role 3 row are ignored (DD-6)', async () => {
      const db: FixtureDb = {
        [TABLE]: [
          row(2600, 1, 1, {
            use_evidence_link: 'https://other/core',
            readinees_evidence_link: 'https://other/core-r',
          }),
          row(2450, 1, 1, { use_evidence_link: 'https://sp.example/low' }),
          // lower PK than the core, but complementary: never the core row
          row(2300, 1, 2, {
            use_evidence_link: 'https://cimmyt.org/blogs/comp',
            readinees_evidence_link: 'https://cimmyt.org/blogs/comp-r',
          }),
          row(2100, 1, 3, { readinees_evidence_link: 'https://role3/r' }),
        ],
      };
      // the statement may come back in any order: the choice is the lowest PK, not "the first row"
      const reversed: PlanQueryRunner = async (query) =>
        (await fixtureRunner(db)(query)).reverse();
      const values = new Map([[1, own()]]);

      await apply(db, values, { run: reversed });

      expect(values.get(1)[CORE_USE]).toEqual([
        legacyItem('https://sp.example/low'),
      ]);
      // the row used has NO readiness link: the list stays empty, it does not borrow another row's
      expect(values.get(1)[CORE_READINESS]).toEqual([]);
    });
  });

  describe('LEV-R-2: existing evidence wins, never duplicated', () => {
    it('a list that already has items is untouched, item for item (the dual-written first evidence is not added again)', async () => {
      const db: FixtureDb = {
        [TABLE]: [
          row(2450, 1, 1, {
            use_evidence_link: 'https://new/core-use',
            readinees_evidence_link: 'https://new/core-r',
          }),
          row(2510, 1, 2, {
            readinees_evidence_link: 'https://new/e1',
            use_evidence_link: 'https://cimmyt.org/blogs/b-use',
          }),
        ],
      };
      const coreUse = [newItem('https://new/core-use')];
      const e2510 = component(2510, [newItem('https://new/e1')]);
      const values = new Map([
        [1, own({ [CORE_USE]: coreUse, [COMPONENTS]: [e2510] })],
      ]);

      await apply(db, values);

      expect(values.get(1)[CORE_USE]).toBe(coreUse);
      expect(coreUse).toEqual([newItem('https://new/core-use')]);
      expect(e2510.readiness_evidences).toEqual([newItem('https://new/e1')]);
      // levels are independent: the use list of the same element was empty and gets its own legacy link
      expect(e2510.use_evidences).toEqual([
        legacyItem('https://cimmyt.org/blogs/b-use'),
      ]);
      // and the core readiness list was empty: filled, while the core use list stayed
      expect(values.get(1)[CORE_READINESS]).toEqual([
        legacyItem('https://new/core-r'),
      ]);
    });

    it('the reverse case: legacy readiness, new-row use', async () => {
      const db: FixtureDb = {
        [TABLE]: [
          row(2513, 1, 2, {
            readinees_evidence_link: 'https://cimmyt.org/blogs/c',
            use_evidence_link: 'https://new/e2',
          }),
        ],
      };
      const e2513 = component(2513, [], [newItem('https://new/e2')]);
      const values = new Map([[1, own({ [COMPONENTS]: [e2513] })]]);

      await apply(db, values);

      expect(e2513.readiness_evidences).toEqual([
        legacyItem('https://cimmyt.org/blogs/c'),
      ]);
      expect(e2513.use_evidences).toEqual([newItem('https://new/e2')]);
    });

    it.each([[null], [''], ['   '], ['\t']])(
      'neither source: no new rows and a legacy link of %p leaves the list []',
      async (blank) => {
        const db: FixtureDb = {
          [TABLE]: [
            row(2450, 1, 1, {
              use_evidence_link: blank,
              readinees_evidence_link: blank,
            }),
            row(2511, 1, 2, {
              use_evidence_link: blank,
              readinees_evidence_link: blank,
            }),
          ],
        };
        const e2511 = component(2511);
        const values = new Map([[1, own({ [COMPONENTS]: [e2511] })]]);

        await apply(db, values);

        expect(values.get(1)[CORE_USE]).toEqual([]);
        expect(values.get(1)[CORE_READINESS]).toEqual([]);
        expect(e2511.readiness_evidences).toEqual([]);
        expect(e2511.use_evidences).toEqual([]);
      },
    );

    it('an element with no active row (inactive, or not read at all) stays []', async () => {
      const db: FixtureDb = {
        [TABLE]: [
          row(
            2512,
            1,
            2,
            { use_evidence_link: 'https://cimmyt.org/inactive' },
            0,
          ),
          row(2450, 1, 1, { use_evidence_link: 'https://sp.example/x' }, 0),
        ],
      };
      const e2512 = component(2512);
      const values = new Map([[1, own({ [COMPONENTS]: [e2512] })]]);

      await apply(db, values);

      expect(e2512.use_evidences).toEqual([]);
      expect(values.get(1)[CORE_USE]).toEqual([]);
    });

    it('only an array of length 0 is filled: null, undefined and an absent key stay as they are; an element object with no registered row is untouched', async () => {
      const db: FixtureDb = {
        [TABLE]: [
          row(2450, 1, 1, {
            use_evidence_link: 'https://sp.example/x',
            readinees_evidence_link: 'https://sp.example/r',
          }),
          row(2509, 1, 2, { use_evidence_link: 'https://cimmyt.org/a' }),
        ],
      };
      const unregistered = {
        readiness_evidences: [],
        use_evidences: undefined as unknown,
      };
      const values = new Map<number, Record<string, unknown>>([
        [1, { [CORE_USE]: null, [COMPONENTS]: [unregistered] }],
        [2, { [COMPONENTS]: null }],
      ]);

      await apply(db, values);

      expect(values.get(1)[CORE_USE]).toBeNull();
      expect(values.get(1)).not.toHaveProperty([CORE_READINESS]);
      expect(unregistered).toEqual({
        readiness_evidences: [],
        use_evidences: undefined,
      });
      expect(values.get(2)).toEqual({ [COMPONENTS]: null });
    });
  });

  describe('LEV-R-3: contract unchanged', () => {
    it('a result that is not a package keeps exactly its values, in a batch with a package', async () => {
      const db: FixtureDb = {
        [TABLE]: [
          row(2450, 1, 1, { use_evidence_link: 'https://sp.example/x' }),
        ],
      };
      const values = new Map([
        [1, own()],
        [2, own()],
      ]);

      await apply(db, values);

      expect(values.get(1)[CORE_USE]).toHaveLength(1);
      expect(values.get(2)).toEqual({
        [CORE_READINESS]: [],
        [CORE_USE]: [],
        [COMPONENTS]: [],
      });
    });

    it('the legacy item has exactly the subfield keys the catalog declares for an evidence item, in both places', () => {
      const catalogKeys = (list: { subfields?: { key: string }[] }) =>
        list.subfields.map((s) => s.key).sort();
      const core = CATALOG_FIELDS.find((f) => f.key === CORE_USE);
      const complementary = CATALOG_FIELDS.find((f) => f.key === COMPONENTS);
      const nested = complementary.subfields.find(
        (s) => s.key === 'use_evidences',
      );
      const expected = Object.keys(legacyItem('x')).sort();

      expect(catalogKeys(core)).toEqual(expected);
      expect(catalogKeys(nested)).toEqual(expected);
    });

    it('the 8 columns it selects are columns of the entity (a misspelling in the code and in a fixture would not show otherwise)', async () => {
      const run = await apply(
        { [TABLE]: [row(2450, 1, 1)] },
        new Map([[1, own()]]),
      );

      const columns = columnNamesByTable().get(TABLE);
      expect(run.calls).toHaveLength(1);
      expect(run.calls[0].select).toHaveLength(8);
      for (const column of run.calls[0].select) {
        expect(columns.has(column)).toBe(true);
      }
    });
  });

  describe('query shape (LEV-NFR-1 / NFR-3)', () => {
    it('one statement for the batch: the active core and complementary rows of the batch ids, ordered by primary key', async () => {
      const db: FixtureDb = {
        [TABLE]: [
          row(2450, 1, 1, { use_evidence_link: 'https://a/1' }),
          row(2451, 2, 1, { use_evidence_link: 'https://a/2' }),
          row(2452, 9, 1, { use_evidence_link: 'https://a/other-batch' }),
          row(2509, 1, 2),
          row(2510, 2, 2),
        ],
      };
      const values = new Map([
        [1, own()],
        [2, own()],
        [3, own()],
      ]);

      const run = await apply(db, values);

      expect(run.calls).toHaveLength(1);
      const [call] = run.calls;
      expect(call.table).toBe(TABLE);
      expect(call.orderBy).toBe(PK);
      expect(call.where).toHaveLength(3);
      expect(call.where).toEqual(
        expect.arrayContaining([
          {
            column: 'result_innovation_package_id',
            op: 'in',
            values: [1, 2, 3],
          },
          { column: 'is_active', op: 'eq', value: 1 },
          { column: 'ipsr_role_id', op: 'in', values: [1, 2] },
        ]),
      );
      expect(values.get(1)[CORE_USE]).toEqual([legacyItem('https://a/1')]);
      expect(values.get(2)[CORE_USE]).toEqual([legacyItem('https://a/2')]);
      // a row of another batch is never read into these results
      expect(values.get(3)[CORE_USE]).toEqual([]);
    });

    it.each([[CORE_READINESS], [CORE_USE], [COMPONENTS]])(
      'one statement when the only evidence field requested is %s',
      async (key) => {
        const run = await apply({ [TABLE]: [] }, new Map([[1, own()]]), {
          fields: fieldsOf(key),
        });

        expect(run.calls).toHaveLength(1);
      },
    );

    it('no statement when no step 3 evidence field is requested', async () => {
      const run = await apply(
        { [TABLE]: [row(2450, 1, 1, { use_evidence_link: 'https://a/1' })] },
        new Map([[1, own()]]),
        {
          fields: fieldsOf(
            'ipsr_step_3.core.use_level',
            'ipsr_step_3.core.current_use.actors',
          ),
        },
      );

      expect(run.calls).toHaveLength(0);
    });

    it('a failing statement leaves as a PlanReadError naming the evidence field keys and the cause class, never the driver text', async () => {
      const db: FixtureDb = { [TABLE]: [row(2450, 1, 1)] };
      const values = new Map([[1, own()]]);

      const error = await apply(db, values, {
        run: failingOn(TABLE, db),
      }).catch((e) => e);

      expect(error).toBeInstanceOf(PlanReadError);
      expect(error.fieldKeys).toEqual([CORE_READINESS, CORE_USE, COMPONENTS]);
      expect(error.causeName).toBe('Error');
      expect(JSON.stringify([error.message, error.fieldKeys])).not.toMatch(
        /prdb_secret|toc_secret_db|doesn't exist|result_by_innovation_package/,
      );
    });
  });
});
