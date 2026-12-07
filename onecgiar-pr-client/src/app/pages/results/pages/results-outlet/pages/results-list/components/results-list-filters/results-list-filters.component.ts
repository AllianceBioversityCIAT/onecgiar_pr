import {
  Component,
  OnInit,
  computed,
  signal,
  Input,
  SimpleChanges,
  OnChanges,
  afterNextRender,
  OnDestroy,
  viewChild,
  ElementRef,
  HostListener,
  effect,
  TemplateRef,
  ViewChild,
  untracked,
} from '@angular/core';
import { ResultsListFilterService } from '../../services/results-list-filter.service';
import { ApiService } from '../../../../../../../../shared/services/api/api.service';
import { scienceProgramLabel } from '../../../../../../../../shared/utils/science-program-label.util';
import { ExportTablesService } from '../../../../../../../../shared/services/export-tables.service';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { CustomFieldsModule } from '../../../../../../../../custom-fields/custom-fields.module';
import { PrFilterMultiselectModule } from '../../../../../../../../shared/components/pr-filter-multiselect/pr-filter-multiselect.module';
import { ModuleTypeEnum, StatusPhaseEnum } from '../../../../../../../../shared/enum/api.enum';
import { switchMap } from 'rxjs';
import { HlmButton } from '@spartan/button';
import { ReversePipe } from '../../../../../../../../shared/pipes/reverse.pipe';
import { CustomizedAlertsFeService } from '../../../../../../../../shared/services/customized-alerts-fe.service';
import {
  P25_COLUMN_LABEL_OVERRIDES,
  P25_OPTIONAL_EXPORT_SECTIONS,
  P25_REQUIRED_EXPORT_COLUMNS,
  expandP25Columns,
} from '../../export/p25-export-columns';

@Component({
  selector: 'app-results-list-filters',
  templateUrl: './results-list-filters.component.html',
  styleUrls: ['./results-list-filters.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PrFilterMultiselectModule,
    CustomFieldsModule,
    HlmButton,
    ReversePipe,
  ]
})
export class ResultsListFiltersComponent implements OnInit, OnChanges, OnDestroy {
  private static readonly P25_DRAWER_TRANSITION_MS = 340;

  gettingReport = signal(false);
  /** Full-metadata async export (email + S3 link) */
  /** Owned by ResultsListFilterService so the parent toolbar can read it without a ViewChild. */
  readonly requestingFullExport = this.resultsListFilterSE.requestingFullExport;
  /** @deprecated side drawer — kept false; More filters uses moreFiltersOpen */
  visible = signal(false);
  /** CURRENT "More filters" popover open state */
  moreFiltersOpen = signal(false);
  readonly isSidebarLayout = computed(() => this.resultsListFilterSE.filterLayout() === 'sidebar');
  /** Filter fields shared by the menu and by the side column the parent page renders. */
  @ViewChild('filterFields', { static: true }) filterFieldsTpl: TemplateRef<unknown>;
  @ViewChild('filterSidebar', { static: true }) filterSidebarTpl: TemplateRef<unknown>;
  /** The popover opens below the toolbar, so `70vh` alone let it run past the bottom of short screens and hid Apply. */
  readonly filterPanel = viewChild<ElementRef<HTMLElement>>('filterPanel');
  filterPanelMaxHeight = signal<number | null>(null);
  private static readonly FILTER_PANEL_MAX_PX = 560;
  private static readonly FILTER_PANEL_MIN_PX = 240;
  private static readonly FILTER_PANEL_BOTTOM_GAP_PX = 16;
  clarisaPortfolios = signal([]);
  navbarHeight = signal(0);
  private resizeObserver: ResizeObserver | null = null;
  private skipNextDocClick = false;

  // Temporary signals for filter selections (before applying)
  tempSelectedClarisaPortfolios = signal([]);
  tempSelectedPhases = signal([]);
  tempSelectedSubmitters = signal([]);
  tempSelectedSubmittersAdmin = signal([]);
  tempSelectedIndicatorCategories = signal([]);
  tempSelectedStatus = signal([]);
  tempSelectedFundingSource = signal([]);
  tempSelectedLeadCenters = signal<any[]>([]);
  p25ColumnDrawerVisible = signal(false);
  tempFilterCreatedByMe = signal(false);
  tempFilterSubmittedByMe = signal(false);
  /** Drives backdrop fade + panel slide; kept false one frame on open so CSS transitions run. */
  p25ColumnDrawerMotionOpen = signal(false);
  p25OptionalSelectedColumns = signal<string[]>([]);
  readonly p25DrawerPanel = viewChild<ElementRef<HTMLElement>>('p25DrawerPanel');
  private p25FocusBeforeOpen: HTMLElement | null = null;
  private p25CloseTimer: ReturnType<typeof setTimeout> | null = null;
  /** Saved window scroll when P25 drawer locks the page (restore on close). */
  private p25BodyScrollY = 0;
  p25OptionalSections = P25_OPTIONAL_EXPORT_SECTIONS;
  p25RequiredColumns = P25_REQUIRED_EXPORT_COLUMNS;

  /** Accessible names for the P25 column drawer footer buttons (see visible copy in the template). */
  readonly p25DrawerCancelAriaLabel = 'Close column selection without exporting';
  readonly p25DrawerGenerateAriaLabel =
    'Generate P25 full metadata export with the selected optional columns';

