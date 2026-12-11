// @akili-spec changes/portfolio-selection-breakdown (PSB-T-6): falsifier fixture of the task.
// @akili-spec changes/itsm-2153-portfolio-overview-adjustments/breakdown-w3-owner-center (BOC-T-2): Center list by project owner Center.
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

// 7 W3 rows + 2 W1/W2 rows. Lead Centers are deliberately unrelated to the owners: the Center list must ignore them.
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

// Owners: 100 -> C1 (CIAT), 101 -> C9 (IRRI), 102 -> none. Row 2 links 100 + 101 (two owners).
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
    { id: 100, shortName: 'Alpha', fullName: null, ownerCenterCode: 'C1' },
    { id: 101, shortName: 'Beta', fullName: null, ownerCenterCode: 'C9' },
    { id: 102, shortName: 'Zeta', fullName: null, ownerCenterCode: null }
  ],
  centers: [
    { code: 'C1', acronym: 'CIAT', name: 'CIAT' },
    { code: 'C9', acronym: 'IRRI', name: 'IRRI' }
  ],
  w3ProjectIds: [100, 101],
  rejections: []
};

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
  ...over
});

/** Small scenario: given W3 rows (id, lead Center), links and projects, return the Center entries as [label, count]. */
function centerEntries(
  rows: FilterRow[],
  links: [number, number][],
  projects: PortfolioResultDimensions['projects'],
  centers: PortfolioResultDimensions['centers'] = [
    { code: 'A1', acronym: 'AAA', name: 'a' },
    { code: 'B1', acronym: 'BBB', name: 'b' },
    { code: 'C1', acronym: 'CCC', name: 'c' }
  ]
) {
  const map: PortfolioResultDimensions = { ...MAP, projectLinks: links, projects, centers };
  const b = buildSelectionBreakdown(input({ rows, map, index: buildDimensionIndex(map) }));
  return b.centers.entries.map(e => [e.label, e.count]);
}

const sum = (list: { count: number }[]) => list.reduce((n, e) => n + e.count, 0);

