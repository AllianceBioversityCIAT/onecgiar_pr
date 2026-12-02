import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  signal,
  untracked,
  ViewChild,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, ParamMap, Params, Router } from '@angular/router';
import { toObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { combineLatest, filter, take, map, distinctUntilChanged, forkJoin, switchMap, firstValueFrom } from 'rxjs';
import { saveAs } from 'file-saver';
import { buildMdsWorkbook } from './mds-export/mds-workbook';
import { MDS_FIELD_CATALOG } from './mds-export/mds-field-catalog';
import { ConnectedPosition, OverlayModule } from '@angular/cdk/overlay';
import { FormsModule } from '@angular/forms';
import { PrFilterMultiselectModule } from '../../../../shared/components/pr-filter-multiselect/pr-filter-multiselect.module';
import { Clipboard } from '@angular/cdk/clipboard';
import { PrToastService } from '../../../../shared/components/pr-toast';
import { ResultDeletionService } from '../../../result-framework-reporting/services/result-deletion.service';
import { BilateralApiService } from '../../../../shared/services/api/bilateral-api.service';
import {
  ReviewHistoryEntry,
  isRejectAction,
  reviewEntryProgramLabel,
  sortReviewHistoryNewestFirst,
} from '../../services/bilateral-review-history.interface';
import { BILATERAL_REJECTION_NOTICE_COPY } from '../../../../internationalization/bilateral-rejection-notice.copy';
import { BilateralContextService } from '../../services/bilateral-context.service';
import { BilateralPageHeaderComponent } from '../../components/bilateral-page-header/bilateral-page-header.component';
import { PrDialogComponent } from '../../../../shared/components/pr-dialog/pr-dialog.component';
import { PhasesService } from '../../../../shared/services/global/phases.service';
import { Phases } from '../../../../shared/interfaces/phasesList.interface';
import { RolesService } from '../../../../shared/services/global/roles.service';
import { ResultsApiService } from '../../../../shared/services/api/results-api.service';
import { ApiService } from '../../../../shared/services/api/api.service';
import { ChangePhaseModalModule } from '../../../../shared/components/change-phase-modal/change-phase-modal.module';
import {
  PrTableComponent,
  PrSortIconComponent,
  PrSortableColumnDirective,
  PrTableHeaderDirective,
  PrTableBodyDirective,
  PrTableEmptyDirective,
  PrTableLoadingDirective,
} from '../../../../shared/components/pr-table';
import { SpTabEmptyStateComponent } from '../../../result-framework-reporting/pages/dashboard-lab/components/sp-tab-empty-state/sp-tab-empty-state.component';
// @akili-spec bilateral/center-overview-tab (COV-T-2, COV-DD-11) — `BilateralCenterResult` moved
// to a shared interface file so both the Results tab and the Overview's pure modules can import
// the row shape without page-to-page coupling; re-exported below for existing imports.
import type { BilateralCenterResult } from '../../services/bilateral-center-result.interface';
// @akili-spec bilateral/center-overview-tab (COV-T-7, COV-R-13, COV-R-14, COV-DD-3) — the shared
// query-param contract and filter predicate. The Results tab is now a reader/writer of this
// contract; `applyResultsTabDefaults` is what protects the byte-identical no-param default (W3 +
// Lead) this list shipped before this spec.
import {
  applyResultsTabDefaults,
  BilateralCategory,
  BilateralGroup,
  BilateralMethod,
  BilateralQueryParams,
  BilateralRole,
  BilateralScope,
  BilateralSource,
  BILATERAL_CATEGORY_QUERY_PARAM,
  BILATERAL_GROUP_QUERY_PARAM,
  BILATERAL_METHOD_QUERY_PARAM,
  BILATERAL_PHASE_QUERY_PARAM,
  BILATERAL_PROGRAM_QUERY_PARAM,
  BILATERAL_PROJECT_QUERY_PARAM,
  BILATERAL_ROLE_QUERY_PARAM,
  BILATERAL_SCOPE_QUERY_PARAM,
  BILATERAL_SEARCH_QUERY_PARAM,
  BILATERAL_CREATED_BY_QUERY_PARAM,
  BILATERAL_SOURCE_QUERY_PARAM,
  BILATERAL_STATUS_QUERY_PARAM,
  BILATERAL_TYPE_QUERY_PARAM,
  parseBilateralQueryParams,
  serializeBilateralQueryParams,
  StatusKey,
} from '../../bilateral-query-params';
import { filterCenterResults } from '../../bilateral-result-filter';
import { groupCenterResults, isReplicatedRow } from '../../bilateral-result-grouping';
import { PrTooltipDirectiveModule } from '../../../../shared/directives/pr-tooltip-directive.module';
import { filterOutAvisaInitiatives } from '../../../../shared/utils/avisa-initiative.util';
import { resolveBilateralResultOpenRoute } from '../../../../shared/routing/bilateral-result-open-route.util';

export type { BilateralCenterResult };

/** `COV-R-14` — the Results tab excludes `phase` (shell context) AND `multi` (Reporting-only) from
 *  the "does the URL carry any contract param" test, so a plain `?phase=` tab-link click or a
 *  stray `?multi=1` left over from a Reporting deep link still gets the W3 + Lead default. */
const RESULTS_TAB_IGNORE_KEYS = ['phase', 'multi'] as const;

/** `COV-R-14` — the contract keys the Results tab reads AND writes (everything except
 *  `multi`, which is Reporting-only, and `?result=`, which is untouched notification focus). */
const RESULTS_TAB_MANAGED_QUERY_PARAMS = [
  BILATERAL_PHASE_QUERY_PARAM,
  BILATERAL_STATUS_QUERY_PARAM,
  BILATERAL_PROJECT_QUERY_PARAM,
  BILATERAL_PROGRAM_QUERY_PARAM,
  BILATERAL_TYPE_QUERY_PARAM,
  BILATERAL_ROLE_QUERY_PARAM,
  BILATERAL_SOURCE_QUERY_PARAM,
  BILATERAL_METHOD_QUERY_PARAM,
  BILATERAL_SEARCH_QUERY_PARAM,
  BILATERAL_CREATED_BY_QUERY_PARAM,
  BILATERAL_SCOPE_QUERY_PARAM,
  // @akili-spec bilateral/replicated-innovations-2026-pa/center-overview-no-project-line (CNP-T-4, CNP-R-2 B)
  BILATERAL_GROUP_QUERY_PARAM,
  // @akili-spec bilateral/center-overview-pa-contribution (CPA-T-7, CPA-R-4)
  BILATERAL_CATEGORY_QUERY_PARAM,
] as const;

/** `status_id` key → display label for the new **Status** chip group (`COV-R-14`). */
type BilateralFilterChipDimension = 'phase' | 'source' | 'role' | 'status' | 'project' | 'program' | 'createdBy' | 'type' | 'search' | 'scope' | 'group' | 'category';

interface BilateralFilterChip {
  dimension: BilateralFilterChipDimension;
  value: string;
  label: string;
}

const STATUS_KEY_LABELS: Record<StatusKey, string> = {
  editing: 'Editing',
  qa: 'In QA',
  submitted: 'Submitted',
  discontinued: 'Discontinued',
  pending: 'Pending review',
  approved: 'Approved',
  rejected: 'Rejected',
};

/** Column catalog for the "Columns" picker — mirrors the Results Center pattern (RC_COLUMNS). */
export interface BilateralColumnDef {
  key: string;
  title: string;
  attr: string;
  width: string;
  /** Minimum width (px) when the user resizes a column. */
  minPx: number;
  /** Default visibility when no localStorage preference exists. */
  defaultOn: boolean;
  /**
   * `bilateral/results-list-source-column-split` (rework) — overrides `attr` as the SORT field
   * only. `source`/`fundingSource` deliberately share `attr: 'source'` for skeleton-width parity
   * and the `rc-td--source`/`rc-th--source` CSS class (`BSC-DD-2`), but sorting on that shared
   * `attr` made `PrSortableColumnDirective`/`pr-sort-icon` treat both `<th>`s as the SAME sort
   * field — clicking either one showed BOTH as active. `sortKey` gives a column its own sort
   * identity without touching `attr`; when absent, sorting falls back to `attr` so every other
   * column is unaffected. Set on `source` only, to `is_ai_generated` — the real field
   * `isAiResult()` reads, so sorting `Origin` groups AI-originated rows together.
   */
  sortKey?: string;
}

// Versioned so older preferences cannot leave a newly required column hidden.
// v4 — Created by column added to the centre dashboard list.
// v5 — Source column split into Origin (result-origin only) + Funding source (W3/W1-W2 badge);
//       without the bump, users with a stored v4 preference would never see the new column.
const BILATERAL_COLUMN_STORAGE_KEY = 'pr.bilateralResults.visibleColumns.v5';
export const BILATERAL_COLUMN_WIDTHS_STORAGE_KEY = 'pr.bilateralResults.columnWidths.v1';

/** Full column set (order = picker + table order). Kept to the fields BilateralCenterResult actually has. */
export const BILATERAL_COLUMNS: readonly BilateralColumnDef[] = [
  { key: 'code', title: 'Code', attr: 'result_code', width: '100px', minPx: 80, defaultOn: true },
  { key: 'source', title: 'Origin', attr: 'source', width: '100px', minPx: 80, defaultOn: true, sortKey: 'is_ai_generated' },
  { key: 'fundingSource', title: 'Funding source', attr: 'source', width: '110px', minPx: 80, defaultOn: true },
  { key: 'title', title: 'Title', attr: 'title', width: '280px', minPx: 160, defaultOn: true },
  // P2-3152 AC6 — Project name and Description are required on the centre dashboard.
  { key: 'project', title: 'Project name', attr: 'project_name', width: '200px', minPx: 120, defaultOn: true },
  { key: 'description', title: 'Description', attr: 'description', width: '260px', minPx: 140, defaultOn: true },
  { key: 'type', title: 'Result type', attr: 'result_type', width: '180px', minPx: 120, defaultOn: true },
  { key: 'role', title: 'Role', attr: 'is_leading_result', width: '120px', minPx: 100, defaultOn: true },
  { key: 'status', title: 'Status', attr: 'status_id', width: '156px', minPx: 100, defaultOn: true },
  { key: 'createdBy', title: 'Created by', attr: 'created_by_name', width: '160px', minPx: 120, defaultOn: true },
  { key: 'created', title: 'Created', attr: 'created_date', width: '110px', minPx: 90, defaultOn: true },
];

export function readStoredBilateralColumnWidths(): Record<string, number> {
  try {
    const raw = localStorage.getItem(BILATERAL_COLUMN_WIDTHS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function writeStoredBilateralColumnWidths(widths: Record<string, number>): void {
  try {
    localStorage.setItem(BILATERAL_COLUMN_WIDTHS_STORAGE_KEY, JSON.stringify(widths));
  } catch {
    // private mode — widths still work for the session
  }
}

function readStoredColumnVisibility(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(BILATERAL_COLUMN_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function defaultColumnVisibility(): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const col of BILATERAL_COLUMNS) map[col.key] = col.defaultOn;
  return map;
}

/**
 * `COV-R-2` C / `COV-R-5` A — `GET /api/versioning` delivers `Phases.id` as a **string** (`'34'`)
 * although `Phases` types it `number`. `ctx.selectedVersionId` is numeric by contract (it carries
 * the parsed `?phase=`), so a strict `p.id === versionId` never matched a real phase and the shared
 * phase silently degraded to Open. Normalize wherever a phase id is compared or handed on.
 */
function phaseVersionId(phase: Phases): number {
  return Number(phase.id);
}

function parsePhaseIdsFromUrl(raw: string | null): number[] {
  if (!raw) return [];
  const ids = raw
    .split(',')
    .map(token => {
      const n = Number(token.trim());
      return Number.isFinite(n) && n > 0 ? n : null;
    })
    .filter((n): n is number => n !== null);
  return [...new Set(ids)];
}

/**
 * `PMF-R-1` — the row may carry `project_id` as a number OR a numeric string (the APIs deliver ids
 * as strings, the same trap `phaseVersionId` normalizes); anything null, non-numeric or not a
 * positive integer is not a project option and is ignored.
 */
function normalizeProjectId(raw: number | string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** `PMF-R-1` — one selectable Project option, built from the center's own catalog for a phase year. */
interface ProjectFilterOption {
  value: number;
  label: string;
}

/** `BSF-R-1`/`BSF-R-10` — one selectable Science Program option, built from the portfolio-wide
 *  CLARISA initiatives catalog (`DD-1`). */
interface ProgramFilterOption {
  value: string;
  label: string;
}

/**
 * `PMF-R-1` (pivot) — the catalog's option label: trimmed `shortName` and `fullName` joined with
 * a space, the table column's `A-AG10156 Accelerating Impacts…` format; an entry with no usable
 * name falls back to `Project <id>`.
 */
function catalogProjectLabel(project: { shortName?: unknown; fullName?: unknown }, id: number): string {
  const shortName = typeof project.shortName === 'string' ? project.shortName.trim() : '';
  const fullName = typeof project.fullName === 'string' ? project.fullName.trim() : '';
  return `${shortName} ${fullName}`.trim() || `Project ${id}`;
}

@Component({
  selector: 'app-bilateral-results-list',
  standalone: true,
  imports: [
    DatePipe,
    OverlayModule,
    FormsModule,
    PrFilterMultiselectModule,
    BilateralPageHeaderComponent,
    PrDialogComponent,
    PrTableComponent,
    PrSortIconComponent,
    PrSortableColumnDirective,
    PrTableHeaderDirective,
    PrTableBodyDirective,
    PrTableEmptyDirective,
    PrTableLoadingDirective,
    ChangePhaseModalModule,
    PrTooltipDirectiveModule,
    SpTabEmptyStateComponent,
  ],
  templateUrl: './bilateral-results-list.component.html',
  styleUrl: './bilateral-results-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'pr-viewport-page',
  },
})
export class BilateralResultsListComponent implements OnInit, OnDestroy {
  private readonly bilateralApiService = inject(BilateralApiService);
  private readonly phasesService = inject(PhasesService);
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly rolesService = inject(RolesService);
  private readonly resultsApiService = inject(ResultsApiService);
  readonly api = inject(ApiService);
  readonly ctx = inject(BilateralContextService);
  private readonly clipboard = inject(Clipboard);
  private readonly toastSE = inject(PrToastService);
  private readonly deletionSE = inject(ResultDeletionService);

  readonly phases = signal<Phases[]>([]);
  /** Reporting phases included in the current Results view — at least one must stay selected. */
  readonly selectedPhaseIds = signal<number[]>([]);
  readonly results = signal<BilateralCenterResult[]>([]);
  readonly loading = signal(false);
  readonly initializing = signal(true);
  readonly error = signal(false);
  readonly searchQuery = signal('');

  // Filter chips
  readonly showW3 = signal(true);
  readonly showW1W2 = signal(false);
  readonly showLead = signal(true);
  readonly showContributing = signal(false);

  // @akili-spec bilateral/center-overview-tab (COV-T-7, COV-R-14) — additional contract-driven
  // filters with no chip pair of their own; hydrated from the URL, filtered through the shared
  // `filterCenterResults` predicate, and round-tripped back to the URL like every other chip.
  readonly statusFilter = signal<StatusKey[]>([]);
  readonly projectFilter = signal<number[]>([]);
  readonly programFilter = signal<string[]>([]);
  readonly typeFilter = signal<number[]>([]);
  readonly methodFilter = signal<BilateralMethod | null>(null);
  readonly createdByFilter = signal<string[]>([]);

  /** Default phase selection — the Open reporting phase, else the first loaded phase. */
  readonly defaultPhaseIds = computed(() => {
    const phases = this.phases();
    if (!phases.length) return [];
    const open = phases.find(p => p.status) ?? phases[0];
    return open ? [phaseVersionId(open)] : [];
  });

  readonly selectedPhases = computed(() => {
    const ids = new Set(this.selectedPhaseIds());
    return this.phases().filter(phase => ids.has(phaseVersionId(phase)));
  });

  /**
   * `PMF-R-1` (pivot) — the reporting years of the selected phases: the phase scope the center
   * project catalog is fetched for. A year outside the selection can never produce an option.
   */
  readonly selectedPhaseYears = computed(() => {
    const years = new Set<number>();
    for (const phase of this.selectedPhases()) {
      const year = Number(phase.phase_year);
      if (Number.isSafeInteger(year) && year > 0) years.add(year);
    }
    return [...years].sort((a, b) => a - b);
  });

  // ── Project catalog (`PMF-R-1` pivot / `PMF-DD-1`) ─────────────────────────────────
  /** Page-lifetime catalog cache keyed by phase year — one entry per year that loaded. */
  private readonly projectCatalogByYear = signal<ReadonlyMap<number, ProjectFilterOption[]>>(new Map());
  /** Years already requested this page lifetime, succeeded OR failed — a failed year is never
   *  retried, so a failing catalog cannot loop requests (`PMF-NFR-1`). */
  private readonly projectCatalogYearsRequested = new Set<number>();
  /** The center the cached years belong to — switching centers resets the cache so two
   *  centers' catalogs can never mix into one option list (foreign-center exclusion). */
  private projectCatalogCenter: string | null = null;

  // ── Science Program catalog (`BSF-R-1`/`BSF-R-10`/`DD-1`) ──────────────────────────
  /** Page-lifetime catalog cache keyed by portfolio acronym — Science Programs don't vary by
   *  phase year the way center projects do. */
  private readonly programCatalogByPortfolio = signal<ReadonlyMap<string, ProgramFilterOption[]>>(new Map());
  /** Portfolio acronyms already requested this page lifetime, succeeded OR failed — a failed
   *  portfolio is never retried (`PMF-NFR-1` pattern). */
  private readonly programCatalogPortfoliosRequested = new Set<string>();

  /**
   * `COV-DD-2`: the primary phase shared by the other center tabs lives on `BilateralContextService`
   * (`null` = Open). On this tab it tracks the preferred id among `selectedPhaseIds` (Open when
   * selected, otherwise the first selected id).
   */
  readonly selectedPhase = computed<Phases | null>(() => {
    const versionId = this.ctx.selectedVersionId();
    if (versionId !== null) {
      const match = this.phases().find(p => phaseVersionId(p) === versionId);
      if (match) return match;
    }
    return this.selectedPhases()[0] ?? null;
  });

  // Export menu (CME-T-4): List (CSV) + MDS (Excel)
  /** Hard cap shared with the server (`resultIds` 1..5000). */
  static readonly MDS_EXPORT_MAX = 5000;
  readonly exportMenuOpen = signal(false);
  readonly mdsExporting = signal(false);
  @ViewChild('exportMenuButton') private exportMenuButton?: ElementRef<HTMLButtonElement>;
  @ViewChild('exportMenu') private exportMenu?: ElementRef<HTMLElement>;

  // Row menu
  readonly openMenuKey = signal<string | null>(null);

  readonly rowMenuPositions: ConnectedPosition[] = [
    { originX: 'end', overlayX: 'end', originY: 'bottom', overlayY: 'top', offsetY: 4 },
    { originX: 'end', overlayX: 'end', originY: 'top', overlayY: 'bottom', offsetY: -4 },
  ];

  /**
   * P2-3157 AC3 — result code deep-linked from an approval/rejection notification (`?result=`).
   * The matching row is highlighted and scrolled into view.
   */
  readonly focusedResultCode = signal<string | null>(null);

  /** P2-3157 AC4 — rejection justification dialog. */
  readonly justificationVisible = signal(false);
  readonly justificationLoading = signal(false);
  readonly justificationError = signal(false);
  readonly justificationResultCode = signal<string>('');
  readonly justificationEntries = signal<ReviewHistoryEntry[]>([]);

  /** Full catalog for the Columns picker. */
  readonly allColumns = BILATERAL_COLUMNS;

  /** Visibility map keyed by BILATERAL_COLUMNS.key — persisted. */
  readonly columnVisibility = signal<Record<string, boolean>>({
    ...defaultColumnVisibility(),
    ...readStoredColumnVisibility(),
  });

  /** User-resized column widths (px), keyed by BILATERAL_COLUMNS.key — persisted. */
  readonly customWidths = signal<Record<string, number>>(readStoredBilateralColumnWidths());
  readonly isResizing = signal(false);

  readonly columnsOpen = signal(false);
  readonly filterPopoverOpen = signal(false);

  /** Table columns currently visible (order preserved, filtered). */
  readonly visibleColumns = computed(() => {
    const vis = this.columnVisibility();
    return BILATERAL_COLUMNS.filter(c => vis[c.key] !== false);
  });

  /** True when the user can manage (edit/delete) W3 bilateral results for this center. */
  readonly canManageW3 = computed(() => {
    if (this.rolesService.isAdmin) return true;
    const centerId = this.ctx.centerId();
    const acronym = this.ctx.centerAcronym();
    return this.rolesService.getMyCenters().some(
      (c: any) =>
        (centerId && c.center_id === centerId) ||
        (acronym && c.center_acronym === acronym),
    );
  });

  @ViewChild('table') table?: PrTableComponent;

  /**
   * `COV-R-13`/`COV-DD-3` — the chip pair (`showW3`/`showW1W2`, `showLead`/`showContributing`)
   * stays the immediate local state (behaviour-preserving), but is re-expressed as `role`/`source`
   * so the actual filtering runs through the ONE predicate every center tab shares
   * (`filterCenterResults`). Both chips on (or, for role, neither toggle applicable) → `null`
   * ("both" — matches the contract's own null semantics); exactly one on → that literal value.
   */
  private readonly currentContractParams = computed<BilateralQueryParams>(() => {
    const showW3 = this.showW3();
    const showW1W2 = this.showW1W2();
    const showLead = this.showLead();
    const showContributing = this.showContributing();

    let source: BilateralSource | null = null;
    if (showW3 && !showW1W2) source = 'w3';
    else if (showW1W2 && !showW3) source = 'w1w2';

    let role: BilateralRole | null = null;
    if (showLead && !showContributing) role = 'lead';
    else if (showContributing && !showLead) role = 'contributing';

    return {
      phase: this.ctx.selectedVersionId(),
      status: this.statusFilter(),
      project: this.projectFilter(),
      program: this.programFilter(),
      type: this.typeFilter(),
      role,
      source,
      method: this.methodFilter(),
      search: this.searchQuery(),
      createdBy: this.createdByFilter(),
      multi: false,
      scope: this.scope(),
      group: this.group(),
      category: this.category(),
    };
  });

  /**
   * `CWS-R-7` — `'bilateral'` when the URL carries `scope=bilateral` (an Overview deep link): the
   * server then returns the Overview row set per phase. Hydrated from the URL only; removing the
   * chip clears it, so it is never sticky (`CWS-R-7` B).
   */
  readonly scope = signal<BilateralScope | null>(null);

  // @akili-spec bilateral/replicated-innovations-2026-pa/center-overview-no-project-line (CNP-T-4, CNP-R-2, CNP-DD-2)
  /**
   * `'updated-no-project'` when the URL carries `group=updated-no-project` (the Overview's
   * updated-no-project line). Applied client-side by `filterCenterResults`; NOT part of the fetch
   * pipeline. Hydrated from the URL only, so removing the chip clears it and it is never sticky.
   */
  readonly group = signal<BilateralGroup | null>(null);

  // @akili-spec bilateral/center-overview-pa-contribution (CPA-T-7, CPA-R-4, CPA-AC-4)
  /**
   * `'w3' | 'w1w2-tagging'` when the URL carries `category=` (the Overview's Science Program
   * contribution deep link). Applied client-side by `filterCenterResults` on the raw
   * `overview_category`, so the row set must be the `scope=bilateral` one (that is where
   * `w1w2_tagging` rows exist) — see `fetchScope`. Hydrated from the URL only: never sticky.
   *
   * Default-suppression (stated + tested): `category` is a contract key, so a Results-tab URL that
   * carries it counts as "has a contract param" and `applyResultsTabDefaults` does NOT layer the
   * W3 + Lead default on top. That is intended: tagging rows are W1/W2 with a null lead, so the
   * default would drop them and the count would stop matching the Overview bar.
   */
  readonly category = signal<BilateralCategory | null>(null);

  /**
   * The scope sent to the server. `category` forces the `bilateral` row set (same path as the CWS
   * `scope` key); without `scope` AND without `category` it stays `null`, so the request is
   * byte-identical to the unscoped one. The visible `scope` chip still follows `scope()` only.
   */
  private readonly fetchScope = computed<BilateralScope | null>(() => this.scope() ?? (this.category() ? 'bilateral' : null));

  /** Distinct creator display names from loaded rows — powers the Created by multiselect. */
  readonly createdByOptions = computed(() => {
    const names = new Set<string>();
    for (const row of this.results()) {
      const name = row.created_by_name?.trim();
      if (name) names.add(name);
    }
    return [...names]
      .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
      .map(value => ({ value, label: value }));
  });

  /** Keeps URL-selected creators tickable even when no loaded row currently carries them. */
  readonly createdBySelectOptions = computed(() => {
    const options = this.createdByOptions();
    const selected = this.createdByFilter();
    const missing = selected.filter(value => !options.some(option => option.value === value));
    return missing.length
      ? [...options, ...missing.map(value => ({ value, label: value }))]
      : options;
  });

  /**
   * `CRK-DD-5` — distinct `(result_type_id, result_type)` pairs of the loaded rows, sorted by label.
   * Rows without a usable `result_type_id` are not options (nothing to filter on).
   */
  readonly categoryOptions = computed(() => {
    const byId = new Map<number, string>();
    for (const row of this.results()) {
      const id = Number(row.result_type_id);
      if (!Number.isSafeInteger(id) || id <= 0 || byId.has(id)) continue;
      byId.set(id, row.result_type?.trim() || `Type ${id}`);
    }
    return [...byId.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
  });

  /** `CRK-R-3` — keeps URL-selected category ids tickable (label `Type <id>`) when no loaded row carries them. */
  readonly categorySelectOptions = computed(() => {
    const options = this.categoryOptions();
    const missing = this.typeFilter().filter(id => !options.some(option => option.value === id));
    return missing.length ? [...options, ...missing.map(id => ({ value: id, label: `Type ${id}` }))] : options;
  });

  /** `PMF-R-1`/`PMF-DD-1` (pivot) — the union of the center's OWN catalog projects for the
   *  selected phase years, deduplicated by project id across phases — never the loaded rows:
   *  rows where the centre only contributes display other Centers' projects, and catalog
   *  projects with zero loaded rows would never become options at all. Labels come from the
   *  catalog (`shortName fullName`, `Project <id>` fallback) and sort case-insensitively. */
  readonly projectOptions = computed(() => {
    const byId = new Map<number, ProjectFilterOption>();
    const cache = this.projectCatalogByYear();
    for (const year of this.selectedPhaseYears()) {
      for (const option of cache.get(year) ?? []) {
        if (!byId.has(option.value)) byId.set(option.value, option);
      }
    }
    return [...byId.values()].sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
  });

  /** `PMF-R-2`/`PMF-DD-3` — appends URL-selected ids the catalog union does not carry, so a
   *  deep-linked project stays ticked, labelled `Project <id>`, and removable instead of
   *  silently discarded. */
  readonly projectSelectOptions = computed(() => {
    const options = this.projectOptions();
    const known = new Set(options.map(option => option.value));
    const missing = this.projectFilter()
      .filter(id => !known.has(id))
      .map(id => ({ value: id, label: `Project ${id}` }));
    return missing.length ? [...options, ...missing] : options;
  });

  /** `BSF-R-1`/`BSF-R-10` — the portfolio-wide Science Program catalog for the current portfolio,
   *  sorted case-insensitively by label — mirrors `projectOptions`. */
  readonly programOptions = computed(() => {
    const acronym = this.selectedPhase()?.obj_portfolio?.acronym;
    const cache = this.programCatalogByPortfolio();
    const options = acronym ? cache.get(acronym) ?? [] : [];
    return [...options].sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
  });

  /** `BSF-R-1` (mirrors `PMF-R-2`/`PMF-DD-3`) — appends URL-selected codes the catalog union does
   *  not carry, labelled with the bare code, so a deep link stays ticked and removable. */
  readonly programSelectOptions = computed(() => {
    const options = this.programOptions();
    const known = new Set(options.map(option => option.value));
    const missing = this.programFilter()
      .filter(code => !known.has(code))
      .map(code => ({ value: code, label: code }));
    return missing.length ? [...options, ...missing] : options;
  });

  readonly filteredResults = computed(() => filterCenterResults(this.results(), this.currentContractParams()));

  /**
   * `CRK-DD-3` — the table's rows: the filtered rows grouped by `result_code` AFTER the filters ran,
   * so a phase filter leaves single-version groups. `filteredResults` stays flat (export, shared
   * predicate and the table-reset effect depend on flat rows).
   */
  readonly groupedResults = computed(() => groupCenterResults(this.filteredResults()));

  /** Why MDS (Excel) is disabled; `null` when it can run. Counts the flat rows the export sends, not groups. */
  readonly mdsDisabledReason = computed<string | null>(() => {
    const count = this.filteredResults().length;
    if (count === 0) return 'There are no results to export';
    if (count > BilateralResultsListComponent.MDS_EXPORT_MAX) {
      return 'Too many results to export (maximum 5,000). Narrow the filters';
    }
    return null;
  });

  /** "Showing N of M" counts result groups, not versions (`CRK-R-1`). */
  readonly totalCount = computed(() => this.groupedResults().length);
  readonly totalLoaded = computed(() => new Set(this.results().map(row => String(row.result_code))).size);

  readonly hasRows = computed(() => this.filteredResults().length > 0);
  readonly isFilteredEmpty = computed(
    () => !this.initializing() && !this.loading() && !this.error() && this.results().length > 0 && !this.filteredResults().length
  );
  readonly isNothingYet = computed(
    () => !this.initializing() && !this.loading() && !this.error() && this.results().length === 0
  );
  readonly isFirstLoad = computed(() => this.initializing() || (this.loading() && !this.hasRows()));

  /** `COV-R-14` — one removable chip per active status key, only when `status` is present. */
  readonly statusChips = computed(() =>
    this.statusFilter().map(key => ({ key, label: STATUS_KEY_LABELS[key] ?? key })),
  );

  /** `COV-R-14` — a chip per active project id, label from a loaded row's `project_name`, else
   *  `Project <id>`, only when `project` is present. */
  readonly projectChips = computed(() => {
    const rows = this.results();
    return this.projectFilter().map(id => {
      const match = rows.find(r => r.project_id != null && Number(r.project_id) === id);
      return { id, label: match?.project_name || `Project ${id}` };
    });
  });

  /** `BSF-R-3` — a chip per active Science Program code, label from `programSelectOptions()`,
   *  else the bare code — mirrors `projectChips`. */
  readonly programChips = computed(() => {
    const options = this.programSelectOptions();
    return this.programFilter().map(code => {
      const match = options.find(option => option.value === code);
      return { code, label: match?.label ?? code };
    });
  });

  readonly hasNonDefaultPhaseFilter = computed(() => {
    const selected = [...this.selectedPhaseIds()].sort((a, b) => a - b);
    const defaults = [...this.defaultPhaseIds()].sort((a, b) => a - b);
    return selected.join(',') !== defaults.join(',');
  });

  /** One labelled chip per active filter value — Programme Results toolbar parity (`Phase: …`). */
  readonly activeChips = computed<BilateralFilterChip[]>(() => {
    const chips: BilateralFilterChip[] = [];
    const showW3 = this.showW3();
    const showW1W2 = this.showW1W2();
    const showLead = this.showLead();
    const showContributing = this.showContributing();

    for (const phase of this.selectedPhases()) {
      chips.push({
        dimension: 'phase',
        value: String(phaseVersionId(phase)),
        label: `Phase: ${this.phaseFilterLabel(phase)}`,
      });
    }

    if (showW3 && showW1W2) {
      chips.push(
        { dimension: 'source', value: 'w3', label: 'Source: W3 Bilateral' },
        { dimension: 'source', value: 'w1w2', label: 'Source: W1/W2' },
      );
    } else if (showW1W2 && !showW3) {
      chips.push({ dimension: 'source', value: 'w1w2', label: 'Source: W1/W2' });
    }

    if (showLead && showContributing) {
      chips.push(
        { dimension: 'role', value: 'lead', label: `Center role: Lead · ${this.ctx.centerAcronym()}` },
        { dimension: 'role', value: 'contributing', label: 'Center role: Contributing' },
      );
    } else if (showContributing && !showLead) {
      chips.push({ dimension: 'role', value: 'contributing', label: 'Center role: Contributing' });
    }

    for (const chip of this.statusChips()) {
      chips.push({ dimension: 'status', value: chip.key, label: `Status: ${chip.label}` });
    }

    for (const chip of this.projectChips()) {
      chips.push({ dimension: 'project', value: String(chip.id), label: `Project: ${chip.label}` });
    }

    for (const chip of this.programChips()) {
      chips.push({ dimension: 'program', value: chip.code, label: `Science Program: ${chip.label}` });
    }

    for (const name of this.createdByFilter()) {
      if (name) chips.push({ dimension: 'createdBy', value: name, label: `Created by: ${name}` });
    }

    const categoryOptions = this.categorySelectOptions();
    for (const id of this.typeFilter()) {
      const label = categoryOptions.find(option => option.value === id)?.label ?? `Type ${id}`;
      chips.push({ dimension: 'type', value: String(id), label: `Category: ${label}` });
    }

    const search = this.searchQuery().trim();
    if (search) chips.push({ dimension: 'search', value: search, label: `Search: ${search}` });

    // `CWS-R-7` A — the Overview row-set scope is a removable chip like any other filter.
    if (this.scope()) chips.push({ dimension: 'scope', value: 'bilateral', label: 'Scope: Bilateral reporting (Overview)' });

    // @akili-spec bilateral/replicated-innovations-2026-pa/center-overview-no-project-line (CNP-T-4, CNP-R-2 A)
    if (this.group()) chips.push({ dimension: 'group', value: 'updated-no-project', label: 'Updated innovations with no project' });

    // @akili-spec bilateral/center-overview-pa-contribution (CPA-T-7, CPA-R-4)
    const category = this.category();
    if (category) {
      chips.push({ dimension: 'category', value: category, label: category === 'w3' ? 'Category: W3 bilateral' : 'Category: W1/W2 tagging' });
    }

    return chips;
  });

  readonly hasActiveFilters = computed(() => this.activeChips().length > 0);

  /** True when the Filter button should use the active (primary-tinted) styling. */
  readonly filterButtonActive = computed(() => this.hasActiveFilters());

  /** Badge count on the Filter button — one per active chip. */
  readonly activeFilterBadgeCount = computed(() => this.activeChips().length);

  /** Clear filters is hidden while only the default phase chip(s) remain. */
  readonly hasClearableFilters = computed(
    () => this.activeChips().some(chip => chip.dimension !== 'phase') || this.hasNonDefaultPhaseFilter(),
  );

  constructor() {
    // Use centerId when resolved; fall back to centerAcronym so admin users browsing
    // centers that aren't in their roles can still trigger the load.
    const centerIdentifier$ = combineLatest([
      toObservable(this.ctx.centerId),
      toObservable(this.ctx.centerAcronym),
    ]).pipe(
      map(([id, acronym]) => id ?? (acronym || null)),
      filter((v): v is string => !!v),
      distinctUntilChanged(),
    );

    combineLatest([
      centerIdentifier$,
      toObservable(this.selectedPhaseIds).pipe(
        filter(ids => ids.length > 0),
        distinctUntilChanged((a, b) => a.length === b.length && a.every((id, index) => id === b[index])),
      ),
      toObservable(this.fetchScope).pipe(distinctUntilChanged()),
    ])
      .pipe(
        takeUntilDestroyed(),
        switchMap(([centerId, phaseIds, scope]) => {
          // `CWS-R-7` B — without the key the request is byte-identical to the pre-scope one.
          const fetchPhase = (id: number) =>
            scope
              ? this.bilateralApiService.GET_bilateralCenterResults(centerId, id, { scope })
              : this.bilateralApiService.GET_bilateralCenterResults(centerId, id);
          this.loading.set(true);
          this.error.set(false);

          if (phaseIds.length === 1) {
            return fetchPhase(phaseIds[0]).pipe(map(({ response }) => response ?? []));
          }

          return forkJoin(
            phaseIds.map(id => fetchPhase(id)),
          ).pipe(map(responses => responses.flatMap(({ response }) => response ?? [])));
        }),
      )
      .subscribe({
        next: rows => {
          this.results.set(rows);
          this.loading.set(false);
        },
        error: () => {
          this.error.set(true);
          this.loading.set(false);
        },
      });

    // @akili-spec changes/project-multiselect-filter (PMF-T-1 wave 2, PMF-DD-1 pivot) — the
    // Project multiselect's options come from the CENTER'S OWN catalog: one request per
    // selected phase year per page lifetime, and only for years not already requested. A
    // failed year is recorded and never retried; the union of the loaded years feeds
    // `projectOptions` and degrades to the other years (or empty) on failure — no
    // project-specific loading or error surface, and the results pipeline above is never
    // touched by any of it.
    combineLatest([
      centerIdentifier$,
      toObservable(this.selectedPhaseYears).pipe(
        filter(years => years.length > 0),
        distinctUntilChanged((a, b) => a.join(',') === b.join(',')),
      ),
    ])
      .pipe(takeUntilDestroyed())
      .subscribe(([centerId, years]) => this.loadProjectCatalog(centerId, years));

    // `BSF-R-1`/`BSF-R-10`/`DD-1` — the Science Program multiselect's options come from the
    // portfolio-wide CLARISA initiatives catalog: one request per portfolio acronym per page
    // lifetime, never retried on failure, never blocking the rest of the popover.
    toObservable(this.selectedPhase)
      .pipe(
        map(phase => phase?.obj_portfolio?.acronym ?? null),
        filter((acronym): acronym is string => !!acronym),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe(acronym => this.loadProgramCatalog(acronym));

    // Reset the table to its default sort + page 0 whenever the filtered set changes
    // (filter chips, search, new data) — mirrors the Results Center pattern.
    effect(() => {
      this.filteredResults();
      untracked(() => this.table?.reset());
    });
  }

  ngOnInit(): void {
    // P2-3157 AC3: `?result=<code>` arrives from an approval/rejection notification.
    const focused = this.activatedRoute.snapshot.queryParamMap.get('result');
    if (focused) this.focusedResultCode.set(focused);

    // @akili-spec bilateral/center-overview-tab (COV-T-7, COV-R-14) — parse the shared contract on
    // init AND on every `queryParamMap` change (deep link, back/forward, header tab click). The
    // Observable emits its current value immediately upon subscription, so one subscription covers
    // both cases.
    this.activatedRoute.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(map => this.applyUrlParams(map));

    const p25Only = (phases: Phases[]) => phases.filter(p => p.obj_portfolio?.acronym === 'P25');

    const reportingPhases = p25Only(this.phasesService.phases.reporting);

    if (reportingPhases.length) {
      this.phases.set(reportingPhases);
      this.ensureDefaultPhaseSelection();
      this.initializing.set(false);
    } else {
      this.phasesService.getPhasesObservable()
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe(loaded => {
          this.phases.set(p25Only(loaded));
          this.ensureDefaultPhaseSelection();
          this.initializing.set(false);
        });
    }
  }

  phaseChipLabel(phase: Phases): string {
    const year = phase.phase_year ?? phase.phase_name;
    const portfolio = phase.obj_portfolio?.acronym;
    const base = portfolio ? `${year} · ${portfolio}` : String(year ?? '');
    return phase.status ? `${base} · Open` : base;
  }

  /**
   * `CRK-DD-3` — label of the phase a version belongs to, shown on the code line when a result has
   * more than one version. Falls back to the raw phase id when the phase is not in the loaded catalog.
   */
  versionPhaseLabel(result: BilateralCenterResult): string {
    const id = Number(result?.version_id);
    const phase = this.phases().find(p => phaseVersionId(p) === id);
    return phase ? this.phaseFilterLabel(phase) : `Phase ${result?.version_id ?? ''}`.trim();
  }

  /**
   * `CRK-T-4a` — compact phase label for the code line: the phase year ("2026"). The full
   * `phaseFilterLabel` ("Reporting 2026 - P25") truncated in the narrow Code column and made the
   * stacked lines indistinguishable. Falls back to the full label when the year is unknown.
   */
  versionPhaseShortLabel(result: BilateralCenterResult): string {
    const id = Number(result?.version_id);
    const phase = this.phases().find(p => phaseVersionId(p) === id);
    const year = phase?.phase_year;
    return year ? String(year) : this.versionPhaseLabel(result);
  }

  /** `CRK-DD-4` — `is_replicated` is a raw tinyint that may arrive as a string or boolean. */
  isReplicated(result: BilateralCenterResult): boolean {
    return isReplicatedRow(result);
  }

  /** Toolbar chip label — matches Programme Results (`Reporting 2026 - P25`). */
  phaseFilterLabel(phase: Phases): string {
    const name = phase.phase_name ?? (phase.phase_year ? `Reporting ${phase.phase_year}` : 'Phase');
    const acronym = phase.obj_portfolio?.acronym;
    return acronym ? `${name} - ${acronym}` : name;
  }

  isPhaseSelected(phase: Phases): boolean {
    return this.selectedPhaseIds().includes(phaseVersionId(phase));
  }

  private ensureDefaultPhaseSelection(): void {
    if (this.selectedPhaseIds().length) return;

    const phases = this.phases();
    if (!phases.length) return;

    const fromCtx = this.ctx.selectedVersionId();
    if (fromCtx !== null && phases.some(phase => phaseVersionId(phase) === fromCtx)) {
      this.selectedPhaseIds.set([fromCtx]);
      return;
    }

    const defaults = this.defaultPhaseIds();
    if (defaults.length) {
      this.selectedPhaseIds.set(defaults);
      this.syncPrimaryPhase();
    }
  }

  private syncPrimaryPhase(): void {
    const ids = this.selectedPhaseIds();
    if (!ids.length) {
      this.ctx.selectedVersionId.set(null);
      return;
    }

    const open = this.phases().find(phase => phase.status);
    const openId = open ? phaseVersionId(open) : null;
    const primary = openId !== null && ids.includes(openId) ? openId : ids[0];
    this.ctx.selectedVersionId.set(primary);
  }

  /**
   * `COV-R-14`/`COV-DD-3` — hydrates the chips, search and the new status/project/program/type/
   * method filters from the URL, applying the Results tab's own no-param default (W3 + Lead) via
   * `applyResultsTabDefaults`. `phase` wins over the shared signal when present and differs
   * (`COV-DD-2`'s "secondary flows": the signal is then updated to the URL value). Invalid tokens
   * are rewritten out of the URL once, using only the still-valid values for the affected keys —
   * never touching an unrelated key or injecting a default the user never asked for.
   */
  private applyUrlParams(map: ParamMap): void {
    const parsedRaw = parseBilateralQueryParams(map);
    const { params, stripped } = applyResultsTabDefaults(parsedRaw, RESULTS_TAB_IGNORE_KEYS);

    if (params.source === null) {
      this.showW3.set(true);
      this.showW1W2.set(true);
    } else {
      this.showW3.set(params.source === 'w3');
      this.showW1W2.set(params.source === 'w1w2');
    }

    if (params.role === null) {
      this.showLead.set(true);
      this.showContributing.set(true);
    } else {
      this.showLead.set(params.role === 'lead');
      this.showContributing.set(params.role === 'contributing');
    }

    // `COV-R-13` BUT ("the destination's own chips and search remain usable"): the search box drives
    // the URL AND is hydrated from it, so a naive `set` makes the field unusable for anything but a
    // single word. `onSearch` writes every keystroke, the emission re-enters this method, and
    // `parseBilateralQueryParams` TRIMS `search` — typing `foo ` would come back as `foo`, the
    // `[value]="searchQuery()"` binding would reset the input, and the next key would yield `foob`,
    // putting the token search (`tokens.every`) permanently out of reach for a two-word query.
    // A URL value that differs from the typed one ONLY by trimming is this component's own echo and
    // is ignored; any genuinely different value still wins — a deep link, a back/forward step, and
    // the empty string left behind by `clearSearch` (`'' !== 'foo'`) all still hydrate normally.
    if (params.search !== this.searchQuery().trim()) this.searchQuery.set(params.search);
    this.statusFilter.set(params.status);
    this.projectFilter.set(params.project);
    this.programFilter.set(params.program);
    this.typeFilter.set(params.type);
    this.methodFilter.set(params.method);
    this.createdByFilter.set(params.createdBy);
    this.scope.set(params.scope);
    this.group.set(params.group);
    this.category.set(params.category);

    const urlPhaseIds = parsePhaseIdsFromUrl(map.get(BILATERAL_PHASE_QUERY_PARAM));
    if (urlPhaseIds.length) {
      this.selectedPhaseIds.set(urlPhaseIds);
      this.syncPrimaryPhase();
    } else if (params.phase !== null) {
      this.selectedPhaseIds.set([params.phase]);
      this.ctx.selectedVersionId.set(params.phase);
    } else {
      this.ensureDefaultPhaseSelection();
    }

    if (stripped.length) {
      const validSerialized = serializeBilateralQueryParams(parsedRaw.params);
      const affectedKeys = new Set(stripped.map(entry => entry.split('=')[0]));
      const next: Params = {};
      for (const key of affectedKeys) {
        next[key] = key in validSerialized ? validSerialized[key] : null;
      }
      this.router.navigate([], {
        relativeTo: this.activatedRoute,
        queryParams: next,
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
  }

  /**
   * `COV-R-14`/`COV-DD-3` (amendment) — writes the chip/phase/search/status/project state back to
   * the URL (`replaceUrl`, `merge`), called only from a user action (never during hydration, so a
   * plain `/results` load writes nothing). Uses `explicitDefaults: true` so an explicit "both"
   * selection (all four chips on) survives a reload as `role=all&source=all` instead of silently
   * falling back to the W3 + Lead default on the next parse — `serializeBilateralQueryParams`
   * otherwise omits a `null` role/source entirely, and an empty URL re-triggers
   * `applyResultsTabDefaults`. Every managed key not present in the serialized params is explicitly
   * nulled so `merge` clears it from an existing URL rather than leaving it stale; `?result=`
   * (notification focus) is never in the managed set, so it is untouched.
   */
  private syncUrlParams(): void {
    const serialized = serializeBilateralQueryParams(this.currentContractParams(), { explicitDefaults: true });
    const phaseIds = this.selectedPhaseIds();
    if (phaseIds.length) serialized[BILATERAL_PHASE_QUERY_PARAM] = phaseIds.join(',');
    else delete serialized[BILATERAL_PHASE_QUERY_PARAM];

    const current = this.activatedRoute.snapshot.queryParamMap;
    const next: Params = {};
    let changed = false;
    for (const key of RESULTS_TAB_MANAGED_QUERY_PARAMS) {
      const value = key in serialized ? serialized[key] : null;
      next[key] = value;
      if ((current.get(key) ?? null) !== (value ?? null)) changed = true;
    }
    if (!changed) return;

    this.router.navigate([], {
      relativeTo: this.activatedRoute,
      queryParams: next,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /** `COV-R-14` — removes one status from the Status chip group and writes the URL. */
  removeStatusFilter(key: StatusKey): void {
    this.statusFilter.update(keys => keys.filter(k => k !== key));
    this.syncUrlParams();
  }

  /** `COV-R-14` — removes one project id from the Project chip and writes the URL. */
  removeProjectFilter(id: number): void {
    this.projectFilter.update(ids => ids.filter(existing => existing !== id));
    this.syncUrlParams();
  }

  /** Removes one creator from the Created by multiselect and writes the URL. */
  removeCreatedByFilter(name: string): void {
    this.createdByFilter.update(values => values.filter(existing => existing !== name));
    this.syncUrlParams();
  }

  onCreatedByFilterChange(values: string[]): void {
    this.createdByFilter.set(values ?? []);
    this.syncUrlParams();
  }

  /** `CRK-R-3` — removes one category id from the chip and writes the URL. */
  removeTypeFilter(id: number): void {
    this.typeFilter.update(ids => ids.filter(existing => existing !== id));
    this.syncUrlParams();
  }

  /** `CRK-R-3` — Indicator category multiselect: unique positive ids into the existing `type` signal,
   *  predicate, chips and URL synchronization (same path as `onCreatedByFilterChange`). */
  onTypeFilterChange(values: number[]): void {
    const ids = [...new Set((values ?? []).map(Number).filter(id => Number.isSafeInteger(id) && id > 0))];
    this.typeFilter.set(ids);
    this.syncUrlParams();
  }

  /** `PMF-R-1` — the multiselect's emitted array normalized to unique positive ids, then routed
   *  through the existing project signal, predicate, chips and URL synchronization (`PMF-DD-2`:
   *  no second state path, no HTTP call). Invalid emitted ids are ignored. */
  onProjectFilterChange(values: number[]): void {
    const ids = [...new Set((values ?? []).map(normalizeProjectId).filter((id): id is number => id !== null))];
    this.projectFilter.set(ids);
    this.syncUrlParams();
  }

  /** `BSF-R-3` — removes one Science Program code from the chip and writes the URL — mirrors
   *  `removeProjectFilter`. */
  removeProgramFilter(code: string): void {
    this.programFilter.update(codes => codes.filter(existing => existing !== code));
    this.syncUrlParams();
  }

  /** `BSF-R-1`/`BSF-R-2` — the multiselect's emitted array normalized to unique trimmed codes,
   *  then routed through the existing program signal, predicate, chips and URL synchronization —
   *  mirrors `onProjectFilterChange`. */
  onProgramFilterChange(values: string[]): void {
    const codes = [...new Set((values ?? []).map(value => (typeof value === 'string' ? value.trim() : '')).filter(code => !!code))];
    this.programFilter.set(codes);
    this.syncUrlParams();
  }

  /**
   * `PMF-R-1` (pivot) — requests the center catalog for every selected phase year not already
   *  requested this page lifetime (`PMF-NFR-1`: at most one request per year, so repeated
   *  popover opens, selections or phase toggles cannot refetch a loaded year, and a failing
   *  year cannot loop). Options are derived per year, cached, and unioned by the
   *  `projectOptions` computed; loading and failure stay implicit — the control simply shows
   *  what the cache holds, never a project-specific loading or error state.
   */
  private loadProjectCatalog(centerId: string, years: number[]): void {
    if (this.projectCatalogCenter !== centerId) {
      this.projectCatalogByYear.set(new Map());
      this.projectCatalogYearsRequested.clear();
      this.projectCatalogCenter = centerId;
    }

    for (const year of years) {
      if (this.projectCatalogYearsRequested.has(year)) continue;
      this.projectCatalogYearsRequested.add(year);

      this.bilateralApiService.GET_bilateralProjects(centerId, year).subscribe({
        next: ({ response }) => {
          const projects: unknown[] = response?.projects ?? [];
          const options: ProjectFilterOption[] = [];
          const seen = new Set<number>();
          for (const project of projects) {
            const id = normalizeProjectId((project as { id?: number | string })?.id);
            if (id === null || seen.has(id)) continue;
            seen.add(id);
            options.push({ value: id, label: catalogProjectLabel(project as { shortName?: unknown; fullName?: unknown }, id) });
          }
          this.projectCatalogByYear.update(cache => new Map(cache).set(year, options));
        },
        error: () => {
          // Recorded above, never retried: the year stays absent from the cache and the
          // union degrades to what the other selected years provide (or empty).
        },
      });
    }
  }

  /**
   * `BSF-R-1`/`BSF-R-10`/`DD-1` — requests the portfolio-wide CLARISA initiatives catalog once
   * per portfolio acronym not already requested this page lifetime (mirrors `loadProjectCatalog`'s
   * `PMF-NFR-1` pattern: a failing portfolio is never retried). AVISA/SGP-02 is filtered out via the
   * shared `filterOutAvisaInitiatives` util; options are cached and unioned by the `programOptions`
   * computed. Loading and failure stay implicit — the control simply shows what the cache holds,
   * never a program-specific loading or error state, and never blocks the rest of the popover.
   */
  private loadProgramCatalog(portfolioAcronym: string): void {
    if (this.programCatalogPortfoliosRequested.has(portfolioAcronym)) return;
    this.programCatalogPortfoliosRequested.add(portfolioAcronym);

    this.resultsApiService.GET_AllInitiatives(portfolioAcronym).subscribe({
      next: ({ response }) => {
        const initiatives = filterOutAvisaInitiatives<{ official_code?: string; short_name?: string; name?: string; id?: number }>(response ?? []);
        const options: ProgramFilterOption[] = [];
        const seen = new Set<string>();
        for (const initiative of initiatives) {
          const code = typeof initiative?.official_code === 'string' ? initiative.official_code.trim() : '';
          if (!code || seen.has(code)) continue;
          seen.add(code);
          const name = (typeof initiative?.short_name === 'string' ? initiative.short_name : typeof initiative?.name === 'string' ? initiative.name : '').trim();
          const label = name ? `${code} - ${name}` : code;
          options.push({ value: code, label });
        }
        this.programCatalogByPortfolio.update(cache => new Map(cache).set(portfolioAcronym, options));
      },
      error: () => {
        // Recorded above, never retried: the portfolio stays absent from the cache and
        // `programOptions` degrades to an empty list for it.
      },
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event?: MouseEvent): void {
    if (this.openMenuKey()) this.openMenuKey.set(null);
    if (this.exportMenuOpen()) this.exportMenuOpen.set(false);
    if (this.columnsOpen()) this.columnsOpen.set(false);

    const target = event?.target as HTMLElement | null;
    if (target?.closest?.('.brl-filter-container')) return;
    if (this.filterPopoverOpen()) this.filterPopoverOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.exportMenuOpen()) this.closeExportMenu(true);
    if (this.openMenuKey()) this.openMenuKey.set(null);
    if (this.filterPopoverOpen()) this.filterPopoverOpen.set(false);
  }

  toggleFilterPopover(event: Event): void {
    event.stopPropagation();
    this.closeRowMenu();
    this.columnsOpen.set(false);
    this.filterPopoverOpen.update(open => !open);
  }

  closeFilterPopover(): void {
    this.filterPopoverOpen.set(false);
  }

  clearAllFilters(): void {
    this.selectedPhaseIds.set(this.defaultPhaseIds());
    this.syncPrimaryPhase();
    this.showW3.set(true);
    this.showW1W2.set(false);
    this.showLead.set(true);
    this.showContributing.set(false);
    this.statusFilter.set([]);
    this.projectFilter.set([]);
    this.programFilter.set([]);
    this.typeFilter.set([]);
    this.methodFilter.set(null);
    this.createdByFilter.set([]);
    this.searchQuery.set('');
    this.scope.set(null);
    this.group.set(null);
    this.category.set(null);
    this.syncUrlParams();
  }

  clearChip(chip: BilateralFilterChip): void {
    switch (chip.dimension) {
      case 'phase': {
        const id = Number(chip.value);
        const next = this.selectedPhaseIds().filter(existing => existing !== id);
        this.selectedPhaseIds.set(next.length ? next : this.defaultPhaseIds());
        this.syncPrimaryPhase();
        break;
      }
      case 'source':
        if (chip.value === 'w3') this.toggleW3();
        else if (chip.value === 'w1w2') this.toggleW1W2();
        return;
      case 'role':
        if (chip.value === 'lead') this.toggleLead();
        else if (chip.value === 'contributing') this.toggleContributing();
        return;
      case 'status':
        this.removeStatusFilter(chip.value as StatusKey);
        return;
      case 'project':
        this.removeProjectFilter(Number(chip.value));
        return;
      case 'program':
        this.removeProgramFilter(chip.value);
        return;
      case 'createdBy':
        this.removeCreatedByFilter(chip.value);
        return;
      case 'type':
        this.removeTypeFilter(Number(chip.value));
        return;
      case 'search':
        this.clearSearch();
        return;
      case 'scope':
        this.scope.set(null);
        break;
      case 'group':
        this.group.set(null);
        break;
      case 'category':
        this.category.set(null);
        break;
    }
    this.syncUrlParams();
  }

  isColumnVisible(key: string): boolean {
    return this.columnVisibility()[key] !== false;
  }

  toggleColumn(key: string, event?: Event): void {
    event?.stopPropagation();
    // Keep at least one column visible so the table never collapses to empty.
    const next = { ...this.columnVisibility() };
    const turningOff = next[key] !== false;
    if (turningOff) {
      const remaining = BILATERAL_COLUMNS.filter(c => c.key !== key && next[c.key] !== false).length;
      if (remaining === 0) return;
    }
    next[key] = !turningOff;
    this.columnVisibility.set(next);
    try {
      localStorage.setItem(BILATERAL_COLUMN_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // private mode — visibility still works for the session
    }
  }

  toggleColumnsPanel(event?: Event): void {
    event?.stopPropagation();
    this.closeRowMenu();
    this.exportMenuOpen.set(false);
    this.filterPopoverOpen.set(false);
    this.columnsOpen.update(v => !v);
  }

  /** Resolved width for a column — custom resize wins over the catalog default. */
  columnWidth(column: BilateralColumnDef): string {
    const custom = this.customWidths()[column.key];
    return custom ? `${custom}px` : column.width;
  }

  /** Resolved SORT field for a column — `sortKey` wins over `attr` when present (rework of
   *  `bilateral/results-list-source-column-split`, see `BilateralColumnDef.sortKey`). */
  sortField(column: BilateralColumnDef): string {
    return column.sortKey ?? column.attr;
  }

  // ── Column resizing (Programme Results parity) ───────────────────────────────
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
   * resizer strip) makes the browser synthesize a `click` on `<th>` after mouseup — reaching both
   * `PrSortableColumnDirective`'s click listener and `(click)="validateOrder(...)"` and sorting the
   * column as an unintended side effect of a resize. This guard swallows that one phantom click.
   * `{ once: true }` self-removes on the common case; `onWindowMouseUp`'s `setTimeout(0)` is a
   * fallback for the rare case where no click follows (so a later, unrelated click is never swallowed).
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
    writeStoredBilateralColumnWidths(this.customWidths());

    if (this.resizeClickGuard) {
      const guard = this.resizeClickGuard;
      this.resizeClickGuard = null;
      setTimeout(() => document.removeEventListener('click', guard, true), 0);
    }
  };

  onResizeStart(event: MouseEvent, column: BilateralColumnDef, thElement: HTMLElement): void {
    event.preventDefault();
    event.stopPropagation();
    this.activeResize = {
      columnKey: column.key,
      startX: event.clientX,
      startWidth: thElement.getBoundingClientRect().width,
      minPx: column.minPx,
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

  onResizeReset(column: BilateralColumnDef, event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.customWidths.update(prev => {
      const next = { ...prev };
      delete next[column.key];
      writeStoredBilateralColumnWidths(next);
      return next;
    });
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
    if (returnFocus) this.exportMenuButton?.nativeElement.focus();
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
    const root = this.exportMenu?.nativeElement;
    if (!root) return [];
    return Array.from(root.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])'));
  }

  /** CSV item: the unchanged `exportCsv()`, then the menu closes. */
  exportCsvFromMenu(): void {
    this.closeExportMenu(true);
    this.exportCsv();
  }

  /**
   * CME-T-4 — MDS workbook for exactly the rows the list shows (flat `filteredResults()`), across every
   * selected phase, built client-side from the server rows (CME-R-2, CME-R-7).
   */
  async exportMds(): Promise<void> {
    this.closeExportMenu(true);
    if (this.mdsExporting() || this.mdsDisabledReason()) return;

    // The API delivers row ids as strings; the server DTO wants integers. NaN cannot be a real id.
    const resultIds = [...new Set(this.filteredResults().map(r => Number(r.id)))].filter(id => !Number.isNaN(id));
    const scope = this.fetchScope();
    this.mdsExporting.set(true);
    try {
      const res = await firstValueFrom(
        this.bilateralApiService.POST_bilateralCenterMdsExport({
          centerId: (this.ctx.centerId() ?? this.ctx.centerAcronym()) as string,
          versionIds: [...this.selectedPhaseIds()].map(Number),
          ...(scope ? { scope } : {}),
          resultIds,
        }),
      );
      const payload = res?.response;
      const workbook = await buildMdsWorkbook(payload?.rows ?? [], MDS_FIELD_CATALOG);
      const buffer = await workbook.xlsx.writeBuffer();
      saveAs(
        new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        this.mdsFileName(),
      );
      const excluded = Number(payload?.excludedCount ?? 0);
      if (excluded > 0) {
        this.toastSE.add({
          key: 'globalUserNotification',
          severity: 'info',
          summary: `${excluded} ${excluded === 1 ? 'result' : 'results'} changed since the list loaded and ${excluded === 1 ? 'was' : 'were'} left out`,
        });
      }
    } catch {
      this.toastSE.add({
        key: 'globalUserNotification',
        severity: 'error',
        summary: 'The MDS export could not be generated. Please try again',
      });
    } finally {
      this.mdsExporting.set(false);
    }
  }

  /** `bilateral-mds-<CENTER>-<PHASE|multi-phase>-<YYYY-MM-DD>.xlsx` — plain phase name (P-17), not the list's concatenated one. */
  private mdsFileName(): string {
    const phases = this.selectedPhases();
    const phase = phases.length === 1 ? phases[0] : null;
    const phaseLabel =
      phases.length === 1
        ? (phase?.phase_name ?? (phase?.phase_year ? `Reporting ${phase.phase_year}` : 'phase'))
        : 'multi-phase';
    const safe = (v: string) => v.trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'x';
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    return `bilateral-mds-${safe(this.ctx.centerAcronym() || 'center')}-${safe(phaseLabel)}-${date}.xlsx`;
  }

  /** Immediate client-side CSV of the currently filtered rows and visible columns. */
  exportCsv(): void {
    const cols = this.visibleColumns();
    const rows = this.filteredResults();
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    const header = cols.map(c => escape(c.title)).join(',');
    // 'source' and 'fundingSource' share attr: 'source' (BSC-DD-2) — disambiguate by key so the
    // CSV doesn't duplicate the funding text into the Origin column.
    const lines = rows.map(r =>
      cols.map(c => escape(this.cellText(r, c.key === 'fundingSource' ? 'fundingSource' : c.attr))).join(','),
    );
    const csv = [header, ...lines].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bilateral-results-${this.ctx.centerAcronym() || 'center'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  private cellText(result: BilateralCenterResult, attr: string): string {
    switch (attr) {
      case 'source':
        return this.isAiResult(result) ? 'AI Result' : 'Manual';
      case 'fundingSource':
        return result.source === 'API' ? 'W3 Bilateral' : 'W1/W2';
      case 'result_code':
        return result.result_code;
      case 'title':
        return result.title;
      case 'project_name':
        return result.project_name ?? '';
      case 'description':
        return result.description ?? '';
      case 'result_type':
        return result.result_type;
      case 'is_leading_result':
        return result.is_leading_result === 1 ? 'Lead' : 'Contributing';
      case 'status_id':
        return result.status_name;
      case 'created_date':
        return result.created_date;
      case 'created_by_name':
        return result.created_by_name ?? '';
      default:
        return '';
    }
  }

  /** Toggles a reporting phase in the Results filter — at least one phase must remain selected. */
  togglePhase(phase: Phases): void {
    const id = phaseVersionId(phase);
    const current = this.selectedPhaseIds();

    if (current.includes(id)) {
      if (current.length === 1) return;
      this.selectedPhaseIds.set(current.filter(existing => existing !== id));
    } else {
      this.selectedPhaseIds.set([...current, id].sort((a, b) => a - b));
    }

    this.syncPrimaryPhase();
    this.syncUrlParams();
  }

  toggleW3(): void {
    if (this.showW3() && !this.showW1W2()) return;
    this.showW3.update(v => !v);
    this.syncUrlParams();
  }

  toggleW1W2(): void {
    if (this.showW1W2() && !this.showW3()) return;
    this.showW1W2.update(v => !v);
    this.syncUrlParams();
  }

  toggleLead(): void {
    if (this.showLead() && !this.showContributing()) return;
    this.showLead.update(v => !v);
    this.syncUrlParams();
  }

  toggleContributing(): void {
    if (this.showContributing() && !this.showLead()) return;
    this.showContributing.update(v => !v);
    this.syncUrlParams();
  }

  /** Any W3 result the current user can open and edit. */
  canEditResult(result: BilateralCenterResult): boolean {
    return result.source === 'API' && this.canManageW3();
  }

  /** W3 results that can be deleted.
   * Admins may delete regardless of status; center users only while in Editing. */
  canDeleteResult(result: BilateralCenterResult): boolean {
    if (!this.canManageW3() || result.source !== 'API') return false;
    return this.rolesService.isAdmin || result.status_id === 1;
  }

  isAiResult(result: BilateralCenterResult): boolean {
    return result.is_ai_generated === true ||
      result.is_ai_generated === 1 ||
      result.creation_method?.toUpperCase() === 'AI';
  }

  // ── Row menu ────────────────────────────────────────────────────────────
  rowKey(result: BilateralCenterResult): string {
    return `${result?.result_code ?? ''}|${result?.version_id ?? ''}`;
  }

  isMenuOpen(result: BilateralCenterResult): boolean {
    return this.openMenuKey() === this.rowKey(result);
  }

  toggleRowMenu(result: BilateralCenterResult, event: Event): void {
    event.stopPropagation();
    this.columnsOpen.set(false);
    this.filterPopoverOpen.set(false);
    const key = this.rowKey(result);
    this.openMenuKey.update(open => (open === key ? null : key));
  }

  closeRowMenu(): void {
    this.openMenuKey.set(null);
  }

  onRowMenuDetach(result: BilateralCenterResult): void {
    if (this.isMenuOpen(result)) this.closeRowMenu();
  }

  openResultFromMenu(result: BilateralCenterResult): void {
    this.closeRowMenu();
    this.openResult(result);
  }

  editResult(result: BilateralCenterResult, event?: Event): void {
    event?.stopPropagation();
    this.closeRowMenu();
    this.openResult(result);
  }

  pdfHref(result: BilateralCenterResult): string {
    return `/reports/result-details/${result?.result_code}?phase=${result?.version_id}`;
  }

  resultLink(result: BilateralCenterResult): string {
    const { commands, queryParams } = this.resultRoute(result);
    const path = this.router.serializeUrl(this.router.createUrlTree(commands, { queryParams }));
    return `${window.location.origin}${path}`;
  }

  copyLink(result: BilateralCenterResult): void {
    this.clipboard.copy(this.resultLink(result));
    this.toastSE.add({
      key: 'globalUserNotification',
      severity: 'success',
      summary: 'Result link copied',
    });
    this.closeRowMenu();
  }

  deleteResult(result: BilateralCenterResult): void {
    this.closeRowMenu();
    this.deletionSE.deleteWithConfirmation(result, {
      onSuccess: () => {
        this.results.update(list => list.filter(r => r.id !== result.id));
      },
    });
  }

  /**
   * P2-3229 offered "Update result" for an approved bilateral result of a previous phase — but only
   * from the Results Center row menu. From this list, the centre's own, there was no way to carry a
   * 2025 result into the open phase (Nicoleta Trifa via Ángel Jarrín, 2026-09-03: "not sure where I
   * should go to proceed with the update"). Same rule as the Results Center (`ApiService.
   * canUpdateBilateral`): past phase, Approved, user of the lead centre or admin. The row carries no
   * `lead_center`/`phase_year`, so both are derived here: this list IS the centre's, and the phase
   * year comes from the phase the row belongs to.
   */
  canUpdateResult(result: BilateralCenterResult): boolean {
    if (result.source !== 'API') return false;
    return this.api.canUpdateBilateral(this.asCurrentResult(result), this.api.dataControlSE.reportingCurrentPhase);
  }

  updateResult(result: BilateralCenterResult, event?: Event): void {
    event?.stopPropagation();
    this.closeRowMenu();
    this.api.dataControlSE.currentResult = this.asCurrentResult(result);
    this.api.dataControlSE.chagePhaseModal = true;
  }

  /** The shape `ApiService.canUpdateBilateral` and `app-change-phase-modal` read from `currentResult`. */
  private asCurrentResult(result: BilateralCenterResult): any {
    const phase = this.phases().find(item => item.id === result.version_id);
    return {
      ...result,
      source_name: 'W3/Bilaterals',
      lead_center: this.ctx.centerAcronym(),
      phase_year: phase?.phase_year ?? null,
      // P2-3653. The modal's "From phase" reads `phase_name`, which this row does not carry — it
      // rendered blank from this list and populated from the Results Center, breaking the "same
      // interaction pattern" AC1 asks for. Formatted as the Results Center list formats it
      // (`CONCAT(v.phase_name, ' - ', cp.acronym)` in result.repository.ts) so the two modals read
      // identically; the acronym is dropped rather than faked when the phase carries no portfolio.
      phase_name: this.phaseNameWithPortfolio(phase),
    };
  }

  /** "Reporting 2025 - P25", or just the phase name when the phase has no portfolio acronym. */
  private phaseNameWithPortfolio(phase: Phases | undefined): string | null {
    if (!phase?.phase_name) return null;
    const acronym = phase.obj_portfolio?.acronym;
    return acronym ? `${phase.phase_name} - ${acronym}` : phase.phase_name;
  }

  /**
   * Navigates by `result_code` + phase, which is what the detail endpoint resolves when a phase is
   * present — and what the user sees in the URL. ⚠️ The code is NOT the internal `result.id` (5804
   * of 9667 results on prtest differ), so nothing downstream may treat this route parameter as an
   * id: only the detail response can publish that. See `BilateralCreationService.loadResult`.
   */
  openResult(result: BilateralCenterResult): void {
    const { commands, queryParams } = this.resultRoute(result);
    this.router.navigate(commands, { queryParams });
  }

  /**
   * P2-3855: the list also carries the W1/W2 (pooled) results where this centre is tagged
   * (`source: 'Result'`), and the bilateral editor only loads `source: Bilateral` — every W1/W2 row
   * opened "We couldn't load this result" (404). Those rows go to the normal result page, which is
   * read-only for a centre user who is not a member of the result's initiative
   * (`RolesService.validateReadOnly`). Bilateral rows keep the centre editor route unchanged.
   */
  private resultRoute(result: BilateralCenterResult): { commands: unknown[]; queryParams: Record<string, unknown> } {
    if (result.source === 'Result') {
      return resolveBilateralResultOpenRoute({
        sourceOrOrigin: 'W1/W2',
        resultCode: result.result_code,
        versionId: result.version_id,
      });
    }
    return {
      commands: ['/bilateral', this.ctx.centerAcronym(), 'result', result.result_code],
      queryParams: { phase: result.version_id },
    };
  }

  onSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.syncUrlParams();
  }

  /** `COV-R-14` — clears the search box and writes the URL (used by the search field's clear button). */
  clearSearch(): void {
    this.searchQuery.set('');
    this.syncUrlParams();
  }

  statusClass(statusId: number): string {
    return `status_tag status_${statusId ?? ''}`;
  }

  /** P2-3157 AC4 — Rejected (7) is the only status carrying a justification worth reading back. */
  isRejected(result: BilateralCenterResult): boolean {
    return Number(result?.status_id) === REJECTED_STATUS_ID;
  }

  /**
   * `RRC-R-14` / `RRC-R-15` — the history stays reachable after the rejection: a Rejected (7) result
   * that was resubmitted is Pending review (5), and an approved one is Approved (6). The list payload
   * carries no "was ever rejected" flag, so the trigger is offered at those three statuses and the
   * modal's empty state covers a result that never was. One history request, only on click.
   */
  hasReviewHistory(result: BilateralCenterResult): boolean {
    return REVIEW_HISTORY_STATUS_IDS.includes(Number(result?.status_id));
  }

  /** P2-3157 AC3 — the row deep-linked from the notification. */
  isFocused(result: BilateralCenterResult): boolean {
    const focused = this.focusedResultCode();
    return !!focused && String(result?.result_code) === focused;
  }

  /** P2-3157 AC4 / RRC-R-15 — opens the full rejection + resubmission trail of a result. */
  openJustification(result: BilateralCenterResult): void {
    this.justificationResultCode.set(String(result?.result_code ?? ''));
    this.justificationEntries.set([]);
    this.justificationError.set(false);
    this.justificationLoading.set(true);
    this.justificationVisible.set(true);

    this.bilateralApiService.GET_bilateralReviewHistory(result.id).subscribe({
      next: ({ response }) => {
        this.justificationEntries.set(response ?? []);
        this.justificationLoading.set(false);
      },
      error: () => {
        this.justificationError.set(true);
        this.justificationLoading.set(false);
      },
    });
  }

  closeJustification(): void {
    this.justificationVisible.set(false);
    this.justificationEntries.set([]);
  }

  /**
   * `RRC-R-15` — every rejection and resubmission of the result, oldest first. `UPDATE` rows are
   * hidden; `REJECT` and the legacy `REJECTED` both count as a rejection.
   */
  readonly historyEntries = computed(() =>
    sortReviewHistoryNewestFirst(this.justificationEntries())
      .filter(entry => isRejectAction(entry?.action) || entry?.action === 'RESUBMIT')
      .reverse(),
  );

  readonly historyCopy = BILATERAL_REJECTION_NOTICE_COPY;

  programLabel(entry: ReviewHistoryEntry): string {
    return reviewEntryProgramLabel(entry);
  }

  isResubmit(entry: ReviewHistoryEntry): boolean {
    return entry?.action === 'RESUBMIT';
  }

  reviewerName(entry: ReviewHistoryEntry): string {
    return `${entry?.first_name ?? ''} ${entry?.last_name ?? ''}`.trim() || entry?.email || 'the Science Program';
  }
}

/** `result_status.result_status_id` for Rejected — see shared/constants/result-status.enum.ts on the server. */
const REJECTED_STATUS_ID = 7;
/** Pending review (5) and Approved (6) — where a previously rejected result can sit. */
const REVIEW_HISTORY_STATUS_IDS: readonly number[] = [5, 6, REJECTED_STATUS_ID];

export type { ReviewHistoryEntry };
