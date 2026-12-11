// @akili-spec changes/portfolio-selection-breakdown (PSB-T-6, design DD-5, DD-7)
// @akili-spec changes/itsm-2153-portfolio-overview-adjustments/breakdown-w3-owner-center (BOC-T-2, design §4)
//
// Pure aggregate of the "Selection breakdown" block: from the filtered page rows, keep the W3/Bilateral ones and
// count them by project owner Center, by linked Project and by lead P/A. The P/A list has one bucket per row and sums
// to `total`; the Center list counts a row once per distinct owner Center of its linked projects (a row linked to
// projects of two Centers counts under both), so it can exceed `total`. No Angular; types only from the service
// and the interface.
import type { PortfolioResultDimensions } from '../../../../../../shared/interfaces/portfolio-result-dimensions.interface';
import { fundingOf, type DimensionIndex, type FilterOption, type FilterRow } from '../../services/portfolio-filters';
import type { PortfolioDimensionsState } from '../../services/portfolio-overview.service';
import { naturalCodeCompare } from '../toc-kpi-block/toc-kpi.format';

export interface SelectionBreakdownInput {
  /** `filteredRows()`; the aggregate keeps the W3 ones. */
  rows: readonly FilterRow[];
  index: DimensionIndex | null;
  map: PortfolioResultDimensions | null;
  mapStatus: PortfolioDimensionsState['status'];
  projectOptions: readonly FilterOption[];
}

export interface BreakdownEntry {
  key: string;
  label: string;
  count: number;
  /** Value for `toggleValue` (project id, P/A code); null when the bucket cannot be pressed (always for owner Centers). */
  value: string | null;
  clickable: boolean;
  /** The "No owner Center" / "No project" / "No lead P/A" bucket. Its label is the aggregate's; always last. */
  isEmpty: boolean;
}

export interface SelectionBreakdown {
  /** W3 rows counted: the P/A list sums to it (the Center list may exceed it, see the header). */
  total: number;
  /** Owner Centers share the projects' state: one map, one state; never a lead-Center fallback. */
  centers: {
    state: 'ready' | 'loading' | 'unavailable';
    entries: BreakdownEntry[];
  };
  projects: {
    state: 'ready' | 'loading' | 'unavailable';
    entries: BreakdownEntry[];
    /** Size of the union of project ids (a row with two projects counts in both entries, once here). */
    distinct: number;
  };
  programs: BreakdownEntry[];
}

export const NO_OWNER_CENTER_LABEL = 'No owner Center';
export const NO_PROJECT_LABEL = 'No project';
export const NO_LEAD_PROGRAM_LABEL = 'No lead P/A';

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

interface Bucket {
  key: string;
  label: string;
  count: number;
}

function bump(buckets: Map<string, Bucket>, key: string, label: string): void {
  const bucket = buckets.get(key);
  if (bucket) bucket.count++;
  else buckets.set(key, { key, label, count: 1 });
}

const byLabel = (a: { label: string }, b: { label: string }): number => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' });

function emptyEntry(key: string, label: string, count: number): BreakdownEntry {
  return { key, label, count, value: null, clickable: false, isEmpty: true };
}

function resultId(row: FilterRow): number | null {
  if (row.id === undefined || row.id === null || row.id === '') return null;
  const id = Number(row.id);
  return Number.isFinite(id) ? id : null;
}

