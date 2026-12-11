// @akili-spec changes/portfolio-selection-breakdown (PSB-R-1..R-5) — page-level integration suite (AKILI test).
// @akili-spec changes/itsm-2153-portfolio-overview-adjustments/breakdown-w3-owner-center (BOC-T-2): the Center list is by project owner Center.
//
// Real PortfolioOverviewService, real child components (filter bar, Centers block, selection breakdown, Results detail).
// Only the network edges are mocked: ApiService (page rows + dimensions map), BilateralApiService (Centers feed),
// CentersService, PhasesService, Router. Expected values are literals copied from requirements.md (approved 2026-11-27,
// amended 2026-11-28); this file never reads docs/specs at runtime.
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';

import { PortfolioOverviewComponent } from './portfolio-overview.component';
import { ApiService } from '../../../../shared/services/api/api.service';
import { BilateralApiService } from '../../../../shared/services/api/bilateral-api.service';
import { DataControlService } from '../../../../shared/services/data-control.service';
import { ExportTablesService } from '../../../../shared/services/export-tables.service';
import { CentersService } from '../../../../shared/services/global/centers.service';
import { PhasesService } from '../../../../shared/services/global/phases.service';
import { FilterBarComponent } from './components/filter-bar/filter-bar.component';
import { PortfolioResultsDetailComponent } from './components/results-detail/results-detail.component';

const mockChartInstance = { setOption: jest.fn(), resize: jest.fn(), clear: jest.fn(), dispose: jest.fn(), isDisposed: jest.fn(() => false), on: jest.fn() };
jest.mock('echarts/core', () => ({ use: jest.fn(), init: jest.fn(() => mockChartInstance) }));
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
jest.mock('echarts/renderers', () => ({ SVGRenderer: class SVGRenderer {} }));
jest.mock('echarts/features', () => ({ UniversalTransition: class UniversalTransition {} }));

/** Page row shaped like GET /api/results/get/all/roles/filter/{userId} (string ids, every phase). */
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
const W3 = 'W3/Bilaterals';
const row = (id: number, over: Record<string, unknown>) => raw({ id, result_code: String(1000 + id), title: `Result ${id}`, ...over });

/**
 * Mixed fixture: W3 rows of both origins, every lead-Center case (CIAT, IRRI, none), and two W1/W2 rows.
 * Nicoleta's selection (New + Submitted/Pending review + W3) keeps ids 1, 2, 3 exactly.
 */
const PAGE = [
  row(1, { source_name: W3, submitter: 'SP01', lead_center: 'CIAT', status_id: '5', status_name: 'Pending Review', is_replicated: 0 }),
  row(2, { source_name: W3, submitter: 'SP06', submitter_short_name: 'Climate Action', lead_center: 'CIAT', status_id: '3', status_name: 'Submitted', is_replicated: null }),
  row(3, { source_name: W3, submitter: 'SP01', lead_center: '', status_id: '5', status_name: 'Pending Review', is_replicated: '0' }),
  row(4, { source_name: W3, submitter: 'SP01', lead_center: 'CIAT', status_id: '5', status_name: 'Pending Review', is_replicated: 1 }),
  row(5, { source_name: W3, submitter: 'SP06', submitter_short_name: 'Climate Action', lead_center: 'IRRI', status_id: '1', is_replicated: 0 }),
  row(6, { source_name: 'W1/W2', submitter: 'SP01', lead_center: 'CIAT', status_id: '3', status_name: 'Submitted' }),
  row(7, { source_name: 'W1/W2', submitter: 'SP06', submitter_short_name: 'Climate Action', status_id: '1' }),
  row(8, { source_name: W3, submitter: 'SP10', submitter_short_name: 'Scaling', lead_center: 'IRRI', status_id: '6', status_name: 'Approved', is_replicated: 0 })
];

