// @akili-spec changes/portfolio-overview-revamp/w3-projects-section (WPS-T-4)
import { readFileSync } from 'fs';
import { join } from 'path';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { PrVizChartComponent } from '../../../../../../shared/components/pr-viz-chart/pr-viz-chart.component';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { PortfolioProjectsBlockComponent } from './projects-block.component';
import { ResultsApiService } from '../../../../../../shared/services/api/results-api.service';
import { CentersService } from '../../../../../../shared/services/global/centers.service';
import { PORTFOLIO_OVERVIEW_COPY } from '../../../../../../internationalization/portfolio-overview.copy';
import { PortfolioBilateralProjectListItem, PortfolioBilateralProjects, ProjectCounts } from '../../../../../../shared/interfaces/portfolio-bilateral-projects.interface';
import { ExportTablesService } from '../../../../../../shared/services/export-tables.service';
import { Subject } from 'rxjs';

// ECharts ships ESM; the chart wrapper is mocked the way the other overview specs do it.
const mockChartInstance = { setOption: jest.fn(), resize: jest.fn(), clear: jest.fn(), dispose: jest.fn(), isDisposed: jest.fn(() => false), on: jest.fn() };
jest.mock('echarts/core', () => ({ use: jest.fn(), init: jest.fn(() => mockChartInstance) }));
jest.mock('echarts/charts', () => ({ BarChart: class {}, PieChart: class {}, HeatmapChart: class {}, RadarChart: class {}, TreeChart: class {}, LineChart: class {} }));
jest.mock('echarts/components', () => ({
  TitleComponent: class {}, TooltipComponent: class {}, GridComponent: class {}, DatasetComponent: class {},
  LegendComponent: class {}, VisualMapComponent: class {}, RadarComponent: class {}
}));
jest.mock('echarts/renderers', () => ({ SVGRenderer: class {} }));
jest.mock('echarts/features', () => ({ UniversalTransition: class {}, LabelLayout: class {} }));

const URL_PART = 'portfolio/bilateral-projects';
const counts = (mapped: number, withBilateralResults: number, w1w2Contributors: number): ProjectCounts => ({ mapped, withBilateralResults, w1w2Contributors });

// P/A sum = 3 (2 + 1), totals.mapped = 2: the table total row must read 2.
const payload = (over: Partial<PortfolioBilateralProjects> = {}): { response: PortfolioBilateralProjects } => ({
  response: {
    versionId: 36,
    phaseName: 'Reporting 2026',
    phaseYear: 2026,
    totals: counts(2, 1, 1),
    byProgram: [
      { code: 'SP02', shortName: 'Two', name: 'Program Two', ...counts(1, 0, 0) },
      { code: 'SP01', shortName: 'One', name: 'Program One', ...counts(2, 1, 1) }
    ],
    byCenter: [
      { code: null, acronym: null, name: null, ...counts(1, 0, 0) },
      { code: 'CENTER-03', acronym: 'CIAT-inst', name: 'Alliance', ...counts(1, 1, 1) }
    ],
    unmappedWithBilateralResults: 0,
    ...over
  }
});

