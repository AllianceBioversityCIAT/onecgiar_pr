import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, Params, Router, RouterModule } from '@angular/router';
import { BehaviorSubject, map, of, Subject, throwError } from 'rxjs';
import {
  BilateralResultsListComponent,
  BilateralCenterResult,
} from './bilateral-results-list.component';
import { BilateralApiService } from '../../../../shared/services/api/bilateral-api.service';
import { BilateralContextService } from '../../services/bilateral-context.service';
import { PhasesService } from '../../../../shared/services/global/phases.service';
import { RolesService } from '../../../../shared/services/global/roles.service';
import { ResultsApiService } from '../../../../shared/services/api/results-api.service';
import { PrToastService } from '../../../../shared/components/pr-toast';
import { saveAs } from 'file-saver';
import { buildMdsWorkbook } from './mds-export/mds-workbook';

jest.mock('file-saver', () => ({ saveAs: jest.fn() }));
jest.mock('./mds-export/mds-workbook', () => ({
  buildMdsWorkbook: jest.fn().mockResolvedValue({ xlsx: { writeBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(8)) } }),
}));

describe('BilateralResultsListComponent — CME MDS export', () => {
  let component: BilateralResultsListComponent;
  let fixture: ComponentFixture<BilateralResultsListComponent>;
  let bilateralApiService: any;
  let phasesService: any;
  let rolesService: any;
  let router: Router;
  let navigateSpy: jest.SpyInstance;

  /**
   * `COV-T-7` / `COV-R-14` — the Results tab now READS and WRITES the shared query-param contract,
   * so the spec drives it through a real URL round-trip instead of a one-way spy: the route's
   * `queryParamMap` (and its `snapshot`, which `?result=` reads) is backed by a subject, and
   * `Router.navigate` applies the same `merge` semantics the real router applies (a `null` value
   * deletes the key) before feeding the result back into that subject.
   *
   * The feedback leg is the point. Without it a spec can assert what the component wrote but never
   * what the re-hydration then does to it — which is how the multi-word search regression (every
   * keystroke round-tripping through a `search` value the parser trims) stayed invisible behind a
   * green suite.
   */
  let queryParams$: BehaviorSubject<Params>;

  /** Re-creates the component on a given URL — the only way to exercise `ngOnInit`'s snapshot read
   *  (`?result=`) and the init-time hydration. Destroys the previous fixture first so its still-live
   *  `queryParamMap` subscription cannot answer the new params too. */
  const recreateOn = (params: Params = {}) => {
    fixture.destroy();
    navigateSpy.mockClear();
    queryParams$.next({ ...params });
    fixture = TestBed.createComponent(BilateralResultsListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    // Second pass: the rows arrive from the (synchronous) API mock during the first flush.
    fixture.detectChanges();
  };

  const chipTexts = (): string[] =>
    Array.from(fixture.nativeElement.querySelectorAll('.pr-chip.brl-chip') as NodeListOf<HTMLElement>).map(
      chip => (chip.textContent ?? '').replace(/\s+/g, ' ').trim(),
    );

  const chipRemoveButton = (labelPart: string): HTMLButtonElement | undefined => {
    const chip = Array.from(
      fixture.nativeElement.querySelectorAll('.pr-chip.brl-chip') as NodeListOf<HTMLElement>,
    ).find(el => (el.textContent ?? '').includes(labelPart));
    return chip?.querySelector('button.brl-chip-remove') as HTMLButtonElement | undefined;
  };

  const result = (overrides: Partial<BilateralCenterResult> = {}): BilateralCenterResult => ({
    id: 1,
    result_code: '8706',
    title: 'Kenya County Climate Risk Profiles',
    result_type: 'Other output',
    status_id: 1,
    status_name: 'Editing',
    created_date: '2026-07-30T00:00:00.000Z',
    version_id: 36,
    source: 'API',
    is_leading_result: 1,
    is_replicated: false,
    description: 'Profiles co-developed with the county governments of Kenya.',
    project_name: 'Accelerating Impacts of CGIAR Climate Research for Africa',
    created_by_name: 'Angel Jarrin',
    ...overrides,
  });

  beforeEach(async () => {
    localStorage.clear();
    queryParams$ = new BehaviorSubject<Params>({});

    bilateralApiService = {
      GET_bilateralCenterResults: jest.fn().mockReturnValue(of({ response: [result()] })),
      GET_bilateralCenterOverviewTotals: jest.fn().mockReturnValue(of({ response: null })),
      // `PMF-T-1` wave 2 — the Project options' source (the center's own catalog, per
      // selected phase year). Default: answers empty, so the option list starts empty like
      // a center with no reportable projects for the selected phase.
      GET_bilateralProjects: jest.fn().mockReturnValue(of({ response: { projects: [] } })),
    };
    phasesService = {
      // `COV-R-2` C / HITL H-2 — `GET /api/versioning` delivers `id` as a STRING (`'36'`), although
      // `Phases` types it `number`. The fixtures keep the API's real shape so the component has to
      // normalize before comparing it with the numeric shared phase signal.
      phases: { reporting: [{ id: '36', phase_year: 2026, status: true, obj_portfolio: { acronym: 'P25' } }] },
      getPhasesObservable: jest.fn().mockReturnValue(of([])),
    };
    rolesService = {
      isAdmin: true,
      getMyCenters: jest.fn().mockReturnValue([]),
    };

    await TestBed.configureTestingModule({
      imports: [BilateralResultsListComponent, RouterModule.forRoot([])],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BilateralApiService, useValue: bilateralApiService },
        { provide: PhasesService, useValue: phasesService },
        { provide: RolesService, useValue: rolesService },
        ResultsApiService,
      ],
    }).compileComponents();

    // The real `ActivatedRoute` is kept (RouterLink in the page header resolves through it) — only
    // the query-param plumbing is swapped for the subject, on the instance and on its snapshot.
    const activatedRoute = TestBed.inject(ActivatedRoute);
    Object.defineProperty(activatedRoute, 'queryParams', {
      configurable: true,
      value: queryParams$.asObservable(),
    });
    Object.defineProperty(activatedRoute, 'queryParamMap', {
      configurable: true,
      value: queryParams$.pipe(map(params => convertToParamMap(params))),
    });
    Object.defineProperty(activatedRoute.snapshot, 'queryParams', {
      configurable: true,
      get: () => queryParams$.value,
    });
    Object.defineProperty(activatedRoute.snapshot, 'queryParamMap', {
      configurable: true,
      get: () => convertToParamMap(queryParams$.value),
    });

    router = TestBed.inject(Router);
    navigateSpy = jest.spyOn(router, 'navigate').mockImplementation((commands: any[], extras?: any) => {
      // Only the component's own `navigate([], { queryParams, … })` writes are replayed into the
      // URL; `openResult` navigates to a path and is merely recorded, as before.
      if (commands.length === 0 && extras?.queryParams) {
        const next: Params = extras.queryParamsHandling === 'merge' ? { ...queryParams$.value } : {};
        for (const [key, value] of Object.entries(extras.queryParams as Params)) {
          if (value === null || value === undefined) delete next[key];
          else next[key] = String(value);
        }
        // The real router settles a navigation asynchronously: the `queryParamMap` emission lands
        // AFTER the change-detection pass that already pushed the typed value into the input. The
        // microtask preserves that ordering, and that ordering is what makes a hydration that
        // clobbers the field observable in the DOM instead of only in the signal.
        return Promise.resolve().then(() => {
          queryParams$.next(next);
          return true;
        });
      }
      return Promise.resolve(true);
    });

    fixture = TestBed.createComponent(BilateralResultsListComponent);
    component = fixture.componentInstance;

    const ctx = TestBed.inject(BilateralContextService);
    ctx.setCenter('Bioversity (Alliance)', 'Alliance of Bioversity and CIAT', 'CIAT-BIOVERSITY');

    fixture.detectChanges();
  });

  /**
   * @akili-spec bilateral/center-mds-export (CME-T-4, CME-R-1, CME-R-2, CME-R-6, CME-R-7) — the Export
   * menu: List (CSV) is unchanged, MDS (Excel) sends the flat filtered ids + every selected phase.
   */
  describe('CME — Export menu and MDS export', () => {
    const PHASES = [
      { id: '35', phase_year: 2025, phase_name: 'Reporting 2025', status: false, obj_portfolio: { acronym: 'P25' } },
      { id: '36', phase_year: 2026, phase_name: 'Reporting 2026', status: true, obj_portfolio: { acronym: 'P25' } },
    ];
    const mockedBuild = buildMdsWorkbook as jest.Mock;
    const mockedSave = saveAs as unknown as jest.Mock;
    let mdsApi: jest.Mock;
    let toastSpy: jest.SpyInstance;

    const load = (rowsByPhase: Record<number, BilateralCenterResult[]>, params: Params = {}) => {
      phasesService.phases.reporting = PHASES;
      bilateralApiService.GET_bilateralCenterResults.mockImplementation((_c: string, versionId: number) =>
        of({ response: rowsByPhase[versionId] ?? [] }),
      );
      recreateOn(params);
      document.body.appendChild(fixture.nativeElement);
    };

    const exportButton = () =>
      fixture.nativeElement.querySelector('[data-testid="bilateral-export-button"]') as HTMLButtonElement;
    const mdsItem = () =>
      fixture.nativeElement.querySelector('[data-testid="bilateral-export-mds"]') as HTMLButtonElement | null;
    const csvItem = () =>
      fixture.nativeElement.querySelector('[data-testid="bilateral-export-csv"]') as HTMLButtonElement | null;
    const openMenu = () => {
      exportButton().click();
      fixture.detectChanges();
    };

    beforeEach(() => {
      mockedBuild.mockClear();
      mockedSave.mockClear();
      mdsApi = jest.fn().mockReturnValue(of({ response: { rows: [{ result_id: 1 }], excludedCount: 0 } }));
      bilateralApiService.POST_bilateralCenterMdsExport = mdsApi;
      toastSpy = jest.spyOn(TestBed.inject(PrToastService), 'add').mockImplementation(() => {});
    });

    afterEach(() => {
      fixture.nativeElement.remove();
      toastSpy.mockRestore();
    });

    it('opens a role=menu with List (CSV) and MDS (Excel) for a center manager', () => {
      load({ 36: [result({ id: 1 })] });
      expect(exportButton().getAttribute('aria-haspopup')).toBe('menu');
      expect(exportButton().getAttribute('aria-expanded')).toBe('false');

      openMenu();

      expect(exportButton().getAttribute('aria-expanded')).toBe('true');
      expect(fixture.nativeElement.querySelector('[role="menu"]')).not.toBeNull();
      expect(csvItem()!.textContent).toContain('List (CSV)');
      expect(mdsItem()!.textContent).toContain('MDS (Excel)');
      expect(mdsItem()!.disabled).toBe(false);
    });

    it('(a) has no MDS item in the DOM when canManageW3 is false, and CSV still works', () => {
      rolesService.isAdmin = false;
      rolesService.getMyCenters.mockReturnValue([]);
      load({ 36: [result({ id: 1 })] });
      expect(component.canManageW3()).toBe(false);

      openMenu();

      expect(mdsItem()).toBeNull();
      expect(fixture.nativeElement.textContent).not.toContain('MDS (Excel)');
      expect(csvItem()).not.toBeNull();
    });

    it('List (CSV) calls the unchanged exportCsv and no endpoint', () => {
      load({ 36: [result({ id: 1 })] });
      const csvSpy = jest.spyOn(component, 'exportCsv').mockImplementation(() => {});
      openMenu();

      csvItem()!.click();
      fixture.detectChanges();

      expect(csvSpy).toHaveBeenCalledTimes(1);
      expect(mdsApi).not.toHaveBeenCalled();
      expect(component.exportMenuOpen()).toBe(false);
    });

    it('(b) sends every selected phase and the flat filtered ids, then saves the workbook', async () => {
      load({ 35: [result({ id: 1, version_id: 35 })], 36: [result({ id: 3, version_id: 36, result_code: '9001' })] }, { phase: '35,36' });
      expect(component.selectedPhaseIds()).toEqual([35, 36]);
      openMenu();

      await component.exportMds();

      expect(mdsApi).toHaveBeenCalledTimes(1);
      const body = mdsApi.mock.calls[0][0];
      expect(body.versionIds).toEqual([35, 36]);
      expect(body.resultIds).toEqual([1, 3]);
      expect(body.centerId).toBe(bilateralApiService.GET_bilateralCenterResults.mock.calls[0][0]);
      expect(mockedBuild).toHaveBeenCalledWith([{ result_id: 1 }], expect.any(Array));
      expect(mockedSave).toHaveBeenCalledTimes(1);
      expect(mockedSave.mock.calls[0][1]).toMatch(/^bilateral-mds-Bioversity-Alliance-multi-phase-\d{4}-\d{2}-\d{2}\.xlsx$/);
      expect(component.mdsExporting()).toBe(false);
      expect(toastSpy).not.toHaveBeenCalled();
    });

    it('(b2) sends resultIds as numbers when the API delivers row ids as strings', async () => {
      load({ 36: [result({ id: '1' as any }), result({ id: '3' as any, result_code: '9001' })] });

      await component.exportMds();

      const body = mdsApi.mock.calls[0][0];
      expect(body.resultIds).toEqual([1, 3]);
      expect(body.resultIds.every((id: unknown) => typeof id === 'number')).toBe(true);
    });

    it('names the file with the plain phase name when one phase is selected', async () => {
      load({ 36: [result({ id: 1 })] });

      await component.exportMds();

      expect(mdsApi.mock.calls[0][0].versionIds).toEqual([36]);
      expect(mockedSave.mock.calls[0][1]).toMatch(/^bilateral-mds-Bioversity-Alliance-Reporting-2026-\d{4}-\d{2}-\d{2}\.xlsx$/);
    });

    it('shows an info toast when the server left rows out', async () => {
      load({ 36: [result({ id: 1 })] });
      mdsApi.mockReturnValue(of({ response: { rows: [], excludedCount: 2 } }));

      await component.exportMds();

      expect(mockedSave).toHaveBeenCalledTimes(1);
      expect(toastSpy).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'info', summary: expect.stringContaining('2 results changed since the list loaded') }),
      );
    });

    it('(c) an API error shows an error toast, downloads nothing and clears the busy state', async () => {
      load({ 36: [result({ id: 1 })] });
      mdsApi.mockReturnValue(throwError(() => new Error('boom')));

      await component.exportMds();

      expect(toastSpy).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }));
      expect(mockedSave).not.toHaveBeenCalled();
      expect(component.mdsExporting()).toBe(false);
    });

    it('is busy (item disabled) while the export runs', async () => {
      load({ 36: [result({ id: 1 })] });
      const pending = new Subject<any>();
      mdsApi.mockReturnValue(pending);

      const run = component.exportMds();
      expect(component.mdsExporting()).toBe(true);
      component.toggleExportMenu(undefined, true);
      fixture.detectChanges();
      expect(mdsItem()!.disabled).toBe(true);
      expect(mdsItem()!.getAttribute('aria-busy')).toBe('true');

      pending.next({ response: { rows: [], excludedCount: 0 } });
      pending.complete();
      await run;
      expect(component.mdsExporting()).toBe(false);
    });

    it('(d) a user can open the menu at 0 rows and sees why MDS (Excel) is disabled', () => {
      load({ 36: [] });
      expect(component.filteredResults()).toHaveLength(0);
      expect(exportButton().disabled).toBe(false);

      openMenu();

      expect(component.exportMenuOpen()).toBe(true);
      expect(mdsItem()!.disabled).toBe(true);
      expect(mdsItem()!.textContent).toContain('There are no results to export');
      expect(mdsItem()!.parentElement!.getAttribute('title')).toBe('There are no results to export');
      expect(csvItem()!.disabled).toBe(true);
    });

    it('(d) is disabled and sends nothing above 5,000 rows, counting rows and not groups', async () => {
      load({ 36: [result({ id: 1 })] });
      // 5,001 rows under 4,000 result codes: fewer groups than the cap, so `totalCount()` would say
      // "fine". (Two giant groups instead rendered thousands of child rows: ~1.8 GB of heap.)
      component.results.set(
        Array.from({ length: 5001 }, (_, i) => result({ id: i + 1, result_code: String(1000 + (i % 4000)) })),
      );
      fixture.detectChanges();
      component.toggleExportMenu(undefined, true);
      fixture.detectChanges();

      expect(component.totalCount()).toBeLessThan(5000);
      expect(component.filteredResults()).toHaveLength(5001);
      expect(mdsItem()!.disabled).toBe(true);
      expect(mdsItem()!.parentElement!.getAttribute('title')).toContain('Narrow the filters');

      await component.exportMds();
      expect(mdsApi).not.toHaveBeenCalled();
    });

    it('enables the item at exactly 5,000 rows', () => {
      load({ 36: [result({ id: 1 })] });
      component.results.set(Array.from({ length: 5000 }, (_, i) => result({ id: i + 1, result_code: String(2000 + i) })));
      fixture.detectChanges();

      expect(component.mdsDisabledReason()).toBeNull();
    });

    describe('keyboard', () => {
      beforeEach(() => {
        load({ 36: [result({ id: 1 })] });
        jest.useFakeTimers();
      });
      afterEach(() => jest.useRealTimers());

      it('opens with ArrowDown, moves with the arrows, closes on Escape and returns focus to the button', () => {
        exportButton().focus();
        exportButton().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        fixture.detectChanges();
        jest.runAllTimers();

        expect(component.exportMenuOpen()).toBe(true);
        expect(document.activeElement).toBe(csvItem());

        const menu = fixture.nativeElement.querySelector('[role="menu"]') as HTMLElement;
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        expect(document.activeElement).toBe(mdsItem());
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        expect(document.activeElement).toBe(csvItem());
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
        expect(document.activeElement).toBe(mdsItem());

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        fixture.detectChanges();

        expect(component.exportMenuOpen()).toBe(false);
        expect(fixture.nativeElement.querySelector('[role="menu"]')).toBeNull();
        expect(document.activeElement).toBe(exportButton());
      });

      it('closes on an outside click', () => {
        openMenu();
        document.body.click();
        fixture.detectChanges();
        expect(component.exportMenuOpen()).toBe(false);
      });
    });
  });
});
