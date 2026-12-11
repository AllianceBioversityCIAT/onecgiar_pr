// @akili-spec changes/portfolio-overview-revamp/w3-projects-section (WPS-T-4)
import { ChangeDetectionStrategy, Component, Injector, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HlmButtonImports } from '@spartan/button';
import { HlmTabsImports } from '@spartan/tabs';
import { EMPTY, Subject, catchError, map, of, switchMap } from 'rxjs';
import { PortfolioBilateralProjectList } from '../../../../../../shared/interfaces/portfolio-bilateral-projects.interface';
import { ExportTablesService } from '../../../../../../shared/services/export-tables.service';
import { listRowView, ProjectsKpi, projectsExportFileName, projectsForKpi, toProjectsSheet } from './projects.list';
import { PORTFOLIO_OVERVIEW_COPY } from '../../../../../../internationalization/portfolio-overview.copy';
import { PrVizChartComponent } from '../../../../../../shared/components/pr-viz-chart/pr-viz-chart.component';
import { PortfolioBilateralProjects } from '../../../../../../shared/interfaces/portfolio-bilateral-projects.interface';
import { ResultsApiService } from '../../../../../../shared/services/api/results-api.service';
import { CentersService } from '../../../../../../shared/services/global/centers.service';
import { resolveChartTokens } from '../../../../../../shared/utils/chart-tokens.util';
import { buildProjectsOption, buildProjectsTable, ProjectsChartLabels, ProjectsSeriesColours, projectsChartHeight } from './projects.charts';
import { FilterDimension } from '../../services/portfolio-filters';
import { filterProjectRows, ProjectsViewRow, shareOfMapped, toCenterRows, toProgramRows } from './projects.format';

type LoadStatus = 'loading' | 'error' | 'ready';
export type ProjectsDimension = 'program' | 'center';
export type ProjectsView = 'chart' | 'table';

/** Series colour tokens (PGC-DD-5): three different hues, all at 3:1 or more on the card (PGC-DD-6). */
const SERIES_TOKENS = { mapped: '--pr-chart-1', withBilateral: '--pr-color-green-600', w1w2: '--pr-color-orange-700' } as const;

/** A canvas cannot read `var()`: use the computed value, or the `var(--pr-...)` reference itself where there is none (jsdom, SSR). */
export function resolveProjectsSeriesColours(): ProjectsSeriesColours {
  const style = typeof document !== 'undefined' && typeof getComputedStyle === 'function' ? getComputedStyle(document.documentElement) : null;
  const pick = (token: string): string => style?.getPropertyValue(token).trim() || `var(${token})`;
  return { mapped: pick(SERIES_TOKENS.mapped), withBilateral: pick(SERIES_TOKENS.withBilateral), w1w2: pick(SERIES_TOKENS.w1w2) };
}

/** Rows of the loading skeleton. A fixed number: the real count is unknown until the response lands. */
const SKELETON_ROWS = [0, 1, 2, 3] as const;
/** Rows the panel shows before "Show all (N)" (WCP-S-2.6). */
const LIST_PAGE_SIZE = 50;

/**
 * W3/Bilateral projects, by P/A and by Center (spec changes/portfolio-overview-revamp/w3-projects-section).
 * Owns its data path (WPS-DD-7): ONE request per `versionId` and per Retry click, switch-latest, independent of
 * the page's own request. Read-only: the only controls are the dimension tabs, the Chart | Table switch and Retry.
 */
