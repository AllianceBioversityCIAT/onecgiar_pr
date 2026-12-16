// @akili-spec changes/portfolio-overview-revamp/filtered-detail-export (FDE-T-1)
// Expected values are hard-coded from requirements.md scenarios, never computed with the code under test.
import type { PortfolioResultDimensions } from '../../../../../../shared/interfaces/portfolio-result-dimensions.interface';
import type { PortfolioDimensionsState, RawResult } from '../../services/portfolio-overview.service';
import { resolveStatusSlot } from '../../services/portfolio-status-slot';
import {
  buildDetailLabels,
  exportFileName,
  pageOf,
  resultUrl,
  searchRows,
  sortRows,
  toDetailRows,
  toExportRows,
  type DetailLabels,
  type DetailRow
} from './results-detail.rows';

const row = (over: Partial<RawResult> = {}): RawResult => ({
  id: 1,
  result_code: 100,
  title: 'A title',
  result_type: 'Knowledge product',
  submitter: 'SP02',
  source_name: 'W1/W2',
  status_name: 'Editing',
  status_id: 1,
  phase_name: 'Reporting 2026 - P25',
  version_id: 25,
  is_replicated: 0,
  lead_center: 'CIAT',
  ...over
});

const NO_LABELS: DetailLabels = { projects: new Map(), centers: new Map(), rejections: new Map() };

const dims = (): PortfolioResultDimensions => ({
  versionId: 25,
  phaseName: 'Reporting 2026 - P25',
  projectLinks: [
    [1, 7],
    [1, 8]
  ],
  centerLinks: [
    [1, 'C1'],
    [1, 'C2'],
    [1, 'C3']
  ],
  projects: [
    { id: 7, shortName: 'Zeta', fullName: 'Zeta full' },
    { id: 8, shortName: 'Alpha', fullName: null }
  ],
  centers: [
    { code: 'C1', acronym: 'CIAT', name: 'Alliance' },
    { code: 'C2', acronym: 'IRRI', name: 'Rice' },
    { code: 'C3', acronym: 'ABC', name: 'Abc' }
  ],
  w3ProjectIds: [7],
  rejections: []
});

describe('toDetailRows', () => {
  it('S-2.3 multiplicity: two page rows with the same id give two detail rows', () => {
    const out = toDetailRows([row({ id: 5 }), row({ id: 5, phase_name: 'Other' })], 'ready', NO_LABELS);
    expect(out.length).toBe(2);
    expect(out[1].phase).toBe('Other');
  });

  it('S-3.1: map loading or error gives "Unavailable" in both map columns, never the dash', () => {
    for (const status of ['loading', 'error', 'idle'] as const) {
      const [r] = toDetailRows([row()], status, NO_LABELS);
      expect(r.contributingCenters).toBe('Unavailable');
      expect(r.projects).toBe('Unavailable');
    }
  });

  it('map ready with no links gives the dash', () => {
    const [r] = toDetailRows([row()], 'ready', NO_LABELS);
    expect(r.contributingCenters).toBe('—');
    expect(r.projects).toBe('—');
  });

  it('map ready: contributing = map acronyms minus lead, A to Z; projects short names A to Z', () => {
    const labels = buildDetailLabels(dims());
    const [r] = toDetailRows([row({ lead_center: 'CIAT' })], 'ready', labels);
    expect(r.contributingCenters).toBe('ABC, IRRI');
    expect(r.projects).toBe('Alpha, Zeta');
  });

  it('unknown type gives Level "Unclassified"; known types map like the typology block', () => {
    const [a, b, c] = toDetailRows(
      [row({ result_type: 'Mystery' }), row({ result_type: 'Policy change' }), row({ result_type: 'Knowledge product' })],
      'ready',
      NO_LABELS
    );
    expect(a.level).toBe('Unclassified');
    expect(b.level).toBe('Outcome');
    expect(c.level).toBe('Output');
  });

  it('empty fields read the dash; source, status and origin read like the sections', () => {
    const [r] = toDetailRows(
      [row({ result_type: '', submitter: '', lead_center: null, source_name: 'W3/Bilaterals', status_name: 'Quality Assessed', status_id: 2, is_replicated: '1' })],
      'ready',
      NO_LABELS
    );
    expect(r.type).toBe('—');
    expect(r.program).toBe('—');
    expect(r.leadCenter).toBe('—');
    expect(r.source).toBe('W3/Bilateral');
    expect(r.status).toBe('Quality Assessed');
    expect(r.origin).toBe('Replicated');
  });

  it('origin is New unless is_replicated is 1, "1" or true', () => {
    const out = toDetailRows([row({ is_replicated: 0 }), row({ is_replicated: null }), row({ is_replicated: true })], 'ready', NO_LABELS);
    expect(out.map(r => r.origin)).toEqual(['New', 'New', 'Replicated']);
  });
});

