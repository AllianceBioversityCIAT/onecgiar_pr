// @akili-spec changes/qa-toc-aow-kpi-type-change
// QTA-R-1 S-1.1 / S-1.2 / S-1.3, QTA-DD-1: the `aow` value of a ToC mapping is `toc_results.wp_id`, in both ToC entries, read through the
// REAL catalog bindings over a fixture ToC. `null` when no ToC result is selected or the result has no work package (EOI, P-3).
import { CATALOG_FIELDS } from './definitions/sections';
import { CatalogField } from './definitions/types';
import { FixtureDb, fixtureRunner } from './values/fixtures';
import { resolveLookups } from './values/lookup.resolver';
import { DeferredBinding } from './values/read-plan';

const get = (key: string): CatalogField => {
  const f = CATALOG_FIELDS.find((x) => x.key === key);
  if (!f) throw new Error(`catalog has no field ${key}`);
  return f;
};

const DB: FixtureDb = {
  toc_results: [
    { id: 10, wp_id: 'WP-A' }, // level 1 (HLO)
    { id: 11, wp_id: 'WP-B' }, // level 2 (Intermediate Outcome)
    { id: 12, wp_id: null }, // level 3 (EOI): no work package
  ],
};
const deferred: DeferredBinding[] = [
  { fieldKey: 'toc.entries', subfieldPath: ['aow'], kind: 'lookup' },
  {
    fieldKey: 'contributors.science_programs',
    subfieldPath: ['toc_entries', 'aow'],
    kind: 'lookup',
  },
];

describe('aow lookup value (QTA-R-1)', () => {
  const read = async () => {
    const values = new Map<number, Record<string, unknown>>([
      [
        1,
        {
          'toc.entries': [
            { toc_result: 10 },
            { toc_result: 11 },
            { toc_result: 12 },
            { toc_result: null },
          ],
          'contributors.science_programs': [
            {
              program: 5,
              toc_entries: [{ toc_result: 10 }, { toc_result: 12 }],
            },
            { program: 6, toc_entries: [{ toc_result: null }] },
          ],
        },
      ],
    ]);
    await resolveLookups(
      [get('toc.entries'), get('contributors.science_programs')],
      { values, deferred },
      { run: fixtureRunner(DB), phaseYear: 2026, env: { DB_TOC: 'toc_fx' } },
    );
    return values.get(1) as {
      'toc.entries': Array<{ aow: unknown }>;
      'contributors.science_programs': Array<{
        toc_entries: Array<{ aow: unknown }>;
      }>;
    };
  };

  it('toc.entries: the wp_id of the selected ToC result at levels 1 and 2, null for an EOI result or no selection', async () => {
    const v = await read();
    expect(v['toc.entries'].map((e) => e.aow)).toEqual([
      'WP-A',
      'WP-B',
      null,
      null,
    ]);
  });

  it('contributors.science_programs.toc_entries: filled exactly the same way', async () => {
    const v = await read();
    expect(
      v['contributors.science_programs'].map((p) =>
        p.toc_entries.map((e) => e.aow),
      ),
    ).toEqual([['WP-A', null], [null]]);
  });
});
