import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Clipboard } from '@angular/cdk/clipboard';
import { ConnectedPosition, OverlayModule } from '@angular/cdk/overlay';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Subject } from 'rxjs';
import { debounceTime, map } from 'rxjs/operators';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCheck,
  lucideChevronDown,
  lucideCog,
  lucideDownload,
  lucideLoaderCircle,
  lucideMoreHorizontal,
  lucideSearch,
  lucideX
} from '@ng-icons/lucide';

import {
  PrSortableColumnDirective,
  PrTableBodyDirective,
  PrTableComponent,
  PrTableHeaderDirective,
  PrTableLoadingDirective
} from '../../../../shared/components/pr-table';
import { PrFilterMultiselectModule } from '../../../../shared/components/pr-filter-multiselect/pr-filter-multiselect.module';
import { PrTooltipDirectiveModule } from '../../../../shared/directives/pr-tooltip-directive.module';
import { ResultDeletionService, DeleteEligibility } from '../../services/result-deletion.service';
import { DataControlService } from '../../../../shared/services/data-control.service';
import { ApiService } from '../../../../shared/services/api/api.service';
import { ChangePhaseModalModule } from '../../../../shared/components/change-phase-modal/change-phase-modal.module';
import {
  BandFilterGroup,
  ReportingProgramBandComponent
} from '../dashboard-lab/components/reporting-program-band/reporting-program-band.component';
import { SpTabEmptyStateComponent } from '../dashboard-lab/components/sp-tab-empty-state/sp-tab-empty-state.component';
import { WhereToReportModalComponent } from '../dashboard-lab/components/where-to-report-modal/where-to-report-modal.component';
import { ResultFrameworkReportingHomeService } from '../result-framework-reporting-home/services/result-framework-reporting-home.service';
import { BilateralResultsService } from '../bilateral-review/services/bilateral-results.service';
import {
  isW3BilateralForUpdate,
  resolveBilateralResultOpenRoute,
  usesBilateralReviewFlow as usesBilateralReviewFlowUtil
} from '../../../../shared/routing/bilateral-result-open-route.util';
import { PrToastService } from '../../../../shared/components/pr-toast';
import {
  formatProgrammeResultPhaseShort,
  ProgrammeResultRow,
  ProgrammeResultsService
} from './services/programme-results.service';
// @akili-spec changes/my-work-board (MWB-T-4, MWB-R-1)
import { MyWorkCountService } from '../my-work-board/services/my-work-count.service';
import {
  ProgrammeResultsFilterChip,
  ProgrammeResultsFilterService,
  buildCategoryFilterOptions,
  buildStatusCounts,
  normalize,
  // @akili-spec changes/my-work-board (MWB-T-13) — the shared comma-list URL codec.
  joinListParam,
  parseListParam,
  sameListParam,
  PROGRAMME_RESULTS_OTHER_CATEGORY,
  PROGRAMME_RESULTS_OTHER_CATEGORY_LABEL,
  PROGRAMME_RESULTS_REPLICATION_VALUES
} from './services/programme-results-filter.service';
import { PROGRAMME_RESULTS_FIXED_SECTION_LABELS, sectionLabel } from './services/programme-results-section-labels';
import { PROGRAMME_RESULTS_QUERY_PARAM_MAP } from './services/programme-results-query-params';
// @akili-spec changes/complete-metadata-export/program-full-export (PFE-T-3)
import { defaultP25ExportColumns } from '../../../results/pages/results-outlet/pages/results-list/export/p25-export-columns';
import { SmartNavigationService } from '../../../../shared/services/smart-navigation.service';
import { isAvisaInitiative } from '../../../../shared/utils/avisa-initiative.util';
import { resultStatusBg, resultStatusFg } from '../../../../shared/constants/result-status-tokens';

/**
 * Router commands + query params for one result. Same shape as
 * `results-list.component.ts:20 ResultRoute`.
 */
export interface PgrResultRoute {
  commands: unknown[];
  queryParams: Record<string, unknown>;
}

/**
 * One column of the Results table.
 *
 * `track` / `minPx` are the design's `prGrid` / `prMinWidth` bindings made explicit: both the
 * header row and every data row are ONE css grid built from the SAME visible-column list, which
 * is the only thing that stops them from desynchronising when an optional column toggles
 * (design spec, "OPTIONAL COLUMN TOGGLES").
 */
export interface PgrColumnDef {
  key: string;
  /** Header label, verbatim from the design (rendered uppercase by css). */
  label: string;
  /** `ProgrammeResultRow` key handed to `app-pr-table`'s sort. '' = not sortable. */
  sortField: string;
  /** CSS grid track. */
  track: string;
  /** The track's minimum in px — feeds the shared `min-width`. */
  minPx: number;
  /** True = hidden behind the Columns picker, default OFF (design: all four optional cols off). */
  optional: boolean;
}

/**
 * Column catalog, in design order:
 * CODE · RESULT · CATEGORY · STATUS · (PHASE · CREATED BY · CREATED · ORIGIN · CENTER) · UPDATED,
 * plus the sticky actions track appended by `grid()`.
 * No select-checkbox track — P2-3397 has no bulk action, so the empty column is omitted.
 */
export const PGR_COLUMNS: readonly PgrColumnDef[] = [
  { key: 'code', label: 'Code', sortField: 'code', track: '92px', minPx: 92, optional: false },
  { key: 'title', label: 'Result', sortField: 'title', track: 'minmax(240px,2fr)', minPx: 240, optional: false },
  { key: 'category', label: 'Category', sortField: 'category', track: 'minmax(140px,1fr)', minPx: 140, optional: false },
  // @akili-spec changes/results-aow-column-filter (RAC-T-2)
  // Area of Work, default on, after Category (design.md §6.2). Sorts by the
  // precomputed rank string (`sectionSort`), never the raw key, so `INTERMEDIATE` /
  // `EOI_2030` / `UNTAGGED` land after the alphabetically-sorted AoW codes (RAC-R-2.2).
  { key: 'aow', label: 'Area of Work', sortField: 'sectionSort', track: '132px', minPx: 132, optional: false },
  { key: 'status', label: 'Status', sortField: 'statusName', track: '150px', minPx: 150, optional: false },
  { key: 'phase', label: 'Phase', sortField: 'phaseSort', track: '100px', minPx: 100, optional: true },
  { key: 'createdBy', label: 'Created by', sortField: 'createdBy', track: 'minmax(140px,1fr)', minPx: 140, optional: true },
  { key: 'created', label: 'Created', sortField: 'created', track: '100px', minPx: 100, optional: true },
  { key: 'origin', label: 'Funding source', sortField: 'origin', track: '140px', minPx: 140, optional: true },
  { key: 'center', label: 'Center', sortField: 'center', track: 'minmax(140px,1fr)', minPx: 140, optional: true },
  { key: 'updated', label: 'Updated', sortField: 'updated', track: '110px', minPx: 110, optional: false }
];

/** Sticky-right actions column — always last, never optional, never sortable. */
const PGR_ACTIONS_TRACK = '40px';
const PGR_ACTIONS_MIN_PX = 40;
/** Design: `gap:12px` on the row grid and `padding:0 20px` / `8px 20px` on the row. */
const PGR_GRID_GAP = 12;
const PGR_ROW_PADDING = 40;

export const PGR_COLUMN_STORAGE_KEY = 'pr.programmeResults.visibleColumns';
export const PGR_COLUMN_WIDTHS_STORAGE_KEY = 'pr.programmeResults.columnWidths';

