import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';

import {
  PortfolioOverviewService,
  PORTFOLIO_PAGE_LIMIT,
  resolveStatusSlot,
  RawResult
} from './portfolio-overview.service';
import { ApiService } from '../../../../../shared/services/api/api.service';
import type { PortfolioResultDimensions } from '../../../../../shared/interfaces/portfolio-result-dimensions.interface';
import type { PortfolioFilterSelection } from './portfolio-filters';

const raw = (over: Partial<RawResult> = {}): RawResult => ({
  submitter: 'SP01',
  submitter_short_name: 'Breeding for Tomorrow',
  result_type: 'Innovation development',
  status_name: 'Editing',
  status_id: '1',
  source_name: 'W1/W2',
  phase_status: 1,
  phase_name: 'Reporting 2026 - P25',
  acronym: 'P25',
  version_id: '36',
  ...over
});

const MOCK_RESULTS: RawResult[] = [
  // W1/W2 items for SP01
  raw({ submitter: 'SP01', status_name: 'Editing', status_id: 1, result_type: 'Innovation development', source_name: 'W1/W2' }),
  raw({ submitter: 'SP01', status_name: 'Submitted', status_id: 3, result_type: 'Policy change', source_name: 'W1/W2' }),
  raw({ submitter: 'SP01', status_name: 'Quality Assessed', status_id: 2, result_type: 'Knowledge product', source_name: 'W1/W2' }),

  // Bilateral items for CIAT center
  raw({ submitter: 'CIAT', submitter_short_name: 'Alliance Bioversity-CIAT', status_name: 'Approved', status_id: 6, result_type: 'Innovation development', source_name: 'W3/Bilaterals' }),
  raw({ submitter: 'CIAT', submitter_short_name: 'Alliance Bioversity-CIAT', status_name: 'Pending Review', status_id: 5, result_type: 'Capacity development', source_name: 'W3/Bilaterals' }),

  // W1/W2 items for SP06
  raw({ submitter: 'SP06', submitter_short_name: 'Climate Action', status_name: 'Approved', status_id: 6, result_type: 'Innovation development', source_name: 'W1/W2' }),
  raw({ submitter: 'SP06', submitter_short_name: 'Climate Action', status_name: 'Rejected', status_id: 7, result_type: 'Policy change', source_name: 'W1/W2' }),
  raw({ submitter: 'SP06', submitter_short_name: 'Climate Action', status_name: 'Discontinued', status_id: 4, result_type: 'Knowledge product', source_name: 'W1/W2' }),

  // Bilateral items for CIMMYT
  raw({ submitter: 'CIMMYT', submitter_short_name: 'CIMMYT International', status_name: 'Approved', status_id: 2, result_type: 'Innovation development', source_name: 'W3/Bilaterals' })
];

const CLOSED_PHASE_ITEMS: RawResult[] = [
  raw({ phase_status: 0, version_id: '34', phase_name: 'Reporting 2025 - P25', result_type: 'Knowledge product' }),
  raw({ phase_status: 0, version_id: '1', phase_name: 'Reporting 2022 - P22', acronym: 'P22' })
];

const EMPTY_DIMENSIONS: PortfolioResultDimensions = {
  versionId: 36,
  phaseName: 'Reporting 2026 - P25',
  projectLinks: [],
  centerLinks: [],
  projects: [],
  centers: [],
  w3ProjectIds: [],
  rejections: []
};