describe('PortfolioProjectsBlockComponent (WPS-T-4)', () => {
  const copy = PORTFOLIO_OVERVIEW_COPY.projects;
  let http: HttpTestingController;
  let spy: jest.SpyInstance;

  function create(versionId: number | null = 36) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CentersService, useValue: { getData: jest.fn().mockResolvedValue([{ code: 'CENTER-03', acronym: 'Alliance', name: 'Alliance Bioversity-CIAT' }]) } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    spy = jest.spyOn(TestBed.inject(ResultsApiService), 'GET_PortfolioBilateralProjects');
    const fixture = TestBed.createComponent(PortfolioProjectsBlockComponent);
    fixture.componentRef.setInput('versionId', versionId);
    fixture.detectChanges();
    return fixture;
  }

  type Fixture = ReturnType<typeof create>;
  const q = (f: Fixture, selector: string) => f.nativeElement.querySelector(selector) as HTMLElement | null;
  const qa = (f: Fixture, selector: string) => Array.from(f.nativeElement.querySelectorAll(selector)) as HTMLElement[];
  const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const pending = () => http.match(r => r.url.includes(URL_PART));
  const answer = async (f: Fixture, req: TestRequest, body = payload()) => {
    req.flush(body);
    await f.whenStable();
    f.detectChanges();
  };
  const fail = (f: Fixture, req: TestRequest) => {
    req.flush({ message: 'SELECT * FROM projects WHERE secret' }, { status: 500, statusText: 'Server Error http://internal.example/api' });
    f.detectChanges();
  };
  const click = (f: Fixture, testid: string) => {
    (q(f, `[data-testid="${testid}"]`) as HTMLElement).click();
    f.detectChanges();
  };
  const tableRows = (f: Fixture) => qa(f, '[data-testid="projects-table"] tbody tr').map(tr => Array.from(tr.querySelectorAll('th, td')).map(c => text(c.querySelector('[data-testid="projects-row-label"]') ?? c)));

  afterEach(() => {
    http.verify();
    TestBed.resetTestingModule();
  });

  describe('fetching (WPS-R-9 S-9.1)', () => {
    it('one versionId means exactly one request, with the version in the query', async () => {
      const f = create(36);
      const reqs = pending();
      expect(reqs).toHaveLength(1);
      expect(reqs[0].request.url).toContain('versionId=36');
      expect(spy).toHaveBeenCalledTimes(1);
      await answer(f, reqs[0]);
      expect(pending()).toHaveLength(0);
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('a null versionId requests without a version', async () => {
      const f = create(null);
      const reqs = pending();
      expect(reqs).toHaveLength(1);
      expect(reqs[0].request.url).not.toContain('versionId');
      await answer(f, reqs[0]);
    });

    it('a versionId change cancels the pending call and issues one new request', async () => {
      const f = create(36);
      const first = pending()[0];
      f.componentRef.setInput('versionId', 37);
      f.detectChanges();
      expect(first.cancelled).toBe(true);
      const next = pending();
      expect(next).toHaveLength(1);
      expect(next[0].request.url).toContain('versionId=37');
      await answer(f, next[0]);
    });
  });

  describe('loading', () => {
    it('shows a skeleton and no figure or percent', async () => {
      const f = create();
      expect(q(f, '[data-testid="projects-skeleton"]')).not.toBeNull();
      expect(q(f, '[data-testid="projects-kpis"]')).toBeNull();
      expect(text(q(f, '[data-testid="projects-block"]'))).not.toMatch(/%|NaN/);
      await answer(f, pending()[0]);
    });
  });

  describe('ready (WPS-R-8)', () => {
    it('title, year subtitle and 3 KPI tiles; % of mapped via the formatter', async () => {
      const f = create();
      await answer(f, pending()[0], payload({ totals: counts(30, 17, 1) }));
      expect(text(q(f, 'h2'))).toBe('W3/Bilateral projects');
      expect(text(q(f, '[data-testid="projects-subtitle"]'))).toBe(copy.subtitle(2026));
      expect(text(q(f, '[data-testid="projects-kpi-mapped"]'))).toContain('30');
      expect(text(q(f, '[data-testid="projects-kpi-mapped"]'))).not.toContain('%');
      expect(text(q(f, '[data-testid="projects-kpi-with-bilateral"] [data-testid="projects-kpi-value"]'))).toBe('17');
      expect(text(q(f, '[data-testid="projects-kpi-with-bilateral"] [data-testid="projects-kpi-percent"]'))).toBe('56.7% of mapped');
      expect(text(q(f, '[data-testid="projects-kpi-w1w2"] [data-testid="projects-kpi-value"]'))).toBe('1');
      expect(text(q(f, '[data-testid="projects-kpi-w1w2"] [data-testid="projects-kpi-percent"]'))).toBe('3.3% of mapped');
    });

    it('passes the three resolved series tokens to the chart option, in order', async () => {
      const f = create();
      await answer(f, pending()[0]);
      const option: any = f.componentInstance.chartOption();
      expect(option.series.map((s: any) => s.itemStyle.color)).toEqual(['var(--pr-chart-1)', 'var(--pr-color-green-600)', 'var(--pr-color-orange-700)']);
    });

    it('starts on By P/A + Chart: chart host present, table absent, caption visible', async () => {
      const f = create();
      await answer(f, pending()[0]);
      expect(q(f, 'app-pr-viz-chart')).not.toBeNull();
      expect(q(f, '[data-testid="projects-table"]')).toBeNull();
      expect(text(q(f, '[data-testid="projects-multi-caption"]'))).toBe(copy.multiProgramCaption);
      expect(q(f, '[data-testid="projects-tab-program"]')).not.toBeNull();
      expect(q(f, '[data-testid="projects-tab-center"]')).not.toBeNull();
    });

    // @akili-spec changes/portfolio-graphs-clarity (PGC-T-4, Scenarios 6.1 and 6.2)
    it('subtitle follows the active tab: rule text on By P/A, Center text on By Center', async () => {
      const f = create();
      await answer(f, pending()[0]);
      const sel = '[data-testid="projects-subtitle"]';
      expect(text(q(f, sel))).toBe(copy.subtitle(2026));
      click(f, 'projects-tab-center');
      expect(text(q(f, sel))).toBe(copy.centerSubtitle(2026));
      expect(text(q(f, sel))).toBe('Projects mapped to a Program or Accelerator for 2026, grouped by the Center that leads each project.');
      expect(text(q(f, sel))).not.toContain('Per Program/Accelerator');
      click(f, 'projects-tab-program');
      expect(text(q(f, sel))).toBe(copy.subtitle(2026));
    });

    // @akili-spec bugfix/inc-168459-portfolio-overview-data (POD-T-2)
    it('binds the chart height to the row count (2 rows -> 320px floor; 13 rows -> taller)', async () => {
      const f = create();
      await answer(f, pending()[0]);
      const chart = f.debugElement.query(By.directive(PrVizChartComponent)).componentInstance as PrVizChartComponent;
      expect(chart.height()).toBe('320px');
      const many = Array.from({ length: 13 }, (_, i) => ({ code: `SP${String(i + 1).padStart(2, '0')}`, shortName: `S${i}`, name: `N${i}`, ...counts(1, 0, 0) }));
      f.componentRef.setInput('versionId', 37);
      f.detectChanges();
      await answer(f, pending()[0], payload({ byProgram: many }));
      const chart2 = f.debugElement.query(By.directive(PrVizChartComponent)).componentInstance as PrVizChartComponent;
      expect(chart2.height()).toBe(`${13 * 44 + 80}px`);
    });

    it('view switch uses aria-pressed; Table replaces the chart', async () => {
      const f = create();
      await answer(f, pending()[0]);
      const chartBtn = q(f, '[data-testid="projects-view-chart"]')!;
      const tableBtn = q(f, '[data-testid="projects-view-table"]')!;
      expect(chartBtn.getAttribute('aria-pressed')).toBe('true');
      expect(tableBtn.getAttribute('aria-pressed')).toBe('false');
      click(f, 'projects-view-table');
      expect(chartBtn.getAttribute('aria-pressed')).toBe('false');
      expect(tableBtn.getAttribute('aria-pressed')).toBe('true');
      expect(q(f, '[data-testid="projects-table"]')).not.toBeNull();
      expect(q(f, 'app-pr-viz-chart')).toBeNull();
      expect(q(f, '[data-testid="projects-table"]')!.closest('.overflow-x-auto')).not.toBeNull();
    });

    it('P/A table: natural code order, and the total row is totals.mapped (2), not the column sum (3)', async () => {
      const f = create();
      await answer(f, pending()[0]);
      click(f, 'projects-view-table');
      const rows = tableRows(f);
      expect(rows.map(r => r[0])).toEqual(['SP01 · Program One', 'SP02 · Program Two', copy.totalLabel]);
      expect(rows[0].slice(1)).toEqual(['2', '1', '1']);
      expect(rows[2].slice(1)).toEqual(['2', '1', '1']);
      expect(rows[2][1]).not.toBe('3');
      expect(q(f, '[aria-sort]')).toBeNull();
    });

    it('Center dimension: labels from the catalogue, A->Z, Unassigned last, no caption', async () => {
      const f = create();
      await answer(f, pending()[0]);
      click(f, 'projects-tab-center');
      expect(q(f, '[data-testid="projects-multi-caption"]')).toBeNull();
      click(f, 'projects-view-table');
      const rows = tableRows(f);
      expect(rows.map(r => r[0])).toEqual(['Alliance', copy.unassigned, copy.totalLabel]);
    });

    it('the caption is back when returning to By P/A', async () => {
      const f = create();
      await answer(f, pending()[0]);
      click(f, 'projects-tab-center');
      click(f, 'projects-tab-program');
      expect(q(f, '[data-testid="projects-multi-caption"]')).not.toBeNull();
    });

    it('footnote: absent at 0, singular at 1, plural at N', async () => {
      const f0 = create();
      await answer(f0, pending()[0], payload({ unmappedWithBilateralResults: 0 }));
      expect(q(f0, '[data-testid="projects-footnote"]')).toBeNull();
      TestBed.resetTestingModule();

      const f1 = create();
      await answer(f1, pending()[0], payload({ unmappedWithBilateralResults: 1 }));
      expect(text(q(f1, '[data-testid="projects-footnote"]'))).toBe('1 project has W3/Bilateral results but no approved P/A mapping, so it is not counted.');
      TestBed.resetTestingModule();

      const f5 = create();
      await answer(f5, pending()[0], payload({ unmappedWithBilateralResults: 5 }));
      expect(text(q(f5, '[data-testid="projects-footnote"]'))).toBe('5 projects have W3/Bilateral results but no approved P/A mapping, so they are not counted.');
    });
  });

  describe('error (S-9.1)', () => {
    it('a 500 shows the generic line + Retry, nothing of the error object', async () => {
      const f = create();
      fail(f, pending()[0]);
      const line = q(f, '[data-testid="projects-error-text"]')!;
      expect(line.getAttribute('role')).toBe('status');
      expect(text(line)).toBe(copy.error);
      const all = text(q(f, '[data-testid="projects-block"]'));
      ['500', 'SELECT', 'secret', 'http', 'Server Error'].forEach(leak => expect(all).not.toContain(leak));
      expect(q(f, '[data-testid="projects-kpis"]')).toBeNull();
      expect(q(f, 'app-pr-viz-chart')).toBeNull();
    });

    it('Retry in error triggers exactly one request per click', async () => {
      const f = create();
      fail(f, pending()[0]);
      click(f, 'projects-retry');
      const second = pending();
      expect(second).toHaveLength(1);
      fail(f, second[0]);
      click(f, 'projects-retry');
      const third = pending();
      expect(third).toHaveLength(1);
      expect(spy).toHaveBeenCalledTimes(3);
      await answer(f, third[0]);
      expect(q(f, '[data-testid="projects-error"]')).toBeNull();
    });

    it('a double click on Retry is still one request', async () => {
      const f = create();
      fail(f, pending()[0]);
      const retry = q(f, '[data-testid="projects-retry"]') as HTMLButtonElement;
      retry.click();
      retry.click();
      f.detectChanges();
      const reqs = pending();
      expect(reqs).toHaveLength(1);
      await answer(f, reqs[0]);
    });

    it('Retry is not rendered while loading or ready, and retry() while ready does not call', async () => {
      const f = create();
      expect(q(f, '[data-testid="projects-retry"]')).toBeNull();
      await answer(f, pending()[0]);
      expect(q(f, '[data-testid="projects-retry"]')).toBeNull();
      f.componentInstance.retry();
      expect(pending()).toHaveLength(0);
      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  describe('empty (mapped = 0)', () => {
    const emptyPayload = () => payload({ totals: counts(0, 0, 0), byProgram: [{ code: 'SP01', shortName: 'One', name: 'One', ...counts(0, 0, 0) }], byCenter: [] });

    it('one status line with the year, no tiles, no chart, no tabs, no NaN / dash / 0 / 0', async () => {
      const f = create();
      await answer(f, pending()[0], emptyPayload());
      const line = q(f, '[data-testid="projects-empty"]')!;
      expect(line.getAttribute('role')).toBe('status');
      expect(text(line)).toBe('No W3/Bilateral projects are mapped to a Program for 2026 yet.');
      expect(q(f, '[data-testid="projects-kpis"]')).toBeNull();
      expect(q(f, 'app-pr-viz-chart')).toBeNull();
      expect(q(f, '[data-testid="projects-table"]')).toBeNull();
      expect(q(f, '[data-testid="projects-tab-program"]')).toBeNull();
      expect(text(q(f, '[data-testid="projects-block"]'))).not.toMatch(/NaN|—%|0 \/ 0|%/);
    });

    it('the unmapped footnote can still show in the empty state', async () => {
      const f = create();
      await answer(f, pending()[0], { response: { ...emptyPayload().response, unmappedWithBilateralResults: 3 } });
      expect(text(q(f, '[data-testid="projects-footnote"]'))).toContain('3 projects');
    });
  });

  describe('design rules', () => {
    it('no hex colour, no rem-based type utility, no primeicons', async () => {
      const f = create();
      await answer(f, pending()[0]);
      click(f, 'projects-view-table');
      // The rendered DOM carries Helm-generated classes (text-sm), so the rem check reads OUR template source.
      const html: string = f.nativeElement.innerHTML;
      const source = readFileSync(join(__dirname, 'projects-block.component.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
      expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(source).not.toMatch(/\btext-(xs|sm|base|lg|xl|[2-9]xl)\b/);
      expect(source).not.toMatch(/\bprimeicons|pi pi-/);
    });

    it('numbers are font-mono tabular-nums and right-aligned', async () => {
      const f = create();
      await answer(f, pending()[0]);
      click(f, 'projects-view-table');
      const cell = q(f, '[data-testid="projects-table"] tbody td')!;
      expect(cell.className).toContain('font-mono');
      expect(cell.className).toContain('tabular-nums');
      expect(cell.className).toContain('text-right');
    });
  });

  describe('global filters (GLF-T-6, GLF-R-7 S-7.1, GLF-R-9)', () => {
    const wide = () =>
      payload({
        totals: counts(7, 4, 3),
        byProgram: [
          { code: 'SP01', shortName: 'One', name: 'Program One', ...counts(4, 2, 1) },
          { code: 'SP02', shortName: 'Two', name: 'Program Two', ...counts(4, 2, 2) },
          { code: 'A1', shortName: 'Acc', name: 'Accelerator One', ...counts(1, 0, 0) }
        ],
        byCenter: [
          { code: null, acronym: null, name: null, ...counts(1, 0, 0) },
          { code: 'CENTER-03', acronym: 'CIAT-inst', name: 'Alliance', ...counts(3, 2, 1) },
          { code: 'CENTER-05', acronym: 'IITA', name: 'IITA', ...counts(3, 2, 2) }
        ]
      });
    const labels = (f: Fixture) => qa(f, '[data-testid="projects-row-label"]').map(el => text(el));
    const kpiValues = (f: Fixture) => qa(f, '[data-testid="projects-kpi-value"]').map(el => text(el));

    it('By P/A lists only the selected programs; the KPI figures stay portfolio-wide', async () => {
      const f = create(36);
      await answer(f, pending()[0], wide());
      f.componentRef.setInput('programs', new Set(['SP01']));
      f.detectChanges();
      click(f, 'projects-view-table');
      expect(labels(f)).toEqual(['SP01 · Program One']);
      expect(kpiValues(f)).toEqual(['7', '4', '3']);
      expect(text(q(f, '[data-testid="projects-total-row"]'))).toContain('7');
    });

    it('S-7.1: centers = {CENTER-03} shows only that Center, no Unassigned, unchanged totals and the caption', async () => {
      const f = create(36);
      await answer(f, pending()[0], wide());
      f.componentRef.setInput('centers', new Set(['CENTER-03']));
      f.componentRef.setInput('notAffected', ['status']);
      f.detectChanges();
      click(f, 'projects-tab-center');
      click(f, 'projects-view-table');
      expect(labels(f)).toEqual(['Alliance']);
      expect(labels(f)).not.toContain(copy.unassigned);
      expect(kpiValues(f)).toEqual(['7', '4', '3']);
      expect(text(q(f, '[data-testid="projects-totals-caption"]'))).toBe('Totals cover the whole portfolio');
      expect(text(q(f, '[data-testid="projects-not-affected"]'))).toBe('Not affected by: Status');
    });

    it('Unassigned is shown again when no center is selected', async () => {
      const f = create(36);
      await answer(f, pending()[0], wide());
      click(f, 'projects-tab-center');
      click(f, 'projects-view-table');
      expect(labels(f)).toContain(copy.unassigned);
      expect(q(f, '[data-testid="projects-totals-caption"]')).toBeNull();
      expect(q(f, '[data-testid="projects-not-affected"]')).toBeNull();
    });

    it('the caption also shows while only programs is set, and programs does not narrow By Center', async () => {
      const f = create(36);
      await answer(f, pending()[0], wide());
      f.componentRef.setInput('programs', new Set(['SP01']));
      f.detectChanges();
      expect(q(f, '[data-testid="projects-totals-caption"]')).not.toBeNull();
      click(f, 'projects-tab-center');
      click(f, 'projects-view-table');
      expect(labels(f)).toHaveLength(3);
    });

    it('changing programs or centers makes no new request', async () => {
      const f = create(36);
      await answer(f, pending()[0], wide());
      f.componentRef.setInput('programs', new Set(['SP02']));
      f.detectChanges();
      f.componentRef.setInput('centers', new Set(['CENTER-05']));
      f.detectChanges();
      f.componentRef.setInput('centers', new Set<string>());
      f.detectChanges();
      expect(pending()).toHaveLength(0);
      expect(spy).toHaveBeenCalledTimes(1);
    });
  });
});

// @akili-spec changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail (WCP-T-3)
describe('PortfolioProjectsBlockComponent KPI lists (WCP-T-3)', () => {
  const copy = PORTFOLIO_OVERVIEW_COPY.projects;
  let http: HttpTestingController;
  let listSpy: jest.SpyInstance;
  let listCalls: { versionId: number | undefined; subject: Subject<any> }[];
  let exportSpy: jest.Mock;

  const project = (n: number, over: Partial<PortfolioBilateralProjectListItem> = {}): PortfolioBilateralProjectListItem => ({
    id: n,
    code: `P${n}`,
    name: `Project ${n}`,
    ownerCenter: { code: 'C1', acronym: 'AC' },
    programCodes: ['SP01'],
    hasBilateral: n % 2 === 0,
    hasW1w2: n % 3 === 0,
    w1w2Results: n % 3 === 0 ? [{ resultCode: 100 + n, title: `Result ${n}`, leadProgramCode: 'SP01', statusName: 'Submitted' }] : [],
    ...over
  });
  const listBody = (versionId: number, projects: PortfolioBilateralProjectListItem[]) => ({ response: { versionId, phaseYear: 2026, projects } });
  const aggregate = {
    response: {
      versionId: 36,
      phaseName: 'R',
      phaseYear: 2026,
      totals: { mapped: 51, withBilateralResults: 25, w1w2Contributors: 17 },
      byProgram: [],
      byCenter: [],
      unmappedWithBilateralResults: 0
    }
  };

  function create(versionId: number | null = 36) {
    listCalls = [];
    exportSpy = jest.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ExportTablesService, useValue: { exportExcelSheets: exportSpy } },
        { provide: CentersService, useValue: { getData: jest.fn().mockResolvedValue([]) } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    listSpy = jest.spyOn(TestBed.inject(ResultsApiService), 'GET_PortfolioBilateralProjectList').mockImplementation(((v?: number) => {
      const subject = new Subject<any>();
      listCalls.push({ versionId: v, subject });
      return subject.asObservable();
    }) as any);
    const fixture = TestBed.createComponent(PortfolioProjectsBlockComponent);
    fixture.componentRef.setInput('versionId', versionId);
    fixture.detectChanges();
    return fixture;
  }
  type Fixture = ReturnType<typeof create>;
  const q = (f: Fixture, selector: string) => f.nativeElement.querySelector(selector) as HTMLElement | null;
  const qa = (f: Fixture, selector: string) => Array.from(f.nativeElement.querySelectorAll(selector)) as HTMLElement[];
  const click = (f: Fixture, testid: string) => {
    (q(f, `[data-testid="${testid}"]`) as HTMLElement).click();
    f.detectChanges();
  };
  const ready = async (f: Fixture) => {
    const reqs = http.match(r => r.url.includes('portfolio/bilateral-projects') && !r.url.includes('/list'));
    reqs.forEach(r => r.flush(aggregate));
    await f.whenStable();
    f.detectChanges();
  };
  const resolveList = async (f: Fixture, index: number, body: any) => {
    listCalls[index].subject.next(body);
    listCalls[index].subject.complete();
    await f.whenStable();
    f.detectChanges();
  };

  afterEach(() => {
    http.match(() => true);
    TestBed.resetTestingModule();
  });

  it('F1: first paint makes 1 aggregate call and 0 list calls (NFR-4)', async () => {
    const f = create();
    expect(http.match(r => r.url.includes('portfolio/bilateral-projects')).length).toBe(1);
    await ready(f);
    expect(listSpy).toHaveBeenCalledTimes(0);
  });

  it('F2: open W1/W2, close, open Mapped gives 1 list call', async () => {
    const f = create();
    await ready(f);
    click(f, 'projects-kpi-w1w2');
    await resolveList(f, 0, listBody(36, [project(1), project(3)]));
    click(f, 'projects-kpi-w1w2');
    click(f, 'projects-kpi-mapped');
    expect(listSpy).toHaveBeenCalledTimes(1);
    expect(qa(f, '[data-testid="projects-list-row"]').length).toBe(2);
  });

  const codes = (f: Fixture) => qa(f, '[data-testid="projects-list-row"]').map(r => /P\d+-\d+/.exec(r.textContent ?? '')?.[0]);
  const forVersion = (v: number) => [project(1, { code: `P${v}-1` }), project(2, { code: `P${v}-2` })];

  it('F3: a late response of the old version never renders, and the new version refetches and renders its own rows', async () => {
    const f = create(35);
    await ready(f);
    click(f, 'projects-kpi-mapped');
    expect(listCalls[0].versionId).toBe(35);
    f.componentRef.setInput('versionId', 36);
    f.detectChanges();
    await ready(f);
    expect(q(f, '[data-testid="projects-list-panel"]')).toBeNull();
    click(f, 'projects-kpi-mapped');
    expect(listCalls[1].versionId).toBe(36);
    // v35 resolves late, while the v36 call is still pending
    await resolveList(f, 0, listBody(35, forVersion(35)));
    expect(codes(f)).toEqual([]);
    expect(q(f, '[data-testid="projects-list-loading"]')).not.toBeNull();
    await resolveList(f, 1, listBody(36, forVersion(36)));
    expect(codes(f)).toEqual(['P36-1', 'P36-2']);
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('F3c: a late response of the old version that lands while the panel is closed leaves no cached rows behind', async () => {
    const f = create(35);
    await ready(f);
    click(f, 'projects-kpi-mapped');
    f.componentRef.setInput('versionId', 36);
    f.detectChanges();
    await ready(f);
    await resolveList(f, 0, listBody(35, forVersion(35)));
    expect(f.componentInstance.listStatus()).toBe('idle');
    click(f, 'projects-kpi-mapped');
    expect(listCalls[1].versionId).toBe(36);
    expect(codes(f)).toEqual([]);
    await resolveList(f, 1, listBody(36, forVersion(36)));
    expect(codes(f)).toEqual(['P36-1', 'P36-2']);
  });

  it('F3b: the version guard alone drops a response that lands after the input changed but before the reset ran', async () => {
    const f = create(35);
    await ready(f);
    click(f, 'projects-kpi-mapped');
    // the input is already 36 but no change detection has run, so no cancel was emitted yet
    f.componentRef.setInput('versionId', 36);
    // synchronous emit: nothing (no whenStable, no change detection) lets the reset effect run first
    listCalls[0].subject.next(listBody(35, forVersion(35)));
    listCalls[0].subject.complete();
    expect(f.componentInstance.listStatus()).toBe('loading');
    expect(f.componentInstance.listCount()).toBe(0);
    f.detectChanges();
    await ready(f);
    expect(codes(f)).toEqual([]);
    click(f, 'projects-kpi-mapped');
    expect(listCalls[1].versionId).toBe(36);
    await resolveList(f, 1, listBody(36, forVersion(36)));
    expect(codes(f)).toEqual(['P36-1', 'P36-2']);
  });

  it('F4: aria-expanded toggles on the clicked card only and a second click closes', async () => {
    const f = create();
    await ready(f);
    click(f, 'projects-kpi-w1w2');
    const exp = (id: string) => q(f, `[data-testid="${id}"]`)?.getAttribute('aria-expanded');
    expect([exp('projects-kpi-mapped'), exp('projects-kpi-with-bilateral'), exp('projects-kpi-w1w2')]).toEqual(['false', 'false', 'true']);
    expect(q(f, '[data-testid="projects-kpi-w1w2"]')?.getAttribute('aria-controls')).toBe(q(f, '[data-testid="projects-list-panel"]')?.id);
    click(f, 'projects-kpi-w1w2');
    expect(q(f, '[data-testid="projects-list-panel"]')).toBeNull();
    expect(exp('projects-kpi-w1w2')).toBe('false');
  });

  it('F5: 51 projects show 50 rows, then 51 after Show all; the export gets 51 either way', async () => {
    const f = create();
    await ready(f);
    click(f, 'projects-kpi-mapped');
    await resolveList(f, 0, listBody(36, Array.from({ length: 51 }, (_, i) => project(i + 1))));
    expect(qa(f, '[data-testid="projects-list-row"]').length).toBe(50);
    expect(q(f, '[data-testid="projects-list-show-all"]')?.textContent).toContain('51');
    await f.componentInstance.exportToExcel();
    expect(exportSpy.mock.calls[0][0][0].rows.length).toBe(51);
    click(f, 'projects-list-show-all');
    expect(qa(f, '[data-testid="projects-list-row"]').length).toBe(51);
    await f.componentInstance.exportToExcel();
    expect(exportSpy.mock.calls[1][0][0].rows.length).toBe(51);
  });

  it('F6: a second export while the first is pending is ignored; a rejection resets the label', async () => {
    const f = create();
    await ready(f);
    click(f, 'projects-kpi-mapped');
    await resolveList(f, 0, listBody(36, [project(1)]));
    let reject!: (e: unknown) => void;
    exportSpy.mockReturnValueOnce(new Promise((_, rej) => (reject = rej)));
    const first = f.componentInstance.exportToExcel().catch(() => undefined);
    await f.componentInstance.exportToExcel();
    f.detectChanges();
    expect(exportSpy).toHaveBeenCalledTimes(1);
    expect(q(f, '[data-testid="projects-list-export"]')?.textContent).toContain(copy.exporting);
    const exportBtn = q(f, '[data-testid="projects-list-export"]');
    expect(exportBtn?.getAttribute('aria-busy')).toBe('true');
    expect(exportBtn?.hasAttribute('disabled')).toBe(true);
    reject(new Error('x'));
    await first;
    f.detectChanges();
    expect(q(f, '[data-testid="projects-list-export"]')?.textContent).toContain(copy.exportLabel);
  });

  it('F7: the KPI value selector still reads inside the button', async () => {
    const f = create();
    await ready(f);
    expect(q(f, '[data-testid="projects-kpi-w1w2"] [data-testid="projects-kpi-value"]')?.textContent?.trim()).toBe('17');
    expect(q(f, '[data-testid="projects-kpi-w1w2"]')?.tagName).toBe('BUTTON');
  });

  it('shows the whole-portfolio caption in the panel when filters are active, and Retry refetches the list only', async () => {
    const f = create();
    await ready(f);
    f.componentRef.setInput('programs', new Set(['SP01']));
    click(f, 'projects-kpi-mapped');
    listCalls[0].subject.error(new Error('boom'));
    await f.whenStable();
    f.detectChanges();
    expect(q(f, '[data-testid="projects-list-error"]')).not.toBeNull();
    click(f, 'projects-list-retry');
    expect(listSpy).toHaveBeenCalledTimes(2);
    expect(http.match(r => r.url.includes('portfolio/bilateral-projects')).length).toBe(0);
    await resolveList(f, 1, listBody(36, []));
    expect(q(f, '[data-testid="projects-list-empty"]')?.textContent).toContain(copy.listEmpty);
    expect(q(f, '[data-testid="projects-list-caption"]')?.textContent).toContain(PORTFOLIO_OVERVIEW_COPY.filters.totalsWholePortfolio);
  });
});