/** Owner Centers (BOC-T-2): project 101 -> C-CIAT, 102 -> C-IRRI. Result 2 is led by CIAT but its project is owned by IRRI, so it counts under IRRI. */
const MAP = {
  versionId: 36,
  phaseName: 'Reporting 2026 - P25',
  projectLinks: [
    [1, 101],
    [2, 102],
    [4, 101]
  ],
  centerLinks: [
    [1, 'C-CIAT'],
    [2, 'C-IRRI'],
    [2, 'C-CIAT'],
    [4, 'C-CIAT'],
    [5, 'C-IRRI'],
    [6, 'C-CIAT'],
    [8, 'C-IRRI']
  ],
  projects: [
    { id: 101, shortName: 'Alpha', fullName: 'Alpha project', ownerCenterCode: 'C-CIAT' },
    { id: 102, shortName: 'Beta', fullName: 'Beta project', ownerCenterCode: 'C-IRRI' }
  ],
  centers: [
    { code: 'C-CIAT', acronym: 'CIAT', name: 'Alliance' },
    { code: 'C-IRRI', acronym: 'IRRI', name: 'Rice' }
  ],
  w3ProjectIds: [101, 102],
  rejections: []
};

/** The Centers block's own W3 feed for C-CIAT (source 'API', lead Program set). Tiles: 1→1, 3→1, 5→3 (2 new + 1 replicated), 6→1. */
const feed = (id: number, status_id: number, is_replicated: number, submitter = 'SP01') => ({
  id,
  result_code: String(1000 + id),
  title: `Result ${id}`,
  result_type: 'Innovation development',
  status_id,
  status_name: '',
  submitter,
  source: 'API',
  is_replicated,
  version_id: 36,
  created_date: '2026-01-01',
  is_leading_result: 1
});
const CENTER_FEED = [feed(1, 5, 0), feed(2, 3, 0, 'SP06'), feed(3, 5, 0), feed(4, 5, 1), feed(5, 1, 0, 'SP06'), feed(9, 6, 0)];

const PHASE = { id: 36, status: true, phase_name: 'Reporting 2026 - P25', phase_year: 2026, obj_portfolio: { acronym: 'P25' } };

/** Same fixture as the page spec's BREAKDOWN_PHASE (pre-change deck figures asserted there): R-5 parity. */
const many = (n: number, over: Record<string, unknown>) => Array.from({ length: n }, () => raw(over));
const BREAKDOWN_PHASE = [
  ...many(2, { status_id: '1' }),
  ...many(4, { status_id: '2' }),
  ...many(5, { status_id: '2', is_replicated: 1 }),
  ...many(1, { source_name: W3, status_id: '1', is_replicated: 0 }),
  ...many(4, { source_name: W3, status_id: '3', is_replicated: null }),
  ...many(4, { source_name: W3, status_id: '2' }),
  ...many(7, { source_name: W3, status_id: '2', is_replicated: '1' })
];

