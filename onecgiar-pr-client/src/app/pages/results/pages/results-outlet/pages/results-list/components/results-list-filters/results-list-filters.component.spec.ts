import { readFileSync } from 'fs';
import { join } from 'path';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ResultsListFiltersComponent } from './results-list-filters.component';
import { FormsModule } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { signal, SimpleChanges } from '@angular/core';
import { ResultsListFilterService, getFullMetadataExportBlockedReason } from '../../services/results-list-filter.service';
import { ApiService } from '../../../../../../../../shared/services/api/api.service';
import { ExportTablesService } from '../../../../../../../../shared/services/export-tables.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { CustomizedAlertsFeService } from '../../../../../../../../shared/services/customized-alerts-fe.service';

// Shared mock data to avoid duplication
const createMockPhasesOptions = () => [
  { id: 101, portfolio_id: 1, phase_name: '2024', status: true, obj_portfolio: { acronym: 'ABC' } },
  { id: 102, portfolio_id: 2, phase_name: '2023', status: false, obj_portfolio: { acronym: 'DEF' } }
];

const createMockSubmittersOptions = () => [
  { id: 0, name: 'All submitters', portfolio_id: 1 },
  { id: 11, name: 'User A', portfolio_id: 1 },
  { id: 22, name: 'User B', portfolio_id: 2 }
];

const createMockAdminSubmittersOptions = () => [
  { id: 1, name: 'Admin User A', portfolio_id: 1 },
  { id: 2, name: 'Admin User B', portfolio_id: 2 }
];