  // Computed signal for filtered phases based on selected portfolios
  filteredPhasesOptions = computed(() => {
    const selectedPortfolios = this.tempSelectedClarisaPortfolios();
    if (selectedPortfolios.length === 0) {
      return this.resultsListFilterSE.phasesOptionsOld();
    }
    return this.resultsListFilterSE.phasesOptionsOld().filter(phase => selectedPortfolios.some(portfolio => portfolio.id == phase.portfolio_id));
  });
  readonly fullMetadataExportBlockedReason = this.resultsListFilterSE.fullMetadataExportBlockedReason;

  filtersCount = computed(() => {
    let count = 0;

    if (this.resultsListFilterSE.selectedPhases().length > 0) count++;
    if (this.resultsListFilterSE.selectedSubmittersAdmin().length > 0) count++;
    if (this.resultsListFilterSE.selectedIndicatorCategories().length > 0) count++;
    if (this.resultsListFilterSE.selectedStatus().length > 0) count++;
    if (this.resultsListFilterSE.text_to_search().length > 0) count++;
    if (this.resultsListFilterSE.selectedClarisaPortfolios().length > 0) count++;
    if (this.resultsListFilterSE.selectedLeadCenters().length > 0) count++;
    if (this.resultsListFilterSE.selectedFundingSource().length > 0) count++;
    if (this.resultsListFilterSE.filterCreatedByMe()) count++;
    if (this.resultsListFilterSE.filterSubmittedByMe()) count++;

    return count;
  });
  filtersCountText = computed(() => {
    if (this.filtersCount() === 0) return 'Apply filters';
    return `Apply filters (${this.filtersCount()})`;
  });

  /** Badge for the Filter button — applied dimensions except live search (RCS-T-3). */
  moreFiltersCount = computed(() => {
    let n = 0;
    if (this.resultsListFilterSE.selectedPhases().length > 0) n++;
    if (this.resultsListFilterSE.selectedSubmittersAdmin().length > 0) n++;
    if (this.resultsListFilterSE.selectedIndicatorCategories().length > 0) n++;
    if (this.resultsListFilterSE.selectedStatus().length > 0) n++;
    if (this.resultsListFilterSE.selectedClarisaPortfolios().length > 0) n++;
    if (this.resultsListFilterSE.selectedLeadCenters().length > 0) n++;
    if (this.resultsListFilterSE.selectedFundingSource().length > 0) n++;
    if (this.resultsListFilterSE.filterCreatedByMe()) n++;
    if (this.resultsListFilterSE.filterSubmittedByMe()) n++;
    return n;
  });

  get activeButtons() {
    return this.api.dataControlSE?.myInitiativesListReportingByPortfolio?.length > 0 || this.api.rolesSE?.isAdmin;
  }

  // Computed property to generate grouped chips from applied filters
  filterChipGroups = computed(() => {
    const groups: Array<{
      category: string;
      chips: Array<{ label: string; filterType: string; item?: any }>;
    }> = [];

    // Clarisa Portfolios
    const clarisaPortfoliosChips = this.resultsListFilterSE.selectedClarisaPortfolios().map(portfolio => ({
      label: portfolio.name,
      filterType: 'clarisaPortfolio',
      item: portfolio
    }));
    if (clarisaPortfoliosChips.length > 0) {
      groups.push({
        category: 'Portfolio',
        chips: clarisaPortfoliosChips
      });
    }

    // Phases
    const phaseChips = this.resultsListFilterSE.selectedPhases().map(phase => ({
      label: phase.name,
      filterType: 'phase',
      item: phase
    }));
    if (phaseChips.length > 0) {
      groups.push({
        category: 'Phase',
        chips: phaseChips
      });
    }

    // Indicator Categories
    const indicatorCategoryChips = this.resultsListFilterSE.selectedIndicatorCategories().map(category => ({
      label: category.name,
      filterType: 'indicatorCategory',
      item: category
    }));
    if (indicatorCategoryChips.length > 0) {
      groups.push({
        category: 'Indicator category',
        chips: indicatorCategoryChips
      });
    }

    // Submitters
    const submitterChips = this.resultsListFilterSE.selectedSubmittersAdmin().map(submitter => ({
      label: scienceProgramLabel(submitter.official_code, submitter.name, submitter.initiative_name, submitter.short_name),
      filterType: 'submitter',
      item: submitter
    }));
    if (submitterChips.length > 0) {
      groups.push({
        category: 'Submitter',
        chips: submitterChips
      });
    }

    // Status
    const statusChips = this.resultsListFilterSE.selectedStatus().map(status => ({
      label: status.name,
      filterType: 'status',
      item: status
    }));
    if (statusChips.length > 0) {
      groups.push({
        category: 'Status',
        chips: statusChips
      });
    }

    const fundingSourceChips = this.resultsListFilterSE.selectedFundingSource().map(fundingSource => ({
      label: fundingSource.name,
      filterType: 'fundingSource',
      item: fundingSource
    }));
    if (fundingSourceChips.length > 0) {
      groups.push({
        category: 'Funding Source',
        chips: fundingSourceChips
      });
    }

    const centerChips = this.resultsListFilterSE.selectedLeadCenters().map((center: any) => ({
      label: center?.acronym ?? center?.name ?? 'Center',
      filterType: 'center',
      item: center
    }));
    if (centerChips.length > 0) {
      groups.push({
        category: 'Center',
        chips: centerChips
      });
    }

    const myActivityChips: Array<{ label: string; filterType: string }> = [];
    if (this.resultsListFilterSE.filterCreatedByMe()) {
      myActivityChips.push({ label: 'Created by me', filterType: 'filterCreatedByMe' });
    }
    if (this.resultsListFilterSE.filterSubmittedByMe()) {
      myActivityChips.push({ label: 'Submitted by me', filterType: 'filterSubmittedByMe' });
    }
    if (myActivityChips.length > 0) {
      groups.push({
        category: 'My activity',
        chips: myActivityChips
      });
    }

    return groups;
  });