export function readStoredColumnWidths(): Record<string, number> {
  try {
    const raw = localStorage.getItem(PGR_COLUMN_WIDTHS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function writeStoredColumnWidths(widths: Record<string, number>): void {
  try {
    localStorage.setItem(PGR_COLUMN_WIDTHS_STORAGE_KEY, JSON.stringify(widths));
  } catch {
    // Ignore storage quota / private browsing errors
  }
}

// @akili-spec changes/results-aow-column-filter (RAC-T-3)
/** The three fixed, program-level bucket keys, in the design's display order. */
const PROGRAMME_LEVEL_SECTION_KEYS: readonly string[] = ['INTERMEDIATE', 'EOI_2030', 'UNTAGGED'];

// @akili-spec changes/results-aow-column-filter (RAC-T-3)
/**
 * `?section=A,B` → `['A', 'B']`. `null` / `''` → `[]`. Values are kept EXACTLY as they arrive
 * (no trim-casing beyond whitespace, no upper-casing) — RAC-R-4.1's "raw value in chip" rule
 * depends on the stored value being the one the URL actually carried.
 */
function toSectionValues(param: string | null): string[] {
  if (!param) return [];
  return param
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);
}

// @akili-spec changes/my-work-board (MWB-T-13)
/** One option of a filter dropdown. */
interface ProgrammeResultsFilterOption {
  value: string;
  label: string;
}

// @akili-spec changes/my-work-board (MWB-T-13)
/**
 * Keeps every SELECTED value tickable even when no loaded row carries it.
 *
 * The option lists derive from the rows, so a value that arrived on the URL (`?center=NOWHERE`,
 * or an Overview deep link into a category this phase has none of) would otherwise be absent from
 * the panel: the chip would say the table is filtered while the multiselect showed nothing ticked
 * and the user could not untick it there. Appended after the row-derived options, in selection
 * order. Single-select had the same need and solved it inside `buildCategoryFilterOptions`; with
 * three multi dimensions it is one helper for all of them.
 */
function withSelectedOptions(
  options: ProgrammeResultsFilterOption[],
  selected: readonly string[],
  labelOf: (value: string) => string
): ProgrammeResultsFilterOption[] {
  const missing = selected.filter(value => !options.some(option => option.value === value));
  return missing.length ? [...options, ...missing.map(value => ({ value, label: labelOf(value) }))] : options;
}

// @akili-spec changes/my-work-board (MWB-T-13, carrying MWB-T-14's finding)
/**
 * Value equality for a multiselect's `[options]` array — the `equal` of the three computeds below.
 *
 * `app-pr-filter-multiselect` has no overlay: its panel is a child of the trigger and is shown by
 * `.field:focus-within`, and its rows are `*ngFor`-ed over the `[options]` input verbatim. A new
 * ARRAY INSTANCE therefore destroys and rebuilds every row, detaching the checkbox that currently
 * holds focus — focus falls to `<body>`, `:focus-within` goes false and the panel snaps shut after
 * a single tick. `withSelectedOptions()` above reads the selection, so without this guard ticking
 * an option would invalidate the computed and rebuild an identical list, reproducing exactly the
 * defect the board hit and fixed in `MWB-T-14`. Angular keeps the PREVIOUS array whenever this
 * returns true, so the identity only changes when the option SET genuinely does.
 */
function sameFilterOptions(a: ProgrammeResultsFilterOption[], b: ProgrammeResultsFilterOption[]): boolean {
  return a.length === b.length && a.every((option, index) => option.value === b[index].value && option.label === b[index].label);
}

// @akili-spec changes/my-work-board (MWB-T-13)
/** The `Other` bucket travels as a sentinel (P2-3312) — it must never be shown raw. */
function categoryOptionLabel(value: string): string {
  return value === PROGRAMME_RESULTS_OTHER_CATEGORY ? PROGRAMME_RESULTS_OTHER_CATEGORY_LABEL : value;
}

/** `dd MMM yyyy`, the format the other three results tables already use. '' stays ''. */
function formatDate(value: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Results tab of the programme shell (`/result-framework-reporting/entity-details/:entityId/results`).
 *
 * Built 1:1 from the live Claude Design, `PRMS Reporting.dc.html` → `<sc-if value="{{ showProgResults }}">`
 * (:1333-1540). Six stacked children at 16px: title row, filter row, chip row, counts row, table,
 * empty states — with the programme band above them, exactly like the Overview and Reporting tabs
 * (`dashboard-lab.component.html:1150`).
 *
 * State: `ProgrammeResultsService` (rows + option lists) and `ProgrammeResultsFilterService`
 * (the five filter dimensions) are provided HERE, not in root, so leaving the tab drops them
 * instead of leaking one programme's rows into the next.
 *
 * ⚠️ `html` is 12px, so rem-based Tailwind type/size utilities land 25% short of the mockup —
 * every measurement in the template is an arbitrary px value (client `CLAUDE.md` §5, UI-RULES §1.3).
 */
@Component({
  selector: 'app-programme-results',
  standalone: true,
  // Viewport lock (`SAV-DD-1`, `sp-shell-app-viewport`): unconditional, unlike `dashboard-lab`'s
  // route-gated class — this surface only ever serves the Results tab.
  host: { class: 'pr-viewport-page' },
  templateUrl: './programme-results.component.html',
  styleUrls: ['./programme-results.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    FormsModule,
    NgIcon,
    OverlayModule,
    ReportingProgramBandComponent,
    PrTableComponent,
    PrTableHeaderDirective,
    PrTableBodyDirective,
    PrTableLoadingDirective,
    PrSortableColumnDirective,
    PrFilterMultiselectModule,
    ChangePhaseModalModule,
    PrTooltipDirectiveModule,
    SpTabEmptyStateComponent,
    WhereToReportModalComponent
  ],
  providers: [
    ProgrammeResultsService,
    ProgrammeResultsFilterService,
    provideIcons({ lucideCheck, lucideChevronDown, lucideCog, lucideDownload, lucideLoaderCircle, lucideMoreHorizontal, lucideSearch, lucideX })
  ],
  styles: [
    `
      /* ── Popover entrance ─────────────────────────────────────────────────────────────────
         The design's '@keyframes prmsPop' (.16s on the Columns popover and the filter panels,
         .12s on the row menu). At-rules are one of the sanctioned SCSS exceptions to
         Tailwind-first (client CLAUDE.md §5). */
      @keyframes prmsPop {
        from {
          opacity: 0;
          transform: translateY(-4px);
        }
        to {
          opacity: 1;
          transform: none;
        }
      }

      .pgr-pop {
        animation: prmsPop 0.16s ease-out;
      }

      @media (prefers-reduced-motion: reduce) {
        .pgr-pop {
          animation: none;
        }
      }

      /* ── Filter pills ─────────────────────────────────────────────────────────────────────
         'app-pr-filter-select' / 'app-pr-filter-multiselect' reshaped to the design's 40px /
         8px-radius / 14px trigger. Copied from the toolbar that already does exactly this,
         'reporting-program-band.component.scss' '.pr-band-filter', so the two toolbars cannot
         drift apart. These styles target the shared '.custom_select' shell inside a child
         component — the "projected / 3rd-party DOM" exception, not new page styling. */
      .pgr-filter {
        flex-shrink: 0;
      }

      .pgr-filter ::ng-deep .custom_select {
        width: 100%;
      }

      .pgr-filter ::ng-deep .custom_select .field {
        min-height: 40px;
        height: 40px;
        padding: 0 36px 0 12px;
        border: 1px solid var(--pr-border);
        border-radius: 8px;
        background: var(--pr-surface-card);
        box-shadow: none;
        gap: 8px;
        transition: border-color 150ms ease;
      }

      .pgr-filter ::ng-deep .custom_select .field:hover {
        border-color: var(--pr-border-strong);
      }

      .pgr-filter ::ng-deep .custom_select .field:focus-within {
        border-color: var(--pr-color-primary-200);
        box-shadow: 0 0 0 3px rgba(107, 70, 229, 0.12);
      }

      .pgr-filter ::ng-deep .custom_select .field .text {
        padding-right: 0;
        font-size: 14px;
        font-weight: 400;
        color: var(--pr-text);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .pgr-filter ::ng-deep .custom_select .field .text.select_placeholder {
        color: var(--pr-text-subtle);
      }

      .pgr-filter ::ng-deep .custom_select .field .icon_container {
        display: none !important;
      }

      .pgr-filter ::ng-deep .custom_select .field .icon_dropdown {
        position: absolute;
        right: 12px;
        top: 50%;
        transform: translateY(-50%);
        z-index: 2;
        font-size: 12px;
        color: var(--pr-text-muted) !important;
        pointer-events: none;
      }

      .pgr-filter ::ng-deep .custom_select .field .options {
        top: calc(100% + 4px);
        bottom: auto;
        left: 0;
        min-width: 100%;
        width: max-content;
        max-width: 320px;
        max-height: 280px;
        border: 1px solid var(--pr-border);
        border-radius: 8px;
        box-shadow: 0 8px 24px rgba(25, 21, 36, 0.1);
        overflow: hidden;
        transform-origin: top center;
      }

      /* The Section panel is taller than the other three (design: 320px vs 280px). */
      .pgr-filter--section ::ng-deep .custom_select .field .options {
        max-height: 320px;
      }

      /* quick/results-filter-popover-polish (2026-09-04): grouped-panel polish copied from
         'reporting-program-band.component.scss' '.pr-band-filter' so the two Section panels
         cannot drift — group headers, group divider, checkbox accent. Tokens only. */
      .pgr-filter--section ::ng-deep .pr-ms-group + .pr-ms-group {
        margin-top: 6px;
        border-top: 1px solid var(--pr-border-divider);
        padding-top: 6px;
      }

      .pgr-filter--section ::ng-deep .pr-ms-group-label {
        padding: 6px 10px 2px;
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: var(--pr-text-muted);
      }

      /* MWB-T-13: the brand accent is NOT Section-only — Category / Funding source / Center are
         the same app-pr-filter-multiselect since they went multi-value, so the checkbox rule
         widens to every .pgr-filter. The two rules above stay --section: they polish the GROUPED
         panel, and Section is the only grouped control here. */
      .pgr-filter ::ng-deep .option .pr-native-check {
        flex-shrink: 0;
        accent-color: var(--pr-color-primary-300);
      }

      /* ── Filter chips ─────────────────────────────────────────────────────────────────────
         The global '.pr-chip' / '.pr-chip-remove' (styles.scss:569) carry the app's chip
         contract; the design's chip is 26px / 999px / brand-100. '.pr-chip' is declared OUTSIDE
         every @layer, so a Tailwind utility (which lives in @layer utilities) can never win
         against it — the reshape has to be a real rule, and it belongs here. */
      .pr-chip.pgr-chip {
        height: 26px;
        gap: 6px;
        padding: 0 6px 0 10px;
        border-radius: 999px;
        background: var(--pr-color-primary-100);
        color: var(--pr-color-primary-400);
        font-size: 12px;
        font-weight: 500;
        line-height: 1;
      }

      .pr-chip .pgr-chip-remove {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        border: none;
        border-radius: 999px;
        background: none;
        color: var(--pr-color-primary-400);
        cursor: pointer;
      }

      .pr-chip .pgr-chip-remove:hover {
        background: var(--pr-color-primary-200);
      }

      /* ── The table ────────────────────────────────────────────────────────────────────────
         'app-pr-table' owns sorting, the empty/loading slots and the horizontal-scroll shell;
         the design's table is a CSS GRID ('grid-template-columns' on the header row and on every
         data row, a sticky-right actions cell, a shared 'min-width'), which a 'table-row' layout
         cannot express — 'minmax(240px,2fr)' has no table equivalent. So the rows are turned into
         grid containers.

         Every selector below is qualified with '.pgr-table' on purpose: pr-table's own skin is
         ':host ::ng-deep .pr-table thead th' (specificity 0,2,2) and it paints a dark navy header
         with white text. Winning by source order would be luck; these are (0,4,2)+, so they win
         deterministically. */
      :host ::ng-deep .pr-table-wrap.pgr-table {
        overflow-x: auto;
        background: var(--pr-surface-card);
        border: 1px solid var(--pr-border);
        border-radius: 12px;
      }

      /* Design '.x-scroll': 8px bar, rounded thumb, transparent track. */
      :host ::ng-deep .pr-table-wrap.pgr-table::-webkit-scrollbar {
        height: 8px;
      }

      :host ::ng-deep .pr-table-wrap.pgr-table::-webkit-scrollbar-track {
        background: transparent;
      }

      :host ::ng-deep .pr-table-wrap.pgr-table::-webkit-scrollbar-thumb {
        background: #cfc9de;
        border-radius: 999px;
      }

      :host ::ng-deep .pr-table-wrap.pgr-table::-webkit-scrollbar-thumb:hover {
        background: var(--pr-text-subtle);
      }

      /* width:100%, never max-content. Under max-content sizing a minmax(240px,2fr) track
         resolves its fr against the widest cell rather than a share of the row, so one long
         title blew the grid to 5678px inside a 1276px shell (Result 2357px, Section 1650px,
         Category 1179px) and pushed every column after Status out of view, while the ellipsis
         never fired. With width:100% the fr tracks share the real row width, titles ellipsize,
         and the row min-width (sum of per-column minimums, see minWidth()) is what turns on the
         shell's horizontal scroll once the columns no longer fit. Same contract results-list
         gets from table-layout:fixed + min-width:1100px + width:100%. */
      :host ::ng-deep .pgr-table .pr-table {
        display: block;
        width: 100%;
        border-collapse: separate;
        border-spacing: 0;
      }

      :host ::ng-deep .pgr-table .pr-table thead,
      :host ::ng-deep .pgr-table .pr-table tbody {
        display: block;
      }

      :host ::ng-deep .pgr-table .pr-table tr.pgr-row {
        display: grid;
        gap: 0;
        align-items: stretch;
      }

      :host ::ng-deep .pgr-table .pr-table tr.pgr-head {
        height: 40px;
        padding: 0;
        background: var(--pr-surface-app);
        border-bottom: 1px solid var(--pr-border);
        /* 11px, not 12px: it nests inside the shell's 1px border. */
        border-radius: 11px 11px 0 0;
      }

      :host ::ng-deep .pgr-table .pr-table tr.pgr-data-row {
        /* min-height, not height — the two-line RESULT cell has to be able to grow. */
        min-height: 52px;
        padding: 0;
        /* Lighter than the header's border, per the design. */
        border-bottom: 1px solid var(--pr-border-divider);
        cursor: pointer;
        background: var(--pr-surface-card);
        transition: background 0.2s ease-out;
      }

      /* PRP-R-5: versions of one code read as ONE block — the divider sits only above the first and
         below the last member, and the members sit closer together. Neutral: no violet (UI rule 7). */
      :host ::ng-deep .pgr-table .pr-table tr.pgr-data-row.pgr-group-start {
        border-bottom-color: transparent;
      }

      :host ::ng-deep .pgr-table .pr-table tr.pgr-data-row.pgr-group-start,
      :host ::ng-deep .pgr-table .pr-table tr.pgr-data-row.pgr-group-cont {
        min-height: 40px;
      }

      :host ::ng-deep .pgr-table .pr-table tr.pgr-data-row.pgr-group-start td.pgr-td,
      :host ::ng-deep .pgr-table .pr-table tr.pgr-data-row.pgr-group-cont td.pgr-td {
        min-height: 40px;
        padding-top: 4px;
        padding-bottom: 4px;
      }

      :host ::ng-deep .pgr-table .pr-table tr.pgr-data-row.pgr-group-start:not(.pgr-group-cont) td.pgr-td {
        padding-top: 8px;
      }

      :host ::ng-deep .pgr-table .pr-table tr.pgr-data-row.pgr-group-cont:not(.pgr-group-start) td.pgr-td {
        padding-bottom: 8px;
      }

      :host ::ng-deep .pgr-table .pr-table tr.pgr-data-row:hover,
      :host ::ng-deep .pgr-table .pr-table tr.pgr-data-row:focus-visible {
        background: var(--pr-surface-ground, #efeef3);
      }

      :host ::ng-deep .pgr-table .pr-table tr.pgr-data-row:focus-visible {
        outline: 2px solid var(--pr-color-primary-300);
        outline-offset: -2px;
      }

      :host ::ng-deep .pgr-table .pr-table tr.pgr-data-row:hover td.pgr-actions,
      :host ::ng-deep .pgr-table .pr-table tr.pgr-data-row:focus-visible td.pgr-actions {
        background: var(--pr-surface-ground, #efeef3);
      }

      @media (prefers-reduced-motion: reduce) {
        :host ::ng-deep .pgr-table .pr-table tr.pgr-data-row {
          transition: none;
        }
      }

      /* Strip pr-table's navy header skin and its padded cells. */
      :host ::ng-deep .pgr-table .pr-table thead th.pgr-th {
        position: relative;
        min-width: 0;
        padding: 0 12px;
        border: none;
        border-right: 1px solid var(--pr-border);
        border-radius: 0;
        background: none;
        text-align: left;
        display: flex;
        align-items: center;
        height: 100%;
        box-sizing: border-box;
        font-size: 11px;
        font-weight: 600;
        line-height: 1.2;
        text-transform: uppercase;
        /* .04em here — the sibling table in the mockup uses .08em; this one does not. */
        letter-spacing: 0.04em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      :host ::ng-deep .pgr-table .pr-table thead th.pgr-th:first-child {
        padding: 0;
        justify-content: center;
      }

      :host ::ng-deep .pgr-table .pr-table thead th.pgr-th--sortable {
        cursor: pointer;
        user-select: none;
        transition: color 150ms ease, background 150ms ease;
      }

      :host ::ng-deep .pgr-table .pr-table thead th.pgr-th--sortable:hover {
        background: rgba(0, 0, 0, 0.025);
      }

      :host ::ng-deep .pgr-table .pr-table thead th .pgr-col-resizer {
        position: absolute;
        right: -1px;
        top: 0;
        bottom: 0;
        width: 8px;
        cursor: col-resize;
        z-index: 2;
        touch-action: none;
        user-select: none;
        transition: background-color 150ms ease;
      }

      :host ::ng-deep .pgr-table .pr-table thead th .pgr-col-resizer:hover,
      :host ::ng-deep .pgr-table .pr-table thead th .pgr-col-resizer--active {
        background-color: var(--pr-color-primary-400);
      }

      :host ::ng-deep .pgr-table .pr-table thead th.pgr-th--soon {
        display: flex;
        align-items: center;
        gap: 6px;
        overflow: visible;
        cursor: not-allowed;
      }

      :host ::ng-deep .pgr-table .pr-table tbody td.pgr-td {
        min-width: 0;
        padding: 8px 12px;
        border: none;
        border-right: 1px solid var(--pr-border-divider);
        display: flex;
        align-items: center;
        min-height: 52px;
        height: 100%;
        color: inherit;
        box-sizing: border-box;
      }

      :host ::ng-deep .pgr-table .pr-table tbody td.pgr-td:first-child {
        padding: 0;
        justify-content: center;
      }

      /* Sticky right: the header's empty spacer paints the header grey so content scrolls behind
         it; the row's actions cell uses 'background: inherit' so it picks up the row / hover
         colour instead of letting scrolled cells bleed through. */
      :host ::ng-deep .pgr-table .pr-table thead th.pgr-sticky-head {
        position: sticky;
        right: 0;
        z-index: 3;
        align-self: stretch;
        padding: 0;
        border: none;
        background: var(--pr-surface-app);
      }

      :host ::ng-deep .pgr-table .pr-table tbody td.pgr-actions {
        position: sticky;
        right: 0;
        z-index: 3;
        align-self: stretch;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0 8px;
        background: inherit;
      }

      :host ::ng-deep .pgr-table .pr-paginator {
        position: sticky;
        left: 0;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 10px;
        padding: 10px 16px;
        background: var(--pr-surface-card);
        border-top: 1px solid var(--pr-border-divider);
        border-radius: 0 0 11px 11px;
        box-sizing: border-box;
      }
    `
  ]
})
export class ProgrammeResultsComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dataControlSE = inject(DataControlService);
  private readonly api = inject(ApiService);
  private readonly homeSE = inject(ResultFrameworkReportingHomeService);
  private readonly bilateralSE = inject(BilateralResultsService);
  private readonly clipboard = inject(Clipboard);
  private readonly toastSE = inject(PrToastService);
  private readonly smartNav = inject(SmartNavigationService);
  private readonly cdr = inject(ChangeDetectorRef);
  /** @akili-spec changes/my-work-board (MWB-T-4, MWB-R-1) — the My work tab's badge. */
  private readonly myWorkCountSE = inject(MyWorkCountService);
  /** @akili-spec changes/delete-result-action (DEL-T-2, DEL-R-1, DEL-R-4) */
  readonly deletionSE = inject(ResultDeletionService);

  readonly data = inject(ProgrammeResultsService);
  readonly filter = inject(ProgrammeResultsFilterService);

  /**
   * Viewport lock (`SAV-T-4`): the work area is the only scroller ≥ 900px — passed to the band as
   * `scrollHost` so its shadow/compact state reads the right element (`SAV-DD-4`).
   */
  readonly workArea = viewChild<ElementRef<HTMLElement>>('workArea');
  /** PFE-T-3 — the Export trigger (focus goes back to it on Escape / item pick) and its open panel. */
  private readonly exportMenuButton = viewChild<ElementRef<HTMLButtonElement>>('exportMenuButton');
  private readonly exportMenu = viewChild<ElementRef<HTMLElement>>('exportMenu');
  readonly workAreaEl = computed(() => this.workArea()?.nativeElement ?? null);

  /** Full catalog, for the header/cell loops. */
  readonly allColumns = PGR_COLUMNS;
  /** Only the optional columns the Columns picker offers (Phase · Created by · Created · Funding source · Center). */
  readonly optionalColumns = PGR_COLUMNS.filter(column => column.optional);

  /** Programme official code from the route (`entity-details/:entityId/results`). */
  readonly programmeCode = toSignal(this.route.paramMap.pipe(map(params => params.get('entityId') ?? '')), { initialValue: '' });

  /**
   * The route's query params, as a signal — the read side of the URL ↔ filter bridge
   * (RFD-DD-1..5). `initialValue` mirrors the design's exact wording so the first hydrate run
   * (before the observable has emitted) still sees the real params instead of an empty map.
   */
  readonly queryParams = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  // ── Toolbar / popover state ─────────────────────────────────────────────────────────────
  readonly columnsOpen = signal(false);
  /** @akili-spec changes/complete-metadata-export/program-full-export (PFE-T-3, PFE-R-1) — the Export ▾ menu. */
  readonly exportMenuOpen = signal(false);
  readonly filterPopoverOpen = signal(false);
  /** Which row's kebab menu is open — one at a time (design: `r.menuOpen` is per row). */
  readonly openMenuKey = signal<string | null>(null);
  /** Undebounced mirror of the search box, so typing does not fight the 300ms debounce. */
  readonly searchDraft = signal('');

  toggleFilterPopover(event: Event): void {
    event.stopPropagation();
    this.columnsOpen.set(false);
    this.exportMenuOpen.set(false);
    this.openMenuKey.set(null);
    this.filterPopoverOpen.update(v => !v);
  }

  closeFilterPopover(): void {
    this.filterPopoverOpen.set(false);
  }

  /**
   * quick/filters-clear-button-everywhere (2026-09-04): the toolbar's "Clear filters" shows only when
   * there is something `clearAll()` would actually remove. The phase chip does not count — `clearAll()`
   * deliberately retains the phase (see the URL-mirroring spec), so a button that showed for the phase
   * alone would be permanently visible and would do nothing.
   */
  readonly hasClearableFilters = computed(() => this.filter.activeChips().some(chip => chip.dimension !== 'phase'));

  readonly activeFilterCount = computed(() => {
    return this.filter.activeChips().length;
  });

  private readonly searchInput = new Subject<string>();

  readonly customWidths = signal<Record<string, number>>(readStoredColumnWidths());
  readonly hasCustomWidths = computed(() => Object.keys(this.customWidths()).length > 0);
  readonly isResizing = signal(false);

  readonly columnVisibility = signal<Record<string, boolean>>({
    ...defaultColumnVisibility(),
    ...readStoredColumnVisibility()
  });

  /** Columns actually rendered, in design order. The actions track is appended by `grid()`. */
  readonly visibleColumns = computed(() => {
    const visible = this.columnVisibility();
    return PGR_COLUMNS.filter(column => !column.optional || visible[column.key] === true);
  });

  /** `grid-template-columns` shared by the header row and every data row. */
  readonly grid = computed(() => {
    const custom = this.customWidths();
    const tracks = this.visibleColumns().map(column => {
      const w = custom[column.key];
      return w ? `${w}px` : column.track;
    });
    return [...tracks, PGR_ACTIONS_TRACK].join(' ');
  });

  /**
   * The `min-width` both rows carry — that shared value is what keeps header and cells aligned
   * while the shell scrolls horizontally. Recomputed from the same list as `grid()`, so a column
   * toggle can never leave one of the three out of step.
   */
  readonly minWidth = computed(() => {
    const custom = this.customWidths();
    const columns = this.visibleColumns();
    const tracks = columns.length + 1;
    const content = columns.reduce((total, column) => {
      const w = custom[column.key];
      return total + (w || column.minPx);
    }, 0) + PGR_ACTIONS_MIN_PX;
    return `${content + PGR_GRID_GAP * (tracks - 1) + PGR_ROW_PADDING}px`;
  });

  // ── Rows ────────────────────────────────────────────────────────────────────────────────
  readonly filteredRows = computed(() => this.filter.filterRows(this.data.rows()));

  /**
   * Table feed (PRP-R-5): `filteredRows()` with the versions of one `code` ordered newest phase
   * first (`phaseSort` descending). Blocks keep the order in which their code first appears, so
   * counters, search and CSV (all fed by `filteredRows()`) are untouched. `app-pr-table`'s
   * `groupBy="code"` then keeps each block together under any sort.
   */
  readonly groupedRows = computed(() => {
    const blocks = new Map<string, ProgrammeResultRow[]>();
    for (const row of this.filteredRows()) {
      const block = blocks.get(row.code);
      if (block) block.push(row);
      else blocks.set(row.code, [row]);
    }
    return [...blocks.values()].flatMap(block => (block.length > 1 ? [...block].sort((a, b) => b.phaseSort.localeCompare(a.phaseSort)) : block));
  });

  /** Row `i` of the current page is followed by a version of the same result (starts/continues a block). */
  isGroupStart(tbl: PrTableComponent, i: number): boolean {
    const page = tbl.pagedValue() as ProgrammeResultRow[];
    return !!page[i + 1] && page[i + 1].code === page[i]?.code;
  }

  /** Row `i` of the current page follows a version of the same result. */
  isGroupCont(tbl: PrTableComponent, i: number): boolean {
    const page = tbl.pagedValue() as ProgrammeResultRow[];
    return i > 0 && !!page[i] && page[i - 1].code === page[i].code;
  }

  /**
   * Status counters over the rows filtered by EVERYTHING EXCEPT status — the only way each pill
   * keeps a meaningful count while one status is selected, which is what makes them clickable
   * (design spec, "CLICKABLE STATUS COUNTS").
   */
  readonly statusCounts = computed(() => buildStatusCounts(this.filter.filterRows(this.data.rows(), { ignoreStatus: true })));

  readonly totalLabel = computed(() => {
    const shown = this.filteredRows().length;
    const noun = shown === 1 ? 'result' : 'results';
    // Partial-response guard from the data service: say so instead of presenting a truncated
    // set as if it were the whole programme.
    if (this.data.isPartial()) return `${shown} of ${this.data.totalReported()} ${noun}`;
    return `${shown} ${noun}`;
  });

  /** The three states are MUTUALLY EXCLUSIVE, unlike the mockup's three independent blocks. */
  readonly hasRows = computed(() => this.filteredRows().length > 0);
  readonly isFilteredEmpty = computed(() => !this.data.loading() && this.data.rows().length > 0 && !this.filteredRows().length);
  readonly isNothingYet = computed(() => !this.data.loading() && this.data.rows().length === 0);
  readonly isFirstLoad = computed(() => this.data.loading() && !this.filteredRows().length);

  // ── Filter options ──────────────────────────────────────────────────────────────────────
  readonly phaseSelectOptions = computed(() => this.data.phaseOptions().map(value => ({ value, label: value })));
  readonly statusSelectOptions = computed(() => this.data.statusOptions().map(value => ({ value, label: value })));
  /**
   * P2-3312 — the RF categories only, plus one `Other` bucket. NOT
   * `categoryOptions().map(...)` like its four neighbours: the flat list mixed the six Results
   * Framework categories with `Other output` / `Other outcome` / `Capacity change` /
   * `Impact contribution`, which is what end users asked us to stop doing. See
   * `buildCategoryFilterOptions` for why the selected value is threaded in.
   */
  // @akili-spec changes/my-work-board (MWB-T-13) — `null`, not a selected value:
  // `buildCategoryFilterOptions` takes a SINGLE value, and the multi-select's whole selection is
  // topped up by `withSelectedOptions` below, which handles all of them rather than just the first.
  readonly categorySelectOptions = computed(
    () => withSelectedOptions(buildCategoryFilterOptions(this.data.categoryOptions(), null), this.filter.selectedCategories(), categoryOptionLabel),
    { equal: sameFilterOptions }
  );
  readonly originSelectOptions = computed(
    () =>
      withSelectedOptions(
        this.data.originOptions().map(value => ({ value, label: value })),
        this.filter.selectedOrigins(),
        value => value
      ),
    { equal: sameFilterOptions }
  );
  readonly centerSelectOptions = computed(
    () =>
      withSelectedOptions(
        this.data.centerOptions().map(value => ({ value, label: value })),
        this.filter.selectedCenters(),
        value => value
      ),
    { equal: sameFilterOptions }
  );
  // @akili-spec changes/sp-overview-total-drilldown (STD-T-1) — static: the value space is fixed.
  readonly replicationSelectOptions = [
    { value: 'new', label: 'New' },
    { value: 'replicated', label: 'Previously reported' }
  ];
  readonly createdBySelectOptions = computed(() => this.data.createdByOptions().map(value => ({ value, label: value })));

  /**
   * Section options, grouped "Areas of work" / "Program-level" exactly like
   * `dashboard-lab.component.ts:1600 reportingSectionOptions()` — same grouping, same
   * bucket-key vocabulary (RAC-DD-3), now live (RAC-R-3, closing P2-3398).
   *
   * "Areas of work" offers only the AoW codes present in the loaded rows (RAC-DD-5: while the
   * scope buckets are loading/erroring every row's `section` is `''`, so this group is empty and
   * only the three fixed Program-level keys are offered); "Program-level" always offers all
   * three fixed keys, counted, even at zero (RAC-R-3 scenario: `2030 outcomes (0)`).
   *
   * R-7 (SHOULD) — the AoW's unit name is appended beside the code (`AOW01 · Market
   * Intelligence`) once `data.unitNames()` resolves; until then (loading, or a failed request —
   * `loadUnits()` is fail-soft) the option falls back to the bare code. Chips are unaffected:
   * `sectionLabel()` never gained unit-name lookup, so a selected chip still reads `Section:
   * AOW01` — R-7 is options-only per requirements.md.
   */
  readonly sectionOptions = computed<BandFilterGroup[]>(() => {
    const counts = new Map<string, number>();
    for (const row of this.data.rows()) {
      if (!row.section) continue;
      counts.set(row.section, (counts.get(row.section) ?? 0) + 1);
    }

    const aowCodes = [...counts.keys()]
      .filter(key => !PROGRAMME_RESULTS_FIXED_SECTION_LABELS[key])
      .sort((a, b) => a.localeCompare(b));

    const unitNames = this.data.unitNames();
    const aowLabel = (code: string): string => {
      const name = unitNames.get(code.toUpperCase());
      return name ? `${code} · ${name}` : code;
    };

    return [
      { label: 'Areas of work', items: aowCodes.map(code => ({ value: code, label: `${aowLabel(code)} (${counts.get(code) ?? 0})` })) },
      {
        label: 'Program-level',
        items: PROGRAMME_LEVEL_SECTION_KEYS.map(key => ({ value: key, label: `${sectionLabel(key)} (${counts.get(key) ?? 0})` }))
      }
    ];
  });

  // ── Programme band ──────────────────────────────────────────────────────────────────────
  private readonly programme = computed(() => {
    const wanted = this.programmeCode().toUpperCase();
    const all = [...this.homeSE.mySPsList(), ...this.homeSE.otherSPsList(), ...this.homeSE.otherProjectsList()];
    return all.find(programme => String(programme?.initiativeCode ?? '').toUpperCase() === wanted) ?? null;
  });

  readonly programmeName = computed(() => this.programme()?.initiativeShortName || this.programme()?.initiativeName || '');

  /** The Reporting tab's path — the "Go to Reporting" button of the nothing-yet empty state. */
  readonly reportingPath = computed(() => `/result-framework-reporting/entity-details/${this.programmeCode()}`);

  // @akili-spec changes/my-work-board (MWB-T-4, MWB-R-1)
  /** Same phase label the My work board itself defaults to (design.md §6.6) — the current
   *  reporting phase's name. `null` when it has not resolved yet: the band hides the badge. */
  readonly myWorkPhaseLabel = computed<string | null>(() => this.dataControlSE?.reportingCurrentPhase?.phaseName || null);
  /** Read-only view of the shared badge cache for THIS programme + phase. */
  readonly myWorkCount = computed<number | null>(() => {
    const code = this.programmeCode();
    const phase = this.myWorkPhaseLabel();
    if (!code || !phase) return null;
    return this.myWorkCountSE.count(code, phase)();
  });

  /** The design draws a BUTTON here (`onClick={{ tabReporting.go }}`), not a link. */
  goToReporting(): void {
    this.router.navigateByUrl(this.reportingPath());
  }

  readonly showWhereToReportModal = signal(false);

  /** Fail-closed gate for the band emerging CTA (`ERC-R-5`). */
  readonly canReportEmerging = computed(() => {
    const code = this.programmeCode();
    return !!code && !isAvisaInitiative({ official_code: code, initiativeCode: code });
  });

  openWhereToReport(): void {
    this.showWhereToReportModal.set(true);
  }

  /** Hop to dashboard-lab host; persist Smart Back origin before navigate (`ERC-R-4`). */
  openEmergingReport(): void {
    if (!this.canReportEmerging()) return;
    this.smartNav.rememberResultDetailOrigin();
    this.router.navigate(['/result-framework-reporting', 'entity-details', this.programmeCode()], {
      queryParams: { reportEmerging: 'true', returnTab: 'results' }
    });
  }

  get cycleYear(): string | number | null {
    return this.dataControlSE.reportingCurrentPhase?.phaseYear ?? null;
  }

  get cyclePhase(): string {
    return this.dataControlSE.reportingCurrentPhase?.portfolioAcronym ?? '';
  }

  /**
   * Default phase to filter by: the phase selected in Overview (if matching this programme),
   * or the active reporting phase from DataControlService / phaseOptions.
   */
  readonly defaultPhase = computed<string | null>(() => {
    this.dataControlSE?.reportingPhaseVersion?.();
    const code = this.programmeCode();
    const overviewProgram = this.homeSE?.overviewSelectedProgram?.();
    const isOverviewForThisProgram = overviewProgram && code && overviewProgram.toUpperCase() === code.toUpperCase();
    const overviewPhase = isOverviewForThisProgram ? this.homeSE?.overviewSelectedPhase?.() : null;

    const available = this.data.phaseOptions();

    // 1. Overview selection if present for this program
    if (overviewPhase) {
      const match = available.find(p =>
        normalize(p) === normalize(overviewPhase) ||
        (overviewPhase && normalize(p).includes(normalize(overviewPhase))) ||
        (overviewPhase && normalize(overviewPhase).includes(normalize(p)))
      );
      if (match) return match;
      return overviewPhase;
    }

    // 2. Active reporting phase
    const activePhaseName = this.dataControlSE?.reportingCurrentPhase?.phaseName;
    const activePhaseYear = this.dataControlSE?.reportingCurrentPhase?.phaseYear;

    if (available.length > 0) {
      if (activePhaseName) {
        const matchName = available.find(p => normalize(p) === normalize(activePhaseName));
        if (matchName) return matchName;
      }
      if (activePhaseYear) {
        const matchYear = available.find(p =>
          normalize(p) === normalize(activePhaseYear) ||
          normalize(p).includes(String(activePhaseYear)) ||
          normalize(p) === normalize(`Phase ${activePhaseYear}`)
        );
        if (matchYear) return matchYear;
      }
      return available[0];
    }

    return activePhaseName || (activePhaseYear ? `Phase ${activePhaseYear}` : null);
  });

  // @akili-spec changes/results-aow-column-filter (RAC-T-2)
  /**
   * Numeric `versionId` of the phase currently selected in the toolbar — the phase the Area of
   * Work buckets must be pinned to (RAC-T-2, A-1). This screen holds every phase's rows in one
   * flat list and filters client-side, so there is no separate phase→versionId catalog to read;
   * resolved here the same way `defaultPhase()` matches a phase label against the loaded rows.
   * `null` while rows have not loaded yet or the selection matches nothing — `loadScope()`
   * treats that as "skip the request".
   */
  readonly currentPhaseVersionId = computed<number | null>(() => {
    const phase = this.filter.selectedPhases()[0];
    if (!phase) return null;
    const target = normalize(phase);

    const match = this.data.rows().find(row => {
      const pName = normalize(row.phaseName);
      const pYear = normalize(row.phaseYear);
      const pPhaseYear = normalize(`Phase ${row.phaseYear}`);
      const vId = normalize(row.versionId);
      return (
        target === pName ||
        target === pYear ||
        target === vId ||
        target === pPhaseYear ||
        (!!pName && (target.includes(pName) || pName.includes(target)))
      );
    });

    const id = match ? Number(match.versionId) : null;
    return id !== null && Number.isFinite(id) ? id : null;
  });

  constructor() {
    effect(() => {
      const code = this.programmeCode();
      if (code) this.data.load(code);
      else this.data.reset();
    });

    // @akili-spec changes/my-work-board (MWB-T-4, MWB-DD-5) — warms the shared badge cache for
    // this (programme, phase); `ensure()` no-ops once the key is warm or already in flight.
    effect(() => {
      const code = this.programmeCode();
      const phase = this.myWorkPhaseLabel();
      if (code && phase) this.myWorkCountSE.ensure(code, phase);
    });

    // RAC-T-2 — the Area of Work buckets are pinned to one phase (A-1); refetch whenever the
    // programme or the toolbar's selected phase resolves to a different versionId.
    // `loadScope()` self-guards an empty code / unresolved versionId, so no `else` branch here.
    effect(() => {
      const code = this.programmeCode();
      const versionId = this.currentPhaseVersionId();
      this.data.loadScope(code, versionId);
    });

    // @akili-spec changes/results-aow-column-filter (RAC-T-3, R-7) — AoW display names for the
    // Section filter's option labels. Only the PROGRAMME dimension, not the phase: unlike the
    // scope buckets, the unit catalog is not pinned to one version, so this does not belong in
    // the effect above and must not refetch on every phase change.
    effect(() => {
      const code = this.programmeCode();
      if (code) this.data.loadUnits(code);
    });

    // Controlled input + 300ms debounce: the signal stays the single source of truth for both the
    // row list and the chip, but every keystroke does not re-filter 476 rows.
    this.searchInput.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(value => this.filter.searchText.set(value));

    // ── URL → filters (RFD-R-1) ─────────────────────────────────────────────────────────────
    // Runs on init and on every param change (Back/Forward, external navigation while on the
    // tab). Writes each signal ONLY when its value actually differs from the param — that
    // equality guard is one half of what stops this from fighting the mirror effect below
    // (RFD-DD-5). Predicates are pure and case-insensitive (`normalize()` in the filter
    // service), so an unknown value is applied as-is and simply matches nothing.
    //
    // The comparison/write happens inside `untracked`: this effect's only dependency must be
    // `this.queryParams()`. Reading the filter signals OUTSIDE `untracked` would make the
    // effect re-run whenever a dropdown sets one of them (e.g. `onCenterChange`) — at which
    // point the still-unchanged (still-null) URL param would win and stomp the value straight
    // back, reopening the exact hydrate ↔ mirror loop the equality guard exists to close.
    effect(() => {
      const params = this.queryParams();
      const defPhase = this.defaultPhase();
      // @akili-spec bugfix/phase-filter-missing-phases-prod (D-1) — read `loading()` in the
      // TRACKED scope (not only inside `untracked` below) so this effect is guaranteed to
      // re-fire on the `true -> false` load transition even if `defaultPhase()`'s recomputed
      // string happens to equal its pre-load guess (no dependency-value change to key off of).
      const isLoading = this.data.loading();

      untracked(() => {
        const urlPhase = params.get(PROGRAMME_RESULTS_QUERY_PARAM_MAP.phase);
        // REQ-1-S1/REQ-2: on the auto-derived path (no explicit `?phase=` param), do not commit
        // `defPhase` while the initial row load is still in flight — it was computed against an
        // empty `phaseOptions()` and would lock a data-free phase into `selectedPhases`/the URL.
        // Leave `selectedPhases()` at its current value until `loading()` settles. The
        // explicit-URL-param path (REQ-1-S2) stays completely unguarded.
        const phases =
          urlPhase !== null
            ? parseListParam(urlPhase)
            : isLoading
              ? this.filter.selectedPhases()
              : defPhase
                ? [defPhase]
                : [];
        // @akili-spec result-framework-reporting/programme-results-multiselect-filters (PRM-T-2)
        const statuses = parseListParam(params.get(PROGRAMME_RESULTS_QUERY_PARAM_MAP.status));
        // @akili-spec changes/my-work-board (MWB-T-13) — comma-separated lists; a legacy SINGLE
        // value hydrates as a one-element array.
        const categories = parseListParam(params.get(PROGRAMME_RESULTS_QUERY_PARAM_MAP.category));
        const origins = parseListParam(params.get(PROGRAMME_RESULTS_QUERY_PARAM_MAP.origin));
        const centers = parseListParam(params.get(PROGRAMME_RESULTS_QUERY_PARAM_MAP.center));
        const createdBy = parseListParam(params.get(PROGRAMME_RESULTS_QUERY_PARAM_MAP.createdBy));
        // @akili-spec changes/results-aow-column-filter (RAC-T-3) — multi-value, comma list.
        const sections = toSectionValues(params.get(PROGRAMME_RESULTS_QUERY_PARAM_MAP.section));
        // @akili-spec changes/sp-overview-total-drilldown (STD-T-1, S-4.3) — whitelist: unknown values drop.
        const replication = parseListParam(params.get(PROGRAMME_RESULTS_QUERY_PARAM_MAP.replication)).filter(value =>
          (PROGRAMME_RESULTS_REPLICATION_VALUES as readonly string[]).includes(value)
        );

        if (!sameListParam(phases, this.filter.selectedPhases())) this.filter.selectedPhases.set(phases);
        if (!sameListParam(statuses, this.filter.selectedStatuses())) this.filter.selectedStatuses.set(statuses);
        if (!sameListParam(categories, this.filter.selectedCategories())) this.filter.selectedCategories.set(categories);
        if (!sameListParam(origins, this.filter.selectedOrigins())) this.filter.selectedOrigins.set(origins);
        if (!sameListParam(centers, this.filter.selectedCenters())) this.filter.selectedCenters.set(centers);
        if (!sameListParam(createdBy, this.filter.selectedCreatedBy())) this.filter.selectedCreatedBy.set(createdBy);
        if (!sameListParam(sections, this.filter.selectedSections())) this.filter.selectedSections.set(sections);
        if (!sameListParam(replication, this.filter.selectedReplication())) this.filter.selectedReplication.set(replication);
      });
    });

    // ── Filters → URL (RFD-R-2) ─────────────────────────────────────────────────────────────
    // The second half of the anti-loop guard: read the five filter signals (tracked), then
    // diff them against the route's OWN last-known snapshot inside `untracked` so reading the
    // snapshot never becomes a dependency. Hydrating the same value the URL already carries
    // recomputes an identical `next` and skips `navigate` entirely — that is what breaks the
    // hydrate ↔ mirror cycle, not a `pending*` flag (RFD-DD-5).
    effect(() => {
      const phase = joinListParam(this.filter.selectedPhases());
      const status = joinListParam(this.filter.selectedStatuses());
      const category = joinListParam(this.filter.selectedCategories());
      const origin = joinListParam(this.filter.selectedOrigins());
      const center = joinListParam(this.filter.selectedCenters());
      const createdBy = joinListParam(this.filter.selectedCreatedBy());
      // @akili-spec changes/results-aow-column-filter (RAC-T-3) — comma list, `null` (not '')
      // when empty so the param drops from the URL entirely on Clear filters (RAC-R-3).
      const sections = this.filter.selectedSections();
      const replication = joinListParam(this.filter.selectedReplication());

      untracked(() => {
        const current = this.route.snapshot.queryParamMap;
        const next: Record<string, string | null> = {
          [PROGRAMME_RESULTS_QUERY_PARAM_MAP.phase]: phase,
          [PROGRAMME_RESULTS_QUERY_PARAM_MAP.status]: status,
          [PROGRAMME_RESULTS_QUERY_PARAM_MAP.category]: category,
          [PROGRAMME_RESULTS_QUERY_PARAM_MAP.origin]: origin,
          [PROGRAMME_RESULTS_QUERY_PARAM_MAP.center]: center,
          [PROGRAMME_RESULTS_QUERY_PARAM_MAP.createdBy]: createdBy,
          [PROGRAMME_RESULTS_QUERY_PARAM_MAP.section]: sections.length ? sections.join(',') : null,
          [PROGRAMME_RESULTS_QUERY_PARAM_MAP.replication]: replication
        };
        const changed = Object.entries(next).some(([key, value]) => (current.get(key) ?? null) !== (value ?? null));
        if (!changed) return;

        // `merge` preserves other params; `replaceUrl` keeps a filter
        // tweak from becoming a Back-button trap (RFD-DD-4) — same stance as dashboard-lab's
        // mirror effect (`dashboard-lab.component.ts`).
        this.router.navigate([], { relativeTo: this.route, queryParams: next, queryParamsHandling: 'merge', replaceUrl: true });
      });
    });
  }

  // ── Search ──────────────────────────────────────────────────────────────────────────────
  onSearchInput(value: string): void {
    this.searchDraft.set(value);
    this.searchInput.next(value);
  }

  // ── Chips ───────────────────────────────────────────────────────────────────────────────
  clearChip(chip: ProgrammeResultsFilterChip): void {
    if (chip?.dimension === 'search') this.searchDraft.set('');
    if (chip?.dimension === 'phase') {
      this.filter.clearPhases(chip.value);
      this.ensureDefaultPhaseSelection();
      return;
    }
    this.filter.clearChip(chip);
  }

  clearAll(): void {
    this.searchDraft.set('');
    this.filter.clearAll();
    this.ensureDefaultPhaseSelection();
  }

  // @akili-spec result-framework-reporting/programme-results-multiselect-filters (PRM-T-2)
  /** Phase multiselect: empty selection falls back to `[defaultPhase()]`, never all phases. */
  onPhasesChange(values: string[]): void {
    const next = values?.length ? values : [];
    if (!next.length) {
      this.ensureDefaultPhaseSelection();
      return;
    }
    this.filter.selectedPhases.set(next);
  }

  /** Restores the sticky default phase when the phase dimension would otherwise be empty. */
  private ensureDefaultPhaseSelection(): void {
    const def = this.defaultPhase();
    this.filter.selectedPhases.set(def ? [def] : []);
  }

  // ── Status counters ─────────────────────────────────────────────────────────────────────
  isStatusActive(statusName: string): boolean {
    const needle = normalize(statusName);
    return this.filter.selectedStatuses().some(status => normalize(status) === needle);
  }

  /** Clicking a counter applies that status (and clicking the active one clears it). */
  onStatusCountClick(statusName: string): void {
    this.filter.toggleStatus(statusName);
  }

  statusFg(statusId: number | null): string {
    return resultStatusFg(statusId);
  }

  statusBg(statusId: number | null): string {
    return resultStatusBg(statusId);
  }

  // ── Columns picker ──────────────────────────────────────────────────────────────────────
  // NOTE (duplication, deliberate): the same picker exists inline in
  // `results-list.component.ts:47-140` and again in `bilateral-results-list.component.ts`. It is
  // NOT extracted to a shared component, and extracting it here would mean editing two live
  // screens — out of scope. Follow-up: lift all three into
  // `shared/components/pr-columns-picker/` in its own PR.
  isColumnVisible(key: string): boolean {
    return this.columnVisibility()[key] === true;
  }

  toggleColumn(key: string, event?: Event): void {
    event?.stopPropagation();
    const next = { ...this.columnVisibility(), [key]: !this.isColumnVisible(key) };
    this.columnVisibility.set(next);
    try {
      localStorage.setItem(PGR_COLUMN_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Private mode — the toggle still works for this session.
    }
  }

  toggleColumnsPanel(event?: Event): void {
    event?.stopPropagation();
    this.openMenuKey.set(null);
    this.exportMenuOpen.set(false);
    this.columnsOpen.update(open => !open);
  }

  // ── Column resizing (TRC-R-1..4) ────────────────────────────────────────────────────────
  private activeResize: {
    columnKey: string;
    startX: number;
    startWidth: number;
    minPx: number;
  } | null = null;

  private readonly onWindowMouseMove = (event: MouseEvent): void => {
    if (!this.activeResize) return;
    const deltaX = event.clientX - this.activeResize.startX;
    const newWidth = Math.max(this.activeResize.minPx, Math.round(this.activeResize.startWidth + deltaX));
    this.customWidths.update(prev => ({ ...prev, [this.activeResize!.columnKey]: newWidth }));
  };

  /**
   * Dragging `.rc-col-resizer` and releasing the mouse over the `<th>` (not back over the thin
   * resizer strip) makes the browser synthesize a `click` on `<th>` after mouseup — reaching
   * `PrSortableColumnDirective`'s click listener and sorting the column as an unintended side
   * effect of a resize. This guard swallows that one phantom click. `{ once: true }` self-removes
   * on the common case; `onWindowMouseUp`'s `setTimeout(0)` is a fallback for the rare case where
   * no click follows (so a later, unrelated click is never swallowed).
   * Parity fix with `results-list.component.ts` (`bugfix/results-center-title-resize-triggers-sort`).
   */
  private resizeClickGuard: ((event: MouseEvent) => void) | null = null;

  private readonly onWindowMouseUp = (): void => {
    if (!this.activeResize) return;
    this.activeResize = null;
    this.isResizing.set(false);
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    window.removeEventListener('mousemove', this.onWindowMouseMove);
    window.removeEventListener('mouseup', this.onWindowMouseUp);
    writeStoredColumnWidths(this.customWidths());

    if (this.resizeClickGuard) {
      const guard = this.resizeClickGuard;
      this.resizeClickGuard = null;
      setTimeout(() => document.removeEventListener('click', guard, true), 0);
    }
  };

  onResizeStart(event: MouseEvent, column: PgrColumnDef, thElement: HTMLElement): void {
    event.preventDefault();
    event.stopPropagation();
    const startWidth = thElement.getBoundingClientRect().width;
    this.activeResize = {
      columnKey: column.key,
      startX: event.clientX,
      startWidth,
      minPx: column.minPx
    };
    this.isResizing.set(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', this.onWindowMouseMove);
    window.addEventListener('mouseup', this.onWindowMouseUp);

    this.resizeClickGuard = (clickEvent: MouseEvent) => {
      clickEvent.preventDefault();
      clickEvent.stopPropagation();
    };
    document.addEventListener('click', this.resizeClickGuard, { capture: true, once: true });
  }

  onResizeReset(column: PgrColumnDef, event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.customWidths.update(prev => {
      const next = { ...prev };
      delete next[column.key];
      writeStoredColumnWidths(next);
      return next;
    });
  }

  resetAllColumnWidths(): void {
    this.customWidths.set({});
    writeStoredColumnWidths({});
  }

  ngOnDestroy(): void {
    if (this.activeResize) {
      window.removeEventListener('mousemove', this.onWindowMouseMove);
      window.removeEventListener('mouseup', this.onWindowMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }
    if (this.resizeClickGuard) {
      document.removeEventListener('click', this.resizeClickGuard, true);
      this.resizeClickGuard = null;
    }
  }

  // ── Sorting (owned by app-pr-table) ─────────────────────────────────────────────────────
  /** The design renders the direction as a glyph after a literal space, not as an icon slot. */
  sortArrow(table: PrTableComponent, field: string): string {
    if (!field || table?.activeSortField() !== field) return '';
    return table.activeSortOrder() === 1 ? '↑' : '↓';
  }

  /** `aria-sort` is NOT set here: `prSortableColumn` already host-binds it from the same state. */
  sortColor(table: PrTableComponent, field: string): string {
    return field && table?.activeSortField() === field ? 'var(--pr-color-primary-400)' : 'var(--pr-text-secondary)';
  }

  // ── Row menu ────────────────────────────────────────────────────────────────────────────
  rowKey(row: ProgrammeResultRow): string {
    return `${row?.code ?? ''}|${row?.versionId ?? ''}`;
  }

  /**
   * CDK Connected Overlay positions for the row menu: below the ⋯ button, right edges aligned;
   * flips above when the trigger sits near the bottom of the viewport. The panel is an overlay
   * rather than a child of the actions cell because the table wrap is `overflow-x: auto` and an
   * overflow container clips its descendants in BOTH axes — the old absolutely positioned menu was
   * cut at the table's bottom edge and only its first item was visible.
   */
  readonly rowMenuPositions: ConnectedPosition[] = [
    { originX: 'end', overlayX: 'end', originY: 'bottom', overlayY: 'top', offsetY: 4 },
    { originX: 'end', overlayX: 'end', originY: 'top', overlayY: 'bottom', offsetY: -4 }
  ];

  isMenuOpen(row: ProgrammeResultRow): boolean {
    return this.openMenuKey() === this.rowKey(row);
  }

  toggleRowMenu(row: ProgrammeResultRow, event: Event): void {
    event.stopPropagation();
    this.columnsOpen.set(false);
    this.exportMenuOpen.set(false);
    const key = this.rowKey(row);
    this.openMenuKey.update(open => (open === key ? null : key));
  }

  closeRowMenu(): void {
    this.openMenuKey.set(null);
  }

  /**
   * `(detach)` of the row's overlay. Row-scoped ON PURPOSE: opening a second row's menu while one is
   * open detaches the first, and an unconditional `closeRowMenu()` there would clear the key that
   * now belongs to the SECOND row — both menus end up closed and the click looks swallowed.
   */
  onRowMenuDetach(row: ProgrammeResultRow): void {
    if (this.isMenuOpen(row)) this.closeRowMenu();
  }

  // ── Update result (P2-3508) ─────────────────────────────────────────────────────────────
  /**
   * Mounts the phase-replication modal only once someone asks for it.
   *
   * `ChangePhaseModalComponent.ngOnInit` fires `getCurrentPhases()` and
   * `GET_phaseReportingInitiatives()`, so mounting it unconditionally would cost two requests on
   * every visit to a tab where most rows cannot be updated at all. Once mounted it stays: the
   * modal owns its own visibility through `chagePhaseModal`, and tearing it down mid-close would
   * cut its own flag handling.
   */
  readonly changePhaseModalMounted = signal(false);

  /**
   * Whether this row may be carried into the current phase.
   *
   * The rule is NOT re-derived here: it is the same branch `results-list.component.ts:483`
   * (`onPressAction`) runs. A W3/Bilateral row that is not AVISA goes through
   * `canUpdateBilateral` (lead centre + Approved + past phase); everything else, including
   * AVISA, goes through `shouldShowUpdate` (initiative membership + past phase). Forking these
   * would let this screen offer an update the old list refuses, or refuse one it offers.
   *
   * This is UX only. `versionProcessV2` enforces the same rules server-side — a hidden menu
   * item was never authorisation.
   */
  canUpdateResult(row: ProgrammeResultRow): boolean {
    const result = row?.raw as any;
    if (!result) return false;

    const phase = this.dataControlSE.reportingCurrentPhase;
    return this.isW3BilateralForUpdate(row)
      ? this.api.canUpdateBilateral(result, phase)
      : this.api.shouldShowUpdate(result, phase);
  }

  /**
   * Opens the phase-replication modal for this row.
   *
   * `ChangePhaseModalComponent` reads the result off `DataControlService.currentResult` rather
   * than through an input, so the contract is: set it (and `resultsSE.currentResultId`, which
   * the modal's siblings rely on) BEFORE flipping the flag — exactly what
   * `results-list.component.ts:483` does. `chagePhaseModal` keeps its historical misspelling.
   */
  updateResult(row: ProgrammeResultRow): void {
    this.closeRowMenu();

    const result = row?.raw as any;
    if (!result) return;

    this.api.resultsSE.currentResultId = result.id;
    this.dataControlSE.currentResult = result;
    this.changePhaseModalMounted.set(true);
    this.dataControlSE.chagePhaseModal = true;
  }

  // ── Delete result (DEL-T-2, DEL-R-1, DEL-R-4) ──────────────────────────────────────────
  deleteEligibility(row: ProgrammeResultRow): DeleteEligibility {
    return this.deletionSE.getDeleteEligibility(row);
  }

  deleteResult(row: ProgrammeResultRow): void {
    this.closeRowMenu();
    this.deletionSE.deleteWithConfirmation(row, {
      onStart: () => {
        this.data.loading.set(true);
        this.cdr.markForCheck();
      },
      onSuccess: () => {
        this.data.load(this.programmeCode());
        this.cdr.markForCheck();
      },
      onError: () => {
        this.data.loading.set(false);
        this.cdr.markForCheck();
      }
    });
  }

  // ── Row activation ──────────────────────────────────────────────────────────────────────
  private toOpenRouteInput(row: ProgrammeResultRow) {
    return {
      sourceOrOrigin: row?.origin,
      statusId: row?.statusId,
      statusName: row?.statusName,
      leadCenter: row?.center,
      resultCode: row?.code,
      versionId: row?.versionId,
      submitterCode: row?.submitterCode,
      resultId: row?.id,
      programmeCodeFallback: this.programmeCode()
    };
  }

  /** W3 bilateral carry-forward menu rules — broader than review-drawer open routing. */
  isW3BilateralForUpdate(row: ProgrammeResultRow): boolean {
    return isW3BilateralForUpdate(this.toOpenRouteInput(row));
  }

  /** True when the result opens in the bilateral review drawer instead of Result Detail. */
  usesBilateralReviewFlow(row: ProgrammeResultRow): boolean {
    return usesBilateralReviewFlowUtil(this.toOpenRouteInput(row));
  }

  /**
   * Destination for one result. Same branching as `results-list.component.ts getResultRoute()`
   * — Editing/Approved W3 with a lead center opens the center editor; in-review W3 deep-links into `bilateral-review`;
   * everything else opens Result Detail with its `?phase=`.
   */
  // @akili-spec changes/sp-bilateral-review-tab (BRT-T-6, BRT-R-17)
  // @akili-spec bugfix/bilateral-w3-editing-route (BIL-T-2, BIL-R-1)
  resultRoute(row: ProgrammeResultRow): PgrResultRoute {
    const { commands, queryParams } = resolveBilateralResultOpenRoute(this.toOpenRouteInput(row));
    return { commands, queryParams };
  }

  /** Row click and the menu's "Open result" — one behaviour, per the design. */
  openResult(row: ProgrammeResultRow): void {
    this.closeRowMenu();
    const { commands, queryParams } = this.resultRoute(row);

    if (this.usesBilateralReviewFlow(row)) {
      this.bilateralSE.currentResultToReview.set(row);
      this.router.navigate(commands, { queryParams }).then(() => this.bilateralSE.showReviewDrawer.set(true));
      return;
    }

    this.smartNav.rememberResultDetailOrigin();
    this.router.navigate(commands, { queryParams });
  }

  /**
   * Space must scroll nothing when the row is the focused control. Typed as `Event` because the
   * `(keydown.enter)` / `(keydown.space)` pseudo-events are declared as `Event` by the template
   * type-checker.
   */
  onRowKeydown(event: Event, row: ProgrammeResultRow): void {
    event.preventDefault();
    this.openResult(row);
  }

  /**
   * "Download PDF" — the anchor the app already uses in two places
   * (`results-list.component.ts:425 pdfHref()`, `aow-view-results-drawer.component.html:76`).
   */
  pdfHref(row: ProgrammeResultRow): string {
    return `/reports/result-details/${row?.code}?phase=${row?.versionId}`;
  }

  /**
   * "Copy link" — the ABSOLUTE url of the destination `openResult()` navigates to, so what the
   * recipient opens is exactly what the menu's first item opens: Result Detail with its `?phase=`,
   * or the programme's review drawer deep-link for a bilateral still in review.
   *
   * Decided by Yeck on 2026-08-24, closing the product question P2-3396 left open: the sibling
   * "Download PDF" already hands out the report url, so copying that one here would duplicate it
   * and never give anyone the result page itself. Built through the router (not string concat like
   * `pdfHref`) because the review branch carries two query params that must be encoded.
   */
  resultLink(row: ProgrammeResultRow): string {
    const { commands, queryParams } = this.resultRoute(row);
    const path = this.router.serializeUrl(this.router.createUrlTree(commands, { queryParams }));
    return `${window.location.origin}${path}`;
  }

  /**
   * Clipboard + toast, then close the menu. The toast is keyed `globalUserNotification` because
   * that is the ONLY `<app-pr-toast>` host mounted unconditionally by the app shell
   * (`app.component.html:83`) — a host filters by key, so any other key would push a toast this
   * page can never render.
   */
  copyLink(row: ProgrammeResultRow): void {
    this.clipboard.copy(this.resultLink(row));
    this.toastSE.add({ key: 'globalUserNotification', severity: 'success', summary: 'Result link copied' });
    this.closeRowMenu();
  }

  // ── Cells ───────────────────────────────────────────────────────────────────────────────
  /** One place that turns a row + column into text — used by the cells AND by the CSV export. */
  cellText(row: ProgrammeResultRow, key: string): string {
    switch (key) {
      case 'code':
        return row?.code ?? '';
      case 'title':
        return row?.title ?? '';
      // Not a real column (the AoW column is 'aow', below) — the raw bucket key, unused by any
      // catalog entry today. Kept only so a stray caller gets the real value instead of ''.
      case 'section':
        return row?.section ?? '';
      // RAC-R-2 / RAC-AC-8 — Area of Work cell text, also used verbatim by CSV export
      // (`exportCsv()` calls this same switch). Loading has no text (the DOM shows a
      // skeleton instead); error/version-mismatch render the same dash the cell shows.
      case 'aow': {
        const state = row?.sectionState;
        if (state === 'loading') return '';
        if (state === 'error' || state === 'version-mismatch') return '—';
        const label = sectionLabel(row?.section, row?.plannedResult);
        const extra = (row?.aowCodes?.length ?? 0) > 1 ? ` +${(row?.aowCodes?.length ?? 0) - 1}` : '';
        return `${label}${extra}`;
      }
      case 'category':
        return row?.category ?? '';
      case 'status':
        return row?.statusName ?? '';
      case 'phase':
        return formatProgrammeResultPhaseShort(row);
      case 'createdBy':
        return row?.createdBy ?? '';
      case 'created':
        return formatDate(row?.created ?? '');
      case 'origin':
        return row?.origin ?? '';
      case 'center':
        return row?.center ?? '';
      // Blank-tolerant on purpose: the list payload carries no last-updated timestamp yet.
      case 'updated':
        return formatDate(row?.updated ?? '');
      default:
        return '';
    }
  }

  /**
   * `title` for the Area of Work cell (RAC-R-2 `+N`, RAC-R-2.1 error/mismatch explanation).
   * Empty for the loading state (a skeleton has nothing to explain) and for a single-code /
   * fixed-label cell (nothing more to say than the visible text).
   */
  aowTitle(row: ProgrammeResultRow): string {
    if (row?.sectionState === 'error') return 'The Area of Work buckets could not be loaded.';
    if (row?.sectionState === 'version-mismatch') {
      return "This result belongs to a different phase than the Area of Work data currently loaded.";
    }
    if ((row?.aowCodes?.length ?? 0) > 1) return row.aowCodes.join(', ');
    return '';
  }

  // ── Export ──────────────────────────────────────────────────────────────────────────────
  /**
   * Immediate client-side CSV of the filtered rows and the currently visible columns.
   *
   * Same implementation as `bilateral-results-list.component.ts:299 exportCsv()` — reused rather
   * than reinvented. NOT `ExportTablesService`: that service only writes `.xlsx` through exceljs
   * (`exportExcel()` → `saveAsExcelFile()`), so wiring the design's "Export CSV" button to it
   * would hand the user a spreadsheet under a CSV label.
   */
  exportCsv(): void {
    const columns = this.visibleColumns();
    const rows = this.filteredRows();
    if (!rows.length) return;

    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const header = columns.map(column => escape(column.label)).join(',');
    const lines = rows.map(row => columns.map(column => escape(this.cellText(row, column.key))).join(','));
    const csv = [header, ...lines].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${this.programmeCode() || 'program'}-results.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  // ── Export menu + Full metadata (Excel) ─────────────────────────────────────────────────
  // @akili-spec changes/complete-metadata-export/program-full-export (PFE-T-3)
  // PFE-R-1..3, PFE-DD-1/3/4, P-7. Menu behaviour is a copy of the bilateral list's Export menu
  // (`bilateral-results-list.component.ts` `toggleExportMenu` / `onExportMenuKeydown`).

  /** The job is queued and has not answered yet (PFE-S-2.3: no second job on a double click). */
  readonly fullExportBusy = signal(false);

  /** Unique, non-null result ids of the rows on screen — what the job is told to export (PFE-DD-1). */
  private readonly fullExportResultIds = computed(() => {
    const ids = this.filteredRows()
      .map(row => row.id)
      .filter((id): id is number => id != null);
    return Array.from(new Set(ids));
  });

  /**
   * Why Full metadata (Excel) cannot run (PFE-R-3). `null` = no reason to show: either it can run
   * or the rows are still loading (disabled without a reason, like the CSV).
   */
  readonly fullExportDisabledReason = computed<string | null>(() => {
    if (this.data.loading()) return null;
    if (!this.fullExportResultIds().length) return PFE_NO_RESULTS_REASON;
    const rows = this.filteredRows();
    const p25Rows = rows.filter(row => isP25PhaseYear(row.phaseYear)).length;
    if (p25Rows > 0 && p25Rows < rows.length) return PFE_MIXED_PHASES_REASON;
    return null;
  });

  readonly fullExportDisabled = computed(() => this.data.loading() || !!this.fullExportDisabledReason());

  /** Export menu: opens on click/ArrowDown, first enabled item takes focus. */
  toggleExportMenu(event?: Event, forceOpen = false): void {
    event?.stopPropagation();
    this.closeRowMenu();
    this.columnsOpen.set(false);
    this.filterPopoverOpen.set(false);
    const open = forceOpen || !this.exportMenuOpen();
    this.exportMenuOpen.set(open);
    if (open) setTimeout(() => this.exportMenuItems()[0]?.focus());
  }

  /** `returnFocus`: hand focus back to the Export button (Escape, item pick). */
  closeExportMenu(returnFocus = false): void {
    this.exportMenuOpen.set(false);
    if (returnFocus) this.exportMenuButton()?.nativeElement.focus();
  }

  onExportMenuKeydown(event: KeyboardEvent): void {
    const items = this.exportMenuItems();
    const index = items.indexOf(document.activeElement as HTMLElement);
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        items[(index + 1) % items.length]?.focus();
        break;
      case 'ArrowUp':
        event.preventDefault();
        items[index <= 0 ? items.length - 1 : index - 1]?.focus();
        break;
      case 'Home':
        event.preventDefault();
        items[0]?.focus();
        break;
      case 'End':
        event.preventDefault();
        items[items.length - 1]?.focus();
        break;
      case 'Tab':
        this.closeExportMenu();
        break;
    }
  }

  private exportMenuItems(): HTMLElement[] {
    const root = this.exportMenu()?.nativeElement;
    if (!root) return [];
    return Array.from(root.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])'));
  }

  /** CSV item: the unchanged `exportCsv()` (browser-side, no server call), then the menu closes (PFE-S-1.1). */
  exportCsvFromMenu(): void {
    this.closeExportMenu(true);
    this.exportCsv();
  }

  /** Full metadata item: close the menu, then queue the job. */
  exportFullMetadataFromMenu(): void {
    this.closeExportMenu(true);
    this.exportFullMetadata();
  }

  /**
   * Queues the full-metadata job for exactly the rows on screen (PFE-R-2, PFE-DD-1): the page filters
   * on display values and has dimensions the job lacks (AoW, replication, created by), so it sends the
   * result ids of `filteredRows()` and the job restricts to them. The P25 column set rides along only
   * when every row is P25 — the legacy path ignores it (PFE-DD-3).
   */
  exportFullMetadata(): void {
    if (this.fullExportBusy() || this.fullExportDisabled()) return;
    const rows = this.filteredRows();
    const resultIds = this.fullExportResultIds();

    const body: Record<string, unknown> = { resultIds };
    if (rows.every(row => isP25PhaseYear(row.phaseYear))) {
      const resultTypeIds = Array.from(new Set(rows.map(row => row.resultTypeId).filter((id): id is number => id != null)));
      body['selectedColumns'] = defaultP25ExportColumns(resultTypeIds);
    }

    this.fullExportBusy.set(true);
    this.api.resultsSE.POST_reportingFullMetadataExportJob(body).subscribe({
      next: (res: { response?: { jobId?: string } }) => {
        this.fullExportBusy.set(false);
        const jobId = res?.response?.jobId;
        const queued = jobId
          ? `You will receive an email with a download link when the file is ready. Reference: ${jobId}.`
          : 'You will receive an email with a download link when the file is ready.';
        const partial = this.data.isPartial()
          ? ` Only the ${resultIds.length} loaded results were exported, not all ${this.data.totalReported()} reported for this programme.`
          : '';
        this.toastSE.add({ key: PFE_TOAST_KEY, severity: 'success', summary: 'Export queued', detail: `${queued}${partial}` });
      },
      error: err => {
        this.fullExportBusy.set(false);
        const msg = err?.error?.message ?? err?.error?.response?.message ?? err?.message;
        this.toastSE.add({
          key: PFE_TOAST_KEY,
          severity: 'error',
          summary: 'Export could not be queued',
          detail: typeof msg === 'string' ? msg : 'Could not start the export. Please try again or contact support.'
        });
      }
    });
  }

  // ── Dismissal ───────────────────────────────────────────────────────────────────────────
  /** Outside click closes the Columns popover, Filter popover, Export menu and any open row menu. */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event?: MouseEvent): void {
    if (this.columnsOpen()) this.columnsOpen.set(false);
    if (this.exportMenuOpen()) this.exportMenuOpen.set(false);
    if (this.openMenuKey()) this.openMenuKey.set(null);

    const target = event?.target as HTMLElement | null;
    if (typeof target?.closest === 'function') {
      if (
        target.closest('.pr-results-filter-container') ||
        target.closest('.p-multiselect-panel') ||
        target.closest('.p-dropdown-panel')
      ) {
        return;
      }
    }
    if (this.filterPopoverOpen()) {
      this.filterPopoverOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    // PFE-S-1.2: Escape closes the Export menu and hands focus back to its trigger.
    if (this.exportMenuOpen()) this.closeExportMenu(true);
    this.onDocumentClick();
    if (this.filterPopoverOpen()) this.filterPopoverOpen.set(false);
  }
}

// @akili-spec changes/complete-metadata-export/program-full-export (PFE-T-3, PFE-DD-3, P-8, P-8b)
// The job's P25 rule is phase years 2025–2030 (server default `p25PhaseYears`, `reporting-full-metadata-export
// .service.ts:48-58`; P-8b: no environment overrides it). A row with no phase year is not P25.
const PFE_P25_FIRST_YEAR = 2025;
const PFE_P25_LAST_YEAR = 2030;
const PFE_NO_RESULTS_REASON = 'No results to export';
const PFE_MIXED_PHASES_REASON = "Filter by phase: P25 and earlier phases can't be exported together";
/** `globalUserNotification` is the only `<app-pr-toast>` host the shell mounts unconditionally. */
const PFE_TOAST_KEY = 'globalUserNotification';

function isP25PhaseYear(year: number | null | undefined): boolean {
  return year != null && year >= PFE_P25_FIRST_YEAR && year <= PFE_P25_LAST_YEAR;
}

function defaultColumnVisibility(): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  // Design: all four optional columns default OFF.
  for (const column of PGR_COLUMNS) map[column.key] = !column.optional;
  return map;
}

function readStoredColumnVisibility(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(PGR_COLUMN_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}