const thirty = (): DetailRow[] =>
  toDetailRows(
    Array.from({ length: 30 }, (_, i) => row({ id: i, result_code: i + 1, title: `Title ${String.fromCharCode(97 + ((i * 7) % 26))}${i}` })),
    'ready',
    NO_LABELS
  );

describe('sortRows + pageOf (S-4.1: whole set, then page)', () => {
  it('sorts 30 rows by title asc and page 1 holds the first 25 of the WHOLE set', () => {
    // Titles are "Title <letter><i>" with letter = (i*7)%26: i=0 -> a0, i=26 -> a26 (182%26=0), i=15 -> b15 (105%26=1) ...
    const sorted = sortRows(thirty(), 'title', 'asc');
    const titles = sorted.map(r => r.title);
    expect(titles.slice(0, 3)).toEqual(['Title a0', 'Title a26', 'Title b15']);
    expect(titles[29]).toBe('Title z11');
    const page = pageOf(sorted, 1, 25);
    expect(page.rows.length).toBe(25);
    expect(page.rows[0].title).toBe('Title a0');
    expect(page.rows.map(r => r.title)).not.toContain('Title z11');
  });

  it('code sorts numerically: 9 before 10 ascending; descending puts 100 first', () => {
    const rows = toDetailRows([row({ result_code: 10 }), row({ result_code: 9 }), row({ result_code: 100 })], 'ready', NO_LABELS);
    expect(sortRows(rows, 'code', 'asc').map(r => r.code)).toEqual(['9', '10', '100']);
    expect(sortRows(rows, 'code', 'desc').map(r => r.code)).toEqual(['100', '10', '9']);
  });

  it('does not mutate the input', () => {
    const rows = toDetailRows([row({ result_code: 2 }), row({ result_code: 1 })], 'ready', NO_LABELS);
    sortRows(rows, 'code', 'asc');
    expect(rows.map(r => r.code)).toEqual(['2', '1']);
  });

  it('pageOf: range, pages and clamping', () => {
    const rows = thirty();
    const p2 = pageOf(rows, 2, 25);
    expect(p2.rows.length).toBe(5);
    expect(p2).toMatchObject({ page: 2, from: 26, to: 30, total: 30, pages: 2 });
    expect(pageOf(rows, 99, 25).page).toBe(2);
    expect(pageOf(rows, -3, 25).page).toBe(1);
    expect(pageOf([], 1, 25)).toMatchObject({ rows: [], from: 0, to: 0, total: 0, pages: 1, page: 1 });
  });
});

describe('searchRows (S-5.1)', () => {
  const rows = (): DetailRow[] => {
    const base = Array.from({ length: 30 }, (_, i) => row({ id: i, result_code: 1000 + i, title: i < 12 ? `Drought tolerance ${i}` : `Other ${i}` }));
    return toDetailRows(base, 'ready', NO_LABELS);
  };

  it('"  DROUGHT " matches the 12 titles starting with Drought', () => {
    expect(searchRows(rows(), '  DROUGHT ').length).toBe(12);
  });

  it('code search matches by substring', () => {
    expect(searchRows(rows(), '1002').map(r => r.code)).toEqual(['1002']);
    expect(searchRows(rows(), '100').length).toBe(10);
  });

  it('blank text returns the same array; no hits returns an empty array', () => {
    const all = rows();
    expect(searchRows(all, '   ')).toBe(all);
    expect(searchRows(all, 'zzzz')).toEqual([]);
  });
});