  @Input() isAdmin = false;
  @Input() hasFilteredResults = true;

  constructor(
    public resultsListFilterSE: ResultsListFilterService,
    public api: ApiService,
    private readonly exportTablesSE: ExportTablesService,
    private readonly customAlertsSE: CustomizedAlertsFeService
  ) {
    effect(() => {
      if (this.filterPanel()) this.fitFilterPanelToViewport();
    });

    // Side column applies on every change, so its controls must mirror the applied filters
    // (default phases arriving from the API, chips removed from the toolbar, Clear all).
    effect(() => {
      if (!this.isSidebarLayout()) return;
      const se = this.resultsListFilterSE;
      se.selectedPhases();
      se.selectedSubmittersAdmin();
      se.selectedIndicatorCategories();
      se.selectedStatus();
      se.selectedClarisaPortfolios();
      se.selectedFundingSource();
      se.selectedLeadCenters();
      se.filterCreatedByMe();
      se.filterSubmittedByMe();
      untracked(() => this.syncTempFromApplied());
    });

    // Calculate navbar height after render
    afterNextRender(() => {
      this.calculateNavbarHeight();
      this.setupResizeObserver();
    });
  }

  ngOnInit(): void {
    this.getData();
    this.getResultStatus();
    this.getClarisaPortfolios();
    this.getCenters();
    this.getAllInitiatives();
  }

  getClarisaPortfolios() {
    this.api.resultsSE.GET_ClarisaPortfolios().subscribe({
      next: response => {
        this.clarisaPortfolios.set(response);
      },
      error: err => {
        console.error(err);
      }
    });
  }

  getCenters() {
    this.api.resultsSE.GET_AllCLARISACenters().subscribe({
      next: ({ response }) => {
        this.resultsListFilterSE.centerOptions.set(response ?? []);
      },
      error: err => {
        console.error(err);
      }
    });
  }
  ngOnChanges(changes: SimpleChanges): void {
    this.getAllInitiatives();
  }

  getAllInitiatives() {
    this.api.resultsSE.GET_AllInitiatives().subscribe({
      next: ({ response }) => {
        // Handle null or undefined response
        if (!response) {
          this.resultsListFilterSE.submittersOptionsAdminOld.set([]);
          return;
        }

        // Add displayName property to each submitter for use with optionLabel
        const mappedResponse = response.map(submitter => ({
          ...submitter,
          displayName: scienceProgramLabel(submitter.official_code, submitter.name, submitter.initiative_name, submitter.short_name)
        }));
        this.resultsListFilterSE.submittersOptionsAdminOld.set(mappedResponse);
      },
      error: err => {
        console.error(err);
      }
    });
  }

  getData() {
    this.api.dataControlSE
      .getCurrentPhases()
      .pipe(switchMap(() => this.api.resultsSE.GET_versioning(StatusPhaseEnum.ALL, ModuleTypeEnum.REPORTING)))
      .subscribe({
        next: ({ response }) => this.handleVersioningResponse(response)
      });
  }

  private handleVersioningResponse(response: any[]) {
    this.resultsListFilterSE.phasesOptions.set(this.buildPhaseOptions(response));
    this.resultsListFilterSE.phasesOptionsOld.set(this.resultsListFilterSE.phasesOptions());

    const phaseOptions = this.resultsListFilterSE.phasesOptions();
    const requestedPhase = phaseOptions.find(item => item.id == this.resultsListFilterSE.requestedPhaseId());
    this.resultsListFilterSE.requestedPhaseId.set(null);
    // ITSM-1529: the filter service is a singleton, so a phase selection made before opening a result
    // must survive the way back. Re-map it to the fresh option objects (chips compare by reference).
    const previousIds = new Set(this.resultsListFilterSE.selectedPhases().map(phase => phase?.id));
    const previousPhases = phaseOptions.filter(item => previousIds.has(item.id));
    let nextPhases;
    if (requestedPhase) nextPhases = [requestedPhase];
    else if (previousPhases.length) nextPhases = previousPhases;
    else nextPhases = phaseOptions.filter(item => this.api.dataControlSE?.reportingCurrentPhase?.portfolioId == item.portfolio_id);
    this.resultsListFilterSE.selectedPhases.set(nextPhases);

    const initialSubmitterOptions = this.getFilteredSubmitterOptions(
      this.resultsListFilterSE.selectedPhases(),
      this.resultsListFilterSE.selectedClarisaPortfolios()
    );
    this.resultsListFilterSE.submittersOptionsAdmin.set(initialSubmitterOptions);
    this.resultsListFilterSE.selectedSubmittersAdmin.set(
      this.resultsListFilterSE.selectedSubmittersAdmin().filter(submitter => initialSubmitterOptions.some(option => option.id === submitter.id))
    );
  }