@Component({
  selector: 'app-portfolio-projects-block',
  imports: [HlmTabsImports, HlmButtonImports, PrVizChartComponent],
  templateUrl: './projects-block.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PortfolioProjectsBlockComponent {
  private readonly api = inject(ResultsApiService);
  private readonly centersService = inject(CentersService);
  // Resolved on first export, never as a field inject: mounting the block must not build the export service chain (CRX-DD-7).
  private readonly injector = inject(Injector);
  private readonly origin = globalThis.location?.origin ?? '';

  /** Version (phase) of the page rows. `null` leaves the choice to the server (the open phase). */
  readonly versionId = input<number | null>(null);
  /** Selected Programs / Accelerators (codes): narrows By P/A. Never refetches (GLF-R-7). */
  readonly programs = input<ReadonlySet<string>>(new Set<string>());
  /** Selected Centers (codes): narrows By Center and hides Unassigned. Never refetches (GLF-R-7). */
  readonly centers = input<ReadonlySet<string>>(new Set<string>());
  /** Active filter dimensions this block does not honour, in bar order; computed by the page (GLF-R-9). */
  readonly notAffected = input<readonly FilterDimension[]>([]);

  readonly copy = PORTFOLIO_OVERVIEW_COPY.projects;
  readonly filterCopy = PORTFOLIO_OVERVIEW_COPY.filters;
  readonly skeletonRows = SKELETON_ROWS;

  readonly status = signal<LoadStatus>('loading');
  readonly dimension = signal<ProjectsDimension>('program');
  readonly view = signal<ProjectsView>('chart');
  private readonly data = signal<PortfolioBilateralProjects | null>(null);
  /** code -> catalogue label, the same source and rule as the Centers block (WPS-DD-8). */
  private readonly centerLabels = signal<Record<string, string>>({});

  readonly year = computed(() => this.data()?.phaseYear ?? '');
  readonly totals = computed(() => this.data()?.totals ?? { mapped: 0, withBilateralResults: 0, w1w2Contributors: 0 });
  readonly unmapped = computed(() => this.data()?.unmappedWithBilateralResults ?? 0);
  /** WPS-R-9 Empty: the mapped total is 0. */
  readonly isEmpty = computed(() => !(this.totals().mapped > 0));
  readonly withBilateralPercent = computed(() => shareOfMapped(this.totals().withBilateralResults, this.totals().mapped));
  readonly w1w2Percent = computed(() => shareOfMapped(this.totals().w1w2Contributors, this.totals().mapped));

  readonly rows = computed<ProjectsViewRow[]>(() => {
    const data = this.data();
    if (!data) return [];
    const dimension = this.dimension();
    const labels = this.centerLabels();
    const all = dimension === 'program' ? toProgramRows(data.byProgram ?? []) : toCenterRows(data.byCenter ?? [], code => labels[code], this.copy.unassigned);
    return filterProjectRows(all, dimension, this.programs(), this.centers());
  });
  /** The KPI figures stay portfolio-wide (a project in several P/As counts once), so say so while a filter narrows the rows. */
  readonly totalsWholePortfolio = computed(() => this.programs().size > 0 || this.centers().size > 0);
  readonly notAffectedText = computed(() => {
    const list = this.notAffected();
    if (!list.length) return '';
    const names = this.filterCopy.dimensions;
    return this.filterCopy.notAffected(list.map(d => names[d]).join(', '));
  });

  readonly firstColumn = computed(() => (this.dimension() === 'program' ? this.copy.colProgram : this.copy.colCenter));
  readonly tableCaption = computed(() => (this.dimension() === 'program' ? this.copy.tableCaptionProgram : this.copy.tableCaptionCenter));

  private readonly chartLabels = computed<ProjectsChartLabels>(() => ({
    mapped: this.copy.kpiMapped,
    withBilateral: this.copy.kpiWithBilateral,
    w1w2: this.copy.kpiW1w2,
    caption: this.tableCaption(),
    firstColumn: this.firstColumn(),
    totalLabel: this.copy.totalLabel
  }));

  readonly chartOption = computed(() => buildProjectsOption(this.rows(), resolveChartTokens(), this.chartLabels(), resolveProjectsSeriesColours()));
  /** Grows with the row count so 13 horizontal groups stay readable (POD-R-1). */
  readonly chartHeight = computed(() => `${projectsChartHeight(this.rows().length)}px`);
  readonly chartTable = computed(() => buildProjectsTable(this.rows(), this.totals(), this.chartLabels()));

  private readonly load$ = new Subject<number | null>();

  // KPI lists (spec changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail, WCP-T-3).
  /** Panel id referenced by the cards' `aria-controls`. */
  readonly panelId = 'projects-list-panel';
  readonly openKpi = signal<ProjectsKpi | null>(null);
  readonly listStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  /** The list of the CURRENT version: the cache is this single slot, cleared on a version change (WCP-DD-3). */
  private readonly listData = signal<PortfolioBilateralProjectList | null>(null);
  readonly showAll = signal(false);
  readonly exporting = signal(false);
  private readonly listLoad$ = new Subject<number | null | 'cancel'>();

  readonly kpiLabels = computed(() => ({ mapped: this.copy.kpiMapped, withBilateral: this.copy.kpiWithBilateral, w1w2: this.copy.kpiW1w2 }));
  private readonly allProjects = computed(() => {
    const kpi = this.openKpi();
    const data = this.listData();
    return kpi && data ? projectsForKpi(data.projects, kpi) : [];
  });
  readonly listCount = computed(() => this.allProjects().length);
  readonly listHeading = computed(() => {
    const kpi = this.openKpi();
    return kpi ? this.copy.listHeading(this.kpiLabels()[kpi], this.listCount()) : '';
  });
  readonly listRows = computed(() => {
    const data = this.listData();
    const ctx = { versionId: data?.versionId, origin: this.origin };
    const all = this.allProjects().map(item => listRowView(item, ctx, this.copy));
    return this.showAll() ? all : all.slice(0, LIST_PAGE_SIZE);
  });
  readonly canShowAll = computed(() => !this.showAll() && this.listCount() > LIST_PAGE_SIZE);

  constructor() {
    // Lists: lazy, one request per version and per Retry; switchMap drops a superseded request and a version change cancels it.
    this.listLoad$
      .pipe(
        switchMap(request =>
          request === 'cancel'
            ? EMPTY
            : this.api.GET_PortfolioBilateralProjectList(request ?? undefined).pipe(
                map(envelope => ({ ok: true as const, requested: request, data: envelope?.response ?? null })),
                catchError(() => of({ ok: false as const, requested: request, data: null }))
              )
        ),
        takeUntilDestroyed()
      )
      .subscribe(result => {
        // Version guard: a response for a version that is no longer current never renders.
        if (result.requested !== this.versionId()) return;
        this.listData.set(result.ok ? result.data : null);
        this.listStatus.set(result.ok && result.data ? 'ready' : 'error');
      });

    // switchMap drops the previous in-flight call; the error is caught INSIDE it so the stream outlives a failure.
    // The error is deliberately not kept: nothing of it (message, status, URL) may reach the template (S-9.1).
    this.load$
      .pipe(
        switchMap(versionId =>
          this.api.GET_PortfolioBilateralProjects(versionId ?? undefined).pipe(
            map(envelope => ({ ok: true as const, data: envelope?.response ?? null })),
            catchError(() => of({ ok: false as const }))
          )
        ),
        takeUntilDestroyed()
      )
      .subscribe(result => {
        this.data.set(result.ok ? result.data : null);
        this.status.set(result.ok && result.data ? 'ready' : 'error');
      });

    // untracked: the request must depend on `versionId` only, never on the signals fetch() touches.
    effect(() => {
      const versionId = this.versionId();
      untracked(() => {
        this.resetList();
        this.fetch(versionId);
      });
    });

    void this.loadCenterLabels();
  }

  /** Re-requests after a failure. Only acts in the error state, so a double click is still one request. */
  retry(): void {
    if (this.status() !== 'error') return;
    this.fetch(this.versionId());
  }

  /** Opens the list of a KPI, or closes it when it is already open. The first open fetches; later opens reuse the cache. */
  toggleKpi(kpi: ProjectsKpi): void {
    if (this.openKpi() === kpi) {
      this.openKpi.set(null);
      return;
    }
    this.openKpi.set(kpi);
    this.showAll.set(false);
    if (this.listStatus() === 'idle') this.fetchList();
  }

  retryList(): void {
    if (this.listStatus() !== 'error') return;
    this.fetchList();
  }

  revealAll(): void {
    this.showAll.set(true);
  }

  /** Every project of the open KPI, never the 50-row page. Busy resets in finally (the service swallows its own errors). */
  async exportToExcel(): Promise<void> {
    const kpi = this.openKpi();
    const data = this.listData();
    if (!kpi || !data || this.exporting()) return;
    this.exporting.set(true);
    try {
      const exportTables = this.injector.get(ExportTablesService);
      const sheet = toProjectsSheet(this.allProjects(), kpi, { versionId: data.versionId, origin: this.origin }, this.copy);
      await exportTables.exportExcelSheets([sheet], projectsExportFileName(kpi, data.phaseYear, new Date()));
    } finally {
      this.exporting.set(false);
    }
  }

  private fetchList(): void {
    this.listStatus.set('loading');
    this.listLoad$.next(this.versionId());
  }

  /** A version change clears the cache, cancels an in-flight list and closes the panel (WCP-S-3.2). */
  private resetList(): void {
    this.listLoad$.next('cancel');
    this.listData.set(null);
    this.listStatus.set('idle');
    this.openKpi.set(null);
    this.showAll.set(false);
  }

  setDimension(value: string): void {
    if (value === 'program' || value === 'center') this.dimension.set(value);
  }

  /** Selected segment gets a neutral fill and weight; the other stays plain ghost. */
  viewClass(value: ProjectsView): string {
    return this.view() === value ? '!bg-[var(--pr-color-accents-2)] font-semibold' : '';
  }

  setView(value: ProjectsView): void {
    this.view.set(value);
  }

  private fetch(versionId: number | null): void {
    this.status.set('loading');
    this.load$.next(versionId);
  }

  /** Same label rule as the Centers block (`acronym || name || code`); on failure the formatter falls back to the institution acronym. */
  private async loadCenterLabels(): Promise<void> {
    try {
      const centers: { code: string; acronym?: string; name?: string }[] = (await this.centersService.getData()) ?? [];
      const labels: Record<string, string> = {};
      for (const center of centers) if (center?.code) labels[center.code] = center.acronym || center.name || center.code;
      this.centerLabels.set(labels);
    } catch {
      this.centerLabels.set({});
    }
  }
}