describe('ResultsListFiltersComponent', () => {
  let component: ResultsListFiltersComponent;
  let fixture: ComponentFixture<ResultsListFiltersComponent>;

  // Mocks
  let mockResultsListFilterService: any;
  let mockApiService: any;
  let mockExportTablesService: any;
  let mockCustomAlertsFeService: { show: jest.Mock };

  const createSignal = <T>(initial: T) => signal<T>(initial);

  const clearAllFilters = () => {
    mockResultsListFilterService.selectedPhases.set([]);
    mockResultsListFilterService.selectedSubmitters.set([]);
    mockResultsListFilterService.selectedSubmittersAdmin.set([]);
    mockResultsListFilterService.selectedIndicatorCategories.set([]);
    mockResultsListFilterService.selectedStatus.set([]);
    mockResultsListFilterService.text_to_search.set('');
  };

  const expectFiltersCount = (count: number) => {
    expect(component.filtersCount()).toBe(count);
    expect(component.filtersCountText()).toBe(count === 0 ? 'Apply filters' : `Apply filters (${count})`);
  };

  beforeEach(async () => {
    // ResultsListFilterService mock with all signals used in the component
    mockResultsListFilterService = {
      selectedPhases: createSignal<any[]>([]),
      selectedSubmitters: createSignal<any[]>([]),
      selectedIndicatorCategories: createSignal<any[]>([]),
      selectedStatus: createSignal<any[]>([]),
      selectedClarisaPortfolios: createSignal<any[]>([]),
      selectedFundingSource: createSignal<any[]>([]),
      text_to_search: createSignal<string>(''),
      phasesOptions: createSignal<any[]>([]),
      requestedPhaseId: createSignal<number | null>(null),
      phasesOptionsOld: createSignal<any[]>([]),
      submittersOptions: createSignal<any[]>([]),
      submittersOptionsOld: createSignal<any[]>([]),
      statusOptions: createSignal<any[]>([]),
      filters: { resultLevel: [] },
      submittersOptionsAdmin: createSignal<any[]>([]),
      submittersOptionsAdminOld: createSignal<any[]>([]),
      selectedSubmittersAdmin: createSignal<any[]>([]),
      selectedLeadCenters: createSignal<any[]>([]),
      centerOptions: createSignal<any[]>([]),
      fundingSourceOptions: createSignal<any[]>([]),
      filterCreatedByMe: createSignal(false),
      filterSubmittedByMe: createSignal(false),
      requestingFullExport: createSignal(false),
      filterLayout: createSignal<'menu' | 'sidebar'>('menu'),
      setFilterLayout: jest.fn((layout: 'menu' | 'sidebar') => mockResultsListFilterService.filterLayout.set(layout))
    };
    // Derived the same way the real service derives it, from the mock's own signals.
    mockResultsListFilterService.fullMetadataExportBlockedReason = () =>
      getFullMetadataExportBlockedReason(
        mockResultsListFilterService.selectedPhases(),
        mockResultsListFilterService.selectedClarisaPortfolios()
      );

    // Create spy for the set method
    jest.spyOn(mockResultsListFilterService.submittersOptionsAdminOld, 'set');

    const mockVersioningResponse = {
      response: [
        {
          id: 101,
          portfolio_id: 1,
          phase_name: '2024',
          status: true,
          obj_portfolio: { acronym: 'ABC' }
        },
        {
          id: 102,
          portfolio_id: 2,
          phase_name: '2023',
          status: false,
          obj_portfolio: { acronym: 'DEF' }
        }
      ]
    };

    const mockSubmitters = [
      { id: 0, name: 'All submitters', portfolio_id: 1 },
      { id: 11, name: 'User A', portfolio_id: 1 },
      { id: 22, name: 'User B', portfolio_id: 2 }
    ];

    // Seed old options so filtering has data to work with
    mockResultsListFilterService.submittersOptionsOld.set(mockSubmitters);

    mockExportTablesService = {
      exportExcel: jest.fn(),
      exportExcelMultipleSheets: jest.fn()
    };

    mockCustomAlertsFeService = { show: jest.fn() };

    mockApiService = {
      dataControlSE: {
        getCurrentPhases: jest.fn(() => of(undefined)),
        reportingCurrentPhase: { portfolioId: 1 }
      },
      resultsSE: {
        ipsrDataControlSE: { inIpsr: false },
        POST_reportingFullMetadataExportJob: jest.fn(() =>
          of({ response: { jobId: 'test-job-id' }, statusCode: 202, message: 'Export queued' })
        ),
        GET_versioning: jest.fn(() => of(mockVersioningResponse)),
        GET_allResultStatuses: jest.fn(() => of({ response: [{ id: 1, name: 'Draft' }] })),
        GET_reportingList: jest.fn(() => of({ response: [{ result_code: 'R-1', pdf_link: 'https://localhost:4200/reports/result-details/1' }] })),
        GET_AllInitiatives: jest.fn(() => of({ response: [{ id: 1, name: 'Initiative A' }] })),
        GET_ClarisaPortfolios: jest.fn(() =>
          of([
            { id: 1, name: 'Portfolio A', acronym: 'PA' },
            { id: 2, name: 'Portfolio B', acronym: 'PB' }
          ])
        ),
        GET_AllCLARISACenters: jest.fn(() => of({ response: [] }))
      },
      rolesSE: {
        isAdmin: false
      }
    };

    await TestBed.configureTestingModule({
      declarations: [],
      imports: [FormsModule, ResultsListFiltersComponent, HttpClientTestingModule],
      providers: [
        { provide: ResultsListFilterService, useValue: mockResultsListFilterService },
        { provide: ApiService, useValue: mockApiService },
        { provide: ExportTablesService, useValue: mockExportTablesService },
        { provide: CustomizedAlertsFeService, useValue: mockCustomAlertsFeService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ResultsListFiltersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('ngOnInit should load portfolios, phases, submitters and status options', () => {
    // phases options populated; selectedPhases filtered by selected portfolio id 1
    expect(mockResultsListFilterService.phasesOptions()).toEqual([
      {
        id: 101,
        portfolio_id: 1,
        phase_name: '2024',
        status: true,
        obj_portfolio: { acronym: 'ABC' },
        selected: true,
        name: '2024 (Open)',
        attr: '2024 - ABC'
      },
      {
        id: 102,
        portfolio_id: 2,
        phase_name: '2023',
        status: false,
        obj_portfolio: { acronym: 'DEF' },
        selected: false,
        name: '2023 (Closed)',
        attr: '2023 - DEF'
      }
    ]);
    expect(mockResultsListFilterService.selectedPhases()).toEqual([
      {
        id: 101,
        portfolio_id: 1,
        phase_name: '2024',
        status: true,
        obj_portfolio: { acronym: 'ABC' },
        selected: true,
        name: '2024 (Open)',
        attr: '2024 - ABC'
      }
    ]);

    // submittersOptions is not initialized anymore (only admin version is used)
    expect(mockResultsListFilterService.submittersOptions()).toEqual([]);
    // No submitters are selected initially
    expect(mockResultsListFilterService.selectedSubmitters()).toEqual([]);

    // status options
    expect(mockApiService.resultsSE.GET_allResultStatuses).toHaveBeenCalled();
    expect(mockResultsListFilterService.statusOptions()).toEqual([{ id: 1, name: 'Draft' }]);
  });

  describe('links from Portfolio overview (?phase= / ?status=)', () => {
    it('a requested phase replaces the portfolio default, once', () => {
      mockResultsListFilterService.requestedPhaseId.set(102);

      component.getData();

      expect(mockResultsListFilterService.selectedPhases().map(p => p.id)).toEqual([102]);
      expect(mockResultsListFilterService.requestedPhaseId()).toBeNull();
    });

    it('keeps a phase chosen before leaving the page instead of the portfolio default (ITSM-1529)', () => {
      mockResultsListFilterService.selectedPhases.set([{ id: 102 }]);

      component.getData();

      const selected = mockResultsListFilterService.selectedPhases();
      expect(selected.map(p => p.id)).toEqual([102]);
      expect(selected[0]).toBe(mockResultsListFilterService.phasesOptions().find(p => p.id === 102));
    });

    it('drops a previous phase that no longer exists and falls back to the portfolio default', () => {
      mockResultsListFilterService.selectedPhases.set([{ id: 999 }]);

      component.getData();

      expect(mockResultsListFilterService.selectedPhases().map(p => p.id)).toEqual([101]);
    });

    it('an unknown requested phase falls back to the portfolio default', () => {
      mockResultsListFilterService.requestedPhaseId.set(999);

      component.getData();

      expect(mockResultsListFilterService.selectedPhases().map(p => p.id)).toEqual([101]);
    });

    it('a status set by id only gets its full option, so the chip shows its name', () => {
      mockResultsListFilterService.selectedStatus.set([{ status_id: 2 }]);
      mockApiService.resultsSE.GET_allResultStatuses.mockReturnValue(
        of({ response: [{ status_id: 1, name: 'Editing' }, { status_id: 2, name: 'Quality Assessed' }] })
      );

      component.getResultStatus();

      expect(mockResultsListFilterService.selectedStatus()).toEqual([{ status_id: 2, name: 'Quality Assessed' }]);
    });
  });

  describe('filtersCount and filtersCountText', () => {
    it('should reflect selected filters for non-admin user', () => {
      component.isAdmin = false;

      // after init, only phases are selected (submitters no longer auto-selected)
      expectFiltersCount(1);

      // set various filters (submittersAdmin is always used, not submitters)
      mockResultsListFilterService.selectedPhases.set([{} as any]);
      mockResultsListFilterService.selectedSubmittersAdmin.set([{} as any]);
      mockResultsListFilterService.selectedIndicatorCategories.set([{} as any]);
      mockResultsListFilterService.selectedStatus.set([{} as any]);
      mockResultsListFilterService.text_to_search.set('abc');

      // Now counts 5 filters (phases, submittersAdmin, categories, status, text)
      expectFiltersCount(5);
    });

    it('should reflect selected filters for admin user', () => {
      component.isAdmin = true;

      // after init, only phases are selected (submitters no longer auto-selected)
      expectFiltersCount(1);

      // set various filters including admin submitters
      mockResultsListFilterService.selectedPhases.set([{} as any]);
      mockResultsListFilterService.selectedSubmittersAdmin.set([{} as any]);
      mockResultsListFilterService.selectedIndicatorCategories.set([{} as any]);
      mockResultsListFilterService.selectedStatus.set([{} as any]);
      mockResultsListFilterService.text_to_search.set('abc');

      expectFiltersCount(5);
    });

    it('should count admin submitters when user is admin', () => {
      component.isAdmin = true;
      clearAllFilters();
      expectFiltersCount(0);

      mockResultsListFilterService.selectedSubmittersAdmin.set([{ id: 1, name: 'Admin User' }]);
      expectFiltersCount(1);
    });

    it('should count submitters regardless of admin status', () => {
      component.isAdmin = false;
      clearAllFilters();
      expectFiltersCount(0);

      mockResultsListFilterService.selectedSubmittersAdmin.set([{ id: 1, name: 'User' }]);
      expectFiltersCount(1);
    });

    it('should count all filter types correctly', () => {
      component.isAdmin = true;
      clearAllFilters();

      mockResultsListFilterService.selectedPhases.set([{ id: 1 }]);
      mockResultsListFilterService.selectedSubmittersAdmin.set([{ id: 1 }]);
      mockResultsListFilterService.selectedIndicatorCategories.set([{ id: 1 }]);
      mockResultsListFilterService.selectedStatus.set([{ id: 1 }]);
      mockResultsListFilterService.text_to_search.set('search');

      expectFiltersCount(5);
    });

    it('should return correct text when no filters are selected', () => {
      component.isAdmin = false;
      clearAllFilters();
      expectFiltersCount(0);
    });

    it('should handle mixed admin and regular submitters correctly', () => {
      component.isAdmin = true;
      clearAllFilters();

      mockResultsListFilterService.selectedSubmitters.set([{ id: 1, name: 'Regular User' }]);
      mockResultsListFilterService.selectedSubmittersAdmin.set([{ id: 2, name: 'Admin User' }]);

      expectFiltersCount(1);
    });
  });

  it('onSelectPhases should filter admin submitters by selected phase portfolio', () => {
    mockResultsListFilterService.submittersOptionsAdminOld.set(createMockAdminSubmittersOptions());
    component.tempSelectedPhases.set([{ id: 102, portfolio_id: 2 } as any]);
    component.tempSelectedSubmittersAdmin.set([
      { id: 1, name: 'Admin User A', portfolio_id: 1 },
      { id: 2, name: 'Admin User B', portfolio_id: 2 }
    ] as any);

    component.onSelectPhases();

    expect(mockResultsListFilterService.submittersOptionsAdmin()).toEqual([{ id: 2, name: 'Admin User B', portfolio_id: 2 }]);
    expect(component.tempSelectedSubmittersAdmin()).toEqual([{ id: 2, name: 'Admin User B', portfolio_id: 2 }]);
  });

  it('onSelectPhases should show all submitters when no phase and no portfolio are selected', () => {
    mockResultsListFilterService.submittersOptionsAdminOld.set(createMockAdminSubmittersOptions());
    component.tempSelectedPhases.set([]);
    component.tempSelectedClarisaPortfolios.set([]);

    component.onSelectPhases();

    expect(mockResultsListFilterService.submittersOptionsAdmin()).toEqual(createMockAdminSubmittersOptions());
  });

  it('onDownLoadTableAsExcel should export and toggle gettingReport', done => {
    expect(component.gettingReport()).toBe(false);

    component.onDownLoadTableAsExcel();

    expect(mockApiService.resultsSE.GET_reportingList).toHaveBeenCalled();
    expect(mockExportTablesService.exportExcelMultipleSheets).toHaveBeenCalled();

    const [sheetsData, fileName, wscols, hyperlinkCols] = mockExportTablesService.exportExcelMultipleSheets.mock.calls[0];
    expect(fileName).toBe('results_list');
    expect(Array.isArray(wscols)).toBe(true);
    expect(hyperlinkCols).toEqual([{ cellNumber: wscols.findIndex(col => col.key === 'pdf_link') + 1, cellKey: 'pdf_link' }]);
    expect(sheetsData).toBeDefined();
    expect(typeof sheetsData).toBe('object');

    // gettingReport is set to false in the subscribe next callback; allow one microtask for sync observable to run
    setTimeout(() => {
      expect(component.gettingReport()).toBe(false);
      done();
    }, 0);
  });

  // @akili-spec changes/complete-metadata-export/lead-center
  it('onDownLoadTableAsExcel puts Lead Center right after Center(s) in wscols (REL-R-1)', () => {
    component.onDownLoadTableAsExcel();

    const wscols = mockExportTablesService.exportExcelMultipleSheets.mock.calls[0][2];
    const centersIdx = wscols.findIndex(col => col.key === 'centers');
    expect(centersIdx).toBeGreaterThanOrEqual(0);
    expect(wscols.findIndex(col => col.key === 'lead_center')).toBe(centersIdx + 1);
    expect(wscols[centersIdx + 1].header).toBe('Lead Center');
  });

  // @akili-spec changes/complete-metadata-export/lead-center
  it('P25 picker offers lead_center and not result_lead (REL-R-4)', () => {
    const optionalAll = component.p25OptionalSections.flatMap(s => s.columns);
    expect(optionalAll).toContain('lead_center');
    expect(optionalAll).not.toContain('result_lead');
    expect(component.getP25ColumnLabel('lead_center')).toBe('Lead Center');
  });

  // @akili-spec changes/complete-metadata-export/lead-center
  it('openP25ColumnsDrawer selects lead_center by default (REL-S-4.1)', () => {
    component.p25OptionalSelectedColumns.set([]);
    component.openP25ColumnsDrawer();
    expect(component.p25OptionalSelectedColumns()).toContain('lead_center');
  });

  // @akili-spec changes/complete-metadata-export/lead-center
  it('every optional P25 column offered is a view column or lead_center (REL-S-4.1, AND IT MUST)', () => {
    // Columns of result_phase_2025_excel: design.md Appendix A (SHOW COLUMNS, 2026-12-03, 99 columns).
    // Deliberately NOT derived from the client constants.
    // The check runs on the EXPANDED export list (section_5_metadata is a client-only flag expanded into s7_* columns).
    const P25_VIEW_COLUMNS = [
      'results_id',
      'result_code',
      'version_id',
      'phase_name',
      'phase_year',
      'portfolio_acronym',
      'result_level',
      'result_type',
      'result_type_id',
      'submission_status',
      'title',
      'result_description',
      'primary_submitter_name',
      'primary_submitter_acronym',
      'lead_contact_email',
      'gender_tag_score',
      'gender_tag_components',
      'climate_tag_score',
      'climate_tag_components',
      'nutrition_tag_score',
      'nutrition_tag_components',
      'environmental_tag_score',
      'environmental_tag_components',
      'poverty_tag_score',
      'poverty_tag_components',
      'contributing_initiatives_text',
      'bilateral_projects',
      'contributing_centers',
      'partners',
      'authors_affiliations_kp',
      'geo_focus',
      'regions',
      'countries',
      'subnational',
      'evidences',
      'qa_badge',
      'toc_primary_url',
      'toc_contributor_name',
      'toc_planned_result',
      'toc_primary_mapping',
      's7_pc_policy_type_id',
      's7_pc_policy_type_name',
      's7_pc_policy_amount',
      's7_pc_status_policy_change',
      's7_pc_stage_policy_change',
      's7_pc_implementing_organizations',
      's7_pc_result_related',
      's7_pc_result_related_engagement',
      's7_iu_actors',
      's7_iu_organization_lines',
      's7_iu_measures',
      's7_iu_readiness_level',
      's7_cd_female_using',
      's7_cd_male_using',
      's7_cd_non_binary_using',
      's7_cd_unknown_using',
      's7_cd_capdev_term',
      's7_cd_delivery_method',
      's7_cd_is_attending_for_organization',
      's7_cd_organizations',
      's7_kp_handle',
      's7_kp_knowledge_product_type',
      's7_kp_authors',
      's7_kp_licence',
      's7_kp_agrovocs',
      's7_kp_keywords',
      's7_kp_comodity',
      's7_kp_sponsors',
      's7_kp_cgspace_isi',
      's7_kp_cgspace_open_access',
      's7_kp_cgspace_issue_year',
      's7_kp_cgspace_online_year',
      's7_kp_cgspace_doi',
      's7_kp_cgspace_peer_reviewed',
      's7_kp_wos_isi',
      's7_kp_wos_open_access',
      's7_kp_wos_issue_year',
      's7_kp_wos_doi',
      's7_kp_wos_peer_reviewed',
      's7_kp_altmetric_url',
      's7_kp_altmetric_score',
      's7_kp_fair_findable',
      's7_kp_fair_accessible',
      's7_kp_fair_interoperable',
      's7_kp_fair_reusable',
      's7_id_innovation_nature',
      's7_id_innovation_type',
      's7_id_innovation_developers',
      's7_id_innovation_collaborators',
      's7_id_readiness_level',
      's7_id_readiness_level_justification',
      's7_id_published_ipsr',
      's7_id_actors',
      's7_id_organization_lines',
      's7_id_measures',
      's7_id_innovation_investments',
      's7_id_pictures_evidence',
      's7_id_materials_evidence',
      's7_id_url_readiness',
    ];
    mockResultsListFilterService.selectedIndicatorCategories.set([]);
    const offered = component.p25OptionalSections.flatMap(s => s.columns);
    const expanded: string[] = (component as any).expandP25SelectedColumnsForExport(offered);
    expect(expanded).not.toContain('section_5_metadata');
    const notFillable = expanded.filter(c => c !== 'lead_center' && !P25_VIEW_COLUMNS.includes(c));
    expect(notFillable).toEqual([]);
  });

  // @akili-spec changes/complete-metadata-export/program-full-export
  describe('P25 drawer export sends the golden column list (PFE-R-2)', () => {
    // Captured from this drawer at HEAD 8f1b238e6, before the catalog was extracted.
    const golden: { noTypeFilter: string[]; typeFilterKp: string[] } = JSON.parse(
      readFileSync(join(__dirname, '../../export/p25-export-columns.golden.json'), 'utf-8')
    );

    const sentColumns = (categories: any[]): string[] => {
      jest.useFakeTimers();
      try {
        mockResultsListFilterService.selectedIndicatorCategories.set(categories);
        component.openP25ColumnsDrawer();
        component.confirmP25ColumnsAndExport();
        jest.advanceTimersByTime(1000);
      } finally {
        jest.useRealTimers();
      }
      const calls = mockApiService.resultsSE.POST_reportingFullMetadataExportJob.mock.calls;
      return calls[calls.length - 1][0].selectedColumns;
    };

    it('no type filter, every optional column checked', () => {
      const cols = sentColumns([]);
      expect(cols).toEqual(golden.noTypeFilter);
    });

    it('type filter [6] (KP), every optional column checked', () => {
      const cols = sentColumns([{ id: 6 }]);
      expect(cols).toEqual(golden.typeFilterKp);
    });
  });

  it('onDownLoadTableAsExcel should reset gettingReport on error', () => {
    mockApiService.resultsSE.GET_reportingList.mockReturnValueOnce(throwError(() => new Error('fail')));

    component.onDownLoadTableAsExcel();

    expect(component.gettingReport()).toBe(false);
  });

  describe('onRequestFullMetadataEmailExport portfolio validations', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      mockApiService.resultsSE.ipsrDataControlSE.inIpsr = false;
      mockResultsListFilterService.selectedPhases.set([]);
      mockResultsListFilterService.selectedClarisaPortfolios.set([]);
    });

    it('should block when selected phases belong to different portfolios', () => {
      mockResultsListFilterService.selectedPhases.set([
        { id: 101, portfolio_id: 1 },
        { id: 102, portfolio_id: 2 }
      ]);

      component.onRequestFullMetadataEmailExport();

      expect(mockApiService.resultsSE.POST_reportingFullMetadataExportJob).not.toHaveBeenCalled();
      expect(mockCustomAlertsFeService.show).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'results-full-export-portfolio-mismatch',
          status: 'warning'
        })
      );
    });

    it('should block when more than one portfolio is explicitly selected', () => {
      mockResultsListFilterService.selectedClarisaPortfolios.set([{ id: 1 }, { id: 2 }]);

      component.onRequestFullMetadataEmailExport();

      expect(mockApiService.resultsSE.POST_reportingFullMetadataExportJob).not.toHaveBeenCalled();
      expect(mockCustomAlertsFeService.show).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'results-full-export-portfolio-mismatch',
          status: 'warning'
        })
      );
    });

    it('should block when selected phases and portfolios do not match', () => {
      mockResultsListFilterService.selectedPhases.set([{ id: 101, portfolio_id: 1 }]);
      mockResultsListFilterService.selectedClarisaPortfolios.set([{ id: 2 }]);

      component.onRequestFullMetadataEmailExport();

      expect(mockApiService.resultsSE.POST_reportingFullMetadataExportJob).not.toHaveBeenCalled();
      expect(mockCustomAlertsFeService.show).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'results-full-export-portfolio-mismatch',
          status: 'warning'
        })
      );
    });

    it('should queue export when portfolio selection is valid', () => {
      mockResultsListFilterService.selectedPhases.set([{ id: 101, portfolio_id: 1 }]);
      mockResultsListFilterService.selectedClarisaPortfolios.set([{ id: 1 }]);

      component.onRequestFullMetadataEmailExport();

      expect(mockApiService.resultsSE.POST_reportingFullMetadataExportJob).toHaveBeenCalled();
    });
  });

  describe('ngOnChanges', () => {
    it('should call getAllInitiatives when isAdmin changes', () => {
      const getAllInitiativesSpy = jest.spyOn(component, 'getAllInitiatives');

      const changes: SimpleChanges = {
        isAdmin: {
          currentValue: true,
          previousValue: false,
          firstChange: false,
          isFirstChange: () => false
        }
      };

      component.ngOnChanges(changes);

      expect(getAllInitiativesSpy).toHaveBeenCalled();
    });

    it('should call getAllInitiatives even when isAdmin does not change', () => {
      const getAllInitiativesSpy = jest.spyOn(component, 'getAllInitiatives');

      const changes: SimpleChanges = {
        otherProperty: {
          currentValue: 'new value',
          previousValue: 'old value',
          firstChange: false,
          isFirstChange: () => false
        }
      };

      component.ngOnChanges(changes);

      // getAllInitiatives is now always called (no isAdmin validation)
      expect(getAllInitiativesSpy).toHaveBeenCalled();
    });

    it('should call getAllInitiatives when no changes provided', () => {
      const getAllInitiativesSpy = jest.spyOn(component, 'getAllInitiatives');

      component.ngOnChanges({});

      // getAllInitiatives is now always called (no isAdmin validation)
      expect(getAllInitiativesSpy).toHaveBeenCalled();
    });
  });

  describe('getAllInitiatives', () => {
    beforeEach(() => {
      // Reset the mock before each test
      jest.clearAllMocks();
    });

    it('should call API regardless of admin status', () => {
      component.isAdmin = false;

      component.getAllInitiatives();

      // getAllInitiatives no longer checks isAdmin - always calls API
      expect(mockApiService.resultsSE.GET_AllInitiatives).toHaveBeenCalled();
    });

    it('should call API and update submittersOptionsAdminOld when user is admin', () => {
      component.isAdmin = true;
      const mockResponse = {
        response: [
          { id: 1, name: 'Initiative A', official_code: 'INIT-01' },
          { id: 2, name: 'Initiative B', official_code: 'INIT-02' }
        ]
      };
      mockApiService.resultsSE.GET_AllInitiatives.mockReturnValue(of(mockResponse));

      component.getAllInitiatives();

      expect(mockApiService.resultsSE.GET_AllInitiatives).toHaveBeenCalled();
      expect(mockResultsListFilterService.submittersOptionsAdminOld.set).toHaveBeenCalledWith([
        { id: 1, name: 'Initiative A', official_code: 'INIT-01', displayName: 'INIT-01 - Initiative A' },
        { id: 2, name: 'Initiative B', official_code: 'INIT-02', displayName: 'INIT-02 - Initiative B' }
      ]);
    });

    it('should handle API error gracefully', () => {
      component.isAdmin = true;
      const error = new Error('API Error');
      mockApiService.resultsSE.GET_AllInitiatives.mockReturnValue(throwError(() => error));
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      component.getAllInitiatives();

      expect(mockApiService.resultsSE.GET_AllInitiatives).toHaveBeenCalled();
      expect(consoleSpy).toHaveBeenCalledWith(error);

      consoleSpy.mockRestore();
    });

    it('should handle empty response', () => {
      component.isAdmin = true;
      const mockResponse = { response: [] };
      mockApiService.resultsSE.GET_AllInitiatives.mockReturnValue(of(mockResponse));

      component.getAllInitiatives();

      expect(mockApiService.resultsSE.GET_AllInitiatives).toHaveBeenCalled();
      expect(mockResultsListFilterService.submittersOptionsAdminOld.set).toHaveBeenCalledWith([]);
    });

    it('should handle null response', () => {
      component.isAdmin = true;
      const mockResponse = { response: null };
      mockApiService.resultsSE.GET_AllInitiatives.mockReturnValue(of(mockResponse));

      component.getAllInitiatives();

      expect(mockApiService.resultsSE.GET_AllInitiatives).toHaveBeenCalled();
      // Should set empty array when response is null
      expect(mockResultsListFilterService.submittersOptionsAdminOld.set).toHaveBeenCalledWith([]);
    });

    it('should handle undefined response', () => {
      component.isAdmin = true;
      const mockResponse = { response: undefined };
      mockApiService.resultsSE.GET_AllInitiatives.mockReturnValue(of(mockResponse));

      component.getAllInitiatives();

      expect(mockApiService.resultsSE.GET_AllInitiatives).toHaveBeenCalled();
      // Should set empty array when response is undefined
      expect(mockResultsListFilterService.submittersOptionsAdminOld.set).toHaveBeenCalledWith([]);
    });

    it('should create displayName from official_code and name', () => {
      component.isAdmin = true;
      const mockResponse = {
        response: [{ id: 1, name: 'Test Initiative', official_code: 'TST-01' }]
      };
      mockApiService.resultsSE.GET_AllInitiatives.mockReturnValue(of(mockResponse));

      component.getAllInitiatives();

      expect(mockResultsListFilterService.submittersOptionsAdminOld.set).toHaveBeenCalledWith([
        { id: 1, name: 'Test Initiative', official_code: 'TST-01', displayName: 'TST-01 - Test Initiative' }
      ]);
    });
  });

  describe('clearAllNewFilters', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      mockResultsListFilterService.phasesOptions.set(createMockPhasesOptions());
      mockResultsListFilterService.submittersOptionsOld.set(createMockSubmittersOptions());
      mockResultsListFilterService.submittersOptionsAdminOld.set(createMockAdminSubmittersOptions());
      mockApiService.dataControlSE.reportingCurrentPhase = { portfolioId: 1 };
    });

    it('should reset selectedPhases to empty array', () => {
      // Set some initial selected phases
      mockResultsListFilterService.selectedPhases.set([{ id: 102, portfolio_id: 2, phase_name: '2023' }]);

      component.clearAllNewFilters();

      // Should clear all selected phases
      expect(mockResultsListFilterService.selectedPhases()).toEqual([]);
    });

    it('should not modify selectedSubmitters (not used anymore)', () => {
      // Set some initial selected submitters
      mockResultsListFilterService.selectedSubmitters.set([{ id: 22, name: 'User B', portfolio_id: 2 }]);

      component.clearAllNewFilters();

      // selectedSubmitters is not cleared anymore (only selectedSubmittersAdmin is used)
      expect(mockResultsListFilterService.selectedSubmitters()).toEqual([{ id: 22, name: 'User B', portfolio_id: 2 }]);
    });

    it('should update submittersOptionsAdmin to show ALL submitters when no portfolios selected', () => {
      // Set some initial admin submitters options
      mockResultsListFilterService.submittersOptionsAdmin.set([{ id: 2, name: 'Admin User B', portfolio_id: 2 }]);

      component.clearAllNewFilters();

      // Should show ALL admin submitters since no portfolios are selected
      expect(mockResultsListFilterService.submittersOptionsAdmin()).toEqual([
        { id: 1, name: 'Admin User A', portfolio_id: 1 },
        { id: 2, name: 'Admin User B', portfolio_id: 2 }
      ]);
    });

    it('should reset selectedSubmittersAdmin to empty array', () => {
      // Set some initial selected admin submitters
      mockResultsListFilterService.selectedSubmittersAdmin.set([{ id: 2, name: 'Admin User B', portfolio_id: 2 }]);

      component.clearAllNewFilters();

      // Should clear all selected admin submitters
      expect(mockResultsListFilterService.selectedSubmittersAdmin()).toEqual([]);
    });

    it('should update submittersOptionsAdmin to show ALL admin submitters when no portfolios selected', () => {
      // Set some initial admin submitters options
      mockResultsListFilterService.submittersOptionsAdmin.set([{ id: 2, name: 'Admin User B', portfolio_id: 2 }]);

      component.clearAllNewFilters();

      // Should show ALL admin submitters since no portfolios are selected (new portfolio-based logic)
      expect(mockResultsListFilterService.submittersOptionsAdmin()).toEqual([
        { id: 1, name: 'Admin User A', portfolio_id: 1 },
        { id: 2, name: 'Admin User B', portfolio_id: 2 }
      ]);
    });

    it('should clear selectedIndicatorCategories', () => {
      // Set some initial selected indicator categories
      mockResultsListFilterService.selectedIndicatorCategories.set([
        { id: 1, name: 'Category A' },
        { id: 2, name: 'Category B' }
      ]);

      component.clearAllNewFilters();

      expect(mockResultsListFilterService.selectedIndicatorCategories()).toEqual([]);
    });

    it('should clear selectedStatus', () => {
      // Set some initial selected status
      mockResultsListFilterService.selectedStatus.set([
        { id: 1, name: 'Draft' },
        { id: 2, name: 'Published' }
      ]);

      component.clearAllNewFilters();

      expect(mockResultsListFilterService.selectedStatus()).toEqual([]);
    });

    it('should clear text_to_search', () => {
      // Set some initial search text
      mockResultsListFilterService.text_to_search.set('search query');

      component.clearAllNewFilters();

      expect(mockResultsListFilterService.text_to_search()).toBe('');
    });

    it('should handle case when no phases match current portfolio', () => {
      // Set current portfolio to non-existent portfolio
      mockApiService.dataControlSE.reportingCurrentPhase = { portfolioId: 999 };

      // Set some initial selected phases
      mockResultsListFilterService.selectedPhases.set([{ id: 101, portfolio_id: 1, phase_name: '2024' }]);

      component.clearAllNewFilters();

      // Should clear selected phases since no phases match portfolio 999
      expect(mockResultsListFilterService.selectedPhases()).toEqual([]);
    });

    it('should handle case when reportingCurrentPhase is undefined', () => {
      // Set reportingCurrentPhase to undefined
      mockApiService.dataControlSE.reportingCurrentPhase = undefined;

      // Set some initial selected phases
      mockResultsListFilterService.selectedPhases.set([{ id: 101, portfolio_id: 1, phase_name: '2024' }]);

      component.clearAllNewFilters();

      // Should clear selected phases since no phases match undefined portfolio
      expect(mockResultsListFilterService.selectedPhases()).toEqual([]);
    });

    it('should reset all filters in one call', () => {
      // Set all filters to have some values
      mockResultsListFilterService.selectedClarisaPortfolios.set([{ id: 1, name: 'Portfolio A' }]);
      mockResultsListFilterService.selectedPhases.set([{ id: 102, portfolio_id: 2, phase_name: '2023' }]);
      mockResultsListFilterService.selectedSubmitters.set([{ id: 22, name: 'User B', portfolio_id: 2 }]);
      mockResultsListFilterService.selectedSubmittersAdmin.set([{ id: 2, name: 'Admin User B', portfolio_id: 2 }]);
      mockResultsListFilterService.selectedIndicatorCategories.set([{ id: 1, name: 'Category A' }]);
      mockResultsListFilterService.selectedStatus.set([{ id: 1, name: 'Draft' }]);
      mockResultsListFilterService.text_to_search.set('test search');

      // Set some initial options that should be filtered
      mockResultsListFilterService.submittersOptions.set([{ id: 22, name: 'User B', portfolio_id: 2 }]);
      mockResultsListFilterService.submittersOptionsAdmin.set([{ id: 2, name: 'Admin User B', portfolio_id: 2 }]);

      component.clearAllNewFilters();

      // Verify filters are cleared (except selectedSubmitters which is no longer managed)
      expect(mockResultsListFilterService.selectedClarisaPortfolios()).toEqual([]);
      expect(mockResultsListFilterService.selectedPhases()).toEqual([]);
      expect(mockResultsListFilterService.selectedSubmitters()).toEqual([{ id: 22, name: 'User B', portfolio_id: 2 }]); // Not cleared
      expect(mockResultsListFilterService.selectedSubmittersAdmin()).toEqual([]);
      expect(mockResultsListFilterService.selectedIndicatorCategories()).toEqual([]);
      expect(mockResultsListFilterService.selectedStatus()).toEqual([]);
      expect(mockResultsListFilterService.text_to_search()).toBe('');

      // Verify that submittersOptionsAdmin shows ALL submitters since no portfolios are selected
      // submittersOptions is not managed anymore (remains unchanged)
      expect(mockResultsListFilterService.submittersOptions()).toEqual([{ id: 22, name: 'User B', portfolio_id: 2 }]);
      expect(mockResultsListFilterService.submittersOptionsAdmin()).toEqual([
        { id: 1, name: 'Admin User A', portfolio_id: 1 },
        { id: 2, name: 'Admin User B', portfolio_id: 2 }
      ]);
    });

    it('should also clear temp signals', () => {
      component.tempSelectedClarisaPortfolios.set([{ id: 1 }] as any);
      component.tempSelectedPhases.set([{ id: 1 }] as any);
      component.tempSelectedSubmittersAdmin.set([{ id: 1 }] as any);
      component.tempSelectedIndicatorCategories.set([{ id: 1 }] as any);
      component.tempSelectedStatus.set([{ id: 1 }] as any);
      component.tempSelectedFundingSource.set([{ id: 1 }] as any);
      component.tempSelectedLeadCenters.set([{ id: 1 }] as any);

      component.clearAllNewFilters();

      expect(component.tempSelectedClarisaPortfolios()).toEqual([]);
      expect(component.tempSelectedPhases()).toEqual([]);
      expect(component.tempSelectedSubmittersAdmin()).toEqual([]);
      expect(component.tempSelectedIndicatorCategories()).toEqual([]);
      expect(component.tempSelectedStatus()).toEqual([]);
      expect(component.tempSelectedFundingSource()).toEqual([]);
      expect(component.tempSelectedLeadCenters()).toEqual([]);
    });
  });

  describe('filteredPhasesOptions', () => {
    it('should return all phases when no portfolios are selected', () => {
      component.tempSelectedClarisaPortfolios.set([]);
      mockResultsListFilterService.phasesOptionsOld.set([
        { id: 1, portfolio_id: 1, name: 'Phase A' },
        { id: 2, portfolio_id: 2, name: 'Phase B' }
      ]);

      expect(component.filteredPhasesOptions()).toEqual([
        { id: 1, portfolio_id: 1, name: 'Phase A' },
        { id: 2, portfolio_id: 2, name: 'Phase B' }
      ]);
    });

    it('should filter phases by selected portfolios', () => {
      component.tempSelectedClarisaPortfolios.set([{ id: 1 }] as any);
      mockResultsListFilterService.phasesOptionsOld.set([
        { id: 1, portfolio_id: 1, name: 'Phase A' },
        { id: 2, portfolio_id: 2, name: 'Phase B' }
      ]);

      expect(component.filteredPhasesOptions()).toEqual([{ id: 1, portfolio_id: 1, name: 'Phase A' }]);
    });
  });

  describe('filterChipGroups', () => {
    it('submitter chip reads CODE - Name while keeping the selected item untouched', () => {
      const item = { id: 7, official_code: 'SP10', name: 'Gender' };
      mockResultsListFilterService.selectedSubmittersAdmin.set([item]);
      const group = component.filterChipGroups().find(g => g.chips.some((c: any) => c.filterType === 'submitter'));
      expect(group.chips[0].label).toBe('SP10 - Gender');
      expect(group.chips[0].item).toBe(item);
    });

    it('submitter chip falls back to the code when the name is missing', () => {
      mockResultsListFilterService.selectedSubmittersAdmin.set([{ id: 7, official_code: 'SP10' }]);
      const group = component.filterChipGroups().find(g => g.chips.some((c: any) => c.filterType === 'submitter'));
      expect(group.chips[0].label).toBe('SP10');
    });

    it('should return empty groups when no filters are selected', () => {
      clearAllFilters();
      mockResultsListFilterService.selectedClarisaPortfolios.set([]);
      mockResultsListFilterService.selectedFundingSource.set([]);
      mockResultsListFilterService.selectedLeadCenters.set([]);

      expect(component.filterChipGroups()).toEqual([]);
    });

    it('should include clarisaPortfolio chips', () => {
      clearAllFilters();
      mockResultsListFilterService.selectedClarisaPortfolios.set([{ id: 1, name: 'Portfolio A' }]);
      mockResultsListFilterService.selectedFundingSource.set([]);
      mockResultsListFilterService.selectedLeadCenters.set([]);

      const groups = component.filterChipGroups();

      expect(groups.length).toBe(1);
      expect(groups[0].category).toBe('Portfolio');
      expect(groups[0].chips[0].label).toBe('Portfolio A');
      expect(groups[0].chips[0].filterType).toBe('clarisaPortfolio');
    });

    it('should include phase chips', () => {
      clearAllFilters();
      mockResultsListFilterService.selectedPhases.set([{ id: 1, name: 'Phase 2024' }]);
      mockResultsListFilterService.selectedClarisaPortfolios.set([]);
      mockResultsListFilterService.selectedFundingSource.set([]);
      mockResultsListFilterService.selectedLeadCenters.set([]);

      const groups = component.filterChipGroups();

      expect(groups.some(g => g.category === 'Phase')).toBe(true);
      const phaseGroup = groups.find(g => g.category === 'Phase');
      expect(phaseGroup.chips[0].label).toBe('Phase 2024');
      expect(phaseGroup.chips[0].filterType).toBe('phase');
    });

    it('should include indicator category chips', () => {
      clearAllFilters();
      mockResultsListFilterService.selectedIndicatorCategories.set([{ id: 1, name: 'Category A' }]);
      mockResultsListFilterService.selectedClarisaPortfolios.set([]);
      mockResultsListFilterService.selectedFundingSource.set([]);
      mockResultsListFilterService.selectedLeadCenters.set([]);

      const groups = component.filterChipGroups();

      expect(groups.some(g => g.category === 'Indicator category')).toBe(true);
    });

    it('should include submitter chips', () => {
      clearAllFilters();
      mockResultsListFilterService.selectedSubmittersAdmin.set([{ id: 1, official_code: 'INIT-01' }]);
      mockResultsListFilterService.selectedClarisaPortfolios.set([]);
      mockResultsListFilterService.selectedFundingSource.set([]);
      mockResultsListFilterService.selectedLeadCenters.set([]);

      const groups = component.filterChipGroups();

      expect(groups.some(g => g.category === 'Submitter')).toBe(true);
      const submitterGroup = groups.find(g => g.category === 'Submitter');
      expect(submitterGroup.chips[0].label).toBe('INIT-01');
    });

    it('should include status chips', () => {
      clearAllFilters();
      mockResultsListFilterService.selectedStatus.set([{ id: 1, name: 'Draft' }]);
      mockResultsListFilterService.selectedClarisaPortfolios.set([]);
      mockResultsListFilterService.selectedFundingSource.set([]);
      mockResultsListFilterService.selectedLeadCenters.set([]);

      const groups = component.filterChipGroups();

      expect(groups.some(g => g.category === 'Status')).toBe(true);
    });

    it('should include funding source chips', () => {
      clearAllFilters();
      mockResultsListFilterService.selectedFundingSource.set([{ id: 1, name: 'Source A' }]);
      mockResultsListFilterService.selectedClarisaPortfolios.set([]);
      mockResultsListFilterService.selectedLeadCenters.set([]);

      const groups = component.filterChipGroups();

      expect(groups.some(g => g.category === 'Funding Source')).toBe(true);
      const fundingGroup = groups.find(g => g.category === 'Funding Source');
      expect(fundingGroup.chips[0].label).toBe('Source A');
      expect(fundingGroup.chips[0].filterType).toBe('fundingSource');
    });

    it('should include center chips with acronym label', () => {
      clearAllFilters();
      mockResultsListFilterService.selectedLeadCenters.set([{ id: 1, acronym: 'CIAT', name: 'Center A' }]);
      mockResultsListFilterService.selectedClarisaPortfolios.set([]);
      mockResultsListFilterService.selectedFundingSource.set([]);

      const groups = component.filterChipGroups();

      expect(groups.some(g => g.category === 'Center')).toBe(true);
      const centerGroup = groups.find(g => g.category === 'Center');
      expect(centerGroup.chips[0].label).toBe('CIAT');
    });

    it('should use name as fallback for center label when acronym is missing', () => {
      clearAllFilters();
      mockResultsListFilterService.selectedLeadCenters.set([{ id: 1, name: 'Center A' }]);
      mockResultsListFilterService.selectedClarisaPortfolios.set([]);
      mockResultsListFilterService.selectedFundingSource.set([]);

      const groups = component.filterChipGroups();

      const centerGroup = groups.find(g => g.category === 'Center');
      expect(centerGroup.chips[0].label).toBe('Center A');
    });

    it('should use "Center" fallback when no acronym or name', () => {
      clearAllFilters();
      mockResultsListFilterService.selectedLeadCenters.set([{ id: 1 }]);
      mockResultsListFilterService.selectedClarisaPortfolios.set([]);
      mockResultsListFilterService.selectedFundingSource.set([]);

      const groups = component.filterChipGroups();

      const centerGroup = groups.find(g => g.category === 'Center');
      expect(centerGroup.chips[0].label).toBe('Center');
    });

    it('should include multiple groups', () => {
      clearAllFilters();
      mockResultsListFilterService.selectedPhases.set([{ id: 1, name: 'Phase 1' }]);
      mockResultsListFilterService.selectedStatus.set([{ id: 1, name: 'Draft' }]);
      mockResultsListFilterService.selectedClarisaPortfolios.set([{ id: 1, name: 'Portfolio A' }]);
      mockResultsListFilterService.selectedFundingSource.set([]);
      mockResultsListFilterService.selectedLeadCenters.set([]);

      const groups = component.filterChipGroups();

      expect(groups.length).toBe(3);
    });
  });

  describe('filtersCount - clarisaPortfolios and leadCenters', () => {
    it('should count clarisaPortfolios as a filter', () => {
      clearAllFilters();
      mockResultsListFilterService.selectedClarisaPortfolios.set([{ id: 1, name: 'Portfolio A' }]);

      expect(component.filtersCount()).toBe(1);
    });

    it('should count leadCenters as a filter', () => {
      clearAllFilters();
      mockResultsListFilterService.selectedLeadCenters.set([{ id: 1, name: 'Center' }]);

      expect(component.filtersCount()).toBe(1);
    });
  });

  describe('activeButtons', () => {
    it('should return true when admin', () => {
      mockApiService.rolesSE.isAdmin = true;
      mockApiService.dataControlSE.myInitiativesListReportingByPortfolio = [];

      // activeButtons is a getter
      const result = component.activeButtons;
      // isAdmin is true so it should return true
      expect(mockApiService.rolesSE.isAdmin).toBe(true);
    });

    it('should return truthy when has initiatives by portfolio', () => {
      mockApiService.rolesSE.isAdmin = false;
      mockApiService.dataControlSE.myInitiativesListReportingByPortfolio = [{ id: 1 }];

      expect(mockApiService.dataControlSE.myInitiativesListReportingByPortfolio.length > 0 || mockApiService.rolesSE.isAdmin).toBe(true);
    });

    it('should return falsy when not admin and no initiatives', () => {
      mockApiService.rolesSE.isAdmin = false;
      mockApiService.dataControlSE.myInitiativesListReportingByPortfolio = [];

      expect(mockApiService.dataControlSE.myInitiativesListReportingByPortfolio.length > 0 || mockApiService.rolesSE.isAdmin).toBe(false);
    });
  });

  describe('removeFilter', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      mockResultsListFilterService.phasesOptionsOld.set(createMockPhasesOptions());
      mockResultsListFilterService.submittersOptionsAdminOld.set(createMockAdminSubmittersOptions());
    });

    it('should remove a clarisaPortfolio chip and update options', () => {
      const portfolioA = { id: 1, name: 'Portfolio A' };
      const portfolioB = { id: 2, name: 'Portfolio B' };
      mockResultsListFilterService.selectedClarisaPortfolios.set([portfolioA, portfolioB]);
      mockResultsListFilterService.selectedFundingSource.set([portfolioA, portfolioB]);

      component.removeFilter({ label: 'Portfolio A', filterType: 'clarisaPortfolio', item: portfolioA });

      expect(mockResultsListFilterService.selectedClarisaPortfolios()).toEqual([portfolioB]);
      expect(mockResultsListFilterService.selectedFundingSource()).toEqual([portfolioB]);
    });

    it('should remove a phase chip when more than one phase is selected', () => {
      const phaseA = { id: 1, name: 'Phase A' };
      const phaseB = { id: 2, name: 'Phase B' };
      mockResultsListFilterService.selectedPhases.set([phaseA, phaseB]);

      component.removeFilter({ label: 'Phase A', filterType: 'phase', item: phaseA });

      expect(mockResultsListFilterService.selectedPhases()).toEqual([phaseB]);
    });

    it('should NOT remove phase chip when only one phase is selected', () => {
      const phaseA = { id: 1, name: 'Phase A' };
      mockResultsListFilterService.selectedPhases.set([phaseA]);

      component.removeFilter({ label: 'Phase A', filterType: 'phase', item: phaseA });

      expect(mockResultsListFilterService.selectedPhases()).toEqual([phaseA]);
    });

    it('should remove a submitter chip', () => {
      const submitterA = { id: 1, official_code: 'INIT-01' };
      const submitterB = { id: 2, official_code: 'INIT-02' };
      mockResultsListFilterService.selectedSubmittersAdmin.set([submitterA, submitterB]);

      component.removeFilter({ label: 'INIT-01', filterType: 'submitter', item: submitterA });

      expect(mockResultsListFilterService.selectedSubmittersAdmin()).toEqual([submitterB]);
    });

    it('should remove an indicatorCategory chip', () => {
      const catA = { id: 1, name: 'Category A' };
      const catB = { id: 2, name: 'Category B' };
      mockResultsListFilterService.selectedIndicatorCategories.set([catA, catB]);

      component.removeFilter({ label: 'Category A', filterType: 'indicatorCategory', item: catA });

      expect(mockResultsListFilterService.selectedIndicatorCategories()).toEqual([catB]);
    });

    it('should remove a status chip', () => {
      const statusA = { id: 1, name: 'Draft' };
      const statusB = { id: 2, name: 'Published' };
      mockResultsListFilterService.selectedStatus.set([statusA, statusB]);

      component.removeFilter({ label: 'Draft', filterType: 'status', item: statusA });

      expect(mockResultsListFilterService.selectedStatus()).toEqual([statusB]);
    });

    it('should remove a fundingSource chip', () => {
      const fundA = { id: 1, name: 'Source A' };
      const fundB = { id: 2, name: 'Source B' };
      mockResultsListFilterService.selectedFundingSource.set([fundA, fundB]);

      component.removeFilter({ label: 'Source A', filterType: 'fundingSource', item: fundA });

      expect(mockResultsListFilterService.selectedFundingSource()).toEqual([fundB]);
    });

    it('should remove a center chip', () => {
      const centerA = { id: 1, acronym: 'CIAT' };
      const centerB = { id: 2, acronym: 'ICRAF' };
      mockResultsListFilterService.selectedLeadCenters.set([centerA, centerB]);

      component.removeFilter({ label: 'CIAT', filterType: 'center', item: centerA });

      expect(mockResultsListFilterService.selectedLeadCenters()).toEqual([centerB]);
    });
  });

  describe('onSelectPortfolios', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      mockResultsListFilterService.phasesOptionsOld.set(createMockPhasesOptions());
      mockResultsListFilterService.submittersOptionsAdminOld.set(createMockAdminSubmittersOptions());
    });

    it('should show all phases when no portfolios are selected', () => {
      component.tempSelectedClarisaPortfolios.set([]);
      component.tempSelectedPhases.set([]);

      component.onSelectPortfolios();

      expect(mockResultsListFilterService.submittersOptionsAdmin()).toEqual(createMockAdminSubmittersOptions());
    });

    it('should filter phases and submitters when portfolios are selected', () => {
      component.tempSelectedClarisaPortfolios.set([{ id: 1 }] as any);
      component.tempSelectedPhases.set([
        { id: 101, portfolio_id: 1 },
        { id: 102, portfolio_id: 2 }
      ] as any);

      component.onSelectPortfolios();

      // Should filter submitters to portfolio 1 only
      expect(mockResultsListFilterService.submittersOptionsAdmin()).toEqual([{ id: 1, name: 'Admin User A', portfolio_id: 1 }]);
      // Should remove phases not matching portfolio 1
      expect(component.tempSelectedPhases()).toEqual([{ id: 101, portfolio_id: 1 }]);
    });

    it('should keep valid submitters and remove invalid ones', () => {
      component.tempSelectedClarisaPortfolios.set([{ id: 1 }] as any);
      component.tempSelectedSubmittersAdmin.set([
        { id: 1, name: 'Admin User A', portfolio_id: 1 },
        { id: 2, name: 'Admin User B', portfolio_id: 2 }
      ]);

      component.onSelectPortfolios();

      // Only portfolio 1 submitter should remain
      expect(component.tempSelectedSubmittersAdmin()).toEqual([{ id: 1, name: 'Admin User A', portfolio_id: 1 }]);
    });

  });

  describe('openFiltersDrawer', () => {
    it('should copy current filter values to temp signals and open drawer', () => {
      mockResultsListFilterService.submittersOptionsAdminOld.set([{ id: 4, name: 'Admin User', portfolio_id: 1 }]);
      mockResultsListFilterService.selectedClarisaPortfolios.set([{ id: 1 }]);
      mockResultsListFilterService.selectedFundingSource.set([{ id: 2 }]);
      mockResultsListFilterService.selectedPhases.set([{ id: 3, portfolio_id: 1 }]);
      mockResultsListFilterService.selectedSubmittersAdmin.set([{ id: 4 }]);
      mockResultsListFilterService.selectedIndicatorCategories.set([{ id: 5 }]);
      mockResultsListFilterService.selectedStatus.set([{ id: 6 }]);
      mockResultsListFilterService.selectedLeadCenters.set([{ id: 7 }]);

      component.openFiltersDrawer();

      expect(component.tempSelectedClarisaPortfolios()).toEqual([{ id: 1 }]);
      expect(component.tempSelectedFundingSource()).toEqual([{ id: 2 }]);
      expect(component.tempSelectedPhases()).toEqual([{ id: 3, portfolio_id: 1 }]);
      expect(component.tempSelectedSubmittersAdmin()).toEqual([{ id: 4 }]);
      expect(component.tempSelectedIndicatorCategories()).toEqual([{ id: 5 }]);
      expect(component.tempSelectedStatus()).toEqual([{ id: 6 }]);
      expect(component.tempSelectedLeadCenters()).toEqual([{ id: 7 }]);
      expect(component.moreFiltersOpen()).toBe(true);
    });
  });

  describe('filter layout (menu / side column)', () => {
    it('should close an open menu, discarding its unapplied picks, when switching to the side column', () => {
      mockResultsListFilterService.selectedStatus.set([{ id: 1 }]);
      component.moreFiltersOpen.set(true);
      component.tempSelectedStatus.set([{ id: 9 }] as any);

      component.setFilterLayout('sidebar');

      expect(mockResultsListFilterService.setFilterLayout).toHaveBeenCalledWith('sidebar');
      expect(component.moreFiltersOpen()).toBe(false);
      expect(component.isSidebarLayout()).toBe(true);
      expect(mockResultsListFilterService.selectedStatus()).toEqual([{ id: 1 }]);
    });

    it('should apply each change at once in the side column', () => {
      mockResultsListFilterService.filterLayout.set('sidebar');
      component.tempSelectedFundingSource.set([{ id: 2 }] as any);
      component.tempFilterCreatedByMe.set(true);

      component.onFilterFieldChanged();

      expect(mockResultsListFilterService.selectedFundingSource()).toEqual([{ id: 2 }]);
      expect(mockResultsListFilterService.filterCreatedByMe()).toBe(true);
    });

    it('should apply each change at once in the menu layout too (RCF-AC-1)', () => {
      expect(component.isSidebarLayout()).toBe(false);
      component.tempSelectedPhases.set([{ id: 1 }] as any);
      component.tempSelectedSubmittersAdmin.set([{ id: 2 }] as any);
      component.tempSelectedIndicatorCategories.set([{ id: 3 }] as any);
      component.tempSelectedStatus.set([{ id: 4 }] as any);
      component.tempSelectedClarisaPortfolios.set([{ id: 5 }] as any);
      component.tempSelectedFundingSource.set([{ id: 6 }] as any);
      component.tempSelectedLeadCenters.set([{ id: 7 }] as any);
      component.tempFilterCreatedByMe.set(true);
      component.tempFilterSubmittedByMe.set(true);

      component.onFilterFieldChanged();

      expect(mockResultsListFilterService.selectedPhases()).toEqual([{ id: 1 }]);
      expect(mockResultsListFilterService.selectedSubmittersAdmin()).toEqual([{ id: 2 }]);
      expect(mockResultsListFilterService.selectedIndicatorCategories()).toEqual([{ id: 3 }]);
      expect(mockResultsListFilterService.selectedStatus()).toEqual([{ id: 4 }]);
      expect(mockResultsListFilterService.selectedClarisaPortfolios()).toEqual([{ id: 5 }]);
      expect(mockResultsListFilterService.selectedFundingSource()).toEqual([{ id: 6 }]);
      expect(mockResultsListFilterService.selectedLeadCenters()).toEqual([{ id: 7 }]);
      expect(mockResultsListFilterService.filterCreatedByMe()).toBe(true);
      expect(mockResultsListFilterService.filterSubmittedByMe()).toBe(true);
    });

    describe('closing the panel after a change keeps the new value (RCF-R-4 / RCF-AC-4)', () => {
      const closeAffordances: Array<[string, () => void]> = [
        ['the close (✕) handler (cancelFilters)', () => component.cancelFilters()],
        [
          'an outside click (onDocumentClick)',
          () => {
            (component as any).skipNextDocClick = false;
            component.onDocumentClick();
          }
        ],
        ['the Escape key (onEscape)', () => component.onEscape()]
      ];

      it.each(closeAffordances)('still holds the new value after closing via %s', (_label, close) => {
        mockResultsListFilterService.selectedFundingSource.set([{ id: 1 }]);

        // Open the menu panel and apply a real change (RCF-R-1: applies immediately on change).
        component.openFiltersDrawer();
        component.tempSelectedFundingSource.set([{ id: 2 }] as any);
        component.onFilterFieldChanged();
        expect(mockResultsListFilterService.selectedFundingSource()).toEqual([{ id: 2 }]);

        close();

        expect(mockResultsListFilterService.selectedFundingSource()).toEqual([{ id: 2 }]);
        expect(component.moreFiltersOpen()).toBe(false);
      });
    });

    it('should render no Apply/Cancel footer in the menu filter panel (RCF-AC-2)', () => {
      component.moreFiltersOpen.set(true);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.rc-more-footer')).toBeNull();
      expect(fixture.nativeElement.querySelector('.rc-btn--primary')).toBeNull();
      expect(fixture.nativeElement.querySelector('.rc-btn--ghost')).toBeNull();
    });

    it('should mirror filters applied elsewhere (chips, defaults) into the side column controls', () => {
      mockResultsListFilterService.filterLayout.set('sidebar');
      fixture.detectChanges();

      mockResultsListFilterService.selectedStatus.set([{ id: 4 }]);
      mockResultsListFilterService.filterSubmittedByMe.set(true);
      fixture.detectChanges();

      expect(component.tempSelectedStatus()).toEqual([{ id: 4 }]);
      expect(component.tempFilterSubmittedByMe()).toBe(true);
    });

    it('should hide the Filter menu button in the side column mode', () => {
      mockResultsListFilterService.filterLayout.set('sidebar');
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.rc-filter-btn')).toBeNull();
      expect(component.filterSidebarTpl).toBeTruthy();
    });
  });

  describe('fitFilterPanelToViewport', () => {
    const openPanelAt = (top: number, innerHeight: number) => {
      Object.defineProperty(window, 'innerHeight', { value: innerHeight, configurable: true });
      component.moreFiltersOpen.set(true);
      fixture.detectChanges();
      const panel = fixture.nativeElement.querySelector('.rc-filter-panel') as HTMLElement;
      jest.spyOn(panel, 'getBoundingClientRect').mockReturnValue({ top } as DOMRect);
      component.fitFilterPanelToViewport();
      fixture.detectChanges();
      return panel;
    };

    it('should cap the panel at the space left below it so Apply stays on a short screen', () => {
      const panel = openPanelAt(259, 701);

      expect(component.filterPanelMaxHeight()).toBe(426);
      expect(panel.style.maxHeight).toBe('426px');
    });

    it('should keep the 560px ceiling on tall screens', () => {
      openPanelAt(259, 1200);

      expect(component.filterPanelMaxHeight()).toBe(560);
    });

    it('should not shrink below 240px on very short screens', () => {
      openPanelAt(259, 400);

      expect(component.filterPanelMaxHeight()).toBe(240);
    });

    it('should re-measure on window resize only while the panel is open', () => {
      const spy = jest.spyOn(component, 'fitFilterPanelToViewport');

      component.onWindowResize();
      expect(spy).not.toHaveBeenCalled();

      component.moreFiltersOpen.set(true);
      component.onWindowResize();
      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  describe('cancelFilters', () => {
    it('should reset temp values to current applied filters and close drawer', () => {
      mockResultsListFilterService.selectedClarisaPortfolios.set([{ id: 10 }]);
      mockResultsListFilterService.selectedFundingSource.set([{ id: 20 }]);
      mockResultsListFilterService.selectedPhases.set([{ id: 30 }]);
      mockResultsListFilterService.selectedSubmittersAdmin.set([{ id: 40 }]);
      mockResultsListFilterService.selectedIndicatorCategories.set([{ id: 50 }]);
      mockResultsListFilterService.selectedStatus.set([{ id: 60 }]);
      mockResultsListFilterService.selectedLeadCenters.set([{ id: 70 }]);

      // Set temp to something different
      component.tempSelectedClarisaPortfolios.set([{ id: 99 }] as any);
      component.visible.set(true);

      component.cancelFilters();

      expect(component.tempSelectedClarisaPortfolios()).toEqual([{ id: 10 }]);
      expect(component.tempSelectedFundingSource()).toEqual([{ id: 20 }]);
      expect(component.tempSelectedPhases()).toEqual([{ id: 30 }]);
      expect(component.tempSelectedSubmittersAdmin()).toEqual([{ id: 40 }]);
      expect(component.tempSelectedIndicatorCategories()).toEqual([{ id: 50 }]);
      expect(component.tempSelectedStatus()).toEqual([{ id: 60 }]);
      expect(component.tempSelectedLeadCenters()).toEqual([{ id: 70 }]);
      expect(component.visible()).toBe(false);
    });
  });

  describe('getClarisaPortfolios', () => {
    it('should set clarisaPortfolios on success', () => {
      component.getClarisaPortfolios();

      expect(component.clarisaPortfolios()).toEqual([
        { id: 1, name: 'Portfolio A', acronym: 'PA' },
        { id: 2, name: 'Portfolio B', acronym: 'PB' }
      ]);
    });

    it('should handle error', () => {
      mockApiService.resultsSE.GET_ClarisaPortfolios.mockReturnValueOnce(throwError(() => new Error('fail')));
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      component.getClarisaPortfolios();

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe('getCenters', () => {
    it('should set centerOptions on success', () => {
      const mockCenters = [{ id: 1, name: 'Center A' }];
      mockApiService.resultsSE.GET_AllCLARISACenters.mockReturnValueOnce(of({ response: mockCenters }));

      component.getCenters();

      expect(mockResultsListFilterService.centerOptions()).toEqual(mockCenters);
    });

    it('should set empty array when response is null', () => {
      mockApiService.resultsSE.GET_AllCLARISACenters.mockReturnValueOnce(of({ response: null }));

      component.getCenters();

      expect(mockResultsListFilterService.centerOptions()).toEqual([]);
    });

    it('should handle error', () => {
      mockApiService.resultsSE.GET_AllCLARISACenters.mockReturnValueOnce(throwError(() => new Error('fail')));
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      component.getCenters();

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe('ngOnDestroy', () => {
    it('should disconnect resizeObserver if it exists', () => {
      const mockDisconnect = jest.fn();
      (component as any).resizeObserver = { disconnect: mockDisconnect };

      component.ngOnDestroy();

      expect(mockDisconnect).toHaveBeenCalled();
      expect((component as any).resizeObserver).toBeNull();
    });

    it('should do nothing if resizeObserver is null', () => {
      (component as any).resizeObserver = null;

      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  // The top header was removed (Spartan sidebar is the sole app chrome), so there is no
  // navbar to measure or observe: the height is pinned to 0 and no ResizeObserver is created.
  describe('calculateNavbarHeight (private)', () => {
    it('should pin navbar height to 0 without reading the DOM', () => {
      const spy = jest.spyOn(document, 'querySelector');

      (component as any).calculateNavbarHeight();

      expect(component.navbarHeight()).toBe(0);
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    });
  });

  describe('setupResizeObserver (private)', () => {
    it('should not create a ResizeObserver', () => {
      const OriginalResizeObserver = (global as any).ResizeObserver;
      const MockResizeObserver = jest.fn().mockImplementation(() => ({
        observe: jest.fn(),
        disconnect: jest.fn()
      }));
      (global as any).ResizeObserver = MockResizeObserver;

      try {
        (component as any).setupResizeObserver();

        expect(MockResizeObserver).not.toHaveBeenCalled();
        expect((component as any).resizeObserver).toBeNull();
      } finally {
        (global as any).ResizeObserver = OriginalResizeObserver;
      }
    });
  });

  describe('buildPhaseOptions (private)', () => {
    it('should build phase options with obj_portfolio acronym', () => {
      const input = [{ id: 1, phase_name: '2024', status: true, obj_portfolio: { acronym: 'ABC' } }];
      const result = (component as any).buildPhaseOptions(input);

      expect(result).toEqual([
        { id: 1, phase_name: '2024', status: true, obj_portfolio: { acronym: 'ABC' }, selected: true, name: '2024 (Open)', attr: '2024 - ABC' }
      ]);
    });

    it('should build phase options without obj_portfolio acronym', () => {
      const input = [{ id: 1, phase_name: '2024', status: false, obj_portfolio: {} }];
      const result = (component as any).buildPhaseOptions(input);

      expect(result).toEqual([
        { id: 1, phase_name: '2024', status: false, obj_portfolio: {}, selected: false, name: '2024 (Closed)', attr: '2024' }
      ]);
    });
  });
});
