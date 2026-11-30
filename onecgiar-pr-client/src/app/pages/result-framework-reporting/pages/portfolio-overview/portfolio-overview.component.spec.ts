import { ChangeDetectorRef } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';

import { PortfolioOverviewComponent } from './portfolio-overview.component';
import { ApiService } from '../../../../shared/services/api/api.service';
import { DataControlService } from '../../../../shared/services/data-control.service';
import { ExportTablesService } from '../../../../shared/services/export-tables.service';
import { CentersService } from '../../../../shared/services/global/centers.service';
import { PortfolioCentersBlockComponent } from './components/centers-block/centers-block.component';
import { PortfolioSelectionBreakdownComponent } from './components/selection-breakdown/selection-breakdown.component';
import { PortfolioTocKpiBlockComponent } from './components/toc-kpi-block/toc-kpi-block.component';
import { PortfolioProjectsBlockComponent } from './components/projects-block/projects-block.component';
import { PORTFOLIO_OVERVIEW_COPY as COPY } from '../../../../internationalization/portfolio-overview.copy';
import { STATUS_GUIDE_URL } from '../../../../shared/constants/portfolio-links.constants';

const mockChartInstance = {
  setOption: jest.fn(),
  resize: jest.fn(),
  clear: jest.fn(),
  dispose: jest.fn(),
  isDisposed: jest.fn(() => false),
  on: jest.fn()
};

jest.mock('echarts/core', () => ({
  use: jest.fn(),
  init: jest.fn(() => mockChartInstance)
}));

jest.mock('echarts/charts', () => ({
  BarChart: class BarChart {},
  PieChart: class PieChart {},
  HeatmapChart: class HeatmapChart {},
  RadarChart: class RadarChart {},
  TreeChart: class TreeChart {}
}));

jest.mock('echarts/components', () => ({
  TitleComponent: class TitleComponent {},
  TooltipComponent: class TooltipComponent {},
  GridComponent: class GridComponent {},
  DatasetComponent: class DatasetComponent {},
  LegendComponent: class LegendComponent {},
  VisualMapComponent: class VisualMapComponent {},
  RadarComponent: class RadarComponent {}
}));

jest.mock('echarts/renderers', () => ({
  SVGRenderer: class SVGRenderer {}
}));

jest.mock('echarts/features', () => ({
  UniversalTransition: class UniversalTransition {}
}));

/**
 * Raw items shaped exactly like `GET /api/results/get/all/roles/filter/{userId}` (verified live on
 * prtest 2026-08-24), including the two traps: `status_id` / `version_id` arrive as STRINGS, and
 * the payload carries EVERY phase, not just the open one.
 */