describe('PortfolioOverviewService', () => {
  let service: PortfolioOverviewService;
  let apiMock: {
    authSE: { localStorageUser: { id: number } | null };
    resultsSE: { GET_AllResultsWithUseRole: jest.Mock; GET_PortfolioResultDimensions: jest.Mock };
  };

  const setupService = (items: RawResult[] = [], meta: Record<string, unknown> = {}) => {
    apiMock = {
      authSE: { localStorageUser: { id: 42 } },
      resultsSE: {
        GET_AllResultsWithUseRole: jest.fn().mockReturnValue(of({ response: { items, meta } })),
        // The map request every load() now issues (GLF-T-3); an empty map for the pre-existing cases.
        GET_PortfolioResultDimensions: jest.fn().mockReturnValue(of({ response: EMPTY_DIMENSIONS }))
      }
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        PortfolioOverviewService,
        { provide: ApiService, useValue: apiMock }
      ]
    });

    service = TestBed.inject(PortfolioOverviewService);
    return service;
  };

  describe('initial / empty state', () => {
    beforeEach(() => {
      setupService([]);
    });

    it('initializes default KPI totals when empty', () => {
      const kpis = service.kpiTotals();
      expect(kpis).toEqual({
        totalResults: 0,
        phaseLabel: 'Active Cycle',
        w1w2Count: 0,
        w1w2CategoriesCount: 0,
        bilateralCount: 0,
        activeProgramsCount: 0,
        totalProgramsCount: 13,
        portfolioProgressPercent: 0,
        w1w2New: 0,
        w1w2NewSubmitted: 0,
        w1w2NewEditing: 0,
        w1w2Replicated: 0,
        bilateralNew: 0,
        bilateralNewSplit: [
          { key: 'submitted', label: 'Submitted', count: 0 },
          { key: 'approved', label: 'Approved', count: 0 },
          { key: 'editing', label: 'Editing', count: 0 }
        ],
        bilateralReplicated: 0,
        bilateralReplicatedSplit: [
          { key: 'submitted', label: 'Submitted', count: 0 },
          { key: 'approved', label: 'Approved', count: 0 },
          { key: 'editing', label: 'Editing', count: 0 }
        ]
      });
    });

    it('initializes status segments with 6 zero-count slots in order', () => {
      const segments = service.statusSegments();
      expect(segments.length).toBe(6);
      expect(segments.map(s => s.key)).toEqual(['editing', 'in-qa', 'submitted', 'approved', 'rejected', 'discontinued']);
      expect(segments.every(s => s.count === 0 && s.percent === 0)).toBe(true);
    });

    it('initializes empty arrays for breakdown computeds', () => {
      expect(service.categoryOriginRows()).toEqual([]);
      expect(service.centerDistributionRows()).toEqual([]);
    });
  });

  describe('resolveStatusSlot helper', () => {
    it('correctly maps status names and ids', () => {
      expect(resolveStatusSlot(raw({ status_id: 1, status_name: 'Editing' }))).toBe('editing');
      expect(resolveStatusSlot(raw({ status_id: 1, status_name: 'Draft' }))).toBe('editing');
      expect(resolveStatusSlot(raw({ status_id: 2, status_name: 'Quality Assessed' }))).toBe('in-qa');
      expect(resolveStatusSlot(raw({ status_id: 2, status_name: 'In QA' }))).toBe('in-qa');
      expect(resolveStatusSlot(raw({ status_id: 3, status_name: 'Submitted' }))).toBe('submitted');
      expect(resolveStatusSlot(raw({ status_id: 5, status_name: 'Pending Review' }))).toBe('submitted');
      expect(resolveStatusSlot(raw({ status_id: 6, status_name: 'Approved' }))).toBe('approved');
      expect(resolveStatusSlot(raw({ status_id: 2, status_name: 'Approved' }))).toBe('approved');
      expect(resolveStatusSlot(raw({ status_id: 7, status_name: 'Rejected' }))).toBe('rejected');
      expect(resolveStatusSlot(raw({ status_id: 4, status_name: 'Discontinued' }))).toBe('discontinued');
      // Fallback
      expect(resolveStatusSlot(raw({ status_id: 99, status_name: 'Unknown Status' }))).toBe('editing');
    });
  });

  describe('KPI Totals computation (POV-R-1)', () => {
    beforeEach(() => {
      setupService(MOCK_RESULTS);
      service.load();
    });

    it('computes accurate executive KPI card figures', () => {
      const kpis = service.kpiTotals();
      expect(kpis.totalResults).toBe(9);
      expect(kpis.phaseLabel).toBe('Reporting 2026 - P25');

      // W1/W2 count = 6 (SP01: 3, SP06: 3)
      expect(kpis.w1w2Count).toBe(6);
      // W1/W2 distinct categories: Innovation development, Policy change, Knowledge product = 3
      expect(kpis.w1w2CategoriesCount).toBe(3);

      // Bilateral count = 3 (CIAT: 2, CIMMYT: 1)
      expect(kpis.bilateralCount).toBe(3);

      // Active programs in rows = SP01, CIAT, SP06, CIMMYT = 4
      expect(kpis.activeProgramsCount).toBe(4);
      expect(kpis.totalProgramsCount).toBe(13);

      // Completed results: SP01 Submitted (3), SP01 QA (2), CIAT Approved (6), SP06 Approved (6), CIMMYT Approved (2) = 5 of 9 = 56%
      expect(kpis.portfolioProgressPercent).toBe(56);
    });
  });

  describe('Status Segments (POV-R-2)', () => {
    beforeEach(() => {
      setupService(MOCK_RESULTS);
      service.load();
    });

    it('computes 6 status segments with accurate counts, percentages, and tokens', () => {
      const segments = service.statusSegments();
      expect(segments.length).toBe(6);

      const segmentMap = new Map(segments.map(s => [s.key, s]));

      // editing: SP01 Editing = 1 (11%)
      expect(segmentMap.get('editing')).toEqual({
        key: 'editing',
        label: 'Editing',
        count: 1,
        percent: 11,
        bg: '#F5F3FF',
        fg: '#6B46E5'
      });

      // in-qa: SP01 QA = 1 (11%)
      expect(segmentMap.get('in-qa')?.count).toBe(1);
      expect(segmentMap.get('in-qa')?.bg).toBe('#EDE9FE');

      // submitted: SP01 Submitted (1) + CIAT Pending Review (1) = 2 (22%)
      expect(segmentMap.get('submitted')?.count).toBe(2);
      expect(segmentMap.get('submitted')?.percent).toBe(22);

      // approved: CIAT Approved (1) + SP06 Approved (1) + CIMMYT Approved (1) = 3 (33%)
      expect(segmentMap.get('approved')?.count).toBe(3);
      expect(segmentMap.get('approved')?.percent).toBe(33);

      // rejected: SP06 Rejected = 1 (11%)
      expect(segmentMap.get('rejected')?.count).toBe(1);
      expect(segmentMap.get('rejected')?.percent).toBe(11);

      // discontinued: SP06 Discontinued = 1 (11%)
      expect(segmentMap.get('discontinued')?.count).toBe(1);
      expect(segmentMap.get('discontinued')?.percent).toBe(11);
    });
  });

  describe('Category Origin Rows (POV-R-3)', () => {
    beforeEach(() => {
      setupService(MOCK_RESULTS);
      service.load();
    });

    it('computes category breakdowns split by W1/W2 and bilateral', () => {
      const originRows = service.categoryOriginRows();
      expect(originRows.length).toBeGreaterThan(0);

      // Categories sorted by total count desc
      // Innovation development: W1/W2 = 2 (SP01, SP06), Bilateral = 2 (CIAT, CIMMYT), Total = 4
      const innov = originRows.find(r => r.category === 'Innovation development');
      expect(innov).toEqual({
        category: 'Innovation development',
        w1w2Count: 2,
        bilateralCount: 2,
        total: 4
      });

      // Policy change: W1/W2 = 2 (SP01, SP06), Bilateral = 0, Total = 2
      const policy = originRows.find(r => r.category === 'Policy change');
      expect(policy).toEqual({
        category: 'Policy change',
        w1w2Count: 2,
        bilateralCount: 0,
        total: 2
      });

      // Capacity development: W1/W2 = 0, Bilateral = 1 (CIAT), Total = 1
      const capDev = originRows.find(r => r.category === 'Capacity development');
      expect(capDev).toEqual({
        category: 'Capacity development',
        w1w2Count: 0,
        bilateralCount: 1,
        total: 1
      });
    });
  });

  describe('Center Distribution Rows (POV-R-5)', () => {
    beforeEach(() => {
      setupService(MOCK_RESULTS);
      service.load();
    });

    it('computes bilateral center distribution sorted by count desc', () => {
      const centers = service.centerDistributionRows();
      expect(centers.length).toBe(2);

      // CIAT has 2 bilateral items (1 approved), percent = round(2/3 * 100) = 67%
      expect(centers[0]).toEqual({
        centerId: 'CIAT',
        centerName: 'Alliance Bioversity-CIAT',
        count: 2,
        approvedCount: 1,
        percent: 67
      });

      // CIMMYT has 1 bilateral item (1 approved), percent = round(1/3 * 100) = 33%
      expect(centers[1]).toEqual({
        centerId: 'CIMMYT',
        centerName: 'CIMMYT International',
        count: 1,
        approvedCount: 1,
        percent: 33
      });
    });
  });

  describe('Phase Scoping and Resilience (POV-R-8)', () => {
    it('scopes calculations strictly to open phase and ignores closed phases in payload', () => {
      setupService([...MOCK_RESULTS, ...CLOSED_PHASE_ITEMS]);
      service.load();

      expect(service.kpiTotals().totalResults).toBe(9);
      expect(service.closedPhase()).toBe(false);
    });

    it('falls back to latest closed phase when no open phase exists', () => {
      setupService(CLOSED_PHASE_ITEMS);
      service.load();

      expect(service.closedPhase()).toBe(true);
      expect(service.kpiTotals().totalResults).toBe(1);
      expect(service.phaseName()).toBe('Reporting 2025 - P25');
    });

    it('handles session errors gracefully and sets error signal', () => {
      setupService();
      apiMock.authSE.localStorageUser = null;
      service.load();

      expect(service.error()).toBe('Your session could not be read. Please sign in again.');
      expect(service.kpiTotals().totalResults).toBe(0);
      expect(apiMock.resultsSE.GET_AllResultsWithUseRole).not.toHaveBeenCalled();
    });

    it('handles API failure and sets error message', () => {
      setupService();
      apiMock.resultsSE.GET_AllResultsWithUseRole.mockReturnValue(throwError(() => new Error('API failure')));
      service.load();

      expect(service.error()).toBe('The portfolio figures could not be loaded.');
      expect(service.loading()).toBe(false);
      expect(service.kpiTotals().totalResults).toBe(0);
    });
  });

  describe('versionId — version of the page rows (TKP-P-10)', () => {
    it('is null before any load', () => {
      setupService();
      expect(service.versionId()).toBeNull();
    });

    it('is the version_id of the open phase rows, read from a string', () => {
      setupService([{ version_id: '36', phase_status: 1 }, { version_id: '36', phase_status: 1 }, { version_id: '34', phase_status: 0 }]);
      service.load();

      expect(service.versionId()).toBe(36);
    });

    it('is the newest version on a closed phase', () => {
      setupService([
        { version_id: '34', phase_status: 0 },
        { version_id: '1', phase_status: 0 }
      ]);
      service.load();

      expect(service.closedPhase()).toBe(true);
      expect(service.versionId()).toBe(34);
    });

    it('is null when the rows carry no usable version_id', () => {
      setupService([{ phase_status: 1 }]);
      service.load();

      expect(service.versionId()).toBeNull();
    });
  });

  describe('fetchedCount — rows actually fetched, before phase filtering (REQ-3-S1)', () => {
    it('reports the raw fetched-item count, distinct from the open-phase-filtered total()', () => {
      // 9 open-phase rows + 2 closed-phase rows fetched in the same page — fetchedCount must be 11
      // (raw fetch size), while total() stays 9 (post-open-phase-filter). The two must differ, or
      // the test cannot distinguish the fix from the bug it replaces.
      setupService([...MOCK_RESULTS, ...CLOSED_PHASE_ITEMS]);
      service.load();

      expect(service.fetchedCount()).toBe(11);
      expect(service.total()).toBe(9);
      expect(service.fetchedCount()).not.toBe(service.total());
    });

    it('resets fetchedCount to 0 when the session cannot be read', () => {
      setupService();
      apiMock.authSE.localStorageUser = null;
      service.load();

      expect(service.fetchedCount()).toBe(0);
    });
  });

  describe('Performance (POV-NFR-1)', () => {
    it('aggregates a 20,000-item dataset without degrading super-linearly', () => {
      const largeItems: RawResult[] = [];
      const statuses = [
        { id: 1, name: 'Editing' },
        { id: 2, name: 'Quality Assessed' },
        { id: 3, name: 'Submitted' },
        { id: 6, name: 'Approved' }
      ];
      const categories = ['Knowledge product', 'Innovation development', 'Policy change', 'Capacity development'];
      const programs = ['SP01', 'SP02', 'SP03', 'SP04', 'SP05', 'SP06', 'SP07', 'SP08', 'SP09', 'SP10', 'SP11', 'SP12', 'SP13'];

      for (let i = 0; i < PORTFOLIO_PAGE_LIMIT; i++) {
        const status = statuses[i % statuses.length];
        const prog = programs[i % programs.length];
        const cat = categories[i % categories.length];
        const isBilateral = i % 4 === 0;

        largeItems.push(
          raw({
            submitter: prog,
            result_type: cat,
            status_id: status.id,
            status_name: status.name,
            source_name: isBilateral ? 'W3/Bilaterals' : 'W1/W2'
          })
        );
      }

      setupService(largeItems);

      const start = performance.now();
      service.load();

      // Read all computeds to trigger lazy evaluation
      const kpis = service.kpiTotals();
      const segments = service.statusSegments();
      const origins = service.categoryOriginRows();
      const centers = service.centerDistributionRows();
      const elapsed = performance.now() - start;

      expect(kpis.totalResults).toBe(20000);
      expect(segments.length).toBe(6);
      expect(origins.length).toBe(4);
      expect(centers.length).toBe(13);
      // Wall clock on a shared CI runner measures the runner, not the aggregation: this ran in
      // ~1.08s on staging under 550 suites of parallel-worker contention against a 1s budget,
      // while the same work takes tens of milliseconds in isolation. The ceiling is therefore set
      // to catch the regression that matters — an accidental O(n^2) pass over the 20k rows, which
      // costs seconds, not milliseconds — rather than to police the machine.
      expect(elapsed).toBeLessThan(5000);
    });
  });

  describe('KPI breakdown — new/replicated × submitted/editing (POVKB-R-1..R-3, R-6)', () => {
    const w12 = (over: Partial<RawResult> = {}) => raw({ source_name: 'W1/W2', ...over });
    const w3 = (over: Partial<RawResult> = {}) => raw({ source_name: 'W3/Bilaterals', ...over });
    const sum = (split: { count: number }[]) => split.reduce((n, p) => n + p.count, 0);
    const counts = (split: { key: string; count: number }[]) =>
      Object.fromEntries(split.map(p => [p.key, p.count]));

    it('classifies is_replicated encodings: 1, "1", true are replicated; 0, "0", null, absent are new', () => {
      const flags: unknown[] = [1, '1', true, 0, '0', null, undefined];
      setupService(flags.map(f => w12({ is_replicated: f as RawResult['is_replicated'] })));
      service.load();
      const k = service.kpiTotals();
      expect(k.w1w2Replicated).toBe(3);
      expect(k.w1w2New).toBe(4);
    });

    it('R-2 fixture: W1/W2 7 = New 4 (Submitted 2 + Editing 2) + Replicated 3', () => {
      setupService([
        w12({ status_id: 1, status_name: 'Editing', is_replicated: 0 }),
        w12({ status_id: 1, status_name: 'Editing', is_replicated: '0' }),
        w12({ status_id: 3, status_name: 'Submitted', is_replicated: 0 }),
        w12({ status_id: 2, status_name: 'Quality Assessed', is_replicated: 0 }),
        w12({ status_id: 1, status_name: 'Editing', is_replicated: 1 }),
        w12({ status_id: 3, status_name: 'Submitted', is_replicated: '1' }),
        w12({ status_id: 2, status_name: 'Quality Assessed', is_replicated: true })
      ]);
      service.load();
      const k = service.kpiTotals();
      expect(k.w1w2Count).toBe(7);
      expect(k.w1w2New).toBe(4);
      expect(k.w1w2NewSubmitted).toBe(2);
      expect(k.w1w2NewEditing).toBe(2);
      expect(k.w1w2Replicated).toBe(3);
    });

    it('R-3 fixture: W3 4 = New 2 (Submitted 1 + Editing 1) + Replicated 2', () => {
      setupService([
        w3({ status_id: 1, status_name: 'Editing', is_replicated: 0 }),
        w3({ status_id: 6, status_name: 'Approved', is_replicated: 0 }),
        w3({ status_id: 1, status_name: 'Editing', is_replicated: 1 }),
        w3({ status_id: 6, status_name: 'Approved', is_replicated: '1' })
      ]);
      service.load();
      const k = service.kpiTotals();
      expect(k.bilateralCount).toBe(4);
      expect(k.bilateralNew).toBe(2);
      expect(counts(k.bilateralNewSplit)).toEqual({ submitted: 0, approved: 1, editing: 1 });
      expect(k.bilateralReplicated).toBe(2);
    });

    it('PCA-R-3: W3 splits by status slot on both lines; status 2 is not Approved', () => {
      setupService([
        w3({ status_id: 5, status_name: 'Pending Review', is_replicated: 0 }),
        w3({ status_id: 6, status_name: 'Approved', is_replicated: 0 }),
        w3({ status_id: 6, status_name: 'Approved', is_replicated: 0 }),
        w3({ status_id: 2, status_name: 'Quality Assessed', is_replicated: 0 }),
        w3({ status_id: 1, status_name: 'Editing', is_replicated: 0 }),
        w3({ status_id: 1, status_name: 'Editing', is_replicated: 0 }),
        w3({ status_id: 1, status_name: 'Editing', is_replicated: 0 }),
        ...[1, 2, 3, 4].map(() => w3({ status_id: 6, status_name: 'Approved', is_replicated: 1 })),
        w3({ status_id: 7, status_name: 'Rejected', is_replicated: 1 }),
        w3({ status_id: 1, status_name: 'Editing', is_replicated: 1 }),
        w3({ status_id: 1, status_name: 'Editing', is_replicated: 1 })
      ]);
      service.load();
      const k = service.kpiTotals();
      expect(k.bilateralNewSplit.map(p => [p.label, p.count])).toEqual([
        ['Submitted', 1],
        ['Approved', 2],
        ['Editing', 3],
        ['Quality Assessed', 1]
      ]);
      expect(k.bilateralReplicatedSplit.map(p => [p.label, p.count])).toEqual([
        ['Submitted', 0],
        ['Approved', 4],
        ['Editing', 2],
        ['Rejected', 1]
      ]);
      expect(sum(k.bilateralNewSplit)).toBe(k.bilateralNew);
      expect(sum(k.bilateralReplicatedSplit)).toBe(k.bilateralReplicated);
    });

    it('PCA-R-1: kpiTotals carries no percentage or Centers-count fields', () => {
      setupService([w3({ status_id: 6, is_replicated: 0 }), w12({ status_id: 3 })]);
      service.load();
      const k = service.kpiTotals() as unknown as Record<string, unknown>;
      expect('w1w2SubmittedPercent' in k).toBe(false);
      expect('bilateralApprovedPercent' in k).toBe(false);
      expect('bilateralCentersCount' in k).toBe(false);
    });

    it('keeps every row in exactly one bucket on mixed data (invariants + 4-part total)', () => {
      setupService([
        ...MOCK_RESULTS,
        w12({ status_id: 1, is_replicated: 1 }),
        w12({ status_id: undefined, is_replicated: 0 }),
        w3({ status_id: 1, is_replicated: '1' }),
        w3({ status_id: 3, is_replicated: null })
      ]);
      service.load();
      const k = service.kpiTotals();
      expect(k.w1w2New + k.w1w2Replicated).toBe(k.w1w2Count);
      expect(k.w1w2NewSubmitted + k.w1w2NewEditing).toBe(k.w1w2New);
      expect(k.bilateralNew + k.bilateralReplicated).toBe(k.bilateralCount);
      expect(sum(k.bilateralNewSplit)).toBe(k.bilateralNew);
      expect(sum(k.bilateralReplicatedSplit)).toBe(k.bilateralReplicated);
      expect(k.w1w2New + k.w1w2Replicated + k.bilateralNew + k.bilateralReplicated).toBe(k.totalResults);
      expect(k.w1w2Count + k.bilateralCount).toBe(k.totalResults);
    });

    it('returns 0 (not NaN/undefined) for every bilateral field when there are no W3 rows', () => {
      setupService([w12({ is_replicated: 0 })]);
      service.load();
      const k = service.kpiTotals();
      expect(k.bilateralNew).toBe(0);
      expect(sum(k.bilateralNewSplit)).toBe(0);
      expect(sum(k.bilateralReplicatedSplit)).toBe(0);
      expect(k.bilateralReplicated).toBe(0);
    });

    it('closed-phase fallback tallies only the newest version', () => {
      setupService([
        w12({ phase_status: 0, version_id: '34', is_replicated: 1 }),
        w12({ phase_status: 0, version_id: '1', is_replicated: 0 }),
        w12({ phase_status: 0, version_id: '1', is_replicated: 0 })
      ]);
      service.load();
      const k = service.kpiTotals();
      expect(service.closedPhase()).toBe(true);
      expect(k.w1w2Replicated).toBe(1);
      expect(k.w1w2New).toBe(0);
    });
  });
});