describe('buildSelectionBreakdown', () => {
  it('keeps W3 rows only: the P/A count sums to 7, not 9', () => {
    const b = buildSelectionBreakdown(input());
    expect(b.total).toBe(7);
    expect(sum(b.programs)).toBe(7);
  });

  it('F1 S-1.1: lead Center B, project owner A -> counted under A, no B entry', () => {
    const entries = centerEntries([row(1, 'BBB', 'S1')], [[1, 10]], [{ id: 10, shortName: 'P', fullName: null, ownerCenterCode: 'A1' }]);
    expect(entries).toEqual([['AAA', 1]]);
  });

  it('F2 S-1.2: a row with projects of A and C counts under both', () => {
    const entries = centerEntries(
      [row(1, null, 'S1')],
      [
        [1, 10],
        [1, 11]
      ],
      [
        { id: 10, shortName: 'P', fullName: null, ownerCenterCode: 'A1' },
        { id: 11, shortName: 'Q', fullName: null, ownerCenterCode: 'C1' }
      ]
    );
    expect(entries).toEqual([
      ['AAA', 1],
      ['CCC', 1]
    ]);
  });

  it('F3 S-1.3: two projects both owned by A count once under A', () => {
    const entries = centerEntries(
      [row(1, null, 'S1')],
      [
        [1, 10],
        [1, 11]
      ],
      [
        { id: 10, shortName: 'P', fullName: null, ownerCenterCode: 'A1' },
        { id: 11, shortName: 'Q', fullName: null, ownerCenterCode: 'A1' }
      ]
    );
    expect(entries).toEqual([['AAA', 1]]);
  });

  it('F4 S-1.4: no project, and a project with ownerCenterCode null, both go to "No owner Center", last', () => {
    const entries = centerEntries(
      [row(1, 'AAA', 'S1'), row(2, 'AAA', 'S1'), row(3, 'AAA', 'S1')],
      [[2, 10]],
      [{ id: 10, shortName: 'P', fullName: null, ownerCenterCode: null }]
    );
    expect(entries).toEqual([['No owner Center', 2 + 1]]);
    const mixed = centerEntries(
      [row(1, null, 'S1'), row(2, null, 'S1'), row(3, null, 'S1')],
      [
        [1, 10],
        [2, 11]
      ],
      [
        { id: 10, shortName: 'P', fullName: null, ownerCenterCode: 'C1' },
        { id: 11, shortName: 'Q', fullName: null, ownerCenterCode: null }
      ]
    );
    expect(mixed).toEqual([
      ['CCC', 1],
      ['No owner Center', 2]
    ]);
  });

  it('F1-F4 on the shared fixture: A->Z by label, empty bucket last, entries not clickable and carry no value', () => {
    const b = buildSelectionBreakdown(input());
    expect(b.centers.state).toBe('ready');
    expect(b.centers.entries.map(e => [e.label, e.count])).toEqual([
      ['CIAT', 2],
      ['IRRI', 2],
      ['No owner Center', 4]
    ]);
    expect(b.centers.entries.every(e => !e.clickable && e.value === null)).toBe(true);
    const empty = b.centers.entries[b.centers.entries.length - 1];
    expect(empty.isEmpty).toBe(true);
  });

  it('F7 A-4: two codes with the same acronym are told apart as "X (CODE)"', () => {
    const entries = centerEntries(
      [row(1, null, 'S1'), row(2, null, 'S1')],
      [
        [1, 10],
        [2, 11]
      ],
      [
        { id: 10, shortName: 'P', fullName: null, ownerCenterCode: 'C-2' },
        { id: 11, shortName: 'Q', fullName: null, ownerCenterCode: 'C-1' }
      ],
      [
        { code: 'C-1', acronym: 'DUP', name: 'one' },
        { code: 'C-2', acronym: 'dup', name: 'two' }
      ]
    );
    expect(entries).toEqual([
      ['DUP (C-1)', 1],
      ['dup (C-2)', 1]
    ]);
  });

  it('F7 exact duplicate acronym (same string, two codes): both get the "X (CODE)" label', () => {
    const entries = centerEntries(
      [row(1, null, 'S1'), row(2, null, 'S1')],
      [
        [1, 10],
        [2, 11]
      ],
      [
        { id: 10, shortName: 'P', fullName: null, ownerCenterCode: 'C-1' },
        { id: 11, shortName: 'Q', fullName: null, ownerCenterCode: 'C-2' }
      ],
      [
        { code: 'C-1', acronym: 'DUP', name: 'one' },
        { code: 'C-2', acronym: 'DUP', name: 'two' }
      ]
    );
    expect(entries).toEqual([
      ['DUP (C-1)', 1],
      ['DUP (C-2)', 1]
    ]);
  });

  it('an owner code missing from centers falls back to the code as label', () => {
    const entries = centerEntries([row(1, null, 'S1')], [[1, 10]], [{ id: 10, shortName: 'P', fullName: null, ownerCenterCode: 'ZZ9' }], []);
    expect(entries).toEqual([['ZZ9', 1]]);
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

  it('F5 S-1.5 map loading: Centers and projects loading with no entries (never lead-Center counts), P/A unchanged', () => {
    const ready = buildSelectionBreakdown(input());
    const b = buildSelectionBreakdown(input({ mapStatus: 'loading', map: null, index: null }));
    expect(b.projects.state).toBe('loading');
    expect(b.projects.entries).toEqual([]);
    expect(b.centers).toEqual({ state: 'loading', entries: [] });
    expect(b.programs).toEqual(ready.programs);
  });

  it('F5 S-1.5 map error: Centers and projects unavailable with no entries, P/A unchanged', () => {
    const ready = buildSelectionBreakdown(input());
    const b = buildSelectionBreakdown(input({ mapStatus: 'error', map: null, index: null }));
    expect(b.projects.state).toBe('unavailable');
    expect(b.centers).toEqual({ state: 'unavailable', entries: [] });
    expect(b.programs).toEqual(ready.programs);
  });

  it('empty result: no W3 rows gives empty lists', () => {
    const b = buildSelectionBreakdown(input({ rows: [row(8, 'CIAT', 'S2', 'W1/W2')] }));
    expect(b).toMatchObject({ total: 0, programs: [] });
    expect(b.centers.entries).toEqual([]);
    expect(b.projects.entries).toEqual([]);
    expect(b.projects.distinct).toBe(0);
  });
});
