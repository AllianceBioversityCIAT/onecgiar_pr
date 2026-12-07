// @akili-spec bugfix/itsm-1833-qa-readiness-level-number
import { CATALOG_FIELDS } from './definitions/sections';
import { FixtureDb, fixtureRunner } from './values/fixtures';
import { resolveLookups } from './values/lookup.resolver';
import { buildReadPlans } from './values/read-plan';
import { entityTableKeys } from './values/table-metadata';

/**
 * ITSM-1833 (IRN-R-1): `innovation_dev.readiness_level_number` is wired by the REAL read plan (the same `buildReadPlans` call
 * `value-reader.ts` makes), filtered on the new key without any helper that throws on a missing key, so at baseline the deferred
 * list is empty and the red is the value assertion. Expected values come from the IRN-R-1 scenarios; the fixture has id != level
 * (18 -> 7), so reading the row id instead of the level cannot pass.
 */
const LEVEL = 'innovation_dev.readiness_level';
const NUMBER = 'innovation_dev.readiness_level_number';

const DB: FixtureDb = {
  clarisa_innovation_readiness_level: [
    { id: 18, level: 7 },
    { id: 11, level: 0 },
    { id: 13, level: 2 },
  ],
};

describe('ITSM-1833 readiness level number through the real read plan (IRN-R-1)', () => {
  const { deferred } = buildReadPlans(CATALOG_FIELDS, entityTableKeys());
  const numberDeferred = deferred.filter(
    (d) => d.kind === 'lookup' && d.fieldKey === NUMBER,
  );

  it('resolves the stored row id to its level number, leaving the row id untouched, level 0 and NULL included', async () => {
    const values = new Map<number, Record<string, unknown>>([
      [1, { [LEVEL]: 18 }], // the ITSM-1833 case: id 18 holds level 7
      [2, { [LEVEL]: 11 }], // level 0 is a number, not empty
      [3, { [LEVEL]: 13 }], // id 13 holds level 2
      [4, { [LEVEL]: null }], // no readiness level: null, the result stays
    ]);
    const run = fixtureRunner(DB);

    await resolveLookups(
      CATALOG_FIELDS,
      { values, deferred: numberDeferred },
      { run, phaseYear: 2026 },
    );

    expect(values.get(1)[NUMBER]).toBe(7);
    expect(values.get(1)[LEVEL]).toBe(18); // BUT the level field keeps the row id
    expect(values.get(2)[NUMBER]).toBe(0);
    expect(values.get(3)[NUMBER]).toBe(2);
    expect(values.has(4)).toBe(true);
    expect(values.get(4)).toHaveProperty([NUMBER], null); // null, not a missing key (array form: the key holds dots)
    expect(values.get(4)[LEVEL]).toBeNull();
    // IRN-NFR-2: one batched query for all results, no per-result query
    expect(run.calls).toHaveLength(1);
    expect(run.calls[0].table).toBe('clarisa_innovation_readiness_level');
  });
});
