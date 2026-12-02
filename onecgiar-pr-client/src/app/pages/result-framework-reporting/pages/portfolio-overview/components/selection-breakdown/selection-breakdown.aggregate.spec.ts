// @akili-spec changes/portfolio-selection-breakdown (PSB-T-6): falsifier fixture of the task.
import type { PortfolioResultDimensions } from '../../../../../../shared/interfaces/portfolio-result-dimensions.interface';
import { buildDimensionIndex, type FilterOption, type FilterRow } from '../../services/portfolio-filters';
import { buildSelectionBreakdown, type SelectionBreakdownInput } from './selection-breakdown.aggregate';

const W3 = 'W3/Bilaterals';
const row = (id: number, lead: string | null, submitter: string, source = W3, short = `${submitter} name`): FilterRow => ({
  id,
  lead_center: lead,
  submitter,
  submitter_short_name: short,
  source_name: source
});

// 7 W3 rows + 2 W1/W2 rows. Count order of every list differs from its A->Z order.
const ROWS: FilterRow[] = [
  row(1, 'CIAT', 'S10'),
  row(2, 'ciat ', 'S2'),
  row(3, null, 'S2'),
  row(4, 'ZZZ', 'A5'),
  row(5, 'IRRI', 'S10'),
  row(6, 'ZZZ', 'A5'),
  row(7, 'ZZZ', 'A5'),
  row(8, 'CIAT', 'S2', 'W1/W2'),
  row(9, 'CIAT', 'S2', 'W1/W2')
];

const MAP: PortfolioResultDimensions = {
  versionId: 1,
  phaseName: 'P25',
  projectLinks: [
    [1, 100],
    [2, 100],
    [2, 101],
    [4, 102],
    [5, 101],
    [8, 100]
  ],
  centerLinks: [],
  projects: [
    { id: 100, shortName: 'Alpha', fullName: null },
    { id: 101, shortName: 'Beta', fullName: null },
    { id: 102, shortName: 'Zeta', fullName: null }
  ],
  centers: [
    { code: 'C1', acronym: 'CIAT', name: 'CIAT' },
    { code: 'C9', acronym: 'IRRI', name: 'IRRI' }
  ],
  w3ProjectIds: [100, 101],
  rejections: []
};

const centerOptions: FilterOption[] = [{ value: 'C1', label: 'CIAT' }];
const projectOptions: FilterOption[] = [
  { value: '100', label: 'Alpha' },
  { value: '101', label: 'Beta' }
];

const input = (over: Partial<SelectionBreakdownInput> = {}): SelectionBreakdownInput => ({
  rows: ROWS,
  index: buildDimensionIndex(MAP),
  map: MAP,
  mapStatus: 'ready',
  projectOptions,
  centerOptions,
  ...over
});

const sum = (list: { count: number }[]) => list.reduce((n, e) => n + e.count, 0);

describe('buildSelectionBreakdown', () => {
  it('keeps W3 rows only: Center and P/A counts both sum to 7, not 9', () => {
    const b = buildSelectionBreakdown(input());
    expect(b.total).toBe(7);
    expect(sum(b.centers)).toBe(7);
    expect(sum(b.programs)).toBe(7);
  });

  it('groups lead Centers trimmed and case-insensitively, A->Z, "No lead Center" last and not clickable', () => {
    const b = buildSelectionBreakdown(input());
    expect(b.centers.map(e => [e.label, e.count])).toEqual([
      ['CIAT', 2],
      ['IRRI', 1],
      ['ZZZ', 3],
      ['No lead Center', 1]
    ]);
    const empty = b.centers[b.centers.length - 1];
    expect(empty.isEmpty).toBe(true);
    expect(empty.clickable).toBe(false);
    expect(empty.value).toBeNull();
  });

  it('is clickable only when the acronym resolves to one map code that is a Center option', () => {
    const [ciat, irri, zzz] = buildSelectionBreakdown(input()).centers;
    expect(ciat).toMatchObject({ clickable: true, value: 'C1' });
    expect(irri).toMatchObject({ clickable: false, value: null }); // maps to C9, not an option
    expect(zzz).toMatchObject({ clickable: false, value: null }); // not in the map
  });

  it('is not clickable when the acronym is ambiguous in the map', () => {
    const map = { ...MAP, centers: [...MAP.centers, { code: 'C2', acronym: 'ciat', name: 'dup' }] };
    const b = buildSelectionBreakdown(input({ map }));
    expect(b.centers[0]).toMatchObject({ label: 'CIAT', clickable: false });
  });

  it('counts distinct projects as the union, not the sum of per-row links', () => {
    const p = buildSelectionBreakdown(input()).projects;
    expect(p.state).toBe('ready');
    expect(p.distinct).toBe(3);
    expect(p.entries.map(e => [e.label, e.count])).toEqual([
      ['Alpha', 2],
      ['Beta', 2],
      ['Zeta', 1],
      ['No project', 3]
    ]);
  });

  it('makes a project clickable only when it is a Project option; "No project" last and not clickable', () => {
    const e = buildSelectionBreakdown(input()).projects.entries;
    expect(e[0]).toMatchObject({ clickable: true, value: '100' });
    expect(e[2]).toMatchObject({ label: 'Zeta', clickable: false, value: null });
    expect(e[3]).toMatchObject({ isEmpty: true, clickable: false });
  });

  it('orders lead P/As naturally (S2 before S10, A before S), never by count', () => {
    const b = buildSelectionBreakdown(input());
    expect(b.programs.map(e => [e.key, e.count])).toEqual([
      ['A5', 3],
      ['S2', 2],
      ['S10', 2]
    ]);
    expect(b.programs[1].label).toBe('S2 — S2 name');
    expect(b.programs[1]).toMatchObject({ clickable: true, value: 'S2' });
  });

  it('puts a blank submitter in "No lead P/A", last and not clickable', () => {
    const rows = [...ROWS, row(10, 'CIAT', '  ')];
    const b = buildSelectionBreakdown(input({ rows }));
    const last = b.programs[b.programs.length - 1];
    expect(last).toMatchObject({ label: 'No lead P/A', count: 1, isEmpty: true, clickable: false });
    expect(sum(b.programs)).toBe(b.total);
  });

  it('map loading: projects loading, Centers all non-clickable, P/A unchanged', () => {
    const ready = buildSelectionBreakdown(input());
    const b = buildSelectionBreakdown(input({ mapStatus: 'loading', map: null, index: null }));
    expect(b.projects.state).toBe('loading');
    expect(b.projects.entries).toEqual([]);
    expect(b.centers.length).toBe(4);
    expect(b.centers.every(e => !e.clickable)).toBe(true);
    expect(b.programs).toEqual(ready.programs);
  });

  it('map error: projects unavailable, Centers non-clickable, P/A unchanged', () => {
    const ready = buildSelectionBreakdown(input());
    const b = buildSelectionBreakdown(input({ mapStatus: 'error', map: null, index: null }));
    expect(b.projects.state).toBe('unavailable');
    expect(b.centers.every(e => !e.clickable)).toBe(true);
    expect(b.programs).toEqual(ready.programs);
  });

  it('empty result: no W3 rows gives empty lists', () => {
    const b = buildSelectionBreakdown(input({ rows: [row(8, 'CIAT', 'S2', 'W1/W2')] }));
    expect(b).toMatchObject({ total: 0, centers: [], programs: [] });
    expect(b.projects.entries).toEqual([]);
    expect(b.projects.distinct).toBe(0);
  });
});