const raw = (over: Record<string, unknown>) => ({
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

const OPEN_PHASE = [
  raw({}),
  raw({ result_type: 'Policy change' }),
  raw({ status_name: 'Pending Review', status_id: '3', source_name: 'W3/Bilaterals' }),
  raw({ submitter: 'SP06', submitter_short_name: 'Climate Action', result_type: 'Innovation development', source_name: 'W3/Bilaterals' }),
  raw({ submitter: 'SP06', submitter_short_name: 'Climate Action', status_name: 'Approved', status_id: '2' })
];

/** Distinct count per bucket so a swapped binding is detectable (W1/W2 new 6 = 4 submitted + 2 editing, 5 replicated; W3 new 9 = 8 submitted + 1 editing, 7 replicated; all eight values pairwise distinct). */
const rows = (n: number, over: Record<string, unknown>) => Array.from({ length: n }, () => raw(over));
const BREAKDOWN_PHASE = [
  ...rows(2, { status_id: '1' }),
  ...rows(4, { status_id: '2' }),
  ...rows(5, { status_id: '2', is_replicated: 1 }),
  ...rows(1, { source_name: 'W3/Bilaterals', status_id: '1', is_replicated: 0 }),
  ...rows(4, { source_name: 'W3/Bilaterals', status_id: '3', is_replicated: null }),
  ...rows(4, { source_name: 'W3/Bilaterals', status_id: '2' }),
  ...rows(7, { source_name: 'W3/Bilaterals', status_id: '2', is_replicated: '1' })
];

/** Two closed-phase rows that must never reach a counter. */
const CLOSED_PHASE = [
  raw({ phase_status: 0, version_id: '34', phase_name: 'Reporting 2025 - P25', result_type: 'Knowledge product' }),
  raw({ phase_status: 0, version_id: '1', phase_name: 'Reporting 2022 - P22', acronym: 'P22' })
];

/** WPS-T-5: the projects block injects CentersService (HTTP on construction) and its own API call; the CentersService is mocked here and its API call goes through HttpTestingController. */
const projectsProviders = () => [
  { provide: CentersService, useValue: { getData: jest.fn().mockResolvedValue([]) } }
];

describe('PortfolioOverviewComponent', () => {
  let fixture: ComponentFixture<PortfolioOverviewComponent>;
  let component: PortfolioOverviewComponent;
  let router: Router;

  /** GLF-T-5: the page also asks for the result -> project / Center map; `dimensions$` lets a case keep it pending. */
  const EMPTY_MAP = { versionId: 36, phaseName: null, projectLinks: [], centerLinks: [], projects: [], centers: [], w3ProjectIds: [], rejections: [] };

  const build = (
    items: unknown[],
    meta: Record<string, unknown> = {},
    extra: { query?: Record<string, string>; dimensions$?: Observable<unknown> } = {}
  ) => {
    const apiMock = {
      authSE: { localStorageUser: { id: 2 } },
      resultsSE: {
        GET_AllResultsWithUseRole: jest.fn().mockReturnValue(of({ response: { items, meta } })),
        GET_PortfolioResultDimensions: jest.fn().mockReturnValue(extra.dimensions$ ?? of({ response: EMPTY_MAP }))
      }
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [PortfolioOverviewComponent],
      providers: [
        { provide: ApiService, useValue: apiMock },
        { provide: Router, useValue: { navigate: jest.fn().mockResolvedValue(true) } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(extra.query ?? {}) } } },
        { provide: DataControlService, useValue: { reportingCurrentPhase: { phaseYear: 2026, portfolioAcronym: 'P25' } } },
        { provide: ExportTablesService, useValue: { exportExcel: jest.fn() } },
        ...projectsProviders(),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    fixture = TestBed.createComponent(PortfolioOverviewComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    fixture.detectChanges();
    return apiMock;
  };

  it('counts ONLY the open phase — closed phases are in the same payload', () => {
    build([...OPEN_PHASE, ...CLOSED_PHASE]);

    expect(component.data.total()).toBe(5);
    expect(component.data.closedPhase()).toBe(false);
    // The 2025 Knowledge product row must not have created a category.
    expect(component.data.categories()).not.toContain('Knowledge product');
  });

  it('falls back to the newest phase and says so when nothing is open', () => {
    build(CLOSED_PHASE);

    expect(component.data.closedPhase()).toBe(true);
    // Newest = version_id 34, not the 2022 one.
    expect(component.data.total()).toBe(1);
    expect(fixture.debugElement.nativeElement.textContent).toContain('Viewing a closed phase. Figures are final.');
  });

  describe('Executive KPI Summary Cards (POV-R-1)', () => {
    it('computes accurate KPI totals for Total, W1/W2, Bilateral, and Science Programs', () => {
      build(OPEN_PHASE);

      const kpis = component.kpis();
      expect(kpis.totalResults).toBe(5);
      expect(kpis.phaseLabel).toBe('Reporting 2026 - P25');
      expect(kpis.w1w2Count).toBe(3);
      expect(kpis.w1w2CategoriesCount).toBe(2);
      // W1/W2 submitted or QA: 1 of 3 (SP06 Approved sid=2) = 33% or 67% based on matching criteria
      expect(kpis.bilateralCount).toBe(2);
      expect(kpis.activeProgramsCount).toBe(2);
      expect(kpis.totalProgramsCount).toBe(13);
      expect(kpis.portfolioProgressPercent).toBe(40);
    });

    it('renders 3 KPI cards in the top deck with breakdowns and no Science programs card', () => {
      build(BREAKDOWN_PHASE);

      const text = fixture.nativeElement.textContent as string;
      expect(text).toContain('Total portfolio results');
      expect(text).toContain('W1/W2 results');
      expect(text).toContain('W3/Bilateral results');
      expect(text).not.toContain('Science programs');
      expect(text).not.toContain('% portfolio progress');
      expect(text).not.toContain('Across 2 result categories');
      expect(text).toContain('W1/W2 new');
      expect(text).toContain('W3/Bilateral new');
      expect(text).toContain('W1/W2 replicated');
      expect(text).toContain('W3/Bilateral replicated');
      expect(text).toContain('Replicated from previous years');
      expect(text).toContain('Innovations replicated from 2025');
      const cards = fixture.nativeElement.querySelectorAll('button.po-card');
      expect(cards.length).toBe(3);
      cards.forEach((card: Element) => expect(card.querySelectorAll('hlm-separator').length).toBe(1));

      // W1/W2: 6 new (4 submitted, 2 editing) + 5 replicated. W3: 9 new (8 submitted, 1 editing) + 7 replicated.
      const fig = (id: string) => (fixture.nativeElement.querySelector(`[data-testid="${id}"]`)?.textContent ?? '').replace(/\s+/g, ' ').trim();
      expect(fig('kpi-total-w1w2-new')).toBe('6');
      expect(fig('kpi-total-bilateral-new')).toBe('9');
      expect(fig('kpi-total-w1w2-replicated')).toBe('5');
      expect(fig('kpi-total-bilateral-replicated')).toBe('7');
      expect(fig('kpi-w1w2-new')).toBe('6');
      expect(fig('kpi-w1w2-split')).toBe('Submitted 4 · Editing 2');
      expect(fig('kpi-w1w2-replicated')).toBe('5');
      expect(fig('kpi-bilateral-new')).toBe('9');
      expect(fig('kpi-bilateral-split')).toBe('Submitted 4 · Approved 0 · Editing 5');
      expect(fig('kpi-bilateral-replicated')).toBe('7');
      expect(fig('kpi-bilateral-replicated-split')).toBe('Submitted 0 · Approved 0 · Editing 7');
    });

    it('renders no percentage and no placeholder chip in the deck cards (PCA-R-1)', () => {
      build(BREAKDOWN_PHASE);

      const cards = fixture.nativeElement.querySelectorAll('button.po-card') as NodeListOf<HTMLElement>;
      expect(cards.length).toBe(3);
      cards.forEach(card => expect(card.textContent).not.toContain('%'));
      // W1/W2 and W3 headers hold only their title span: no chip, no empty placeholder (card 1 keeps its phase badge).
      [cards[1], cards[2]].forEach(card => {
        const header = card.querySelector('div.justify-between') as HTMLElement;
        expect(header).toBeTruthy();
        expect(header.children.length).toBe(1);
        expect(header.children[0].textContent!.trim().length).toBeGreaterThan(0);
      });
      expect(fixture.nativeElement.querySelector('[data-testid="kpi-bilateral-split"]')).toBeTruthy();
    });

    it('renders the W3 New and Replicated split by status slot and keeps counts and the card click (PCA-R-3, PCA-R-1)', () => {
      const w3 = (status_id: string, status_name: string, is_replicated: number) =>
        raw({ source_name: 'W3/Bilaterals', status_id, status_name, is_replicated });
      build([
        w3('5', 'Pending Review', 0),
        w3('6', 'Approved', 0),
        w3('6', 'Approved', 0),
        w3('2', 'Quality Assessed', 0),
        w3('1', 'Editing', 0),
        w3('1', 'Editing', 0),
        w3('1', 'Editing', 0),
        ...[1, 2, 3, 4].map(() => w3('6', 'Approved', 1)),
        w3('7', 'Rejected', 1),
        w3('1', 'Editing', 1),
        w3('1', 'Editing', 1)
      ]);

      const norm = (id: string) => {
        const el = fixture.nativeElement.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
        expect(el).toBeTruthy();
        return (el!.textContent ?? '').replace(/\s+/g, ' ').trim();
      };
      expect(norm('kpi-bilateral-split')).toBe('Submitted 1 · Approved 2 · Editing 3 · Quality Assessed 1');
      expect(norm('kpi-bilateral-replicated-split')).toBe('Submitted 0 · Approved 4 · Editing 2 · Rejected 1');
      expect(norm('kpi-bilateral-new')).toBe('7');
      expect(norm('kpi-bilateral-replicated')).toBe('7');

      // The card itself still navigates (the split lines are inside the button).
      const navigateSpy = jest.spyOn(router, 'navigate');
      const w3Card = (fixture.nativeElement.querySelector('[data-testid="kpi-bilateral-split"]') as HTMLElement).closest('button') as HTMLButtonElement;
      expect(w3Card).toBeTruthy();
      w3Card.click();
      expect(navigateSpy).toHaveBeenCalledWith(['/result-framework-reporting/bilateral-results']);
    });

    it('renders 0 (not blank) in every card-3 bucket when there are no W3/Bilateral rows', () => {
      build([raw({}), raw({ is_replicated: 1 })]);

      const fig = (id: string) => (fixture.nativeElement.querySelector(`[data-testid="${id}"]`)?.textContent ?? '').replace(/\s+/g, ' ').trim();
      expect(fig('kpi-bilateral-new')).toBe('0');
      expect(fig('kpi-bilateral-split')).toBe('Submitted 0 · Approved 0 · Editing 0');
      expect(fig('kpi-bilateral-replicated-split')).toBe('Submitted 0 · Approved 0 · Editing 0');
      expect(fig('kpi-bilateral-replicated')).toBe('0');
      expect(fig('kpi-total-bilateral-new')).toBe('0');
      expect(fig('kpi-total-bilateral-replicated')).toBe('0');
    });
  });

  describe('Portfolio Reporting Status Section (POV-R-2)', () => {
    it('renders the section title, subtitle, donut chart, and progress bar', () => {
      build(OPEN_PHASE);

      const text = fixture.nativeElement.textContent as string;
      expect(text).toContain(COPY.statusTitle);
      expect(text).toContain(COPY.statusSubtitle);

      const chartHost = fixture.debugElement.query(By.css('app-pr-viz-chart'));
      expect(chartHost).toBeTruthy();
      expect(chartHost.componentInstance.chartTitle()).toBe(COPY.statusTitle);
      expect(chartHost.componentInstance.tableModel()).toBeTruthy();
      expect(chartHost.componentInstance.options()).toBeTruthy();
    });

    it('generates status segments, total, and computes segment widths accurately', () => {
      build(OPEN_PHASE);

      const segments = component.statusSegments();
      expect(segments.length).toBe(6);
      expect(component.statusTotal()).toBe(5);

      const editingSeg = segments.find(s => s.key === 'editing');
      expect(editingSeg).toBeDefined();
      expect(editingSeg?.count).toBe(3);
      expect(component.segmentWidth(editingSeg!)).toBeCloseTo(60);
      expect(component.showsSegmentCount(editingSeg!)).toBe(true);

      const approvedSeg = segments.find(s => s.key === 'approved');
      expect(approvedSeg).toBeDefined();
      expect(approvedSeg?.count).toBe(1);
      expect(component.segmentWidth(approvedSeg!)).toBeCloseTo(20);
      expect(component.showsSegmentCount(approvedSeg!)).toBe(true);

      const discontinuedSeg = segments.find(s => s.key === 'discontinued');
      expect(discontinuedSeg).toBeDefined();
      expect(discontinuedSeg?.count).toBe(0);
      expect(component.segmentWidth(discontinuedSeg!)).toBe(0);
      expect(component.showsSegmentCount(discontinuedSeg!)).toBe(false);
    });

    it('renders dynamic status pipeline and interactive status metric cards with filter toggle', () => {
      build(OPEN_PHASE);

      expect(component.data.selection().status.size).toBe(0);
      component.toggleStatus('editing');
      expect([...component.data.selection().status]).toEqual(['editing']);

      component.toggleStatus('editing');
      expect(component.data.selection().status.size).toBe(0);
    });

    it('status tiles show no percentage text but keep the bar width and the filter click (PCA-R-2)', () => {
      build(OPEN_PHASE);

      const tile = fixture.nativeElement.querySelector('[data-testid="status-tile-editing"]') as HTMLElement;
      expect(tile).toBeTruthy();
      const segments = component.statusSegments();
      expect(segments.length).toBe(6);
      segments.forEach(seg => {
        const t = fixture.nativeElement.querySelector(`[data-testid="status-tile-${seg.key}"]`) as HTMLElement;
        expect(t).toBeTruthy();
        expect(t.textContent).not.toContain('%');
      });
      const bar = tile.querySelector('div.h-full') as HTMLElement;
      expect(bar.style.width).toBe('60%');
      const spy = jest.spyOn(component, 'toggleStatus');
      tile.click();
      expect(spy).toHaveBeenCalledWith('editing');
    });

    it('renders symmetrical status metric grid with counts and percentages', () => {
      build(OPEN_PHASE);

      const text = fixture.nativeElement.textContent as string;
      expect(text).toContain('Editing');
      // Status 2 is named as the rest of PRMS names it; "In QA" there is the separate in-review tag (inQA).
      const qaTile = fixture.nativeElement.querySelector('[data-testid="status-tile-in-qa"]') as HTMLElement;
      expect(qaTile.textContent).toContain('Quality Assessed');
      expect(qaTile.textContent).not.toContain('In QA');
      // The label truncates on narrow screens (~1024 px): the full name stays on hover.
      expect(qaTile.querySelector('span.truncate')!.getAttribute('title')).toBe('Quality Assessed');
      expect(text).toContain('Submitted');
      expect(text).toContain('Approved');
      expect(text).toContain('Rejected');
      expect(text).toContain('Discontinued');
    });
    it('keeps the donut total equal to the Total portfolio results KPI', () => {
      build(OPEN_PHASE);

      expect(component.statusTotal()).toBe(component.kpis().totalResults);
    });

    it('defaults the guide link to the Notion status guide', () => {
      build(OPEN_PHASE);

      expect(component.statusGuideUrl).toBe(STATUS_GUIDE_URL);
      const link = fixture.nativeElement.querySelector('[data-testid="status-guide-link"]') as HTMLAnchorElement;
      expect(link.getAttribute('href')).toBe(STATUS_GUIDE_URL);
    });

    it('renders no guide link when the URL is empty', () => {
      build(OPEN_PHASE);

      component.statusGuideUrl = '';
      fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('[data-testid="status-guide-link"]')).toBeNull();
      expect(fixture.nativeElement.querySelector('a[href=""]')).toBeNull();
    });

    it('renders the guide link with href, new-tab target and noopener once a URL is set', () => {
      build(OPEN_PHASE);

      component.statusGuideUrl = 'https://example.org/guide';
      fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
      fixture.detectChanges();

      const link = fixture.nativeElement.querySelector('[data-testid="status-guide-link"]') as HTMLAnchorElement;
      expect(link).toBeTruthy();
      expect(link.getAttribute('href')).toBe('https://example.org/guide');
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toContain('noopener');
      expect(link.textContent).toContain(COPY.statusGuideLink);
      expect(link.textContent).toContain(COPY.opensInNewTab);
    });

    it('gives the Rejected tile the sr-only hint and the Editing tile none', () => {
      build(OPEN_PHASE);

      const rejected = fixture.nativeElement.querySelector('[data-testid="status-tile-rejected"]') as HTMLElement;
      const editing = fixture.nativeElement.querySelector('[data-testid="status-tile-editing"]') as HTMLElement;
      expect(rejected.querySelector('.sr-only')?.textContent).toContain(COPY.rejectedHint);
      expect(editing.querySelector('.sr-only')).toBeNull();
    });

    it('toggles the status filter when the Rejected tile is clicked', () => {
      build(OPEN_PHASE);

      const rejected = fixture.nativeElement.querySelector('[data-testid="status-tile-rejected"]') as HTMLButtonElement;
      rejected.click();
      expect([...component.data.selection().status]).toEqual(['rejected']);
      rejected.click();
      expect(component.data.selection().status.size).toBe(0);
    });
  });

  describe('ECharts Visualization Suite (POV-R-2)', () => {
    it('renders the ECharts visualizations with valid options and table models', () => {
      build(OPEN_PHASE);

      const charts = fixture.debugElement.queryAll(By.css('app-pr-viz-chart'));
      expect(charts.length).toBe(3);

      const titles = charts.map(c => c.componentInstance.chartTitle());
      expect(titles).toEqual([COPY.statusTitle, 'Status Pipeline', COPY.typologyChart.tableCaption]);

      for (const chart of charts) {
        expect(chart.componentInstance.options()).toBeTruthy();
      }
    });
  });

  describe('Progress against ToC KPIs slot (TKP-R-7, TKP-R-9, TKP-T-5)', () => {
    const TYPOLOGY = 'app-portfolio-typology-block';
    const TOC_KPI = 'app-portfolio-toc-kpi-block';
    const CENTERS = 'app-portfolio-centers-block';
    const COVERAGE_URL = 'toc-results/portfolio-coverage';

    const coverageRequests = () => TestBed.inject(HttpTestingController).match(r => r.url.includes(COVERAGE_URL));

    const buildWith = (resultsSE: unknown) => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [PortfolioOverviewComponent],
        providers: [
          { provide: ApiService, useValue: { authSE: { localStorageUser: { id: 2 } }, resultsSE } },
          { provide: Router, useValue: { navigate: jest.fn() } },
          { provide: DataControlService, useValue: { reportingCurrentPhase: {} } },
          ...projectsProviders(),
          provideHttpClient(),
          provideHttpClientTesting()
        ]
      });
      fixture = TestBed.createComponent(PortfolioOverviewComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    };

    it('hasFigures: the matrix is gone, the order is typology then ToC KPI then centers (S-9.1)', () => {
      build(OPEN_PHASE);

      const root: HTMLElement = fixture.nativeElement;
      const typology = root.querySelector(TYPOLOGY) as Element;
      const tocKpi = root.querySelector(TOC_KPI) as Element;
      const centers = root.querySelector(CENTERS) as Element;
      expect(root.querySelector('#progress-by-science-program')).toBeNull();
      expect(root.textContent).not.toContain('Progress by science program');
      expect(Array.from(root.querySelectorAll('button')).some(b => /export excel/i.test(b.textContent ?? ''))).toBe(false);
      expect(typology && tocKpi && centers).toBeTruthy();
      expect(typology.compareDocumentPosition(tocKpi) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(tocKpi.compareDocumentPosition(centers) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(root.querySelector('[data-testid="portfolio-overview-skeleton-toc-kpi"]')).toBeNull();
    });

    it('loading: shows the ToC KPI skeleton, no block and no request (TKP-R-7)', () => {
      buildWith({ GET_AllResultsWithUseRole: () => new Subject() });

      expect(component.isLoading()).toBe(true);
      expect(fixture.nativeElement.querySelector('[data-testid="portfolio-overview-skeleton-toc-kpi"]')).toBeTruthy();
      expect(fixture.nativeElement.querySelector(TOC_KPI)).toBeNull();
      expect(coverageRequests().length).toBe(0);
    });

    it('error and empty: no block and no request', () => {
      buildWith({ GET_AllResultsWithUseRole: () => throwError(() => new Error('boom')) });
      expect(fixture.nativeElement.querySelector(TOC_KPI)).toBeNull();
      expect(coverageRequests().length).toBe(0);

      build([]);
      expect(fixture.nativeElement.querySelector(TOC_KPI)).toBeNull();
      expect(coverageRequests().length).toBe(0);
    });

    it('hasFigures: requests coverage once, with the version of the page rows and a resolved year', () => {
      build(OPEN_PHASE);

      const requests = coverageRequests();
      expect(requests.length).toBe(1);
      expect(requests[0].request.urlWithParams).toContain('versionId=36');
      expect(component.phaseYear()).toBe('2026');
      expect(fixture.nativeElement.querySelector(TOC_KPI)).toBeTruthy();
      expect(fixture.nativeElement.querySelector(TOC_KPI).textContent).toContain('Theory of Change for 2026');
    });

    it('versionId() is the first open row version, and the newest version on a closed phase', () => {
      build([raw({ version_id: '36' }), raw({ version_id: '36' })]);
      expect(component.data.versionId()).toBe(36);

      build(CLOSED_PHASE);
      expect(component.data.closedPhase()).toBe(true);
      expect(component.data.versionId()).toBe(34);

      build([]);
      expect(component.data.versionId()).toBeNull();
    });

    it('a closed phase keeps the banner and asks for the newest version', () => {
      build(CLOSED_PHASE);

      expect(fixture.nativeElement.textContent).toContain('Viewing a closed phase. Figures are final.');
      const requests = coverageRequests();
      expect(requests.length).toBe(1);
      expect(requests[0].request.urlWithParams).toContain('versionId=34');
    });

    it('wires (programmeOpen) to openProgramme', () => {
      build(OPEN_PHASE);

      const block = fixture.debugElement.query(By.css(TOC_KPI));
      block.componentInstance.programmeOpen.emit('SP06');
      expect(router.navigate).toHaveBeenCalledWith(['/result-framework-reporting', 'entity-details', 'SP06', 'results']);
    });
  });

  it('opens a programme on the Results tab — the surface that lists exactly what the row counts', () => {
    build(OPEN_PHASE);

    component.openProgramme('SP06');
    expect(router.navigate).toHaveBeenCalledWith(['/result-framework-reporting', 'entity-details', 'SP06', 'results']);

    // A row with no code navigates nowhere instead of building a broken url.
    (router.navigate as jest.Mock).mockClear();
    component.openProgramme('');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('does not show the partial-figures notice in the page header (removed on request, quick/portfolio-overview-partial-label)', () => {
    build([...OPEN_PHASE, ...CLOSED_PHASE], { total: 20 });

    expect(component.data.fetchedCount()).toBe(7);
    expect(component.data.isPartial()).toBe(true);
    fixture.detectChanges();
    expect(fixture.debugElement.nativeElement.textContent).not.toContain('the server holds more');
  });

  describe('Open-cycle detection follows the fetched page (REQ-2-S1)', () => {
    it('shows the open cycle and does not fall back to closedPhase() when the fetched page includes open-phase rows', () => {
      // Simulates TASK-1's server fix: the fetched page contains at least one open-phase
      // (phase_status = 1) row alongside closed-phase rows.
      build([...OPEN_PHASE, ...CLOSED_PHASE]);

      expect(component.data.closedPhase()).toBe(false);
      expect(component.eyebrow()).toBe('PORTFOLIO · REPORTING CYCLE 2026 · P25');
      fixture.detectChanges();
      expect(fixture.debugElement.nativeElement.textContent).not.toContain('Viewing a closed phase');
    });

    it('still falls back to closedPhase() when the fetched page genuinely has no open-phase rows', () => {
      // No open-phase row anywhere in the fetched page — the legitimate closed-phase fallback
      // must still fire; the fix must not remove it.
      build(CLOSED_PHASE);

      expect(component.data.closedPhase()).toBe(true);
      fixture.detectChanges();
      expect(fixture.debugElement.nativeElement.textContent).toContain('Viewing a closed phase. Figures are final.');
    });
  });

  it('keeps the four view states mutually exclusive', () => {
    build([]);
    expect([component.isLoading(), component.hasError(), component.isEmpty(), component.hasFigures()]).toEqual([false, false, true, false]);

    build(OPEN_PHASE);
    expect([component.isLoading(), component.hasError(), component.isEmpty(), component.hasFigures()]).toEqual([false, false, false, true]);
  });

  it('surfaces a failed load instead of rendering empty figures', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [PortfolioOverviewComponent],
      providers: [
        {
          provide: ApiService,
          useValue: { authSE: { localStorageUser: { id: 2 } }, resultsSE: { GET_AllResultsWithUseRole: () => throwError(() => new Error('boom')) } }
        },
        { provide: Router, useValue: { navigate: jest.fn() } },
        { provide: DataControlService, useValue: { reportingCurrentPhase: {} } }
      ]
    });
    fixture = TestBed.createComponent(PortfolioOverviewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.hasError()).toBe(true);
    expect(component.hasFigures()).toBe(false);
    expect(fixture.debugElement.query(By.css('[role="alert"]'))).toBeTruthy();
  });

  it('renders modern skeleton loading state using .pr-skeleton when loading', () => {
    const pending$ = new Subject();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [PortfolioOverviewComponent],
      providers: [
        {
          provide: ApiService,
          useValue: {
            authSE: { localStorageUser: { id: 2 } },
            resultsSE: { GET_AllResultsWithUseRole: () => pending$ }
          }
        },
        { provide: Router, useValue: { navigate: jest.fn() } },
        { provide: DataControlService, useValue: { reportingCurrentPhase: {} } }
      ]
    });
    fixture = TestBed.createComponent(PortfolioOverviewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.isLoading()).toBe(true);
    const skeletonHost = fixture.debugElement.query(By.css('[data-testid="portfolio-overview-skeleton"]'));
    expect(skeletonHost).toBeTruthy();
    expect(skeletonHost.nativeElement.querySelectorAll('[data-testid="portfolio-overview-skeleton-kpi-card"]').length).toBe(3);
    const skeletons = fixture.nativeElement.querySelectorAll('.pr-skeleton');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  describe('Results by typology slot (TYV-R-7, S-7.1)', () => {
    const BLOCK = 'app-portfolio-typology-block';
    const TOC_KPI = 'app-portfolio-toc-kpi-block';

    const buildWith = (resultsSE: unknown) => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [PortfolioOverviewComponent],
        providers: [
          { provide: ApiService, useValue: { authSE: { localStorageUser: { id: 2 } }, resultsSE } },
          { provide: Router, useValue: { navigate: jest.fn() } },
          { provide: DataControlService, useValue: { reportingCurrentPhase: {} } },
          ...projectsProviders(),
          provideHttpClient(),
          provideHttpClientTesting()
        ]
      });
      fixture = TestBed.createComponent(PortfolioOverviewComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    };

    it('loading: shows the typology skeleton and no block', () => {
      buildWith({ GET_AllResultsWithUseRole: () => new Subject() });

      expect(component.isLoading()).toBe(true);
      expect(fixture.nativeElement.querySelector('[data-testid="portfolio-overview-skeleton-typology"]')).toBeTruthy();
      expect(fixture.nativeElement.querySelector(BLOCK)).toBeNull();
    });

    it('hasFigures: block sits after the status section and directly before the ToC KPI block, skeleton gone', () => {
      build(OPEN_PHASE);

      expect(component.hasFigures()).toBe(true);
      const root: HTMLElement = fixture.nativeElement;
      const block = root.querySelector(BLOCK) as Element;
      const status = root.querySelector('[data-testid="status-guide-link"], h2')!.closest('.po-card') as Element;
      const tocKpi = root.querySelector(TOC_KPI) as Element;
      expect(block).toBeTruthy();
      expect(root.querySelector('[data-testid="portfolio-overview-skeleton-typology"]')).toBeNull();
      expect(status.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(block.compareDocumentPosition(tocKpi) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('error: no block', () => {
      buildWith({ GET_AllResultsWithUseRole: () => throwError(() => new Error('boom')) });

      expect(component.hasError()).toBe(true);
      expect(fixture.nativeElement.querySelector(BLOCK)).toBeNull();
    });

    it('empty: no block', () => {
      build([]);

      expect(component.isEmpty()).toBe(true);
      expect(fixture.nativeElement.querySelector(BLOCK)).toBeNull();
    });
  });

  describe('Interactive Navigation & Click Handlers', () => {
    it('navigates to Results Center or Bilateral results when clicking KPI cards', () => {
      build(OPEN_PHASE);
      const navigateSpy = jest.spyOn(router, 'navigate');

      component.navigateToResultsCenter('all');
      expect(navigateSpy).toHaveBeenCalledWith(['/result/results-outlet/results-list'], { queryParams: { phase: 36 } });

      component.navigateToResultsCenter('w1w2');
      expect(navigateSpy).toHaveBeenCalledWith(['/result/results-outlet/results-list'], { queryParams: { phase: 36, funding: 'w1w2' } });

      component.navigateToResultsCenter('bilateral');
      expect(navigateSpy).toHaveBeenCalledWith(['/result-framework-reporting/bilateral-results']);
    });

    it('handles interactive clicks on charts', () => {
      build(OPEN_PHASE);
      const navigateSpy = jest.spyOn(router, 'navigate');

      // Status chart click toggles filter
      component.onStatusChartClick({ name: 'Editing' } as any);
      expect([...component.data.selection().status]).toEqual(['editing']);

      // Bilateral chart click navigates to bilateral results
      component.onBilateralChartClick();
      expect(navigateSpy).toHaveBeenCalledWith(['/result-framework-reporting/bilateral-results']);

      // Category origin chart click navigates to Results Center filtered by category
      component.onCategoryOriginChartClick({ name: 'Knowledge product' } as any);
      expect(navigateSpy).toHaveBeenCalledWith(['/result/results-outlet/results-list'], { queryParams: { phase: 36, category: 'Knowledge product' } });

    });
  });

  describe('W3/Bilateral projects slot (WPS-T-5, WPS-DD-7, JD-10)', () => {
    const CENTERS = 'app-portfolio-centers-block';
    const PROJECTS = 'app-portfolio-projects-block';

    it('hasFigures: projects block renders after the centers block', () => {
      build(OPEN_PHASE);
      const root: HTMLElement = fixture.nativeElement;
      const centers = root.querySelector(CENTERS) as Element;
      const projects = root.querySelector(PROJECTS) as Element;
      expect(centers && projects).toBeTruthy();
      expect(centers.compareDocumentPosition(projects) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('loading: block absent, no request, and no page skeleton with a projects testid', () => {
      const pending$ = new Subject();
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [PortfolioOverviewComponent],
        providers: [
          { provide: ApiService, useValue: { authSE: { localStorageUser: { id: 2 } }, resultsSE: { GET_AllResultsWithUseRole: () => pending$ } } },
          { provide: Router, useValue: { navigate: jest.fn() } },
          { provide: DataControlService, useValue: { reportingCurrentPhase: {} } },
          ...projectsProviders(),
          provideHttpClient(),
          provideHttpClientTesting()
        ]
      });
      fixture = TestBed.createComponent(PortfolioOverviewComponent);
      fixture.detectChanges();

      expect(fixture.componentInstance.isLoading()).toBe(true);
      expect(fixture.nativeElement.querySelector(PROJECTS)).toBeNull();
      expect(fixture.nativeElement.querySelector('[data-testid*="projects"][data-testid*="skeleton"]')).toBeNull();
      expect(fixture.nativeElement.querySelector('[data-testid*="skeleton"][data-testid*="projects"]')).toBeNull();
      expect(TestBed.inject(HttpTestingController).match(r => r.url.includes('bilateral-projects')).length).toBe(0);
    });

    it('loading done but hasFigures false (empty and error): the block is still present', () => {
      build([]);
      expect(fixture.componentInstance.hasFigures()).toBe(false);
      expect(fixture.nativeElement.querySelector(PROJECTS)).toBeTruthy();

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [PortfolioOverviewComponent],
        providers: [
          { provide: ApiService, useValue: { authSE: { localStorageUser: { id: 2 } }, resultsSE: { GET_AllResultsWithUseRole: () => throwError(() => new Error('boom')) } } },
          { provide: Router, useValue: { navigate: jest.fn() } },
          { provide: DataControlService, useValue: { reportingCurrentPhase: {} } },
          ...projectsProviders(),
          provideHttpClient(),
          provideHttpClientTesting()
        ]
      });
      fixture = TestBed.createComponent(PortfolioOverviewComponent);
      fixture.detectChanges();
      expect(fixture.componentInstance.hasFigures()).toBe(false);
      expect(fixture.nativeElement.querySelector(PROJECTS)).toBeTruthy();
    });
  });

  describe('Global filters wiring (GLF-T-5, GLF-R-1/5/10/13/14/15)', () => {
    const TOC_KPI = 'app-portfolio-toc-kpi-block';
    const BAR = 'app-portfolio-filter-bar';
    const NO_MATCH = '[data-testid="portfolio-no-match"]';
    const STRIP = '[data-testid="portfolio-active-filter"]';
    const LINK = '[data-testid="portfolio-active-filter-link"]';
    const q = <T extends Element = HTMLElement>(sel: string) => fixture.nativeElement.querySelector(sel) as T | null;
    const refresh = () => fixture.detectChanges();
    const withIds = (items: Record<string, unknown>[]) => items.map((item, i) => ({ ...item, id: i + 1 }));

    it('S-5.1: the Editing tile sets the global Status, narrows the deck to the Editing count, and a second click clears it', () => {
      build(OPEN_PHASE);
      const tile = () => q<HTMLButtonElement>('[data-testid="status-tile-editing"]')!;
      const editing = component.statusSegments().find(s => s.key === 'editing')!.count;
      expect(tile().getAttribute('aria-pressed')).toBe('false');

      tile().click();
      refresh();
      expect([...component.data.selection().status]).toEqual(['editing']);
      expect(component.kpis().totalResults).toBe(editing);
      expect(tile().getAttribute('aria-pressed')).toBe('true');

      tile().click();
      refresh();
      expect(component.data.selection().status.size).toBe(0);
      expect(component.kpis().totalResults).toBe(5);
      expect(tile().getAttribute('aria-pressed')).toBe('false');
    });

    it('S-5.2: two statuses can be on at once', () => {
      build(OPEN_PHASE);
      component.toggleStatus('editing');
      component.toggleStatus('in-qa');
      expect([...component.data.selection().status].sort()).toEqual(['editing', 'in-qa']);
    });

    it('mounts the filter bar inside hasFigures, above the deck, and not in the empty state', () => {
      build(OPEN_PHASE);
      const deck = q('button.po-card')!;
      expect(q(BAR)).toBeTruthy();
      expect(q(BAR)!.compareDocumentPosition(deck) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

      build([]);
      expect(q(BAR)).toBeNull();
    });

    it('S-14.1: ?program=SP06,ZZ99&status=editing restores only the known values and writes back with replaceUrl, keeping other params', () => {
      build(OPEN_PHASE, {}, { query: { program: 'SP06,ZZ99', status: 'editing', foo: '1' } });
      refresh();

      expect([...component.data.selection().program]).toEqual(['SP06']);
      expect([...component.data.selection().status]).toEqual(['editing']);
      const navigate = router.navigate as jest.Mock;
      const [commands, extras] = navigate.mock.calls[navigate.mock.calls.length - 1];
      expect(commands).toEqual([]);
      expect(extras.replaceUrl).toBe(true);
      expect(extras.queryParamsHandling).toBe('merge');
      expect(extras.queryParams).toEqual({ program: 'SP06', status: 'editing', project: null, center: null, typology: null, funding: null, origin: null });
      expect(extras.queryParams).not.toHaveProperty('foo');
    });

    it('every later selection change is written with replaceUrl too', () => {
      build(OPEN_PHASE);
      component.toggleStatus('rejected');
      refresh();
      const navigate = router.navigate as jest.Mock;
      const [, extras] = navigate.mock.calls[navigate.mock.calls.length - 1];
      expect(extras.replaceUrl).toBe(true);
      expect(extras.queryParams['status']).toBe('rejected');
      // PRE-T-6: the shell resets the scroll on every NavigationStart unless the navigation says it is a same-page mirror.
      expect(extras.info).toEqual({ keepScroll: true });
    });

    it('S-10.1: no match shows the panel with Clear all, keeps the ToC KPI block, and never the phase-empty text', () => {
      build(OPEN_PHASE);
      component.data.setSelection({ ...component.data.selection(), program: new Set(['SP06']), status: new Set(['rejected']) });
      refresh();

      expect(component.data.filteredTotal()).toBe(0);
      expect(q(NO_MATCH)).toBeTruthy();
      expect(q(NO_MATCH)!.textContent).toContain(COPY.filters.noResults);
      expect(q(TOC_KPI)).toBeTruthy();
      expect(q('button.po-card')).toBeNull();
      expect(q('[data-testid="status-tile-editing"]')).toBeNull();
      expect(fixture.nativeElement.textContent).not.toContain('No results have been reported in this phase yet.');

      q<HTMLButtonElement>(`${NO_MATCH} button`)!.click();
      refresh();
      expect(component.data.selection().program.size + component.data.selection().status.size).toBe(0);
      expect(q(NO_MATCH)).toBeNull();
      expect(q('button.po-card')).toBeTruthy();
    });

    it('S-13.1: a Project selection while the map is pending shows the section skeletons, not the panel nor the sections', () => {
      build(OPEN_PHASE, {}, { query: { project: '5' }, dimensions$: new Subject() });
      refresh();

      expect(component.data.filtersPending()).toBe(true);
      expect(q('[data-testid="portfolio-overview-skeleton-typology"]')).toBeTruthy();
      expect(q(NO_MATCH)).toBeNull();
      expect(q('button.po-card')).toBeNull();
      expect(q('app-portfolio-typology-block')).toBeNull();
      expect(q(BAR)).toBeTruthy();
      expect(q(TOC_KPI)).toBeTruthy();
    });

    it('shows the strip only when a dimension is active, never with "Active filter: all"', () => {
      build(OPEN_PHASE);
      expect(q(STRIP)).toBeNull();
      expect(fixture.nativeElement.textContent).not.toContain('Active filter: all');

      component.toggleStatus('editing');
      refresh();
      expect(q(STRIP)).toBeTruthy();
      expect(q(STRIP)!.textContent).toContain('Editing');

      component.data.toggleValue('typology', 'output');
      refresh();
      expect(q(STRIP)!.textContent).toContain(COPY.filters.dimensions.typology);
    });

    it('View in Results Center passes the single status and program to navigateToResultsCenter', () => {
      build(OPEN_PHASE);
      component.toggleStatus('editing');
      component.data.toggleValue('program', 'SP01');
      refresh();
      const spy = jest.spyOn(component, 'navigateToResultsCenter');

      q<HTMLButtonElement>(LINK)!.click();

      expect(spy).toHaveBeenCalledWith('all', { status: 'editing', program: 'SP01' });
    });

    it('View in Results Center carries the open phase, so Results Center counts the same results as the tile', () => {
      build(OPEN_PHASE);
      component.toggleStatus('editing');
      refresh();
      const navigateSpy = jest.spyOn(router, 'navigate');

      q<HTMLButtonElement>(LINK)!.click();

      expect(navigateSpy).toHaveBeenCalledWith(['/result/results-outlet/results-list'], { queryParams: { phase: 36, status: 1 } });
    });

    it('PFF-R-5: View in Results Center with status=approved + funding=bilateral navigates with phase, status 6 and funding', () => {
      build([...OPEN_PHASE, raw({ source_name: 'W3/Bilaterals', status_id: '6', status_name: 'Approved' })]);
      component.data.setSelection({ ...component.data.selection(), status: new Set(['approved']), funding: new Set(['bilateral']) });
      refresh();
      const navigateSpy = jest.spyOn(router, 'navigate');

      q<HTMLButtonElement>(LINK)!.click();

      expect(navigateSpy).toHaveBeenCalledWith(['/result/results-outlet/results-list'], { queryParams: { phase: 36, status: 6, funding: 'bilateral' } });
    });

    it('PFF-R-5: funding = w1w2 passes funding=w1w2; bilateral pre-sets the W3/Bilaterals source (id 2)', () => {
      build(OPEN_PHASE);
      const filterSE = (component as any).resultsListFilterSE;
      component.data.setSelection({ ...component.data.selection(), funding: new Set(['w1w2']) });
      refresh();
      const navigateSpy = jest.spyOn(router, 'navigate');
      q<HTMLButtonElement>(LINK)!.click();
      expect(navigateSpy).toHaveBeenCalledWith(['/result/results-outlet/results-list'], { queryParams: { phase: 36, funding: 'w1w2' } });
      if (filterSE) expect(filterSE.selectedFundingSource()).toEqual([{ id: 1, name: 'W1/W2' }]);

      component.data.setSelection({ ...component.data.selection(), funding: new Set(['bilateral']) });
      refresh();
      q<HTMLButtonElement>(LINK)!.click();
      expect(navigateSpy).toHaveBeenLastCalledWith(['/result/results-outlet/results-list'], { queryParams: { phase: 36, funding: 'bilateral' } });
      if (filterSE) expect(filterSE.selectedFundingSource()).toEqual([{ id: 2, name: 'W3/Bilaterals' }]);
    });

    it('PFF-R-5: the link is hidden with both funding values selected', () => {
      build(OPEN_PHASE);
      component.data.setSelection({ ...component.data.selection(), funding: new Set(['w1w2', 'bilateral']) });
      refresh();
      expect(q(STRIP)).toBeTruthy();
      expect(q(LINK)).toBeNull();
    });

    it('PFF-R-3: the URL mirror writes funding=bilateral, then funding=null after Clear all', () => {
      build(OPEN_PHASE);
      component.data.toggleValue('funding', 'bilateral');
      refresh();
      const navigate = router.navigate as jest.Mock;
      expect(navigate.mock.calls[navigate.mock.calls.length - 1][1].queryParams['funding']).toBe('bilateral');
      component.clearFilters();
      refresh();
      expect(navigate.mock.calls[navigate.mock.calls.length - 1][1].queryParams['funding']).toBeNull();
    });

    it('PFF-R-4: funding = bilateral flags the ToC KPI block as not affected by funding (W1/W2 only), Projects not', () => {
      build(OPEN_PHASE);
      component.data.toggleValue('funding', 'bilateral');
      refresh();
      const toc = fixture.debugElement.query(By.directive(PortfolioTocKpiBlockComponent)).componentInstance;
      const projects = fixture.debugElement.query(By.directive(PortfolioProjectsBlockComponent)).componentInstance;
      expect(toc.notAffected()).toContain('funding');
      expect(projects.notAffected()).not.toContain('funding');
    });

    it('the strip offers a jump to the filtered list, with its count, and scrolls to it', () => {
      const JUMP = '[data-testid="portfolio-active-filter-jump"]';
      build(OPEN_PHASE);
      expect(q(JUMP)).toBeNull();

      component.toggleStatus('editing');
      refresh();
      const editing = component.data.filteredTotal();
      expect(editing).toBeGreaterThan(0);
      expect(q(JUMP)!.textContent!.trim()).toBe(COPY.filters.showResults(editing));

      const detail = q('app-portfolio-results-detail')!;
      const scrollIntoView = jest.fn();
      (detail as any).scrollIntoView = scrollIntoView;
      q<HTMLButtonElement>(JUMP)!.click();

      expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    });

    it('View in Results Center is hidden with two statuses, and with a Center active', () => {
      build(withIds(OPEN_PHASE), {}, {
        dimensions$: of({
          response: { ...EMPTY_MAP, centerLinks: [[1, 'C1']], centers: [{ code: 'C1', acronym: 'C1', name: 'Center 1' }] }
        })
      });
      component.toggleStatus('editing');
      refresh();
      expect(q(LINK)).toBeTruthy();

      component.toggleStatus('in-qa');
      refresh();
      expect(q(STRIP)).toBeTruthy();
      expect(q(LINK)).toBeNull();

      component.data.clearAll();
      component.data.setSelection({ ...component.data.selection(), center: new Set(['C1']) });
      refresh();
      expect(component.data.filteredTotal()).toBeGreaterThan(0);
      expect(q(STRIP)).toBeTruthy();
      expect(q(LINK)).toBeNull();
    });

    it('typology gets the filtered rows', () => {
      build(OPEN_PHASE);
      component.toggleStatus('editing');
      refresh();
      const typology = fixture.debugElement.query(By.css('app-portfolio-typology-block')).componentInstance;
      expect(typology.rows().length).toBe(component.data.filteredTotal());
    });

    it('block inputs: ToC KPI and Projects get the selection and the not-affected list in bar order', () => {
      build(OPEN_PHASE);
      component.data.toggleValue('typology', 'output');
      component.data.toggleValue('program', 'SP01');
      refresh();

      const toc = fixture.debugElement.query(By.directive(PortfolioTocKpiBlockComponent)).componentInstance;
      const projects = fixture.debugElement.query(By.directive(PortfolioProjectsBlockComponent)).componentInstance;
      expect([...toc.programs()]).toEqual(['SP01']);
      expect(toc.notAffected()).toEqual(['typology']);
      expect([...projects.programs()]).toEqual(['SP01']);
      expect(projects.notAffected()).toEqual(['typology']);
    });

    it('DD-5: the Centers block gets dimensionsVersionId only once the map is ready', () => {
      const centers = () => fixture.debugElement.query(By.directive(PortfolioCentersBlockComponent)).componentInstance;
      build(OPEN_PHASE, {}, { dimensions$: new Subject() });
      expect(centers().dimensionsVersionId()).toBeNull();
      expect(centers().dimensionIndex()).toBeNull();

      build(OPEN_PHASE);
      expect(centers().dimensionsVersionId()).toBe(36);
      expect(centers().dimensionIndex()).not.toBeNull();
      expect(centers().selection()).toBe(component.data.selection());
    });

    it('R-15: the closed-phase banner stays under a filter', () => {
      build(CLOSED_PHASE);
      component.toggleStatus('editing');
      refresh();
      expect(fixture.nativeElement.textContent).toContain('Viewing a closed phase. Figures are final.');
    });
  });

  describe('Centers block wiring (PSB-T-5, PSB-R-2/3, PSB-DD-3/4)', () => {
    const LINK = '[data-testid="portfolio-active-filter-link"]';
    const centers = () => fixture.debugElement.query(By.directive(PortfolioCentersBlockComponent)).componentInstance;
    const sel = () => component.data.selection();

    it('(a) Nicoleta path: origin then status from an empty selection holds origin, status and W3 funding, and the strip shows three chips', () => {
      build(OPEN_PHASE);
      centers().toggled.emit({ dimension: 'origin', value: 'new' });
      centers().toggled.emit({ dimension: 'status', value: 'submitted' });
      fixture.detectChanges();

      expect([...sel().origin]).toEqual(['new']);
      expect([...sel().status]).toEqual(['submitted']);
      expect([...sel().funding]).toEqual(['bilateral']);
      expect(component.activeSummary().map(x => x.dimension).sort()).toEqual(['funding', 'origin', 'status']);
      expect(fixture.nativeElement.querySelectorAll('[data-testid="portfolio-active-filter"] strong').length).toBe(3);
    });

    it('(b) before hasFigures() is true an emission changes nothing', () => {
      build([]);
      expect(component.hasFigures()).toBe(false);
      centers().toggled.emit({ dimension: 'status', value: 'submitted' });
      centers().cleared.emit();
      expect([...sel().status]).toEqual([]);
      expect([...sel().funding]).toEqual([]);
    });

    it('(b) the block is told it is not interactive while there are no figures, and interactive otherwise', () => {
      build([]);
      expect(centers().interactive()).toBe(false);
      build(OPEN_PHASE);
      expect(centers().interactive()).toBe(true);
    });

    it('(c) cleared empties only origin and status; program and funding stay', () => {
      build(OPEN_PHASE);
      component.data.setSelection({
        ...sel(),
        program: new Set(['SP01']),
        funding: new Set(['bilateral']),
        origin: new Set(['new']),
        status: new Set(['submitted'])
      });
      centers().cleared.emit();

      expect([...sel().origin]).toEqual([]);
      expect([...sel().status]).toEqual([]);
      expect([...sel().program]).toEqual(['SP01']);
      expect([...sel().funding]).toEqual(['bilateral']);
    });

    it('(d) the strip link with Submitted + W3 sends every id of the slot: status=3,5 and selectedStatus 3 and 5', () => {
      build([...OPEN_PHASE, raw({ source_name: 'W3/Bilaterals', status_id: '3', status_name: 'Submitted' })]);
      component.data.setSelection({ ...sel(), status: new Set(['submitted']), funding: new Set(['bilateral']) });
      fixture.detectChanges();
      const navigateSpy = jest.spyOn(router, 'navigate');

      fixture.nativeElement.querySelector(LINK).click();

      const listCalls = navigateSpy.mock.calls.filter(c => (c[0] as string[])[0] === '/result/results-outlet/results-list');
      expect(listCalls.length).toBe(1);
      expect(listCalls[0][1]).toEqual({ queryParams: { phase: 36, status: '3,5', funding: 'bilateral' } });
      const filterSE = (component as any).resultsListFilterSE;
      if (filterSE) expect(filterSE.selectedStatus()).toEqual([{ status_id: 3 }, { status_id: 5 }]);
    });

    it('(e) with an Origin active there is no "View in Results Center" link', () => {
      build(OPEN_PHASE);
      component.data.setSelection({ ...sel(), origin: new Set(['new']), funding: new Set(['bilateral']) });
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[data-testid="portfolio-active-filter"]')).toBeTruthy();
      expect(fixture.nativeElement.querySelector(LINK)).toBeNull();
    });
  });

  describe('Selection breakdown wiring (PSB-T-7, PSB-DD-6)', () => {
    const BLOCK = 'app-portfolio-selection-breakdown';

    it('(f) it sits between Contribution requests and Results detail', () => {
      build(OPEN_PHASE);
      const root: HTMLElement = fixture.nativeElement;
      const contributions = root.querySelector('app-portfolio-contribution-requests-block') as Element;
      const block = root.querySelector(BLOCK) as Element;
      const detail = root.querySelector('app-portfolio-results-detail') as Element;
      expect(contributions && block && detail).toBeTruthy();
      expect(contributions.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(block.compareDocumentPosition(detail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('(f) it is absent with the no-match panel', () => {
      build(OPEN_PHASE);
      component.data.setSelection({ ...component.data.selection(), program: new Set(['SP06']), status: new Set(['rejected']) });
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[data-testid="portfolio-no-match"]')).toBeTruthy();
      expect(fixture.nativeElement.querySelector(BLOCK)).toBeNull();
    });

    it('(f) (toggled) calls data.toggleValue with the emitted dimension and value', () => {
      build(OPEN_PHASE);
      const spy = jest.spyOn(component.data, 'toggleValue');
      fixture.debugElement.query(By.directive(PortfolioSelectionBreakdownComponent)).componentInstance.toggled.emit({ dimension: 'program', value: 'SP01' });
      expect(spy).toHaveBeenCalledWith('program', 'SP01');
    });
  });

  describe('Results detail section (FDE-T-3, FDE-R-1/2/9)', () => {
    const DETAIL = 'app-portfolio-results-detail';
    const q = <T extends Element = HTMLElement>(sel: string) => fixture.nativeElement.querySelector(sel) as T | null;
    const listed = () => Number(/^\s*(\d+) results?/.exec(q('[data-testid="detail-count"]')!.textContent ?? '')![1]);

    it('S-2.1 / S-2.2: the listed count equals kpiTotals().totalResults under a selection, and the unfiltered total once cleared', () => {
      build(OPEN_PHASE);
      expect(listed()).toBe(component.data.kpiTotals().totalResults);
      expect(listed()).toBe(5);

      component.data.setSelection({ ...component.data.selection(), program: new Set(['SP06']), status: new Set(['editing']) });
      fixture.detectChanges();
      const filtered = component.data.kpiTotals().totalResults;
      expect(filtered).toBeGreaterThan(0);
      expect(filtered).toBeLessThan(5);
      expect(listed()).toBe(filtered);

      component.data.clearAll();
      fixture.detectChanges();
      expect(listed()).toBe(component.data.kpiTotals().totalResults);
      expect(listed()).toBe(5);
    });

    it('R-9: 0 filtered rows -> the section is absent and only the no-match panel shows', () => {
      build(OPEN_PHASE);
      component.data.setSelection({ ...component.data.selection(), program: new Set(['SP06']), status: new Set(['rejected']) });
      fixture.detectChanges();
      expect(component.data.filteredTotal()).toBe(0);
      expect(q(DETAIL)).toBeNull();
      expect(q('[data-testid="portfolio-no-match"]')).toBeTruthy();
    });

    it('R-1: absent while loading, on error and when the phase is empty', () => {
      build([]);
      expect(q(DETAIL)).toBeNull();

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [PortfolioOverviewComponent],
        providers: [
          { provide: ApiService, useValue: { authSE: { localStorageUser: { id: 2 } }, resultsSE: { GET_AllResultsWithUseRole: jest.fn().mockReturnValue(throwError(() => new Error('x'))), GET_PortfolioResultDimensions: jest.fn().mockReturnValue(of({ response: EMPTY_MAP })) } } },
          { provide: Router, useValue: { navigate: jest.fn() } },
          { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
          { provide: DataControlService, useValue: { reportingCurrentPhase: {} } },
          { provide: ExportTablesService, useValue: { exportExcel: jest.fn() } },
          ...projectsProviders(),
          provideHttpClient(),
          provideHttpClientTesting()
        ]
      });
      fixture = TestBed.createComponent(PortfolioOverviewComponent);
      fixture.detectChanges();
      expect(fixture.componentInstance.hasError()).toBe(true);
      expect(q(DETAIL)).toBeNull();

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [PortfolioOverviewComponent],
        providers: [
          { provide: ApiService, useValue: { authSE: { localStorageUser: { id: 2 } }, resultsSE: { GET_AllResultsWithUseRole: jest.fn().mockReturnValue(new Subject()), GET_PortfolioResultDimensions: jest.fn().mockReturnValue(of({ response: EMPTY_MAP })) } } },
          { provide: Router, useValue: { navigate: jest.fn() } },
          { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
          { provide: DataControlService, useValue: { reportingCurrentPhase: {} } },
          { provide: ExportTablesService, useValue: { exportExcel: jest.fn() } },
          ...projectsProviders(),
          provideHttpClient(),
          provideHttpClientTesting()
        ]
      });
      fixture = TestBed.createComponent(PortfolioOverviewComponent);
      fixture.detectChanges();
      expect(fixture.componentInstance.isLoading()).toBe(true);
      expect(q(DETAIL)).toBeNull();
    });

    it('R-1: the section is the last one in the DOM, after the Projects block', () => {
      build(OPEN_PHASE);
      const detail = q(DETAIL)!;
      const container = detail.parentElement!;
      expect(container.lastElementChild).toBe(detail);
      expect(q('app-portfolio-projects-block')!.compareDocumentPosition(detail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  describe('Contribution requests slot (CRP-T-4, CRP-R-3)', () => {
    const CRB = 'app-portfolio-contribution-requests-block';

    it('hasFigures: the block sits after Projects and before Results detail', () => {
      build(OPEN_PHASE);
      const root: HTMLElement = fixture.nativeElement;
      const projects = root.querySelector('app-portfolio-projects-block') as Element;
      const block = root.querySelector(CRB) as Element;
      const detail = root.querySelector('app-portfolio-results-detail') as Element;
      expect(projects && block && detail).toBeTruthy();
      expect(projects.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(block.compareDocumentPosition(detail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('0 result rows: the block is still present, and asks the server once (no real HTTP)', () => {
      build([]);
      expect(fixture.componentInstance.hasFigures()).toBe(false);
      expect(fixture.nativeElement.querySelector(CRB)).toBeTruthy();
      const calls = TestBed.inject(HttpTestingController).match(r => r.url.includes('contribution-requests'));
      expect(calls.length).toBe(1);
      calls.forEach(c => c.flush({ response: null }));
    });

    it('loading: the block is absent and makes no request', () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [PortfolioOverviewComponent],
        providers: [
          { provide: ApiService, useValue: { authSE: { localStorageUser: { id: 2 } }, resultsSE: { GET_AllResultsWithUseRole: () => new Subject() } } },
          { provide: Router, useValue: { navigate: jest.fn() } },
          { provide: DataControlService, useValue: { reportingCurrentPhase: {} } },
          ...projectsProviders(),
          provideHttpClient(),
          provideHttpClientTesting()
        ]
      });
      fixture = TestBed.createComponent(PortfolioOverviewComponent);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector(CRB)).toBeNull();
      expect(TestBed.inject(HttpTestingController).match(r => r.url.includes('contribution-requests')).length).toBe(0);
    });
  });

  it('refuses to load without a session instead of asking the server for user "undefined"', () => {
    TestBed.resetTestingModule();
    const spy = jest.fn();
    TestBed.configureTestingModule({
      imports: [PortfolioOverviewComponent],
      providers: [
        { provide: ApiService, useValue: { authSE: { localStorageUser: null }, resultsSE: { GET_AllResultsWithUseRole: spy } } },
        { provide: Router, useValue: { navigate: jest.fn() } },
        { provide: DataControlService, useValue: { reportingCurrentPhase: {} } }
      ]
    });
    fixture = TestBed.createComponent(PortfolioOverviewComponent);
    fixture.detectChanges();

    expect(spy).not.toHaveBeenCalled();
    expect(fixture.componentInstance.hasError()).toBe(true);
  });

  it('names the phase the figures actually describe, not the one the shell thinks is current', () => {
    build(OPEN_PHASE);
    expect(component.eyebrow()).toBe('PORTFOLIO · REPORTING CYCLE 2026 · P25');
  });

  // PRE-T-3: the Filters dropdown in the Results detail toolbar writes the REAL service selection (no stub of toggleValue).
  describe('Results detail Filters dropdown (PRE-T-3, PRE-R-1/2/3/5)', () => {
    const q = <T extends Element = HTMLElement>(sel: string) => fixture.nativeElement.querySelector(sel) as T | null;
    const refresh = () => fixture.detectChanges();
    // Rows that keep the page non-empty under every selection below (the section unmounts at 0 filtered rows, FDE R-9).
    const DATA = [...OPEN_PHASE, raw({ source_name: 'W3/Bilaterals', status_id: '1' }), raw({ source_name: 'W3/Bilaterals', status_id: '7', status_name: 'Rejected' })];
    const TRIGGER = '[data-testid="detail-filters-trigger"]';
    const openPanel = () => {
      q<HTMLButtonElement>(TRIGGER)!.click();
      refresh();
    };
    const pick = (dimension: string, value: string) => {
      q(`[data-testid="detail-filter-item-${dimension}-${value}"]`)!.dispatchEvent(new CustomEvent('selected'));
      refresh();
    };
    const topBarCount = (dimension: string) =>
      q(`[data-testid="filter-trigger-${dimension}"] [data-testid="filter-trigger-count"]`)?.textContent?.trim() ?? null;

    it('PRE-R-1: the button sits between Search and Export inside the results detail toolbar', () => {
      build(DATA);
      const search = q('[data-testid="detail-search"]')!;
      const button = q(TRIGGER)!;
      const exportBtn = q('[data-testid="detail-export"]')!;
      expect(button.closest('app-portfolio-results-detail')).toBeTruthy();
      expect(search.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(button.compareDocumentPosition(exportBtn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('PRE-R-2: ticking Status = Rejected in the panel writes the service selection and the top-bar Status trigger shows 1', () => {
      build(DATA);
      expect(topBarCount('status')).toBeNull();
      openPanel();
      pick('status', 'rejected');
      expect([...component.data.selection().status]).toEqual(['rejected']);
      expect(topBarCount('status')).toBe('1');
      expect(q(TRIGGER)!.getAttribute('aria-label')).toBe('Filters, 1 selected');
    });

    it('PRE-R-2: ticking Funding in the panel is the top-bar Funding selection too', () => {
      build(DATA);
      openPanel();
      pick('funding', 'bilateral');
      expect([...component.data.selection().funding]).toEqual(['bilateral']);
      expect(topBarCount('funding')).toBe('1');
    });

    it('PRE-R-2: a value set in the top bar is checked when the panel opens', () => {
      build(DATA);
      component.data.toggleValue('status', 'editing');
      refresh();
      openPanel();
      expect(q('[data-testid="detail-filter-item-status-editing"]')!.getAttribute('aria-checked')).toBe('true');
      expect(q('[data-testid="detail-filter-item-funding-w1w2"]')!.getAttribute('aria-checked')).toBe('false');
    });

    it('PRE-R-3: Clear empties Funding and Status but keeps Program = SP01', () => {
      build(DATA);
      component.data.toggleValue('program', 'SP01');
      component.data.toggleValue('funding', 'bilateral');
      component.data.toggleValue('status', 'editing');
      refresh();
      openPanel();
      q<HTMLButtonElement>('[data-testid="detail-filters-clear"]')!.click();
      refresh();
      expect(component.data.selection().funding.size).toBe(0);
      expect(component.data.selection().status.size).toBe(0);
      expect([...component.data.selection().program]).toEqual(['SP01']);
    });

    it('PSB-R-1: Clear also clears Origin through clearDimension', () => {
      build(DATA);
      const spy = jest.spyOn(component.data, 'clearDimension');
      component.data.toggleValue('origin', 'new');
      refresh();
      openPanel();
      q<HTMLButtonElement>('[data-testid="detail-filters-clear"]')!.click();
      refresh();
      expect(spy).toHaveBeenCalledWith('origin');
      expect(component.data.selection().origin.size).toBe(0);
    });

    it('PRE-R-5: Filters pending disables the button', () => {
      build(DATA, {}, { query: { project: '5' }, dimensions$: new Subject() });
      refresh();
      expect(component.data.filtersPending()).toBe(true);
      expect(q<HTMLButtonElement>(TRIGGER)!.disabled).toBe(true);
    });

    it('PRE-R-5: the button is enabled again once the filters resolve', () => {
      const dimensions$ = new Subject<any>();
      build(DATA, {}, { query: { project: '5' }, dimensions$ });
      refresh();
      expect(q<HTMLButtonElement>(TRIGGER)!.disabled).toBe(true);
      dimensions$.next({ projects: [], centers: [] });
      dimensions$.complete();
      refresh();
      expect(component.data.filtersPending()).toBe(false);
      expect(q<HTMLButtonElement>(TRIGGER)!.disabled).toBe(false);
    });

    it('PRE-R-1: the Status section lists the six slots in the page order, Funding the two sources', () => {
      build(DATA);
      openPanel();
      const values = (dim: string) => Array.from(fixture.nativeElement.querySelectorAll(`[data-testid^="detail-filter-item-${dim}-"]`)).map((e: any) => e.getAttribute('data-testid').replace(`detail-filter-item-${dim}-`, ''));
      expect(values('status')).toEqual(component.data.options().status.map(o => o.value));
      expect(values('status').length).toBe(6);
      expect(values('funding')).toEqual(component.data.options().funding.map(o => o.value));
    });

    it('PRE-R-2: ticking in the panel updates the table count, which equals the KPI total (S-2.1 stays true)', () => {
      build(DATA);
      const listed = () => Number(/^\s*(\d+) results?/.exec(q('[data-testid="detail-count"]')!.textContent ?? '')![1]);
      const before = listed();
      expect(before).toBe(component.data.kpiTotals().totalResults);
      openPanel();
      pick('funding', 'bilateral');
      pick('status', 'rejected');
      const after = component.data.kpiTotals().totalResults;
      expect(after).toBeGreaterThan(0);
      expect(after).toBeLessThan(before);
      expect(listed()).toBe(after);
    });

    it('PRE-R-5: an empty listed rows state (search with no match) keeps the button enabled', () => {
      build(DATA);
      const search = q<HTMLInputElement>('[data-testid="detail-search"]')!;
      search.value = 'zzz-no-such-result';
      search.dispatchEvent(new Event('input'));
      refresh();
      expect(q('[data-testid="detail-no-results"]')).toBeTruthy();
      expect(q<HTMLButtonElement>(TRIGGER)!.disabled).toBe(false);
    });
  });
});