  private buildPhaseOptions(response: any[]) {
    return response.map(item => ({
      ...item,
      selected: item.status,
      name: item.phase_name + (item.status ? ' (Open)' : ' (Closed)'),
      attr: item.phase_name + (item.obj_portfolio?.acronym ? ' - ' + item.obj_portfolio.acronym : '')
    }));
  }

  private filterOptionsBySelectedPhases<T extends { portfolio_id: any }>(options: T[]): T[] {
    const selected = this.resultsListFilterSE.selectedPhases();
    return options.filter(item => selected.some(phase => phase.portfolio_id == item.portfolio_id));
  }

  private filterOptionsBySelectedPortfolios<T extends { portfolio_id: any }>(options: T[]): T[] {
    const selectedPortfolios = this.resultsListFilterSE.selectedClarisaPortfolios();
    // If no portfolios selected, show all options
    if (selectedPortfolios.length === 0) {
      return options;
    }
    // Filter by selected portfolios
    return options.filter(item => selectedPortfolios.some(portfolio => portfolio.id == item.portfolio_id));
  }

  private getFilteredSubmitterOptions(selectedPhases: any[] = [], selectedPortfolios: any[] = []) {
    const sourceOptions = this.resultsListFilterSE.submittersOptionsAdminOld();
    if (selectedPhases.length > 0) {
      return sourceOptions.filter(item => selectedPhases.some(phase => phase.portfolio_id == item.portfolio_id));
    }
    if (selectedPortfolios.length > 0) {
      return sourceOptions.filter(item => selectedPortfolios.some(portfolio => portfolio.id == item.portfolio_id));
    }
    return sourceOptions;
  }

  private refreshTempSubmitterOptions() {
    const filteredOptions = this.getFilteredSubmitterOptions(this.tempSelectedPhases(), this.tempSelectedClarisaPortfolios());
    this.resultsListFilterSE.submittersOptionsAdmin.set(filteredOptions);
    this.tempSelectedSubmittersAdmin.set(
      this.tempSelectedSubmittersAdmin().filter(submitter => filteredOptions.some(option => option.id === submitter.id))
    );
  }

  clearAllNewFilters() {
    this.resultsListFilterSE.selectedClarisaPortfolios.set([]);
    this.resultsListFilterSE.selectedFundingSource.set([]);
    this.resultsListFilterSE.selectedPhases.set([]);

    // When portfolios are cleared, show all submitters (no filtering)
    this.resultsListFilterSE.submittersOptionsAdmin.set(this.resultsListFilterSE.submittersOptionsAdminOld());

    // Clear selected submitters
    this.resultsListFilterSE.selectedSubmittersAdmin.set([]);

    this.resultsListFilterSE.selectedIndicatorCategories.set([]);
    this.resultsListFilterSE.selectedStatus.set([]);
    this.resultsListFilterSE.selectedLeadCenters.set([]);
    this.resultsListFilterSE.text_to_search.set('');
    this.resultsListFilterSE.filterCreatedByMe.set(false);
    this.resultsListFilterSE.filterSubmittedByMe.set(false);

    // Also clear temp values
    this.tempSelectedClarisaPortfolios.set([]);
    this.tempSelectedPhases.set([]);
    this.tempSelectedSubmittersAdmin.set([]);
    this.tempSelectedIndicatorCategories.set([]);
    this.tempSelectedStatus.set([]);
    this.tempSelectedFundingSource.set([]);
    this.tempSelectedLeadCenters.set([]);
    this.tempFilterCreatedByMe.set(false);
    this.tempFilterSubmittedByMe.set(false);
  }

  removeFilter(chip: { label: string; filterType: string; item?: any }) {
    switch (chip.filterType) {
      case 'clarisaPortfolio':
        this.resultsListFilterSE.selectedClarisaPortfolios.set(this.resultsListFilterSE.selectedClarisaPortfolios().filter(p => p !== chip.item));
        this.resultsListFilterSE.selectedFundingSource.set(this.resultsListFilterSE.selectedFundingSource().filter(p => p !== chip.item));
        // Update phases and submitters when portfolio changes
        this.updateOptionsAfterPortfolioChange();
        break;

      case 'phase':
        if (this.resultsListFilterSE.selectedPhases().length <= 1) return;
        this.resultsListFilterSE.selectedPhases.set(this.resultsListFilterSE.selectedPhases().filter(p => p !== chip.item));
        break;

      case 'submitter':
        this.resultsListFilterSE.selectedSubmittersAdmin.set(this.resultsListFilterSE.selectedSubmittersAdmin().filter(s => s !== chip.item));
        break;

      case 'indicatorCategory':
        this.resultsListFilterSE.selectedIndicatorCategories.set(this.resultsListFilterSE.selectedIndicatorCategories().filter(c => c !== chip.item));
        break;

      case 'status':
        this.resultsListFilterSE.selectedStatus.set(this.resultsListFilterSE.selectedStatus().filter(s => s !== chip.item));
        break;

      case 'fundingSource':
        this.resultsListFilterSE.selectedFundingSource.set(this.resultsListFilterSE.selectedFundingSource().filter(p => p !== chip.item));
        break;

      case 'center':
        this.resultsListFilterSE.selectedLeadCenters.set(this.resultsListFilterSE.selectedLeadCenters().filter(c => c !== chip.item));
        break;

      case 'filterCreatedByMe':
        this.resultsListFilterSE.filterCreatedByMe.set(false);
        break;

      case 'filterSubmittedByMe':
        this.resultsListFilterSE.filterSubmittedByMe.set(false);
        break;
    }
  }