describe('Portfolio selection breakdown — page integration (PSB-R-1..R-5)', () => {
  let fixture: ComponentFixture<PortfolioOverviewComponent>;
  let component: PortfolioOverviewComponent;
  let navigate: jest.Mock;
  let apiMock: any;
  let centerResults: jest.Mock;

  const build = (items: unknown[] = PAGE, extra: { query?: Record<string, string>; dimensions$?: Observable<unknown> } = {}) => {
    apiMock = {
      authSE: { localStorageUser: { id: 2 } },
      resultsSE: {
        GET_AllResultsWithUseRole: jest.fn().mockReturnValue(of({ response: { items, meta: {} } })),
        GET_PortfolioResultDimensions: jest.fn().mockReturnValue(extra.dimensions$ ?? of({ response: MAP }))
      }
    };
    centerResults = jest.fn().mockReturnValue(of({ response: CENTER_FEED }));
    navigate = jest.fn().mockResolvedValue(true);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [PortfolioOverviewComponent],
      providers: [
        { provide: ApiService, useValue: apiMock },
        { provide: Router, useValue: { navigate } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(extra.query ?? {}) } } },
        { provide: DataControlService, useValue: { reportingCurrentPhase: { phaseYear: 2026, portfolioAcronym: 'P25' } } },
        { provide: ExportTablesService, useValue: { exportExcel: jest.fn() } },
        { provide: CentersService, useValue: { getData: jest.fn().mockResolvedValue([{ code: 'C-CIAT', acronym: 'CIAT', name: 'Alliance' }]) } },
        { provide: BilateralApiService, useValue: { GET_bilateralCenterResults: centerResults } },
        { provide: PhasesService, useValue: { phases: { reporting: [PHASE], ipsr: [] }, getPhasesObservable: () => of([PHASE]) } },
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    fixture = TestBed.createComponent(PortfolioOverviewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  /** The Centers block loads its catalogue through a Promise: flush it, then render. */
  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const root = (): HTMLElement => fixture.nativeElement;
  const sel = () => component.data.selection();
  const inCenters = <T extends Element = HTMLElement>(s: string) => root().querySelector(`[data-testid="portfolio-centers-block"] ${s}`) as T | null;
  const inBreakdown = <T extends Element = HTMLElement>(s: string) => root().querySelector(`[data-testid="portfolio-selection-breakdown"] ${s}`) as T | null;
  const press = (el: HTMLElement | null) => {
    expect(el).toBeTruthy();
    el!.click();
    fixture.detectChanges();
  };
  const tileCount = (id: number) => Number(inCenters(`[data-testid="status-tile-${id}"] .pr-figure-sm`)!.textContent!.trim());
  const pressed = (el: Element | null) => el!.getAttribute('aria-pressed');
  /** Router writes of the URL mirror (commands `[]`). */
  const urlWrites = () => navigate.mock.calls.filter(call => Array.isArray(call[0]) && call[0].length === 0);
  const lastUrl = () => urlWrites()[urlWrites().length - 1][1].queryParams as Record<string, string | null>;
  const listEntries = (list: 'centers' | 'projects' | 'programs') =>
    [...root().querySelectorAll(`[data-testid="breakdown-list-${list}"] li`)].map(li => {
      const button = li.querySelector('button');
      const cells = (button ?? li).querySelectorAll('span');
      return { label: cells[0].textContent!.trim(), count: Number(cells[cells.length - 1].textContent!.trim()), clickable: !!button };
    });
  const detailRows = () => root().querySelectorAll('[data-testid="detail-row"]').length;
  const detailIds = () => (fixture.debugElement.query(By.directive(PortfolioResultsDetailComponent)).componentInstance.rows() as { id: number }[]).map(r => r.id).sort((a, b) => a - b);
  const sum = (entries: { count: number }[]) => entries.reduce((n, e) => n + e.count, 0);

  describe('PSB-R-2 — Centers block DOM presses write the page selection', () => {
    it('S-2.1 Nicoleta: New then Pending review → origin new + status submitted + funding bilateral, one write per press; chips, Results detail, breakdown and pressed tiles agree', async () => {
      build();
      await settle();
      expect(centerResults).toHaveBeenCalledWith('C-CIAT', 36);
      const setSpy = jest.spyOn(component.data.selection, 'set');

      let writes = urlWrites().length;
      press(inCenters<HTMLButtonElement>('[data-testid="origin-new"]'));
      expect(setSpy).toHaveBeenCalledTimes(1);
      expect(urlWrites().length).toBe(writes + 1);
      expect(lastUrl()).toEqual(expect.objectContaining({ origin: 'new', funding: 'bilateral', status: null }));

      writes = urlWrites().length;
      press(inCenters<HTMLButtonElement>('[data-testid="status-tile-5"]'));
      expect(setSpy).toHaveBeenCalledTimes(2);
      expect(urlWrites().length).toBe(writes + 1);
      expect(lastUrl()).toEqual(expect.objectContaining({ origin: 'new', status: 'submitted', funding: 'bilateral', program: null, project: null, center: null, typology: null }));

      expect([...sel().origin]).toEqual(['new']);
      expect([...sel().status]).toEqual(['submitted']);
      expect([...sel().funding]).toEqual(['bilateral']);

      // Top strip: exactly three chips (Funding, Status, Origin), with the PSB-R-3 label.
      const strip = root().querySelector('[data-testid="portfolio-active-filter"]')!;
      const chips = [...strip.querySelectorAll('strong')].map(s => s.textContent!.trim());
      expect(chips.length).toBe(3);
      expect(strip.textContent).toContain('Submitted / Pending review');
      expect(strip.textContent).toContain('New');

      // Results detail lists ids 1, 2, 3 only (W3, not replicated, status 3 or 5).
      expect(detailIds()).toEqual([1, 2, 3]);
      expect(detailRows()).toBe(3);

      // Centers block: New pressed, tiles 3 AND 5 pressed (same slot), others not.
      expect(pressed(inCenters('[data-testid="origin-new"]'))).toBe('true');
      expect(pressed(inCenters('[data-testid="origin-replicated"]'))).toBe('false');
      expect(pressed(inCenters('[data-testid="status-tile-5"]'))).toBe('true');
      expect(pressed(inCenters('[data-testid="status-tile-3"]'))).toBe('true');
      expect(pressed(inCenters('[data-testid="status-tile-1"]'))).toBe('false');
      expect(pressed(inCenters('[data-testid="status-tile-6"]'))).toBe('false');

      // S-4.1: breakdown agrees with the filtered set (3 W3 rows).
      const centers = listEntries('centers');
      expect(centers).toEqual([
        { label: 'CIAT', count: 1, clickable: false },
        { label: 'IRRI', count: 1, clickable: false },
        { label: 'No owner Center', count: 1, clickable: false }
      ]);
      expect(sum(centers)).toBe(3);
      expect(sum(listEntries('programs'))).toBe(3);
      expect(inBreakdown('[data-testid="breakdown-projects-distinct"]')!.textContent!.trim()).toBe('2 distinct projects');
    });

    it('S-2.2: under Status = Submitted the tiles still show every status with its count; the card keeps New/Replicated; BUT tiles honour the selected origin', async () => {
      build();
      await settle();
      const before = [1, 3, 5, 6, 7].map(tileCount);
      expect(before).toEqual([1, 1, 3, 1, 0]);

      // Status from the page's own status section (not the block).
      press(root().querySelector<HTMLButtonElement>('[data-testid="status-tile-submitted"]'));
      expect([...sel().status]).toEqual(['submitted']);
      expect([1, 3, 5, 6, 7].map(tileCount)).toEqual(before);
      expect(pressed(inCenters('[data-testid="status-tile-5"]'))).toBe('true');
      // Card honours Status but not Origin: ids 1,2,3 new + id 4 replicated.
      expect(inCenters('[data-testid="origin-new-count"]')!.textContent!.trim()).toBe('3');
      expect(inCenters('[data-testid="origin-replicated-count"]')!.textContent!.trim()).toBe('1');

      // BUT: origin narrows the tiles (tile 5 loses replicated id 4), while the card still offers both origins.
      component.data.toggleValue('origin', 'new');
      fixture.detectChanges();
      expect([1, 3, 5, 6, 7].map(tileCount)).toEqual([1, 1, 2, 1, 0]);
      expect(inCenters('[data-testid="origin-replicated-count"]')!.textContent!.trim()).toBe('1');
    });

    it('S-2.3: pressing a tile again removes it; the block Clear removes origin+status only, keeping Program, Project, Center, Typology and the Funding the block added', async () => {
      build();
      await settle();
      const typology = component.data.options().typology[0].value;
      component.data.setSelection({
        ...sel(),
        program: new Set(['SP01']),
        project: new Set(['101']),
        center: new Set(['C-CIAT']),
        typology: new Set([typology])
      });
      fixture.detectChanges();
      expect(sel().funding.size).toBe(0);

      press(inCenters<HTMLButtonElement>('[data-testid="origin-new"]'));
      press(inCenters<HTMLButtonElement>('[data-testid="status-tile-5"]'));
      expect([...sel().funding]).toEqual(['bilateral']);
      expect([...sel().status]).toEqual(['submitted']);

      // Toggle off by pressing the same tile again.
      press(inCenters<HTMLButtonElement>('[data-testid="status-tile-5"]'));
      expect(sel().status.size).toBe(0);
      expect([...sel().origin]).toEqual(['new']);

      press(inCenters<HTMLButtonElement>('[data-testid="status-tile-1"]'));
      press(inCenters<HTMLButtonElement>('[data-testid="clear-filter"]'));
      expect(sel().origin.size).toBe(0);
      expect(sel().status.size).toBe(0);
      expect([...sel().program]).toEqual(['SP01']);
      expect([...sel().project]).toEqual(['101']);
      expect([...sel().center]).toEqual(['C-CIAT']);
      expect([...sel().typology]).toEqual([typology]);
      expect([...sel().funding]).toEqual(['bilateral']);
      expect(lastUrl()).toEqual(expect.objectContaining({ origin: null, status: null, funding: 'bilateral', program: 'SP01', project: '101', center: 'C-CIAT' }));
    });

    it('S-2.4: Status = Submitted set from the top bar presses both Centers tiles 3 and 5', async () => {
      build();
      await settle();
      const bar = fixture.debugElement.query(By.directive(FilterBarComponent)).componentInstance as any;
      bar.toggle('status', 'submitted');
      fixture.detectChanges();
      expect(pressed(inCenters('[data-testid="status-tile-3"]'))).toBe('true');
      expect(pressed(inCenters('[data-testid="status-tile-5"]'))).toBe('true');
      expect(pressed(inCenters('[data-testid="status-tile-6"]'))).toBe('false');
    });

    it('S-2.5: a press that turns a value ON replaces W1/W2 Funding with W3 in one write; BUT a press that turns it OFF leaves Funding unchanged', async () => {
      build();
      await settle();
      component.data.setSelection({ ...sel(), funding: new Set(['w1w2']) });
      fixture.detectChanges();
      const setSpy = jest.spyOn(component.data.selection, 'set');
      const writes = urlWrites().length;

      press(inCenters<HTMLButtonElement>('[data-testid="origin-replicated"]'));
      expect(setSpy).toHaveBeenCalledTimes(1);
      expect(urlWrites().length).toBe(writes + 1);
      expect([...sel().funding]).toEqual(['bilateral']);
      expect([...sel().origin]).toEqual(['replicated']);

      // Someone puts both funding values back; turning the origin OFF must not touch them.
      component.data.setSelection({ ...sel(), funding: new Set(['w1w2', 'bilateral']) });
      fixture.detectChanges();
      press(inCenters<HTMLButtonElement>('[data-testid="origin-replicated"]'));
      expect(sel().origin.size).toBe(0);
      expect([...sel().funding].sort()).toEqual(['bilateral', 'w1w2']);

      // Turning a status OFF (after it was turned on) also leaves Funding alone.
      press(inCenters<HTMLButtonElement>('[data-testid="status-tile-1"]'));
      expect([...sel().funding]).toEqual(['bilateral']);
      component.data.setSelection({ ...sel(), funding: new Set(['w1w2']) });
      fixture.detectChanges();
      press(inCenters<HTMLButtonElement>('[data-testid="status-tile-1"]'));
      expect(sel().status.size).toBe(0);
      expect([...sel().funding]).toEqual(['w1w2']);
    });
  });

  describe('PSB-R-1 — Origin is a page-wide dimension', () => {
    it('S-1.1: Origin = New from the top bar narrows deck, typology and Results detail to the deck "New" figure; chip and URL say so', async () => {
      build();
      await settle();
      const k = component.kpis();
      const deckNew = k.w1w2New + k.bilateralNew;
      expect(deckNew).toBe(7);

      const bar = fixture.debugElement.query(By.directive(FilterBarComponent)).componentInstance as any;
      bar.toggle('origin', 'new');
      fixture.detectChanges();

      expect(component.data.filteredTotal()).toBe(deckNew);
      expect(component.kpis().totalResults).toBe(deckNew);
      expect(component.kpis().w1w2Replicated + component.kpis().bilateralReplicated).toBe(0);
      expect(component.statusSegments().reduce((n, s) => n + s.count, 0)).toBe(deckNew);
      const typology = fixture.debugElement.query(By.css('app-portfolio-typology-block')).componentInstance;
      expect(typology.rows().length).toBe(deckNew);
      expect(detailRows()).toBe(deckNew);
      expect(detailIds()).not.toContain(4);
      const strip = root().querySelector('[data-testid="portfolio-active-filter"]')!;
      expect(strip.textContent).toContain('Origin');
      expect(strip.textContent).toContain('New');
      expect(lastUrl().origin).toBe('new');
    });

    it('S-1.2: ?origin=new&status=submitted&funding=bilateral restores three filters, counts equal the hand-applied ones, and is written back', async () => {
      build(PAGE, { query: { origin: 'new', status: 'submitted', funding: 'bilateral' } });
      await settle();
      expect([...sel().origin]).toEqual(['new']);
      expect([...sel().status]).toEqual(['submitted']);
      expect([...sel().funding]).toEqual(['bilateral']);
      expect(detailIds()).toEqual([1, 2, 3]);
      const fromUrl = component.data.filteredTotal();
      expect(lastUrl()).toEqual(expect.objectContaining({ origin: 'new', status: 'submitted', funding: 'bilateral' }));

      // By hand through the DOM on a fresh page.
      build();
      await settle();
      press(inCenters<HTMLButtonElement>('[data-testid="origin-new"]'));
      press(inCenters<HTMLButtonElement>('[data-testid="status-tile-3"]'));
      expect(component.data.filteredTotal()).toBe(fromUrl);
    });

    it('S-1.2 BUT: origin=foo is dropped silently and written back as null; the other params survive', async () => {
      build(PAGE, { query: { origin: 'foo', status: 'editing' } });
      await settle();
      expect(sel().origin.size).toBe(0);
      expect([...sel().status]).toEqual(['editing']);
      expect(lastUrl().origin).toBeNull();
      expect(lastUrl().status).toBe('editing');
    });

    it('S-1.3: New + Replicated selected equals no origin filter', async () => {
      build();
      await settle();
      const all = component.data.filteredTotal();
      component.data.toggleValue('origin', 'new');
      component.data.toggleValue('origin', 'replicated');
      fixture.detectChanges();
      expect(component.data.filteredTotal()).toBe(all);
      expect(detailRows()).toBe(all);
    });
  });

  describe('PSB-R-4 — Breakdown on the page', () => {
    it('S-4.1 AND IT MUST: Center (no row has two owners here) and P/A counts each sum to the W3 rows of the filtered set (W1/W2 excluded)', async () => {
      build();
      await settle();
      component.data.toggleValue('program', 'SP01');
      fixture.detectChanges();
      // SP01 filtered set: ids 1, 3, 4 (W3) + 6 (W1/W2).
      expect(component.data.filteredTotal()).toBe(4);
      expect(sum(listEntries('centers'))).toBe(3);
      expect(sum(listEntries('programs'))).toBe(3);
      expect(listEntries('programs')).toEqual([{ label: 'SP01 — Breeding for Tomorrow', count: 3, clickable: true }]);
    });

    it('S-4.2 / S-2.1: owner Center entries are not buttons; pressing one leaves the Center filter and the results untouched', async () => {
      build();
      await settle();
      press(inCenters<HTMLButtonElement>('[data-testid="origin-new"]'));
      press(inCenters<HTMLButtonElement>('[data-testid="status-tile-5"]'));
      const list = () => root().querySelector<HTMLElement>('[data-testid="breakdown-list-centers"]')!;
      expect(list().querySelectorAll('button').length).toBe(0);
      const before = detailIds();
      const writes = urlWrites().length;
      list().querySelectorAll<HTMLElement>('[data-testid="breakdown-row"]').forEach(r => r.click());
      fixture.detectChanges();
      expect(sel().center.size).toBe(0);
      expect(detailIds()).toEqual(before);
      expect(urlWrites().length).toBe(writes);
      // Counts come from the project owner Center (CIAT owns 101 of id 1), not from the lead Center.
      expect(listEntries('centers').map(c => [c.label, c.count])).toEqual([
        ['CIAT', 1],
        ['IRRI', 1],
        ['No owner Center', 1]
      ]);
    });

    it('S-4.2: P/A and project entries toggle Program and Project; "No owner Center" / "No project" are not buttons', async () => {
      build();
      await settle();
      const entry = (list: string, text: string) =>
        [...root().querySelectorAll<HTMLButtonElement>(`[data-testid="breakdown-list-${list}"] button`)].find(b => b.textContent!.includes(text)) ?? null;
      expect(entry('centers', 'No owner Center')).toBeNull();
      expect(entry('projects', 'No project')).toBeNull();
      expect(root().querySelector('[data-testid="breakdown-list-centers"]')!.textContent).toContain('No owner Center');

      press(entry('programs', 'SP06'));
      expect([...sel().program]).toEqual(['SP06']);
      expect(listEntries('programs')).toEqual([{ label: 'SP06 — Climate Action', count: 2, clickable: true }]);

      press(entry('projects', 'Beta'));
      expect([...sel().project]).toEqual(['102']);
      expect(detailIds()).toEqual([2]);
    });

    it('S-4.3: the page shows the owner-Center note', async () => {
      build();
      await settle();
      const note = inBreakdown('[data-testid="breakdown-note"]')!.textContent!;
      expect(note).toContain('Center that owns each linked project');
      expect(note).toContain('counts under both');
    });

    it('S-4.4: Funding = W1/W2 → title and one empty line only', async () => {
      build();
      await settle();
      component.data.toggleValue('funding', 'w1w2');
      fixture.detectChanges();
      expect(inBreakdown('[data-testid="breakdown-title"]')).toBeTruthy();
      expect(inBreakdown('[data-testid="breakdown-empty"]')!.textContent!.trim()).toBe('No W3/Bilateral results in this selection.');
      expect(inBreakdown('[data-testid="breakdown-note"]')).toBeNull();
      expect(inBreakdown('ul')).toBeNull();
      expect(inBreakdown('button')).toBeNull();
    });

    it('S-4.5 / S-1.5: map loading -> Projects and Centers show the loading line (no lead-Center counts); P/A list still renders', async () => {
      build(PAGE, { dimensions$: new Subject() });
      await settle();
      expect(inBreakdown('[data-testid="breakdown-projects-loading"]')).toBeTruthy();
      expect(inBreakdown('[data-testid="breakdown-centers-loading"]')).toBeTruthy();
      expect(inBreakdown('[data-testid="breakdown-list-centers"]')).toBeNull();
      expect(sum(listEntries('programs'))).toBe(6);
    });

    it('S-4.5 / S-1.5: map failed -> Projects and Centers show "Unavailable"; P/A list still renders', async () => {
      build(PAGE, { dimensions$: throwError(() => new Error('boom')) });
      await settle();
      expect(inBreakdown('[data-testid="breakdown-projects-unavailable"]')!.textContent!.trim()).toBe('Unavailable');
      expect(inBreakdown('[data-testid="breakdown-centers-unavailable"]')!.textContent!.trim()).toBe('Unavailable');
      expect(inBreakdown('[data-testid="breakdown-list-centers"]')).toBeNull();
      expect(sum(listEntries('programs'))).toBe(6);
    });

    it('S-4.6: Centers are A→Z even when the counts say otherwise; no rank markers', async () => {
      build();
      await settle();
      // "No owner Center" (3) is the biggest bucket yet stays last; owners are A->Z.
      expect(listEntries('centers').map(c => c.label)).toEqual(['CIAT', 'IRRI', 'No owner Center']);
      expect(listEntries('programs').map(c => c.label.split(' ')[0])).toEqual(['SP01', 'SP06', 'SP10']);
      expect(root().querySelector('[data-testid="portfolio-selection-breakdown"]')!.textContent).not.toMatch(/#\d|\b1st\b|\bRank/i);
    });
  });

  describe('PSB-R-5 — nothing else moves', () => {
    it('no filter: deck figures equal the pre-change fixture values (page spec BREAKDOWN_PHASE)', async () => {
      build(BREAKDOWN_PHASE);
      await settle();
      const fig = (id: string) => (root().querySelector(`[data-testid="${id}"]`)?.textContent ?? '').replace(/\s+/g, ' ').trim();
      expect(fig('kpi-total-w1w2-new')).toBe('6');
      expect(fig('kpi-total-bilateral-new')).toBe('9');
      expect(fig('kpi-total-w1w2-replicated')).toBe('5');
      expect(fig('kpi-total-bilateral-replicated')).toBe('7');
      expect(fig('kpi-w1w2-split')).toBe('Submitted 4 · Editing 2');
      expect(fig('kpi-bilateral-split')).toBe('Submitted 4 · Approved 0 · Editing 5');
      expect(fig('kpi-bilateral-replicated-split')).toBe('Submitted 0 · Approved 0 · Editing 7');
      expect(component.data.filteredRows()).toBe(component.data.openRows());
      expect(component.kpis().totalResults).toBe(27);
    });

    it('NFR performance: one page-data and one map request on load, and no request at all from origin/status presses or breakdown clicks', async () => {
      build();
      await settle();
      const http = TestBed.inject(HttpTestingController);
      const loadUrls = http.match(() => true).map(r => r.request.url);
      expect(apiMock.resultsSE.GET_AllResultsWithUseRole).toHaveBeenCalledTimes(1);
      expect(apiMock.resultsSE.GET_PortfolioResultDimensions).toHaveBeenCalledTimes(1);
      expect(centerResults).toHaveBeenCalledTimes(1);
      // No load request is for a breakdown or origin resource (the feature is in-memory only).
      expect(loadUrls.filter(u => /breakdown|origin|selection/i.test(u))).toEqual([]);

      press(inCenters<HTMLButtonElement>('[data-testid="origin-new"]'));
      press(inCenters<HTMLButtonElement>('[data-testid="status-tile-5"]'));
      press([...root().querySelectorAll<HTMLButtonElement>('[data-testid="breakdown-list-programs"] button')][0]);
      await settle();

      expect(http.match(() => true).length).toBe(0);
      expect(apiMock.resultsSE.GET_AllResultsWithUseRole).toHaveBeenCalledTimes(1);
      expect(apiMock.resultsSE.GET_PortfolioResultDimensions).toHaveBeenCalledTimes(1);
      expect(centerResults).toHaveBeenCalledTimes(1);
    });
  });
});
