// @akili-spec changes/portfolio-selection-breakdown (PSB-T-6, design DD-5, DD-7)
//
// Pure aggregate of the "Selection breakdown" block: from the filtered page rows, keep the W3/Bilateral ones and
// count them by lead Center, by linked Project and by lead P/A. One bucket per row for Centers and P/As, so both
// lists sum to `total`. No Angular; types only from the service and the interface.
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
  centerOptions: readonly FilterOption[];
}

export interface BreakdownEntry {
  key: string;
  label: string;
  count: number;
  /** Value for `toggleValue` (Center code, project id, P/A code); null when the bucket cannot be pressed. */
  value: string | null;
  clickable: boolean;
  /** The "No lead Center" / "No project" / "No lead P/A" bucket. Its label is the aggregate's; always last. */
  isEmpty: boolean;
}

export interface SelectionBreakdown {
  /** W3 rows counted: the Center list and the P/A list each sum to it. */
  total: number;
  centers: BreakdownEntry[];
  projects: {
    state: 'ready' | 'loading' | 'unavailable';
    entries: BreakdownEntry[];
    /** Size of the union of project ids (a row with two projects counts in both entries, once here). */
    distinct: number;
  };
  programs: BreakdownEntry[];
}

export const NO_LEAD_CENTER_LABEL = 'No lead Center';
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

  // --- lead Centers
  const centerOptionValues = new Set(input.centerOptions.map(o => o.value));
  const codesByAcronym = new Map<string, Set<string>>();
  for (const center of mapReady ? input.map!.centers : []) {
    const acronym = text(center.acronym).toLowerCase();
    if (!acronym) continue;
    const codes = codesByAcronym.get(acronym) ?? new Set<string>();
    codes.add(String(center.code));
    codesByAcronym.set(acronym, codes);
  }
  const centerBuckets = new Map<string, Bucket>();
  let noCenter = 0;
  for (const row of rows) {
    const lead = text(row.lead_center);
    if (!lead) noCenter++;
    else bump(centerBuckets, lead.toLowerCase(), lead);
  }
  const centers: BreakdownEntry[] = [...centerBuckets.values()].sort(byLabel).map(bucket => {
    const codes = codesByAcronym.get(bucket.key);
    const code = codes?.size === 1 ? [...codes][0] : null;
    const clickable = code !== null && centerOptionValues.has(code);
    return { key: bucket.key, label: bucket.label, count: bucket.count, value: clickable ? code : null, clickable, isEmpty: false };
  });
  if (noCenter > 0) centers.push(emptyEntry('', NO_LEAD_CENTER_LABEL, noCenter));

  // --- projects
  const projects: SelectionBreakdown['projects'] = {
    state: input.mapStatus === 'ready' ? (mapReady ? 'ready' : 'unavailable') : input.mapStatus === 'error' ? 'unavailable' : 'loading',
    entries: [],
    distinct: 0
  };
  if (projects.state === 'ready') {
    const projectOptionValues = new Set(input.projectOptions.map(o => o.value));
    const labels = new Map<string, string>();
    for (const project of input.map!.projects) {
      labels.set(String(project.id), text(project.shortName) || text(project.fullName) || String(project.id));
    }
    const projectBuckets = new Map<string, Bucket>();
    const union = new Set<string>();
    let noProject = 0;
    for (const row of rows) {
      const id = resultId(row);
      const ids = id === null ? undefined : input.index!.projects.get(id);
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