  private updateOptionsAfterPortfolioChange() {
    // Update submitter options based on selected portfolios
    this.resultsListFilterSE.submittersOptionsAdmin.set(this.filterOptionsBySelectedPortfolios(this.resultsListFilterSE.submittersOptionsAdminOld()));

    // Remove submitters that are no longer valid
    this.resultsListFilterSE.selectedSubmittersAdmin.set(this.filterOptionsBySelectedPortfolios(this.resultsListFilterSE.selectedSubmittersAdmin()));

    // Update phases based on selected portfolios
    const filteredPhases = this.filterOptionsBySelectedPortfolios(this.resultsListFilterSE.phasesOptionsOld());
    // Remove phases that are no longer valid
    this.resultsListFilterSE.selectedPhases.set(
      this.resultsListFilterSE.selectedPhases().filter(phase => filteredPhases.some(p => p.id === phase.id))
    );
  }

  getResultStatus() {
    this.api.resultsSE.GET_allResultStatuses().subscribe(({ response }) => {
      this.resultsListFilterSE.statusOptions.set(response);
      // A status set from a link (`?status=2`) carries only its id: swap in the full option so the chip
      // shows its name and the Status dropdown shows it checked.
      const options = response ?? [];
      this.resultsListFilterSE.selectedStatus.update(selected =>
        selected.map(status => (status?.name ? status : (options.find(option => option.status_id == status?.status_id) ?? status)))
      );
    });
  }

  onSelectPortfolios() {
    // Update phases based on selected portfolios
    const filteredPhases =
      this.tempSelectedClarisaPortfolios().length === 0
        ? this.resultsListFilterSE.phasesOptionsOld()
        : this.resultsListFilterSE
          .phasesOptionsOld()
          .filter(phase => this.tempSelectedClarisaPortfolios().some(portfolio => portfolio.id == phase.portfolio_id));

    // Reset phases if they don't match selected portfolios
    this.tempSelectedPhases.set(this.tempSelectedPhases().filter(phase => filteredPhases.some(p => p.id === phase.id)));

    this.refreshTempSubmitterOptions();
  }

  onSelectPhases() {
    this.refreshTempSubmitterOptions();
  }

  /** Open More filters popover — seed temp from applied secondary filters. */
  openFiltersDrawer() {
    this.syncTempFromApplied();
    this.refreshTempSubmitterOptions();
    this.skipNextDocClick = true;
    this.moreFiltersOpen.set(true);
    this.visible.set(false);
  }

  /** Caps the popover at the space left below its top edge so the Cancel/Apply footer stays on screen. */
  fitFilterPanelToViewport(): void {
    const panel = this.filterPanel()?.nativeElement;
    if (!panel) return;
    const available = window.innerHeight - panel.getBoundingClientRect().top - ResultsListFiltersComponent.FILTER_PANEL_BOTTOM_GAP_PX;
    this.filterPanelMaxHeight.set(
      Math.min(ResultsListFiltersComponent.FILTER_PANEL_MAX_PX, Math.max(ResultsListFiltersComponent.FILTER_PANEL_MIN_PX, Math.floor(available)))
    );
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    if (this.moreFiltersOpen()) this.fitFilterPanelToViewport();
  }

  toggleMoreFilters(event?: Event): void {
    event?.stopPropagation();
    if (this.moreFiltersOpen()) {
      this.cancelFilters();
      return;
    }
    this.openFiltersDrawer();
  }

  private syncTempFromApplied(): void {
    this.tempSelectedClarisaPortfolios.set([...this.resultsListFilterSE.selectedClarisaPortfolios()]);
    this.tempSelectedFundingSource.set([...this.resultsListFilterSE.selectedFundingSource()]);
    this.tempSelectedPhases.set([...this.resultsListFilterSE.selectedPhases()]);
    this.tempSelectedSubmittersAdmin.set([...this.resultsListFilterSE.selectedSubmittersAdmin()]);
    this.tempSelectedIndicatorCategories.set([...this.resultsListFilterSE.selectedIndicatorCategories()]);
    this.tempSelectedStatus.set([...this.resultsListFilterSE.selectedStatus()]);
    this.tempSelectedLeadCenters.set([...this.resultsListFilterSE.selectedLeadCenters()]);
    this.tempFilterCreatedByMe.set(this.resultsListFilterSE.filterCreatedByMe());
    this.tempFilterSubmittedByMe.set(this.resultsListFilterSE.filterSubmittedByMe());
  }