describe('export (S-8.1, S-8.2)', () => {
  it('toExportRows keys follow R-3 order, the 3 rejection columns after Status (PRE-R-7), plus Link, with the full title and no creator fields', () => {
    const long = 'x'.repeat(300);
    const [r] = toExportRows(toDetailRows([row({ title: long, result_code: 55, version_id: 25 })], 'ready', NO_LABELS), 'https://pr.example');
    expect(Object.keys(r)).toEqual([
      'Code',
      'Title',
      'Type',
      'Level',
      'P/A',
      'Source',
      'Status',
      'Rejection reason',
      'Rejected by',
      'Rejected on',
      'Origin',
      'Lead Center',
      'Contributing Centers',
      'Projects',
      'Phase',
      'Link'
    ]);
    expect(r['Title']).toBe(long);
    expect(r['Link']).toBe('https://pr.example/result/result-detail/55/general-information?phase=25');
    for (const key of Object.keys(r)) expect(key.toLowerCase()).not.toMatch(/creat|email|user/);
  });

  it('S-8.2: map unavailable gives "Unavailable" in both file cells', () => {
    const [r] = toExportRows(toDetailRows([row()], 'error', NO_LABELS), 'https://pr.example');
    expect(r['Contributing Centers']).toBe('Unavailable');
    expect(r['Projects']).toBe('Unavailable');
  });

  it('exportFileName: slug, date, _partial', () => {
    const date = new Date(2026, 9, 16);
    expect(exportFileName('Reporting 2026 - P25', date, false)).toBe('PRMS_portfolio_results_Reporting_2026_-_P25_2026-10-16.xlsx');
    expect(exportFileName('Reporting 2026 - P25', date, true)).toBe('PRMS_portfolio_results_Reporting_2026_-_P25_2026-10-16_partial.xlsx');
  });

  it('resultUrl follows the result-detail route with ?phase=', () => {
    expect(resultUrl(1234, 25, 'https://pr.example')).toBe('https://pr.example/result/result-detail/1234/general-information?phase=25');
  });
});

