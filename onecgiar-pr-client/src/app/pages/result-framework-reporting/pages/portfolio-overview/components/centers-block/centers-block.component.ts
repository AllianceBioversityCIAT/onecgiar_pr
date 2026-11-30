import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HlmSeparatorImports } from '@spartan/separator';
import { take } from 'rxjs';
import { PrVizChartComponent } from '../../../../../../shared/components/pr-viz-chart/pr-viz-chart.component';
import { BilateralApiService } from '../../../../../../shared/services/api/bilateral-api.service';
import { CentersService } from '../../../../../../shared/services/global/centers.service';
import { PhasesService } from '../../../../../../shared/services/global/phases.service';
import { Phases } from '../../../../../../shared/interfaces/phasesList.interface';
import { CenterDto } from '../../../../../../shared/interfaces/center.dto';
import { resultStatusLabel } from '../../../../../../shared/constants/result-status-tokens';
import { PORTFOLIO_CENTERS_BLOCK_COPY } from '../../../../../../internationalization/portfolio-centers-block.copy';
import {
  DONUT_PALETTE_TOKENS,
  STATUS_CHART_TOKEN,
  STATUS_TILE_TOKEN,
  StatusColumn,
  buildSegments,
  buildSegmentsTable,
  buildStatusDonutOption,
  statusIdFromChartEvent
} from './centers-block.charts';
import { BilateralCenterResult } from '../../../../../bilateral/services/bilateral-center-result.interface';
import { DimensionIndex, EMPTY_SELECTION, ORIGIN_OPTIONS, PortfolioFilterSelection, RowOrigin, isActive, notAffectedBy, statusSlotLabel } from '../../services/portfolio-filters';
import { PORTFOLIO_STATUS_SLOTS, resolveStatusSlot } from '../../services/portfolio-status-slot';
import type { RawResult } from '../../services/portfolio-overview.service';
import {
  CENTER_BASE_STATUS_IDS,
  CENTER_STATUS_IDS,
  GlobalMode,
  applyGlobal,
  buildCenterRow,
  dedupeById,
  hasLeadProgram,
  isW3Row,
  originCounts
} from './centers-block.aggregate';

type LoadState = 'loading' | 'ready' | 'error';

/** Load state of one Center. Center rows load one by one. */
export interface CenterRowState {
  code: string;
  acronym: string;
  state: LoadState;
  /** W3 rows of the Center (CNR-1); `null` while loading or failed. */
  w3Rows: BilateralCenterResult[] | null;
}

/** Resolves a `var(--token)` to the colour ECharts can paint; '' outside a browser (jsdom). */
function resolveCssColor(value: string): string {
  const match = /^var\((--[^)]+)\)$/.exec(value.trim());
  if (!match || typeof document === 'undefined') return value;
  return getComputedStyle(document.documentElement).getPropertyValue(match[1]).trim() || value;
}

/** What a press of the block asks the page to toggle (PSB-DD-3). Values are fixed keys: `new` / `replicated`, or a status slot key. */
export interface CentersBlockToggle {
  dimension: 'origin' | 'status';
  value: string;
}

/** The slot a tile id belongs to (PSB section 5, "Tile to slot"); total over the tile ids. */
const slotOfStatusId = (statusId: number): string => resolveStatusSlot({ status_id: statusId } as RawResult);

/**
 * P2-3928 — the CGIAR Centers (W3/Bilateral) block of the Portfolio overview. Built for P2-3858 as Admin ›
 * All P/As and Centers; moved here as one more section (Ángel, 7-Oct-2026: "La respuesta son las 3") with
 * the same figures and presentation: the KPI card and status donut + tiles, for the open P25 reporting phase.
 * Read-only: it only issues GETs. Admin-only because its host route (`portfolio-overview`) carries `CheckAdminGuard`.
 * PSB-DD-3: controlled. The page owns the Status and Origin selection; the block shows it (`selection`) and reports presses
 * (`toggled`, `cleared`). Its donut and tiles ignore the Status and Origin they control; its KPI card ignores the Origin.
 */