  setFilterLayout(layout: 'menu' | 'sidebar'): void {
    if (this.moreFiltersOpen()) this.cancelFilters();
    this.resultsListFilterSE.setFilterLayout(layout);
    if (layout === 'sidebar') this.refreshTempSubmitterOptions();
  }

  /** Every layout behaves like a shop's filter rail: each change applies at once. */
  onFilterFieldChanged(): void {
    this.commitTempFilters();
  }

  private commitTempFilters(): void {
    this.resultsListFilterSE.selectedPhases.set([...this.tempSelectedPhases()]);
    this.resultsListFilterSE.selectedSubmittersAdmin.set([...this.tempSelectedSubmittersAdmin()]);
    this.resultsListFilterSE.selectedIndicatorCategories.set([...this.tempSelectedIndicatorCategories()]);
    this.resultsListFilterSE.selectedStatus.set([...this.tempSelectedStatus()]);
    this.resultsListFilterSE.selectedClarisaPortfolios.set([...this.tempSelectedClarisaPortfolios()]);
    this.resultsListFilterSE.selectedFundingSource.set([...this.tempSelectedFundingSource()]);
    this.resultsListFilterSE.selectedLeadCenters.set([...this.tempSelectedLeadCenters()]);
    this.resultsListFilterSE.filterCreatedByMe.set(this.tempFilterCreatedByMe());
    this.resultsListFilterSE.filterSubmittedByMe.set(this.tempFilterSubmittedByMe());
  }

  // Cancel and discard More filters changes
  cancelFilters() {
    this.syncTempFromApplied();
    this.moreFiltersOpen.set(false);
    this.visible.set(false);
  }

