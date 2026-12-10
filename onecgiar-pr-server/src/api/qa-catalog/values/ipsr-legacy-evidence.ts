// @akili-spec bugfix/itsm-1833-qa-ipsr-legacy-evidence
// ITSM-1833: the IPSR step 3 evidence lists read only the new link rows (`result_ip_step_three_evidence`), but a package saved before
// P2-3824 (or carried over to a new phase) keeps its evidence in the legacy columns of its element row, and the form shows that link
// as the first item. This step runs at the end of `readValues()`, after the lists and lookups are final and before projection, and
// fills ONLY the evidence lists that are empty arrays, per element and per level, with one item built from that element's own legacy
// link. A list that already has items is never touched (the dual-written first evidence would otherwise appear twice).
//  - ONE statement for the whole batch (`readStage`, so a failure logs `fields=` like every other stage, and never the driver text);
//  - the complementary items are matched to their row through `ELEMENT_ROWS` (the row the relation resolver built them from), never by
//    position, so an element can only ever show the link of its own row;
//  - the core is the lowest-PK active role-1 row of the package, the one core row the form loads (`findOne`).
// The catalog definitions are not touched: keys, types and the hash stay, the response shape is the same.
import {
  IPSR_ELEMENT_TABLE,
  ROLE_COMPLEMENTARY,
  ROLE_CORE,
} from '../definitions/sections/ipsr-shared';
import { CatalogField } from '../definitions/types';
import { ELEMENT_ROWS, PlanQueryRunner, SqlRow, readStage } from './read-plan';
import { TableKeys } from './table-metadata';

export interface IpsrLegacyEvidenceContext {
  run: PlanQueryRunner;
  keys: TableKeys;
}

/** The evidence item of the step 3 dialog, as the form builds it from a legacy link (the 12 evidence subfield keys of the catalog). */
export interface LegacyEvidenceItem {
  evidence_source: number;
  link: string;
  is_public_file: null;
  file_name: null;
  file_url: null;
  gender_related: boolean;
  climate_related: boolean;
  nutrition_related: boolean;
  environmental_biodiversity_related: boolean;
  poverty_related: boolean;
  innovation_use_related: boolean;
  description: string | null;
}

type Level = 'readiness' | 'use';

const CORE_READINESS = 'ipsr_step_3.core.readiness_evidences';
const CORE_USE = 'ipsr_step_3.core.use_evidences';
const COMPONENTS = 'ipsr_step_3.complementary_components';
/** The step runs only when one of these is among the fields read (`complementary_components` always carries both evidence subfields). */
const EVIDENCE_FIELDS: ReadonlySet<string> = new Set([
  CORE_READINESS,
  CORE_USE,
  COMPONENTS,
]);

/** The list a level fills: a top-level key of the core, a subfield key of a complementary element. */
const CORE_LISTS: ReadonlyArray<readonly [string, Level]> = [
  [CORE_READINESS, 'readiness'],
  [CORE_USE, 'use'],
];
const COMPONENT_LISTS: ReadonlyArray<readonly [string, Level]> = [
  ['readiness_evidences', 'readiness'],
  ['use_evidences', 'use'],
];

/** The legacy columns of each level of `result_by_innovation_package`. `readinees_evidence_link` is the entity's own (misspelled) name. */
const LEGACY_COLUMNS: Record<Level, { link: string; details: string }> = {
  readiness: {
    link: 'readinees_evidence_link',
    details: 'readiness_details_of_evidence',
  },
  use: { link: 'use_evidence_link', details: 'use_details_of_evidence' },
};

/** `evidence.is_sharepoint` as stored (closed list `evidence_sources`): 0 = Link. The legacy item is always a link. */
const SOURCE_LINK = 0;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** `null` when the legacy link is blank: a blank link is no evidence. */
function legacyItem(
  link: unknown,
  details: unknown,
): LegacyEvidenceItem | null {
  if (typeof link !== 'string' || link.trim() === '') return null;
  return {
    evidence_source: SOURCE_LINK,
    link: link.trim(),
    is_public_file: null,
    file_name: null,
    file_url: null,
    gender_related: false,
    climate_related: false,
    nutrition_related: false,
    environmental_biodiversity_related: false,
    poverty_related: false,
    innovation_use_related: false,
    // as the form stores it: unchanged when it holds something, null when null, empty or whitespace only
    description:
      typeof details === 'string' && details.trim() !== '' ? details : null,
  };
}

/** Fills `target[key]` only when it is an empty array and the element's legacy link of `level` is not blank. */
function fillWhenEmpty(
  target: Record<string, unknown>,
  key: string,
  level: Level,
  row: SqlRow,
): void {
  const list = target[key];
  if (!Array.isArray(list) || list.length !== 0) return;
  const columns = LEGACY_COLUMNS[level];
  const item = legacyItem(row[columns.link], row[columns.details]);
  if (item) target[key] = [item];
}

/**
 * Fills, in place, the empty IPSR step 3 evidence lists of `values` (result id -> its value object) from the legacy columns of the
 * batch's active core and complementary rows. Reads nothing when none of the evidence fields is in `fields`. `ids` are the batch's
 * result ids; one that is not a package matches no row, so its values stay as they are.
 */
export async function applyIpsrLegacyEvidence(
  fields: CatalogField[],
  ids: number[],
  values: Map<number, Record<string, unknown>>,
  ctx: IpsrLegacyEvidenceContext,
): Promise<void> {
  const requested = fields
    .filter((f) => EVIDENCE_FIELDS.has(f.key))
    .map((f) => f.key);
  if (requested.length === 0) return;

  const pk = ctx.keys.primaryKey(IPSR_ELEMENT_TABLE);
  const rows = await readStage(requested, () =>
    ctx.run({
      table: IPSR_ELEMENT_TABLE,
      select: [
        pk,
        'result_innovation_package_id',
        'ipsr_role_id',
        'is_active',
        ...Object.values(LEGACY_COLUMNS).flatMap((c) => [c.link, c.details]),
      ],
      where: [
        {
          column: 'result_innovation_package_id',
          op: 'in',
          values: [...new Set(ids)],
        },
        { column: 'is_active', op: 'eq', value: 1 },
        {
          column: 'ipsr_role_id',
          op: 'in',
          values: [ROLE_CORE, ROLE_COMPLEMENTARY],
        },
      ],
      orderBy: pk,
    }),
  );

  const coreOfResult = new Map<number, SqlRow>();
  const componentOfElement = new Map<number, SqlRow>();
  for (const row of rows) {
    const role = Number(row.ipsr_role_id);
    const id = Number(row[pk]);
    if (role === ROLE_CORE) {
      // the form loads ONE core row: the lowest PK, whatever the order the rows came back in
      const resultId = Number(row.result_innovation_package_id);
      const held = coreOfResult.get(resultId);
      if (!held || id < Number(held[pk])) coreOfResult.set(resultId, row);
    } else if (role === ROLE_COMPLEMENTARY) {
      componentOfElement.set(id, row);
    }
  }

  for (const [resultId, own] of values) {
    const core = coreOfResult.get(resultId);
    if (core) {
      for (const [key, level] of CORE_LISTS)
        fillWhenEmpty(own, key, level, core);
    }
    const components = own[COMPONENTS];
    if (!Array.isArray(components)) continue;
    for (const item of components) {
      const built = isObject(item) ? ELEMENT_ROWS.get(item) : undefined;
      const row = built && componentOfElement.get(Number(built[pk]));
      if (!row) continue;
      for (const [key, level] of COMPONENT_LISTS) {
        fillWhenEmpty(item as Record<string, unknown>, key, level, row);
      }
    }
  }
}
