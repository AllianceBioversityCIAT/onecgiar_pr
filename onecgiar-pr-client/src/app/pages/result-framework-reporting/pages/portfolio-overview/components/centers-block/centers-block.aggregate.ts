import { BilateralCenterResult } from '../../../../../bilateral/services/bilateral-center-result.interface';
import { DimensionIndex, FilterRow, PortfolioFilterSelection, isActive, matchesRow, originOf } from '../../services/portfolio-filters';

/**
 * P2-3858 — pure aggregation of the CGIAR Centers block (moved from Admin › All P/As and Centers into
 * the Portfolio overview by P2-3928). Rows are W3 (bilateral) only (CNR-1: the caller drops W1/W2), deduped by result id across Centers (PCA-R-4).
 * CBT-DD-1: it counts each row in exactly ONE status id itself (the Center Overview's `buildStatusModel` stays its own 4-tile model):
 * ids 1-7 count as themselves; Draft (8), null and unknown ids fold into Editing (CBT-DD-2), so the counts always add up to `rows.length`.
 */
/** Every status a tile can show, in the deck's slot order (CBT-DD-4). A row's `counts` follow this order. */
export const CENTER_STATUS_IDS = [1, 2, 3, 5, 6, 7, 4] as const;
/** Tiles that always show (Editing · Pending review · Approved · Rejected); the others show when > 0 or selected (CBT-R-3). */
export const CENTER_BASE_STATUS_IDS: readonly number[] = [1, 5, 6, 7];

/** The one status id a row counts in (CBT-DD-2). */
export function statusBucket(row: BilateralCenterResult): number {
  const id = Number(row.status_id);
  return (CENTER_STATUS_IDS as readonly number[]).includes(id) ? id : 1;
}

export interface EntityOverviewRow {
  code: string;
  name: string;
  link: string;
  total: number;
  /** Count per status id, in the order of `CENTER_STATUS_IDS`. */
  counts: number[];
}

export function buildCenterRow(code: string, acronym: string, rows: readonly BilateralCenterResult[]): EntityOverviewRow {
  const byId = new Map<number, number>();
  rows.forEach(row => {
    const id = statusBucket(row);
    byId.set(id, (byId.get(id) ?? 0) + 1);
  });
  return {
    code,
    name: acronym,
    link: `/bilateral/${encodeURIComponent(acronym)}/overview`,
    total: rows.length,
    counts: CENTER_STATUS_IDS.map(id => byId.get(id) ?? 0)
  };
}

/**
 * PCA-R-4 — one row per result. A result linked to several Centers arrives once per Center with the same id,
 * status and origin, so the first one wins. Rows without an id cannot be matched and are all kept.
 */
export function dedupeById(rows: readonly BilateralCenterResult[]): BilateralCenterResult[] {
  const seen = new Set<number | string>();
  return rows.filter(row => {
    const id = row.id;
    if (id === null || id === undefined) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/** CNR-1 — W3 (bilateral) rows are exactly those that came from the API (CNR-P-1). */
export function isW3Row(row: BilateralCenterResult): boolean {
  return row.source === 'API';
}

/**
 * @akili-spec changes/portfolio-overview-feedback-round/cleanup-and-approved PCA-DD-6
 * The deck counts only W3 results with an active lead Program/Accelerator; the Centers feed does not. `submitter` is the lead's
 * official code (role 1); it matches the deck rule (no `ci.active` in its SQL) only while no lead is inactive or blank (checked on v36).
 */
export function hasLeadProgram(row: BilateralCenterResult): boolean {
  return typeof row.submitter === 'string' && row.submitter.trim() !== '';
}

/**
 * CNR-2 — `is_replicated` arrives as a MySQL tinyint, a string or a boolean, and may be null (CNR-P-2).
 * PSB-DD-1: the rule lives in ONE place, `originOf` (the Origin filter and the KPI deck read it too).
 */
export function isReplicatedRow(row: BilateralCenterResult): boolean {
  return originOf(row) === 'replicated';
}

export type CenterOrigin = 'all' | 'new' | 'replicated';

export function byOrigin(rows: readonly BilateralCenterResult[], origin: CenterOrigin): BilateralCenterResult[] {
  if (origin === 'all') return [...rows];
  const wantReplicated = origin === 'replicated';
  return rows.filter(row => isReplicatedRow(row) === wantReplicated);
}

/** `new + replicated === total` by construction. */
export function originCounts(rows: readonly BilateralCenterResult[]): { total: number; new: number; replicated: number } {
  const replicated = rows.filter(isReplicatedRow).length;
  return { total: rows.length, new: rows.length - replicated, replicated };
}

/** Which figures the rows feed: the status donut + tiles (`tiles`) or the KPI card with its origin counts (`card`). */
export type GlobalMode = 'tiles' | 'card';

/** PSB §5: exactly one selected Origin value is that origin; none or both is 'all'. */
export function effectiveOrigin(selection: PortfolioFilterSelection): CenterOrigin {
  const values = selection.origin;
  if (values.size !== 1) return 'all';
  return values.has('replicated') ? 'replicated' : values.has('new') ? 'new' : 'all';
}

const NO_VALUES: ReadonlySet<string> = new Set<string>();

/**
 * GLF-R-8 / DD-9 / PSB-DD-3 — the page's global selection over a Center's W3 rows. Program, Typology and Status are decided by
 * the row (`matchesRow`, so the level map and the status slots are the page's own); Project goes through the dimensions index by
 * `row.id`, and only when `honoursProject` (the block's phase is the page version). The Center dimension is not a row rule: it
 * limits which Centers feed the block, so it is dropped here. Funding is dropped too (PFF-R-4): the block is W3 by construction
 * and its rows carry no `source_name`. Project honoured with no index yet is pending: no row is claimed as a match.
 * The two controls of the block read their own figures: `tiles` (donut + tiles) ignores Status and Origin, then narrows by the
 * effective Origin; `card` (KPI card + origin counts) ignores Origin only, so the card still offers both origins.
 */
export function applyGlobal(
  rows: readonly BilateralCenterResult[],
  selection: PortfolioFilterSelection,
  index: DimensionIndex | null | undefined,
  honoursProject: boolean,
  mode: GlobalMode
): BilateralCenterResult[] {
  const tiles = mode === 'tiles';
  const effective: PortfolioFilterSelection = {
    ...selection,
    center: NO_VALUES,
    funding: NO_VALUES,
    origin: NO_VALUES,
    status: tiles ? NO_VALUES : selection.status,
    project: honoursProject ? selection.project : NO_VALUES
  };
  const scoped = isActive(effective) ? rows.filter(row => matchesRow(row as unknown as FilterRow, effective, index) === 'match') : [...rows];
  return tiles ? byOrigin(scoped, effectiveOrigin(selection)) : scoped;
}