export function buildSelectionBreakdown(input: SelectionBreakdownInput): SelectionBreakdown {
  const rows = input.rows.filter(row => fundingOf(row) === 'bilateral');
  const mapReady = input.mapStatus === 'ready' && !!input.map && !!input.index;

  // One map, one state: projects and owner Centers both depend on it.
  const state: SelectionBreakdown['projects']['state'] =
    input.mapStatus === 'ready' ? (mapReady ? 'ready' : 'unavailable') : input.mapStatus === 'error' ? 'unavailable' : 'loading';
  const projects: SelectionBreakdown['projects'] = { state, entries: [], distinct: 0 };
  const centers: SelectionBreakdown['centers'] = { state, entries: [] };

  // --- projects and owner Centers
  if (state === 'ready') {
    const projectOptionValues = new Set(input.projectOptions.map(o => o.value));
    const labels = new Map<string, string>();
    const ownerByProject = new Map<string, string>();
    for (const project of input.map!.projects) {
      labels.set(String(project.id), text(project.shortName) || text(project.fullName) || String(project.id));
      const owner = text(project.ownerCenterCode);
      if (owner) ownerByProject.set(String(project.id), owner);
    }
    const labelByCode = new Map<string, string>();
    for (const center of input.map!.centers) labelByCode.set(String(center.code), text(center.acronym) || String(center.code));

    const projectBuckets = new Map<string, Bucket>();
    const centerBuckets = new Map<string, Bucket>();
    const union = new Set<string>();
    let noProject = 0;
    let noOwner = 0;
    for (const row of rows) {
      const id = resultId(row);
      const ids = id === null ? undefined : input.index!.projects.get(id);

      // One count per distinct owner Center of the row's projects; none known -> "No owner Center".
      const owners = new Set<string>();
      for (const projectId of ids ?? []) {
        const owner = ownerByProject.get(projectId);
        if (owner) owners.add(owner);
      }
      if (owners.size === 0) noOwner++;
      for (const owner of owners) bump(centerBuckets, owner, labelByCode.get(owner) ?? owner);

      if (!ids || ids.size === 0) {
        noProject++;
        continue;
      }
      for (const projectId of ids) {
        union.add(projectId);
        bump(projectBuckets, projectId, labels.get(projectId) ?? projectId);
      }
    }
    projects.entries = [...projectBuckets.values()].sort(byLabel).map(bucket => {
      const clickable = projectOptionValues.has(bucket.key);
      return { key: bucket.key, label: bucket.label, count: bucket.count, value: clickable ? bucket.key : null, clickable, isEmpty: false };
    });
    if (noProject > 0) projects.entries.push(emptyEntry('', NO_PROJECT_LABEL, noProject));
    projects.distinct = union.size;

    // Two codes sharing one label are told apart as `label (code)`; sort by label, then code.
    const labelUses = new Map<string, number>();
    for (const bucket of centerBuckets.values()) {
      const k = bucket.label.toLowerCase();
      labelUses.set(k, (labelUses.get(k) ?? 0) + 1);
    }
    centers.entries = [...centerBuckets.values()]
      .map(bucket => ({ ...bucket, label: (labelUses.get(bucket.label.toLowerCase()) ?? 0) > 1 ? `${bucket.label} (${bucket.key})` : bucket.label }))
      .sort((a, b) => byLabel(a, b) || a.key.localeCompare(b.key))
      .map(bucket => ({ key: bucket.key, label: bucket.label, count: bucket.count, value: null, clickable: false, isEmpty: false }));
    if (noOwner > 0) centers.entries.push(emptyEntry('', NO_OWNER_CENTER_LABEL, noOwner));
  }

  // --- lead P/As (never depend on the map)
  const programBuckets = new Map<string, Bucket>();
  let noProgram = 0;
  for (const row of rows) {
    const code = text(row.submitter);
    if (!code) {
      noProgram++;
      continue;
    }
    const name = text(row.submitter_short_name) || text(row.submitter_name);
    bump(programBuckets, code, name ? `${code} — ${name}` : code);
  }
  const programs: BreakdownEntry[] = [...programBuckets.values()]
    .sort((a, b) => naturalCodeCompare(a.key, b.key))
    .map(bucket => ({ key: bucket.key, label: bucket.label, count: bucket.count, value: bucket.key, clickable: true, isEmpty: false }));
  if (noProgram > 0) programs.push(emptyEntry('', NO_LEAD_PROGRAM_LABEL, noProgram));

  return { total: rows.length, centers, projects, programs };
}