  /** Close More filters when clicking outside the panel. */
  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.skipNextDocClick) {
      this.skipNextDocClick = false;
      return;
    }
    if (this.moreFiltersOpen()) this.cancelFilters();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.moreFiltersOpen()) this.cancelFilters();
  }

  /** Same filter payload as GET_reportingList / server BasicReportFiltersDto */
  private buildReportingListFiltersPayload() {
    return {
      phases: this.resultsListFilterSE.selectedPhases(),
      searchText: this.resultsListFilterSE.text_to_search(),
      inits: this.resultsListFilterSE.selectedSubmittersAdmin(),
      indicatorCategories: this.resultsListFilterSE.selectedIndicatorCategories(),
      status: this.resultsListFilterSE.selectedStatus(),
      clarisaPortfolios: this.resultsListFilterSE.selectedClarisaPortfolios(),
      fundingSource: this.resultsListFilterSE.selectedFundingSource(),
      leadCenters: this.resultsListFilterSE.selectedLeadCenters(),
      ...(this.resultsListFilterSE.filterCreatedByMe() ? { filterCreatedByMe: true } : {}),
      ...(this.resultsListFilterSE.filterSubmittedByMe() ? { filterSubmittedByMe: true } : {}),
    };
  }

  onDownLoadTableAsExcel() {
    this.gettingReport.set(true);
    this.api.resultsSE
      .GET_reportingList(this.buildReportingListFiltersPayload())
      .subscribe({
        next: ({ response }) => {
          void this.buildAndDownloadExcelReport(response);
        },
        error: err => {
          console.error(err);
          this.gettingReport.set(false);
        }
      });
  }

  /**
   * Queues server-side full metadata export (DB function per result + Excel to S3 + email).
   * Uses the same filters as the summary Excel download.
   */
  onRequestFullMetadataEmailExport() {
    this.onRequestFullMetadataEmailExportWithColumns();
  }

  onClickFullMetadataExport() {
    if (this.shouldOpenP25ColumnsDrawer()) {
      this.openP25ColumnsDrawer();
      return;
    }
    this.onRequestFullMetadataEmailExportWithColumns();
  }

  openP25ColumnsDrawer() {
    if (this.p25CloseTimer) {
      clearTimeout(this.p25CloseTimer);
      this.p25CloseTimer = null;
    }
    const optionalAll = this.p25OptionalSections.flatMap(s => s.columns);
    this.p25OptionalSelectedColumns.set(Array.from(new Set(optionalAll)));
    const ae = document.activeElement;
    this.p25FocusBeforeOpen = ae instanceof HTMLElement ? ae : null;
    this.p25ColumnDrawerMotionOpen.set(false);
    this.p25ColumnDrawerVisible.set(true);
    this.setP25DrawerPageScrollLock(true);
    queueMicrotask(() => {
      requestAnimationFrame(() => {
        this.p25ColumnDrawerMotionOpen.set(true);
        requestAnimationFrame(() => this.focusP25Drawer());
      });
    });
  }

  closeP25ColumnsDrawer() {
    if (!this.p25ColumnDrawerVisible()) return;
    if (this.p25CloseTimer) return;
    this.p25ColumnDrawerMotionOpen.set(false);
    this.p25CloseTimer = setTimeout(() => {
      this.p25CloseTimer = null;
      this.finalizeP25DrawerClosed();
    }, ResultsListFiltersComponent.P25_DRAWER_TRANSITION_MS);
  }

  private setP25DrawerPageScrollLock(locked: boolean): void {
    if (typeof document === 'undefined') return;
    const cls = 'pr-p25-drawer-scroll-lock';
    const body = document.body;
    const docEl = document.documentElement;
    if (locked) {
      this.p25BodyScrollY = window.scrollY || docEl.scrollTop || body.scrollTop || 0;
      docEl.classList.add(cls);
      body.classList.add(cls);
      /**
       * Avoid `overflow: hidden` on html/body alone: with a `position: sticky` header it unpaints
       * or leaves a blank band after scroll. Fix body in place at the current scroll offset instead.
       */
      body.style.setProperty('position', 'fixed');
      body.style.setProperty('top', `-${this.p25BodyScrollY}px`);
      body.style.setProperty('left', '0');
      body.style.setProperty('right', '0');
      body.style.setProperty('width', '100%');
    } else {
      docEl.classList.remove(cls);
      body.classList.remove(cls);
      body.style.removeProperty('position');
      body.style.removeProperty('top');
      body.style.removeProperty('left');
      body.style.removeProperty('right');
      body.style.removeProperty('width');
      const y = this.p25BodyScrollY;
      requestAnimationFrame(() => {
        window.scrollTo(0, y);
      });
    }
  }

  private finalizeP25DrawerClosed(): void {
    this.p25ColumnDrawerVisible.set(false);
    this.setP25DrawerPageScrollLock(false);
    this.restoreP25Focus();
  }

  private focusP25Drawer(): void {
    this.p25DrawerPanel()?.nativeElement?.focus();
  }

  private restoreP25Focus(): void {
    const el = this.p25FocusBeforeOpen;
    this.p25FocusBeforeOpen = null;
    if (el && document.contains(el) && typeof el.focus === 'function') {
      el.focus();
    }
  }

  onP25DrawerKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.closeP25ColumnsDrawer();
    }
  }

  toggleP25OptionalColumn(column: string, checked: boolean) {
    const current = this.p25OptionalSelectedColumns();
    if (checked) {
      this.p25OptionalSelectedColumns.set(Array.from(new Set([...current, column])));
      return;
    }
    this.p25OptionalSelectedColumns.set(current.filter(c => c !== column));
  }

  isP25OptionalColumnSelected(column: string): boolean {
    return this.p25OptionalSelectedColumns().includes(column);
  }

  /**
   * Optional columns that are preview-only (disabled + “Coming soon”) until export supports them.
   * Return true for specific keys when those columns are listed in the drawer but not yet exportable.
   */
  isP25OptionalColumnComingSoon(_column: string): boolean {
    return false;
  }

  getP25OptionalColumnLabel(column: string): string {
    const base = this.getP25ColumnLabel(column);
    return this.isP25OptionalColumnComingSoon(column) ? `${base} (Coming soon)` : base;
  }

  confirmP25ColumnsAndExport() {
    if (!this.p25ColumnDrawerVisible()) return;
    const selectedColumns = this.expandP25SelectedColumnsForExport(
      Array.from(
        new Set([...this.p25RequiredColumns, ...this.p25OptionalSelectedColumns()]),
      ),
    );
    if (this.p25CloseTimer) {
      clearTimeout(this.p25CloseTimer);
      this.p25CloseTimer = null;
    }
    this.p25ColumnDrawerMotionOpen.set(false);
    this.p25CloseTimer = setTimeout(() => {
      this.p25CloseTimer = null;
      this.finalizeP25DrawerClosed();
      this.onRequestFullMetadataEmailExportWithColumns(selectedColumns);
    }, ResultsListFiltersComponent.P25_DRAWER_TRANSITION_MS);
  }

  /**
   * One drawer checkbox (`section_5_metadata`) expands to Section 7 view columns.
   * If the list is filtered by indicator category, only metadata columns for those result types are included;
   * with no indicator filter, all Section 7 families are included.
   */
  private expandP25SelectedColumnsForExport(selected: string[]): string[] {
    return expandP25Columns(selected, this.appliedIndicatorResultTypeIds());
  }

  /** Applied indicator-category filters (`id` = result_type_id). */
  private appliedIndicatorResultTypeIds(): number[] {
    const categories = this.resultsListFilterSE.selectedIndicatorCategories() as Array<{ id?: number }>;
    return categories.map(c => c?.id).filter((id): id is number => typeof id === 'number');
  }

  getP25ColumnLabel(column: string): string {
    const override = P25_COLUMN_LABEL_OVERRIDES[column];
    if (override) return override;
    return column
      .split('_')
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  private onRequestFullMetadataEmailExportWithColumns(selectedColumns?: string[]) {
    const blockedReason = this.fullMetadataExportBlockedReason();
    if (blockedReason) {
      this.customAlertsSE.show({
        id: 'results-full-export-portfolio-mismatch',
        title: 'Export blocked',
        description: blockedReason,
        status: 'warning'
      });
      return;
    }

    if (this.api.resultsSE.ipsrDataControlSE.inIpsr) {
      this.customAlertsSE.show({
        id: 'results-full-export-ipsr',
        title: 'Not available here',
        description: 'Full metadata export is only available from the Results module (not IPSR list).',
        status: 'warning'
      });
      return;
    }

    this.requestingFullExport.set(true);
    this.api.resultsSE
      .POST_reportingFullMetadataExportJob({
        ...this.buildReportingListFiltersPayload(),
        ...(selectedColumns?.length ? { selectedColumns } : {})
      })
      .subscribe({
        next: (body: { response?: { jobId?: string }; message?: string }) => {
          this.requestingFullExport.set(false);
          const jobId = body?.response?.jobId;
          this.customAlertsSE.show({
            id: 'results-full-export-queued',
            title: 'Export queued',
            description: jobId
              ? `You will receive an email with a download link when the file is ready. Reference: ${jobId}.`
              : 'You will receive an email with a download link when the file is ready.',
            status: 'success',
            closeIn: 6000
          });
        },
        error: err => {
          this.requestingFullExport.set(false);
          const msg =
            err?.error?.message ??
            err?.error?.response?.message ??
            err?.message ??
            'Could not start the export. Please try again or contact support.';
          this.customAlertsSE.show({
            id: 'results-full-export-error',
            title: 'Export could not be queued',
            description: typeof msg === 'string' ? msg : 'Could not start the export.',
            status: 'error'
          });
        }
      });
  }

  private shouldOpenP25ColumnsDrawer(): boolean {
    if (this.api.resultsSE.ipsrDataControlSE.inIpsr) return false;
    const years = this.resultsListFilterSE
      .selectedPhases()
      .map((phase: any) => this.extractPhaseYear(phase))
      .filter((year: number | null): year is number => year != null);
    if (!years.length) return false;
    return years.every(y => y >= 2025 && y <= 2030);
  }

  private extractPhaseYear(phase: any): number | null {
    const explicitYear = Number(phase?.phase_year);
    if (Number.isFinite(explicitYear)) return explicitYear;
    const text = String(phase?.phase_name ?? phase?.name ?? '');
    const match = /\b(20\d{2})\b/.exec(text);
    if (!match) return null;
    const parsed = Number(match[1]);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private async buildAndDownloadExcelReport(response: any[]): Promise<void> {
    const wscols = [
      { header: 'Result code', key: 'result_code', width: 13 },
      { header: 'Reporting phase', key: 'phase_name', width: 17.5 },
      { header: 'Funding source', key: 'funding_source', width: 17.5 },
      { header: 'Reporting year', key: 'reported_year_id', width: 13 },
      { header: 'Result title', key: 'title', width: 125 },
      { header: 'Description', key: 'description', width: 125 },
      { header: 'Result type', key: 'result_type', width: 45 },
      { header: 'Gender equality tag', key: 'gender_tag_level', width: 20 },
      { header: 'Gender impact areas', key: 'gender_impact_areas', width: 20 },
      { header: 'Climate tag', key: 'climate_tag_level', width: 20 },
      { header: 'Climate impact areas', key: 'climate_impact_areas', width: 20 },
      { header: 'Nutrition tag', key: 'nutrition_tag_level', width: 20 },
      { header: 'Nutrition impact areas', key: 'nutrition_impact_areas', width: 20 },
      { header: 'Environmental tag', key: 'environment_tag_level', width: 20 },
      { header: 'Environmental impact areas', key: 'environment_impact_areas', width: 20 },
      { header: 'Poverty tag', key: 'poverty_tag_level', width: 20 },
      { header: 'Poverty impact areas', key: 'poverty_impact_areas', width: 20 },
      { header: 'Submitter', key: 'official_code', width: 14 },
      { header: 'Status', key: 'status_name', width: 17 },
      { header: 'Creation date', key: 'creation_date', width: 15 },
      { header: 'Planned result', key: 'planned_result', width: 20 },
      { header: 'ToC', key: 'toc', width: 125 },
      { header: 'Center(s)', key: 'centers', width: 80 },
      // @akili-spec changes/complete-metadata-export/lead-center
      { header: 'Lead Center', key: 'lead_center', width: 20 },
      { header: 'Contributing Science program', key: 'contributing_initiative', width: 26 },
      { header: 'Partners (with delivery type) for non-KP results', key: 'partners_with_delivery_type_for_non_kp_results', width: 60 },
      { header: 'Partners (with delivery type) for KP results', key: 'partners_with_delivery_type_for_kp_results', width: 60 },
      { header: 'Bilateral projects', key: 'bilateral_projects', width: 60 },
      { header: 'PDF Link', key: 'pdf_link', width: 65 }
    ];

    const groupedByResultType: Record<string, any[]> = {};
    (response || []).forEach((result: any) => {
      const resultType = result.result_type || 'Unknown';
      if (!groupedByResultType[resultType]) {
        groupedByResultType[resultType] = [];
      }
      groupedByResultType[resultType].push(result);
    });

    await this.exportTablesSE.exportExcelMultipleSheets(groupedByResultType, 'results_list', wscols, [
      { cellNumber: wscols.findIndex(col => col.key === 'pdf_link') + 1, cellKey: 'pdf_link' }
    ]);
    this.gettingReport.set(false);
  }

  private calculateNavbarHeight() {
    // Top header was removed; filter drawers sit under the app content inset.
    this.navbarHeight.set(0);
  }

  private setupResizeObserver() {
    // No top chrome to observe after the header removal.
  }

  ngOnDestroy() {
    this.setP25DrawerPageScrollLock(false);
    if (this.p25CloseTimer) {
      clearTimeout(this.p25CloseTimer);
      this.p25CloseTimer = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }
}