@Component({
  selector: 'app-portfolio-centers-block',
  imports: [PrVizChartComponent, HlmSeparatorImports],
  templateUrl: './centers-block.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PortfolioCentersBlockComponent {
  private readonly bilateralApi = inject(BilateralApiService);
  private readonly centersService = inject(CentersService);
  private readonly phasesService = inject(PhasesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly copy = PORTFOLIO_CENTERS_BLOCK_COPY;

  /** GLF-T-7: the page's global selection, the dimensions index and the version that index was built for. All optional. */
  readonly selection = input<PortfolioFilterSelection>(EMPTY_SELECTION);
  readonly dimensionIndex = input<DimensionIndex | null>(null);
  readonly dimensionsVersionId = input<number | null>(null);
  /** V-1 gate: the deck's W3/Bilateral total (same selection) and the version it was read for; null while the deck cannot say. */
  readonly deckW3Total = input<number | null>(null);
  readonly deckVersionId = input<number | null>(null);
  /** False while the page has no figures to filter (page `hasFigures()`): the controls render disabled and nothing is emitted. */
  readonly interactive = input<boolean>(true);

  readonly toggled = output<CentersBlockToggle>();
  readonly cleared = output<void>();

  readonly phase = signal<Phases | null>(null);
  readonly phaseResolved = signal(false);
  readonly versionId = computed(() => (this.phase() ? Number(this.phase()!.id) : null));

  readonly centersListState = signal<LoadState>('loading');
  readonly centerRows = signal<CenterRowState[]>([]);
  /** Status slots of the page selection (PSB-DD-3): the tiles and the donut read their pressed state from here. */
  readonly selectedSlots = computed<ReadonlySet<string>>(() => this.selection().status);
  /** PCA-R-4: the rows of the donut + tiles, one per result (a shared result counts once): the selection minus Status and Origin, then the effective origin. */
  private readonly distinctTileRows = computed(() => dedupeById(this.scopedCenters('tiles').flatMap(center => center.w3Rows)));
  /** PCA-R-4: the rows of the KPI card, one per result: the selection minus Origin (CNR-DD-4: the card is the Origin control). */
  private readonly distinctCardRows = computed(() => dedupeById(this.scopedCenters('card').flatMap(center => center.w3Rows)));
  /** Status counts of the donut + tiles rows (CNR-3). */
  private readonly statusRow = computed(() => buildCenterRow('all', '', this.distinctTileRows()));
  /** True when the tile of this status id belongs to a selected slot (`submitted` presses tiles 3 and 5). */
  isSlotSelected(statusId: number): boolean {
    return this.selectedSlots().has(slotOfStatusId(statusId));
  }
  /** CBT-R-3 / DD-3 / PSB-DD-3: the base tiles always; the others when their count is > 0 or their slot is selected. Deck order. */
  readonly visibleStatusIds = computed<number[]>(() => {
    const counts = this.statusRow().counts;
    return CENTER_STATUS_IDS.filter((id, index) => CENTER_BASE_STATUS_IDS.includes(id) || counts[index] > 0 || this.isSlotSelected(id));
  });
  /** Counts of the visible ids, in the same order (`buildSegments` pairs by index); `total` is the distinct row count, so the counts add up to it. */
  readonly statusTotals = computed(() => {
    const row = this.statusRow();
    return { total: row.total, counts: this.visibleStatusIds().map(id => row.counts[CENTER_STATUS_IDS.indexOf(id as (typeof CENTER_STATUS_IDS)[number])]) };
  });
  readonly centersPartial = computed(() => this.centerRows().some(center => center.state === 'error'));
  readonly centersLoading = computed(() => this.centerRows().some(center => center.state === 'loading'));

  /**
   * V-1 gate: W3 results the deck counts that no Center returns (deck total minus the distinct Centers total).
   * Comparable only when both read the same phase and the same selection (no global filter active), every Center loaded
   * and none failed (the partial note already explains that gap). Otherwise 0, so no note.
   */
  readonly noCenterCount = computed(() => {
    const deck = this.deckW3Total();
    if (deck === null || this.centersListState() !== 'ready' || this.centersLoading() || this.centersPartial()) return 0;
    if (this.versionId() === null || this.versionId() !== this.deckVersionId() || this.notAffected().length > 0) return 0;
    // PCA-R-4 "deck and Centers agree": only with no global filter. The deck applies Center per result, the block per Center feed.
    if (isActive(this.selection())) return 0;
    return Math.max(0, deck - this.kpis().bilateral);
  });

  /** Project is honoured only when this block's phase is the version the dimensions index was built for (GLF-R-8, A-3). */
  readonly honoursProject = computed(() => this.versionId() !== null && this.versionId() === this.dimensionsVersionId());
  /** GLF-R-9: the active dimensions this block does not honour (Project between cycles). */
  readonly notAffected = computed(() => notAffectedBy('centers', this.selection(), this.honoursProject() ? [] : ['project']));
  readonly notAffectedText = computed(() => {
    const list = this.notAffected();
    return list.length ? this.copy.notAffected(list.map(d => this.copy.dimensions[d]).join(', ')) : '';
  });
  /** States the Center selection leaves in (all of them when none is selected). In memory only: requests never change. */
  private readonly visibleCenterRows = computed(() => {
    const codes = this.selection().center;
    return codes.size > 0 ? this.centerRows().filter(center => codes.has(center.code)) : this.centerRows();
  });
  /** Loaded Centers with their W3 rows under the global selection, for the figures of `mode` (DD-9, PSB-DD-3). */
  private scopedCenters(mode: GlobalMode) {
    const selection = this.selection();
    const index = this.dimensionIndex();
    const honoursProject = this.honoursProject();
    return this.visibleCenterRows()
      .filter((center): center is CenterRowState & { w3Rows: BilateralCenterResult[] } => center.w3Rows !== null)
      .map(center => ({ ...center, w3Rows: applyGlobal(center.w3Rows, selection, index, honoursProject, mode) }));
  }

  /** Status columns with the colour the charts paint. */
  readonly columns = computed<StatusColumn[]>(() =>
    this.visibleStatusIds().map(id => ({ id, label: resultStatusLabel(id), color: resolveCssColor(`var(${STATUS_CHART_TOKEN[id] ?? '--pr-text-subtle'})`) }))
  );
  /** Same columns in the tile colours (tiles, dots) — the Portfolio overview uses a separate set there. */
  private readonly tileColumns = computed<StatusColumn[]>(() => this.columns().map(column => ({ ...column, color: resolveCssColor(this.statusDot(column.id)) })));
  private readonly donutPalette = computed(() => DONUT_PALETTE_TOKENS.map(token => resolveCssColor(`var(${token})`)));

  readonly activeState = computed<LoadState>(() =>
    this.centersListState() === 'ready' && this.centersLoading() && !this.scopedCenters('card').length ? 'loading' : this.centersListState()
  );
  readonly segments = computed(() => buildSegments(this.tileColumns(), this.statusTotals()));

  /** CNR-DD-4: the KPI card reads the distinct W3 rows under the global selection, whatever the origin says (it honours Status, PSB-DD-3). */
  readonly kpis = computed(() => {
    const counts = originCounts(this.distinctCardRows());
    return { bilateral: counts.total, bilateralNew: counts.new, bilateralReplicated: counts.replicated };
  });

  readonly donutOption = computed(() => buildStatusDonutOption(this.segments(), this.statusTotals().total, this.highlightedIds(), this.donutPalette()));
  readonly donutTable = computed(() => buildSegmentsTable(this.copy.statusTitle, this.segments()));
  /** Every tile id whose slot is selected: the donut keeps these slices at full strength and fades the rest. */
  private readonly highlightedIds = computed<ReadonlySet<number>>(() => new Set(CENTER_STATUS_IDS.filter(id => this.isSlotSelected(id))));
  /** PSB-R-5 (JD-2): the Origin is the card's own control, so an active Origin selection does not narrow the card; it says so. */
  readonly cardNotAffectedText = computed(() => (isActive(this.selection(), 'origin') ? this.copy.cardNotAffected : ''));

  /** Tile / dot colour of a status: the Portfolio overview's tile set. Bars use STATUS_CHART_TOKEN. */
  statusDot(statusId: number): string {
    return `var(${STATUS_TILE_TOKEN[statusId] ?? '--pr-text-subtle'})`;
  }

  /** Origin labels, then the slot labels, joined; null when neither Origin nor Status is selected. */
  readonly activeFilterLabel = computed<string | null>(() => {
    const { origin, status } = this.selection();
    const origins = ORIGIN_OPTIONS.filter(value => origin.has(value)).map(value => (value === 'new' ? this.copy.originNew : this.copy.originReplicated));
    const slots = PORTFOLIO_STATUS_SLOTS.filter(slot => status.has(slot.key)).map(slot => statusSlotLabel(slot.key));
    const parts = [...origins, ...slots];
    return parts.length ? parts.join(this.copy.filterSeparator) : null;
  });

  /** A press of a tile asks the page to toggle the tile's slot (the page writes the selection, PSB-DD-3). */
  pressTile(statusId: number): void {
    this.emitToggle('status', slotOfStatusId(statusId));
  }

  pressOrigin(origin: RowOrigin): void {
    this.emitToggle('origin', origin);
  }

  pressClear(): void {
    if (this.interactive()) this.cleared.emit();
  }

  onChartClick(event: unknown): void {
    const id = statusIdFromChartEvent(event as any);
    if (id !== null) this.pressTile(id);
  }

  private emitToggle(dimension: CentersBlockToggle['dimension'], value: string): void {
    if (this.interactive()) this.toggled.emit({ dimension, value });
  }

  constructor() {
    this.resolvePhase();

    // The table loads once the phase is known (or known to be missing). The load runs untracked so the
    // signals it reads (the centres catalogue among them) never re-trigger this effect into a second fetch.
    effect(() => {
      if (!this.phaseResolved()) return;
      const versionId = this.versionId();
      untracked(() => void this.loadCenters(versionId));
    });
  }

  retryCentersList(): void {
    if (this.centersListState() === 'loading') return;
    void this.loadCenters(this.versionId());
  }

  /** Re-requests every Center in the error state. loadCenter flips each to 'loading' at once, so a second tap finds none. */
  retryFailedCenters(): void {
    if (this.centersListState() !== 'ready') return;
    const versionId = this.versionId();
    this.centerRows()
      .filter(center => center.state === 'error')
      .forEach(center => this.loadCenter(center, versionId));
  }

  private resolvePhase(): void {
    const pick = (phases: Phases[]) => {
      const p25 = phases.filter(phase => phase.obj_portfolio?.acronym === 'P25');
      const open = p25.find(phase => phase.status) ?? [...p25].sort((a, b) => (b.phase_year ?? 0) - (a.phase_year ?? 0))[0] ?? null;
      this.phase.set(open);
      this.phaseResolved.set(true);
    };

    if (this.phasesService.phases.reporting.length) {
      pick(this.phasesService.phases.reporting);
      return;
    }
    this.phasesService
      .getPhasesObservable()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: pick, error: () => pick([]) });
  }

  private async loadCenters(versionId: number | null): Promise<void> {
    this.centersListState.set('loading');
    try {
      const centers: CenterDto[] = await this.centersService.getData();
      const states: CenterRowState[] = (centers ?? [])
        .filter(center => !!center?.code)
        .map(center => {
          const acronym = center.acronym || center.name || center.code;
          return { code: center.code, acronym, state: 'loading' as LoadState, w3Rows: null };
        })
        .sort((a, b) => a.acronym.localeCompare(b.acronym, undefined, { sensitivity: 'base' }));
      this.centerRows.set(states);
      this.centersListState.set('ready');
      states.forEach(center => this.loadCenter(center, versionId));
    } catch {
      this.centersListState.set('error');
    }
  }

  private loadCenter(center: CenterRowState, versionId: number | null): void {
    if (versionId === null) {
      this.patchCenter(center.code, { state: 'ready', w3Rows: [] });
      return;
    }
    this.patchCenter(center.code, { state: 'loading', w3Rows: null });
    this.bilateralApi
      .GET_bilateralCenterResults(center.code, versionId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (envelope: any) =>
          this.patchCenter(center.code, { state: 'ready', w3Rows: ((envelope?.response ?? []) as BilateralCenterResult[]).filter(isW3Row).filter(hasLeadProgram) }),
        error: () => this.patchCenter(center.code, { state: 'error', w3Rows: null })
      });
  }

  private patchCenter(code: string, patch: Partial<CenterRowState>): void {
    this.centerRows.update(rows => rows.map(row => (row.code === code ? { ...row, ...patch } : row)));
  }
}