describe('PortfolioOverviewService — global filters (GLF-T-3)', () => {
  let service: PortfolioOverviewService;
  let api: {
    authSE: { localStorageUser: { id: number } | null };
    resultsSE: { GET_AllResultsWithUseRole: jest.Mock; GET_PortfolioResultDimensions: jest.Mock };
  };

  // 10 rows, 4 of them Editing (ids 1, 3, 7, 9). Programs SP01/SP02/SP03 for W1/W2, Center codes for W3.
  const FIXTURE: RawResult[] = [
    raw({ id: 1, submitter: 'SP01', status_id: 1, status_name: 'Editing', result_type: 'Innovation development', source_name: 'W1/W2', is_replicated: 0 }),
    raw({ id: 2, submitter: 'SP01', status_id: 3, status_name: 'Submitted', result_type: 'Policy change', source_name: 'W1/W2', is_replicated: 0 }),
    raw({ id: 3, submitter: 'SP02', status_id: 1, status_name: 'Editing', result_type: 'Knowledge product', source_name: 'W1/W2', is_replicated: 1 }),
    raw({ id: 4, submitter: 'SP02', status_id: 6, status_name: 'Approved', result_type: 'Innovation development', source_name: 'W1/W2', is_replicated: 0 }),
    raw({ id: 5, submitter: 'SP02', status_id: 2, status_name: 'Quality Assessed', result_type: 'Policy change', source_name: 'W1/W2', is_replicated: 0 }),
    raw({ id: 6, submitter: 'SP03', status_id: 7, status_name: 'Rejected', result_type: 'Knowledge product', source_name: 'W1/W2', is_replicated: 0 }),
    raw({ id: 7, submitter: 'CIAT', status_id: 1, status_name: 'Editing', result_type: 'Innovation development', source_name: 'W3/Bilaterals', is_replicated: 0 }),
    raw({ id: 8, submitter: 'CIAT', status_id: 6, status_name: 'Approved', result_type: 'Capacity development', source_name: 'W3/Bilaterals', is_replicated: 1 }),
    raw({ id: 9, submitter: 'CIMMYT', status_id: 1, status_name: 'Editing', result_type: 'Innovation development', source_name: 'W3/Bilaterals', is_replicated: 0 }),
    raw({ id: 10, submitter: 'SP03', status_id: 4, status_name: 'Discontinued', result_type: 'Policy change', source_name: 'W1/W2', is_replicated: 0 })
  ];

  const MAP: PortfolioResultDimensions = {
    versionId: 36,
    phaseName: 'Reporting 2026 - P25',
    projectLinks: [
      [1, 100],
      [2, 100],
      [7, 200]
    ],
    centerLinks: [
      [1, 'CENTER-03'],
      [7, 'CENTER-03'],
      [8, 'CENTER-05']
    ],
    projects: [
      { id: 100, shortName: 'P-100', fullName: 'Project one hundred' },
      { id: 200, shortName: 'P-200', fullName: null }
    ],
    centers: [
      { code: 'CENTER-03', acronym: 'CIAT', name: 'Alliance' },
      { code: 'CENTER-05', acronym: 'CIMMYT', name: 'CIMMYT' }
    ],
    w3ProjectIds: [100, 200],
    rejections: []
  };

  type MapEnvelope = { response?: PortfolioResultDimensions };

  const sel = (over: Partial<Record<keyof PortfolioFilterSelection, string[]>>): PortfolioFilterSelection => ({
    program: new Set(over.program ?? []),
    project: new Set(over.project ?? []),
    center: new Set(over.center ?? []),
    typology: new Set(over.typology ?? []),
    status: new Set(over.status ?? []),
    funding: new Set(over.funding ?? []),
    origin: new Set(over.origin ?? [])
  });

  const ids = () => service.filteredRows().map(r => r.id);

  const setup = (items: RawResult[] = FIXTURE, meta: Record<string, unknown> = {}) => {
    api = {
      authSE: { localStorageUser: { id: 42 } },
      resultsSE: {
        GET_AllResultsWithUseRole: jest.fn().mockReturnValue(of({ response: { items, meta } })),
        GET_PortfolioResultDimensions: jest.fn().mockReturnValue(of({ response: MAP }))
      }
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [PortfolioOverviewService, { provide: ApiService, useValue: api }] });
    service = TestBed.inject(PortfolioOverviewService);
    return service;
  };

  describe('PFF-R-2 funding filter on the service totals', () => {
    it('120 W1/W2 + 288 W3, funding=bilateral: total 288, bilateral 288, w1w2 0', () => {
      const w1w2Rows = Array.from({ length: 120 }, () => raw({ source_name: 'W1/W2' }));
      const w3Rows = Array.from({ length: 288 }, (_, i) => raw({ source_name: i % 2 ? ' W3/Bilaterals ' : 'W3/Bilaterals' }));
      setup([...w1w2Rows, ...w3Rows]);
      service.load();
      expect(service.kpiTotals().totalResults).toBe(408);
      service.setSelection(sel({ funding: ['bilateral'] }));
      const k = service.kpiTotals();
      expect(k.totalResults).toBe(288);
      expect(k.bilateralCount).toBe(288);
      expect(k.w1w2Count).toBe(0);
    });
  });

  describe('S-4.1 reconciliation under a selection', () => {
    beforeEach(() => {
      setup();
      service.load();
    });

    it('with Status = {editing}, every figure reads the 4 filtered rows', () => {
      service.setSelection(sel({ status: ['editing'] }));
      const k = service.kpiTotals();
      expect(service.filteredTotal()).toBe(4);
      expect(k.totalResults).toBe(4);
      expect(service.statusSegments().reduce((n, s) => n + s.count, 0)).toBe(4);
      expect(k.w1w2New + k.w1w2Replicated + k.bilateralNew + k.bilateralReplicated).toBe(4);
      expect(k.w1w2Count + k.bilateralCount).toBe(4);
      expect(service.totals()[0].n).toBe(4);
      expect(service.categoryBars().reduce((n, b) => n + b.n, 0)).toBe(4);
      expect(service.categoryOriginRows().reduce((n, r) => n + r.total, 0)).toBe(4);
      expect(service.bilateralTotal()).toBe(2);
      expect(service.centerDistributionRows().reduce((n, r) => n + r.count, 0)).toBe(2);
      expect(service.bilateralBars().reduce((n, b) => n + b.n, 0)).toBe(2);
    });

    it('keeps the unfiltered guards on the open-phase rows (R-15)', () => {
      service.setSelection(sel({ status: ['editing'] }));
      expect(service.total()).toBe(10);
      expect(service.openRows().length).toBe(10);
      expect(service.fetchedCount()).toBe(10);
      expect(service.isPartial()).toBe(false);
      expect(service.versionId()).toBe(36);
      expect(service.phaseName()).toBe('Reporting 2026 - P25');
      expect(service.closedPhase()).toBe(false);
    });

    it('Clear all restores the unfiltered figures exactly', () => {
      const before = service.kpiTotals();
      const beforeSegments = service.statusSegments();
      service.setSelection(sel({ status: ['editing'], program: ['SP01'] }));
      expect(service.kpiTotals()).not.toEqual(before);
      service.clearAll();
      expect(service.kpiTotals()).toEqual(before);
      expect(service.statusSegments()).toEqual(beforeSegments);
      expect(service.filteredTotal()).toBe(10);
    });

    it('ANDs across dimensions and ORs inside one', () => {
      service.setSelection(sel({ program: ['SP01', 'SP02'], status: ['editing'] }));
      expect(ids()).toEqual([1, 3]);
    });

    it('filters by a normalized type name (Typology)', () => {
      service.setSelection(sel({ typology: ['policy change'] }));
      expect(ids()).toEqual([2, 5, 10]);
    });

    it('is the very same row list when nothing is selected', () => {
      expect(service.filteredRows()).toBe(service.openRows());
    });
  });

  describe('mutators', () => {
    beforeEach(() => {
      setup();
      service.load();
    });

    it('toggleValue adds, then removes, a value; clearDimension empties one dimension', () => {
      service.toggleValue('program', 'SP01');
      service.toggleValue('program', 'SP02');
      service.toggleValue('status', 'editing');
      expect([...service.selection().program]).toEqual(['SP01', 'SP02']);
      service.toggleValue('program', 'SP01');
      expect([...service.selection().program]).toEqual(['SP02']);
      service.clearDimension('status');
      expect(service.selection().status.size).toBe(0);
      expect(service.selection().program.size).toBe(1);
    });

    it('never mutates a previously read selection', () => {
      const first = service.selection();
      service.toggleValue('program', 'SP01');
      expect(first.program.size).toBe(0);
    });
  });

  describe('PSB-R-1 Origin as a global filter on the service (PSB-T-1)', () => {
    // Wire shapes of is_replicated (P-10): 1, '1', true = Replicated; 0 and null = New. W1/W2 and W3 mixed.
    const ORIGIN_FIXTURE: RawResult[] = [
      raw({ id: 1, source_name: 'W1/W2', status_id: 1, status_name: 'Editing', is_replicated: 1 }),
      raw({ id: 2, source_name: 'W1/W2', status_id: 3, status_name: 'Submitted', is_replicated: '1' }),
      raw({ id: 3, source_name: 'W3/Bilaterals', status_id: 5, status_name: 'Pending Review', is_replicated: true }),
      raw({ id: 4, source_name: 'W3/Bilaterals', status_id: 5, status_name: 'Pending Review', is_replicated: 0 }),
      raw({ id: 5, source_name: 'W3/Bilaterals', status_id: 1, status_name: 'Editing', is_replicated: null })
    ];

    beforeEach(() => {
      setup(ORIGIN_FIXTURE);
      service.load();
    });

    it('S-1.1: the filtered total under Origin = New is 2 (rows 4, 5) and equals the deck New figure; Replicated is 3', () => {
      const deck = service.kpiTotals();
      expect(deck.w1w2New + deck.bilateralNew).toBe(2);
      expect(deck.w1w2Replicated + deck.bilateralReplicated).toBe(3);
      service.setSelection(sel({ origin: ['new'] }));
      expect(service.filteredTotal()).toBe(2);
      expect(service.filteredTotal()).toBe(deck.w1w2New + deck.bilateralNew);
      expect(ids()).toEqual([4, 5]);
      service.setSelection(sel({ origin: ['replicated'] }));
      expect(service.filteredTotal()).toBe(3);
      expect(ids()).toEqual([1, 2, 3]);
    });

    it('S-1.3 (falsifier e): both origins give the same rows as no origin', () => {
      const before = ids();
      service.setSelection(sel({ origin: ['new', 'replicated'] }));
      expect(ids()).toEqual(before);
      expect(ids()).toEqual([1, 2, 3, 4, 5]);
    });

    it('S-1.2: reconcile drops an unknown origin value and keeps the known one', () => {
      service.setSelection(sel({ origin: ['foo', 'new'] }));
      expect([...service.selection().origin]).toEqual(['new']);
      service.setSelection(sel({ origin: ['foo'] }));
      expect(service.selection().origin.size).toBe(0);
    });

    it('PSB-R-5 parity: with no filter the deck splits, status segments and rows are the pre-change values', () => {
      const k = service.kpiTotals();
      expect(k.totalResults).toBe(5);
      expect([k.w1w2New, k.w1w2NewSubmitted, k.w1w2NewEditing, k.w1w2Replicated]).toEqual([0, 0, 0, 2]);
      expect([k.bilateralNew, k.bilateralReplicated]).toEqual([2, 1]);
      expect(k.bilateralNewSplit.map(p => [p.key, p.count])).toEqual([
        ['submitted', 1],
        ['approved', 0],
        ['editing', 1]
      ]);
      expect(k.bilateralReplicatedSplit.map(p => [p.key, p.count])).toEqual([
        ['submitted', 1],
        ['approved', 0],
        ['editing', 0]
      ]);
      expect(service.statusSegments().map(s => [s.key, s.count])).toEqual([
        ['editing', 2],
        ['in-qa', 0],
        ['submitted', 3],
        ['approved', 0],
        ['rejected', 0],
        ['discontinued', 0]
      ]);
      expect(service.filteredRows()).toBe(service.openRows());
    });
  });

  describe('PSB-R-2 S-2.5 toggleFromW3Block: one write, Funding becomes W3/Bilateral on a press that turns a value on (OD-1)', () => {
    beforeEach(() => {
      setup();
      service.load();
    });

    const writes = () => jest.spyOn(service.selection, 'set');

    it('falsifier c: status on with Funding {w1w2} -> Funding exactly {bilateral}, status set, ONE selection.set', () => {
      service.setSelection(sel({ funding: ['w1w2'] }));
      const spy = writes();
      service.toggleFromW3Block('status', 'submitted');
      expect([...service.selection().funding]).toEqual(['bilateral']);
      expect([...service.selection().status]).toEqual(['submitted']);
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('Funding empty -> Funding {bilateral}; New then Pending review keep both and one write per press (Nicoleta path, S-2.1)', () => {
      const spy = writes();
      service.toggleFromW3Block('origin', 'new');
      service.toggleFromW3Block('status', 'submitted');
      expect([...service.selection().origin]).toEqual(['new']);
      expect([...service.selection().status]).toEqual(['submitted']);
      expect([...service.selection().funding]).toEqual(['bilateral']);
      expect(spy).toHaveBeenCalledTimes(2);
    });

    it('Funding {w1w2, bilateral} turning a value on -> Funding exactly {bilateral}', () => {
      service.setSelection(sel({ funding: ['w1w2', 'bilateral'] }));
      service.toggleFromW3Block('origin', 'replicated');
      expect([...service.selection().funding]).toEqual(['bilateral']);
    });

    it('Funding already exactly {bilateral} stays so, and the value is added in one write', () => {
      service.setSelection(sel({ funding: ['bilateral'] }));
      const spy = writes();
      service.toggleFromW3Block('status', 'in-qa');
      expect([...service.selection().funding]).toEqual(['bilateral']);
      expect([...service.selection().status]).toEqual(['in-qa']);
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('falsifier d, BUT: turning a value OFF leaves Funding unchanged (even {bilateral, w1w2})', () => {
      service.setSelection(sel({ funding: ['bilateral', 'w1w2'], status: ['submitted'], origin: ['new'] }));
      service.toggleFromW3Block('status', 'submitted');
      expect([...service.selection().status]).toEqual([]);
      expect([...service.selection().funding]).toEqual(['bilateral', 'w1w2']);
      service.toggleFromW3Block('origin', 'new');
      expect([...service.selection().origin]).toEqual([]);
      expect([...service.selection().funding]).toEqual(['bilateral', 'w1w2']);
    });

    it('keeps every other dimension and never mutates a previously read selection', () => {
      service.setSelection(sel({ program: ['SP01'], center: ['CENTER-03'], typology: ['policy change'] }));
      const first = service.selection();
      service.toggleFromW3Block('status', 'submitted');
      expect([...service.selection().program]).toEqual(['SP01']);
      expect([...service.selection().center]).toEqual(['CENTER-03']);
      expect([...service.selection().typology]).toEqual(['policy change']);
      expect(first.status.size).toBe(0);
      expect(first.funding.size).toBe(0);
    });
  });

  describe('R-13 / DD-4 the dimensions map request', () => {
    it('is requested exactly once after load, for the page version, and once more per retryDimensions()', () => {
      setup();
      service.load();
      expect(api.resultsSE.GET_PortfolioResultDimensions).toHaveBeenCalledTimes(1);
      expect(api.resultsSE.GET_PortfolioResultDimensions).toHaveBeenCalledWith(36);
      expect(service.dimensions().status).toBe('ready');
      service.retryDimensions();
      expect(api.resultsSE.GET_PortfolioResultDimensions).toHaveBeenCalledTimes(2);
    });

    it('is not requested when the page has no rows, nor when the session cannot be read', () => {
      setup([]);
      service.load();
      expect(api.resultsSE.GET_PortfolioResultDimensions).not.toHaveBeenCalled();
      expect(service.dimensions().status).toBe('idle');

      setup();
      api.authSE.localStorageUser = null;
      service.load();
      expect(api.resultsSE.GET_PortfolioResultDimensions).not.toHaveBeenCalled();
    });

    it('is not requested when the rows request fails', () => {
      setup();
      api.resultsSE.GET_AllResultsWithUseRole.mockReturnValue(throwError(() => new Error('boom')));
      service.load();
      expect(api.resultsSE.GET_PortfolioResultDimensions).not.toHaveBeenCalled();
    });

    it('ignores a superseded response (an older token)', () => {
      setup();
      const older = new Subject<MapEnvelope>();
      const newer = new Subject<MapEnvelope>();
      api.resultsSE.GET_PortfolioResultDimensions.mockReturnValueOnce(older).mockReturnValueOnce(newer);
      service.load();
      service.retryDimensions();
      expect(service.dimensions().status).toBe('loading');

      newer.next({ response: MAP });
      older.next({ response: { ...MAP, centerLinks: [], centers: [] } });

      expect(service.dimensions().status).toBe('ready');
      expect(service.dimensions().map?.centerLinks.length).toBe(3);
    });

    it('a late response of a superseded load() does not land on the new rows', () => {
      setup();
      const stale = new Subject<MapEnvelope>();
      api.resultsSE.GET_PortfolioResultDimensions.mockReturnValueOnce(stale);
      service.load();
      service.load();
      expect(service.dimensions().status).toBe('ready');
      stale.next({ response: { ...MAP, centerLinks: [] } });
      expect(service.dimensions().map?.centerLinks.length).toBe(3);
    });
  });

  describe('Project and Center through the map (DD-2, DD-5)', () => {
    it('filtersPending while the map is loading: no row is shown as a match or a miss', () => {
      setup();
      api.resultsSE.GET_PortfolioResultDimensions.mockReturnValue(new Subject<MapEnvelope>());
      service.load();
      service.setSelection(sel({ center: ['CENTER-03'] }));
      expect(service.filtersPending()).toBe(true);
      expect(service.filteredRows()).not.toBe(service.openRows());
      expect(service.filteredTotal()).toBe(0);
    });

    it('is not pending for Program, Typology or Status while the map is loading', () => {
      setup();
      api.resultsSE.GET_PortfolioResultDimensions.mockReturnValue(new Subject<MapEnvelope>());
      service.load();
      service.setSelection(sel({ status: ['editing'] }));
      expect(service.filtersPending()).toBe(false);
      expect(service.filteredTotal()).toBe(4);
    });

    it('applies Center and Project once the map is ready', () => {
      setup();
      service.load();
      service.setSelection(sel({ center: ['CENTER-03'] }));
      expect(service.filtersPending()).toBe(false);
      expect(ids()).toEqual([1, 7]);
      service.setSelection(sel({ center: ['CENTER-03', 'CENTER-05'], status: ['editing'] }));
      expect(ids()).toEqual([1, 7]);
      service.setSelection(sel({ project: ['100'] }));
      expect(ids()).toEqual([1, 2]);
      service.setSelection(sel({ project: ['100'], center: ['CENTER-03'] }));
      expect(ids()).toEqual([1]);
    });

    it('a selection set BEFORE the rows arrive is sanitized when they do, and applied when the map lands', () => {
      setup();
      const map = new Subject<MapEnvelope>();
      api.resultsSE.GET_PortfolioResultDimensions.mockReturnValue(map);
      service.setSelection(sel({ program: ['SP01', 'ZZ99'], center: ['CENTER-03'] }));
      expect(service.filtersPending()).toBe(true);

      service.load();
      expect([...service.selection().program]).toEqual(['SP01']);
      expect([...service.selection().center]).toEqual(['CENTER-03']);
      expect(service.filtersPending()).toBe(true);

      map.next({ response: MAP });
      expect(service.filtersPending()).toBe(false);
      expect(ids()).toEqual([1]);
    });

    it('drops a Center the map does not know once it lands', () => {
      setup();
      service.load();
      service.setSelection(sel({ center: ['CENTER-03', 'CENTER-99'] }));
      expect([...service.selection().center]).toEqual(['CENTER-03']);
    });

    it('exposes the options built from the rows and the map', () => {
      setup();
      service.load();
      expect(service.options().program.map(o => o.value).sort()).toEqual(['CIAT', 'CIMMYT', 'SP01', 'SP02', 'SP03']);
      expect(service.options().center.map(o => o.value).sort()).toEqual(['CENTER-03', 'CENTER-05']);
      expect(service.options().project.map(o => o.value).sort()).toEqual(['100', '200']);
      expect(service.options().status.length).toBe(6);
    });
  });

  describe('S-13.1 map failure', () => {
    it('drops Project and Center, sets the notice, and keeps Program / Typology / Status filtering', () => {
      setup();
      api.resultsSE.GET_PortfolioResultDimensions.mockReturnValue(throwError(() => new Error('500')));
      service.setSelection(sel({ center: ['CENTER-03'], project: ['100'], status: ['editing'] }));
      service.load();

      expect(service.dimensions().status).toBe('error');
      expect(service.selection().center.size).toBe(0);
      expect(service.selection().project.size).toBe(0);
      expect([...service.selection().status]).toEqual(['editing']);
      expect(service.dimensionsNotice()).toBe(true);
      expect(service.filtersPending()).toBe(false);
      expect(service.filteredTotal()).toBe(4);
    });

    it('sets no notice when nothing had to be dropped', () => {
      setup();
      api.resultsSE.GET_PortfolioResultDimensions.mockReturnValue(throwError(() => new Error('500')));
      service.setSelection(sel({ program: ['SP01'] }));
      service.load();
      expect(service.dimensions().status).toBe('error');
      expect(service.dimensionsNotice()).toBe(false);
      expect(ids()).toEqual([1, 2]);
    });

    it('a response without a payload counts as a failure', () => {
      setup();
      api.resultsSE.GET_PortfolioResultDimensions.mockReturnValue(of({}));
      service.setSelection(sel({ center: ['CENTER-03'] }));
      service.load();
      expect(service.dimensions().status).toBe('error');
      expect(service.selection().center.size).toBe(0);
      expect(service.dimensionsNotice()).toBe(true);
    });

    it('Retry recovers: the notice clears and Center filtering works again', () => {
      setup();
      api.resultsSE.GET_PortfolioResultDimensions.mockReturnValueOnce(throwError(() => new Error('500')));
      service.setSelection(sel({ center: ['CENTER-03'] }));
      service.load();
      expect(service.dimensionsNotice()).toBe(true);

      service.retryDimensions();
      expect(service.dimensions().status).toBe('ready');
      expect(service.dimensionsNotice()).toBe(false);
      service.setSelection(sel({ center: ['CENTER-03'] }));
      expect(ids()).toEqual([1, 7]);
    });
  });
});