describe('rejection columns in the export (PRE-R-7, PRE-R-9)', () => {
  const rejected = (id: number, over: Partial<RawResult> = {}) => row({ id, result_code: 200 + id, status_id: 7, status_name: 'Rejected', ...over });
  const fixtureMap = (long = ''): PortfolioResultDimensions => ({
    ...dims(),
    rejections: [
      { resultId: 1, comment: 'Evidence link broken', programCode: 'SP03', programName: 'Climate Action', rejectedAt: '2026-11-10' },
      // Result 2 was rejected twice; the server serves only the newest record (PRE-R-8, DD-3).
      { resultId: 2, comment: 'Newest reason', programCode: 'SP05', programName: 'Policy Innovations', rejectedAt: '2026-11-14' },
      { resultId: 3, comment: null, programCode: null, programName: null, rejectedAt: '2026-11-12' },
      // Result 5 is approved now but was rejected earlier and resubmitted.
      { resultId: 5, comment: 'Old reason', programCode: 'SP03', programName: 'Climate Action', rejectedAt: '2026-10-01' },
      { resultId: 7, comment: long, programCode: 'SP03', programName: 'Climate Action', rejectedAt: '2026-11-15' }
    ]
  });
  const cells = (rows: RawResult[], status: PortfolioDimensionsState['status'], long = '') => {
    const labels = buildDetailLabels(fixtureMap(long));
    return toExportRows(toDetailRows(rows, status, labels), 'https://pr.example').map(r => [r['Rejection reason'], r['Rejected by'], r['Rejected on']]);
  };

  it('rejected row with a full record: reason, "<SP code> - <program name>", date', () => {
    expect(cells([rejected(1)], 'ready')).toEqual([['Evidence link broken', 'SP03 - Climate Action', '2026-11-10']]);
  });

  it('rejected row rejected twice: the newest record as served', () => {
    expect(cells([rejected(2)], 'ready')).toEqual([['Newest reason', 'SP05 - Policy Innovations', '2026-11-14']]);
  });

  it('rejected row with a null comment and a null SP: each missing value reads the dash, the date stays', () => {
    expect(cells([rejected(3)], 'ready')).toEqual([['—', '—', '2026-11-12']]);
  });

  it('rejected row with no record at all: three dashes', () => {
    expect(cells([rejected(4)], 'ready')).toEqual([['—', '—', '—']]);
  });

  it('a non-rejected row reads three dashes even when its id has a record (rejected, then resubmitted)', () => {
    expect(cells([row({ id: 5, status_id: 6, status_name: 'Approved' })], 'ready')).toEqual([['—', '—', '—']]);
  });

  it('rejected row with the map not ready: Unavailable in all three cells (error and loading)', () => {
    expect(cells([rejected(6)], 'error')).toEqual([['Unavailable', 'Unavailable', 'Unavailable']]);
    expect(cells([rejected(6)], 'loading')).toEqual([['Unavailable', 'Unavailable', 'Unavailable']]);
  });

  it('a non-rejected row reads the dash when the map is not ready', () => {
    expect(cells([row({ id: 8 })], 'error')).toEqual([['—', '—', '—']]);
  });

  it('PRE-R-9: a 40,000-character comment is cut to 32,767 characters and keeps its start', () => {
    const [[reason]] = cells([rejected(7)], 'ready', 'a'.repeat(40000));
    expect(reason.length).toBe(32767);
    expect(reason.startsWith('aaaa')).toBe(true);
  });

  it('PRE-R-9: a comment within the limit is not cut', () => {
    const [[reason]] = cells([rejected(7)], 'ready', 'b'.repeat(32767));
    expect(reason.length).toBe(32767);
  });
});

// @akili-spec bugfix/itsm-1987-export-status-label (EXL-T-1)
describe('ITSM-1987 row status label (EXL)', () => {
  const cases: [string, Partial<RawResult>, string][] = [
    ['1 id 5 Pending Review', { status_id: 5, status_name: 'Pending Review' }, 'Pending review'],
    ['2 id "5" Pending Review', { status_id: '5', status_name: 'Pending Review' }, 'Pending review'],
    ['3 no id, padded name', { status_id: undefined, status_name: '  pending REVIEW ' }, 'Pending review'],
    ['4 id "3" Pending Review', { status_id: '3', status_name: 'Pending Review' }, 'Pending review'],
    ['5 id 5 Approved', { status_id: 5, status_name: 'Approved' }, 'Approved'],
    ['6 Editing', { status_id: 1, status_name: 'Editing' }, 'Editing'],
    ['7 Quality Assessed', { status_id: 2, status_name: 'Quality Assessed' }, 'Quality Assessed'],
    ['8 Submitted', { status_id: 3, status_name: 'Submitted' }, 'Submitted'],
    ['9 Discontinued', { status_id: 4, status_name: 'Discontinued' }, 'Discontinued'],
    ['10 Approved', { status_id: 6, status_name: 'Approved' }, 'Approved'],
    ['11 Rejected', { status_id: 7, status_name: 'Rejected' }, 'Rejected'],
    ['12 nothing', { status_id: undefined, status_name: undefined }, 'Editing']
  ];

  it.each(cases)('%s -> label in the screen rows and the Excel Status column', (_name, over, expected) => {
    const detail = toDetailRows([row(over)], 'ready', NO_LABELS);
    expect(detail[0].status).toBe(expected);
    expect(toExportRows(detail, 'https://x')[0].Status).toBe(expected);
  });

  it('keeps Pending Review in the Submitted slot', () => {
    expect(resolveStatusSlot({ status_id: 5, status_name: 'Pending Review' } as RawResult)).toBe('submitted');
  });
});
