import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RC_COLUMNS, RC_COLUMN_WIDTHS_STORAGE_KEY, ResultsListComponent } from './results-list.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ResultsListFilterPipe } from './pipes/results-list-filter.pipe';
import { ResultsToUpdateModalComponent } from './components/results-to-update-modal/results-to-update-modal.component';
import { ResultsToUpdateFilterPipe } from './components/results-to-update-modal/results-to-update-filter.pipe';
import { ResultsListFiltersComponent } from './components/results-list-filters/results-list-filters.component';
import { ReportNewResultButtonComponent } from './components/report-new-result-button/report-new-result-button.component';
import { of, throwError } from 'rxjs';
import { ApiService } from '../../../../../../shared/services/api/api.service';
import { ShareRequestModalService } from '../../../result-detail/components/share-request-modal/share-request-modal.service';
import { ResultLevelService } from '../../../result-creator/services/result-level.service';
import { RetrieveModalService } from '../../../result-detail/components/retrieve-modal/retrieve-modal.service';
import { ExportTablesService } from '../../../../../../shared/services/export-tables.service';
import { ResultsListService } from './services/results-list.service';
import { ChangePhaseModalComponent } from '../../../../../../shared/components/change-phase-modal/change-phase-modal.component';
import { ResultsListFilterService } from './services/results-list-filter.service';
import { PhasesService } from '../../../../../../shared/services/global/phases.service';
import { ResultsNotificationsService } from '../results-notifications/results-notifications.service';
import { Component, NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ReportingGuideService } from '../../../../../result-framework-reporting/pages/dashboard-lab/services/reporting-guide.service';

jest.useFakeTimers();

/**
 * Stub for <app-pr-table>. In Angular 21 the zone tick during jest.runAllTimers() renders the
 * template, so the `#table` ViewChild resolves during change detection. Without a real component
 * on that element it would resolve to the native element (no `.reset()`), crashing the effects.
 * This stub gives the ViewChild an instance with the `reset()` method the component calls.
 */
@Component({
  selector: 'app-pr-table',
  template: '',
  standalone: true
})
class PrTableStubComponent {
  reset = jest.fn();
}

describe('ResultsListComponent', () => {
  let component: ResultsListComponent;
  let fixture: ComponentFixture<ResultsListComponent>;
  const originalGetElementById = document.getElementById.bind(document);
  let mockApiService: any;
  let mockShareRequestModalService: any;
  let mockResultLevelService: any;
  let mockRetrieveModalService: any;
  let mockExportTablesService: any;
  let mockResultsListService: any;
  let mockResultsListFilterService: any;
  let mockPhasesService: any;
  let mockResultsNotificationsService: any;
  let mockTable: any;
  let mockReportingGuideService: { startResultsCenterTour: jest.Mock };

  beforeEach(async () => {
    mockApiService = {
      shouldShowUpdate: jest.fn(),
      canUpdateBilateral: jest.fn().mockReturnValue(false),
      updateResultsList: jest.fn(),
      buildResultsListSearchParams: jest.fn(() => undefined),
      resultsSE: {
        GET_reportingList: () => of({ response: [] }),
        PATCH_DeleteResult: () => of({}),
        GET_TypeByResultLevel: () => of({}),
        GET_versioning: () => of({ response: [{ phase_year: 2023 }] }),
        GET_allRequest: () => of({}),
        GET_requestStatus: () => of({}),
        // Methods consumed by the child <app-results-list-filters> during render (ngOnChanges/ngOnInit)
        GET_AllInitiatives: () => of({ response: [] }),
        GET_ClarisaPortfolios: () => of([]),
        GET_AllCLARISACenters: () => of({ response: [] }),
        GET_allResultStatuses: () => of({ response: [] }),
        ipsrDataControlSE: { inIpsr: false },
        currentResultId: 1
      },
      dataControlSE: {
        getCurrentPhases: jest.fn(() => of({})),
        reportingCurrentPhase: { phaseYear: 2024 },
        currentResult: {
          phase_year: 2023
        },
        currentResultSignal: signal({}),
        resultsListSignal: signal([]),
        resultsListNoDataMessage: signal(''),
        myInitiativesList: [
          { id: 1, selected: false },
          { id: 2, selected: false }
        ],
        showShareRequest: false,
        chagePhaseModal: false
      },
      alertsFe: {
        show: jest.fn().mockImplementationOnce((config, callback) => {
          callback();
        })
      },
      rolesSE: {
        isAdmin: false
      },
      updateUserData: jest.fn()
    };

    mockShareRequestModalService = {
      inNotifications: true
    };

    mockResultLevelService = {
      removeResultTypes: jest.fn(),
      currentResultLevelIdSignal: signal(null)
    };

    mockRetrieveModalService = {
      title: ''
    };

    mockExportTablesService = {
      exportExcel: jest.fn()
    };

    mockResultsListService = {
      showDeletingResultSpinner: false
    };

    // Use a real ResultsListFilterService instance: the child <app-results-list-filters> renders
    // during zone ticks and calls `.set()` on these signals (which jest.fn stubs don't have).
    // Real signals default to the same empty values the previous stubs returned.
    mockResultsListFilterService = new ResultsListFilterService();

    mockPhasesService = {};

    mockResultsNotificationsService = {};

    mockTable = {
      reset: jest.fn()
    };

    mockReportingGuideService = {
      startResultsCenterTour: jest.fn()
    };

    await TestBed.configureTestingModule({
      declarations: [
        ResultsListComponent,
        ResultsListFilterPipe,
        ResultsToUpdateModalComponent,
        ResultsToUpdateFilterPipe,
        ReportNewResultButtonComponent,
        ChangePhaseModalComponent
      ],
      imports: [HttpClientTestingModule, ResultsListFiltersComponent, PrTableStubComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: ApiService, useValue: mockApiService },
        { provide: ShareRequestModalService, useValue: mockShareRequestModalService },
        { provide: ResultLevelService, useValue: mockResultLevelService },
        { provide: RetrieveModalService, useValue: mockRetrieveModalService },
        { provide: ExportTablesService, useValue: mockExportTablesService },
        { provide: ResultsListService, useValue: mockResultsListService },
        { provide: ResultsListFilterService, useValue: mockResultsListFilterService },
        { provide: PhasesService, useValue: mockPhasesService },
        { provide: ResultsNotificationsService, useValue: mockResultsNotificationsService },
        { provide: ReportingGuideService, useValue: mockReportingGuideService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ResultsListComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    jest.restoreAllMocks();
    document.getElementById = originalGetElementById;
  });

  describe('resultTypeLabel() (IRD-T-7)', () => {
    it('relabels only a P25 type 9 row', () => {
      expect(component.resultTypeLabel({ result_type_id: 9, acronym: 'P25', result_type: 'Impact contribution' } as any)).toBe('Impact result');
      expect(component.resultTypeLabel({ result_type_id: 9, acronym: 'P22', result_type: 'Impact contribution' } as any)).toBe('Impact contribution');
      expect(component.resultTypeLabel({ result_type_id: 6, acronym: 'P25', result_type: 'Knowledge product' } as any)).toBe('Knowledge product');
      expect(component.resultTypeLabel({} as any)).toBe('');
    });
  });

  describe('ngOnInit()', () => {
    it('should call unSelectInits if user is admin', () => {
      mockApiService.rolesSE.isAdmin = true;
      const spyUnSelectInits = jest.spyOn(component, 'unSelectInits');

      component.ngOnInit();

      expect(spyUnSelectInits).toHaveBeenCalled();
    });

    it('should call updateUserData if user is not admin', () => {
      mockApiService.rolesSE.isAdmin = false;
      const spyUpdateUserData = jest.spyOn(mockApiService, 'updateUserData');

      component.ngOnInit();

      expect(spyUpdateUserData).toHaveBeenCalled();
    });

    it('should set inNotifications to false', () => {
      component.ngOnInit();

      expect(mockShareRequestModalService.inNotifications).toBeFalsy();
    });

    it('should call getCurrentPhases', () => {
      const spyGetCurrentPhases = jest.spyOn(mockApiService.dataControlSE, 'getCurrentPhases');

      component.ngOnInit();

      expect(spyGetCurrentPhases).toHaveBeenCalled();
    });
  });

  describe('Menu Items', () => {
    it('should set showShareRequest to true', () => {
      component.items[0].command();

      expect(mockApiService.dataControlSE.showShareRequest).toBeTruthy();
    });

    it('should set showShareRequest to true on command call of itemsWithDelete[0]', () => {
      component.itemsWithDelete[0].command();

      expect(mockApiService.dataControlSE.showShareRequest).toBeTruthy();
    });

    it('should set chagePhaseModal to true on command call of itemsWithDelete[1]', () => {
      component.itemsWithDelete[1].command();

      expect(mockApiService.dataControlSE.chagePhaseModal).toBeTruthy();
    });

    it('should call onDeleteREsult on command call of itemsWithDelete[2]', () => {
      const spy = jest.spyOn(component, 'onDeleteREsult');
      document.getElementById = jest.fn().mockReturnValue({
        scrollIntoView: jest.fn(),
        querySelectorAll: jest.fn(() => [])
      });

      component.itemsWithDelete[3].command();
      jest.runAllTimers();

      expect(spy).toHaveBeenCalled();
    });
  });

  describe('validateOrder()', () => {
    it('should set combine to true if columnAttr is "result_code"', () => {
      component.validateOrder('result_code');

      jest.runAllTimers();

      expect(component.combine).toBeTruthy();
    });

    it('should set combine based on the presence of sorting in the table', () => {
      const parser = new DOMParser();
      const dom = parser.parseFromString(
        `
      <div id="resultListTable"></div>`,
        'text/html'
      );

      jest.spyOn(document, 'getElementById').mockImplementation(selector => dom.getElementById(selector));

      component.validateOrder('column');

      jest.runAllTimers();

      expect(component.combine).toBeTruthy();
    });
  });

  describe('onPressAction()', () => {
    it('should set retrieve modal title and update current result on onPressAction', () => {
      const result = { id: '1', title: 'Test Result' };
      component.onPressAction(result);

      expect(mockRetrieveModalService.title).toBe(result.title);
      expect(mockApiService.resultsSE.currentResultId).toBe(result.id);
      expect(mockApiService.dataControlSE.currentResult).toBe(result);
    });

    it('should set itemsWithDelete[1].visible to true if current result phase year is less than reporting current phase year', () => {
      const result = {
        id: '1',
        title: 'Test Result',
        phase_year: 2022,
        initiative_entity_map: [{ entityId: '1' }],
        initiative_entity_user: [{ initiative_id: '1' }]
      };
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2023 };

      component.onPressAction(result);

      expect(component.itemsWithDelete[1].visible).toBe(true);
    });

    it('should set itemsWithDelete[1].visible to false if current result phase year is equal to reporting current phase year', () => {
      const result = {
        id: '1',
        title: 'Test Result',
        phase_year: 2023,
        initiative_entity_map: [{ entityId: '1' }],
        initiative_entity_user: [{ initiative_id: '1' }]
      };
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2023 };

      component.onPressAction(result);

      expect(component.itemsWithDelete[1].visible).toBe(false);
    });

    it('should set itemsWithDelete[1].visible to false if current result phase year is greater than reporting current phase year', () => {
      const result = {
        id: '1',
        title: 'Test Result',
        phase_year: 2024,
        initiative_entity_map: [{ entityId: '1' }],
        initiative_entity_user: [{ initiative_id: '1' }]
      };
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2023 };

      component.onPressAction(result);

      expect(component.itemsWithDelete[1].visible).toBe(false);
    });
  });

  describe('onDeleteREsult()', () => {
    it('should show confirmation alert and delete result on confirmed action', () => {
      const spy = jest.spyOn(mockApiService.resultsSE, 'PATCH_DeleteResult');
      const spyUpdateResultsList = jest.spyOn(mockApiService, 'updateResultsList');
      const spyShow = jest.spyOn(mockApiService.alertsFe, 'show');

      document.getElementById = jest.fn().mockReturnValue({
        scrollIntoView: jest.fn(),
        querySelectorAll: jest.fn(() => [])
      });
      component.onDeleteREsult();
      jest.runAllTimers();

      expect(spy).toHaveBeenCalledWith(component.api.dataControlSE.currentResult.id);
      expect(spyUpdateResultsList).toHaveBeenCalled();
      expect(spyShow).toHaveBeenCalled();
      expect(component.resultsListService.showDeletingResultSpinner).toBeFalsy();
    });
    it('should handle errors from PATCH_DeleteResult correctly', () => {
      const errorResponse = { status: 500, error: { message: 'error message' } };
      const spy = jest.spyOn(mockApiService.resultsSE, 'PATCH_DeleteResult').mockReturnValue(throwError(() => errorResponse));
      const spyShow = jest.spyOn(mockApiService.alertsFe, 'show');

      document.getElementById = jest.fn().mockReturnValue({
        scrollIntoView: jest.fn()
      });
      component.onDeleteREsult();
      jest.runAllTimers();

      expect(spy).toHaveBeenCalled();
      expect(spyShow).toHaveBeenCalledWith({
        id: 'delete-error',
        title: 'Error when delete result',
        description: 'error message',
        status: 'error'
      });
      expect(component.resultsListService.showDeletingResultSpinner).toBeFalsy();
    });

    it('should show a warning with backend message when delete returns 409', () => {
      const errorResponse = {
        status: 409,
        error: { message: 'The result belongs to an inactive or closed phase' }
      };
      jest.spyOn(mockApiService.resultsSE, 'PATCH_DeleteResult').mockReturnValue(throwError(() => errorResponse));
      const spyShow = jest.spyOn(mockApiService.alertsFe, 'show');

      document.getElementById = jest.fn().mockReturnValue({
        scrollIntoView: jest.fn()
      });
      component.onDeleteREsult();
      jest.runAllTimers();

      expect(spyShow).toHaveBeenCalledWith({
        id: 'delete-error',
        title: 'Unable to delete result',
        description: 'The result belongs to an inactive or closed phase',
        status: 'warning'
      });
      expect(component.resultsListService.showDeletingResultSpinner).toBeFalsy();
    });
  });

  describe('ngOnDestroy()', () => {
    it('should set selected to true for each item in myInitiativesList', () => {
      component.ngOnDestroy();

      expect(mockApiService.dataControlSE.myInitiativesList.every(item => item.selected)).toBeTruthy();
    });
  });

  describe('resetTableManually()', () => {
    beforeEach(() => {
      // Set up the table ViewChild mock
      component.table = mockTable;
    });

    it('should reset the table when resetTableManually is called', () => {
      component.resetTableManually();

      expect(mockTable.reset).toHaveBeenCalled();
    });

    it('should be callable from external components', () => {
      // Simulate external component calling the method
      expect(() => component.resetTableManually()).not.toThrow();
      expect(mockTable.reset).toHaveBeenCalled();
    });

    it('should handle case when table is undefined', () => {
      component.table = undefined;

      expect(() => component.resetTableManually()).not.toThrow();
    });
  });

  describe('ngAfterViewInit()', () => {
    beforeEach(() => {
      component.table = mockTable;
    });

    it('should call resetTable after view initialization', () => {
      const spyResetTable = jest.spyOn(component as any, 'resetTable');

      component.ngAfterViewInit();
      jest.runAllTimers();

      expect(spyResetTable).toHaveBeenCalled();
    });
  });

  describe('unSelectInits()', () => {
    it('should set selected to false for all items in myInitiativesList', () => {
      component.unSelectInits();

      expect(mockApiService.dataControlSE.myInitiativesList.every(item => !item.selected)).toBeTruthy();
    });
  });

  describe('getDeleteTooltipText()', () => {
    it('should return QAed status tooltip when status_id is 2', () => {
      mockApiService.dataControlSE.currentResult = { status_id: '2' };

      const result = (component as any).getDeleteTooltipText();

      expect(result).toBe('You are not allowed to perform this action because the result is in the status "QAed".');
    });

    it('should return role permission tooltip when role_id is not 3, 4, or 5', () => {
      mockApiService.dataControlSE.currentResult = {
        status_id: '1',
        role_id: 1
      };

      const result = (component as any).getDeleteTooltipText();

      expect(result).toBe('You are not allowed to perform this action. Please contact your leader or co-leader.');
    });

    it('should return empty string when user has permission', () => {
      mockApiService.dataControlSE.currentResult = {
        status_id: '1',
        role_id: 3
      };

      const result = (component as any).getDeleteTooltipText();

      expect(result).toBe('');
    });
  });

  describe('Component Properties', () => {
    it('should have correct default visible column configuration', () => {
      const attrs = component.visibleColumns().map(c => c.attr);
      expect(attrs).toEqual([
        'result_code',
        'title',
        'submitter',
        'lead_center',
        'phase_name',
        'result_type',
        'source_name',
        'full_status_name_html',
        'created_date'
      ]);
      // Optional columns off by default
      expect(component.isColumnVisible('createdBy')).toBe(false);
      expect(component.isColumnVisible('updated')).toBe(false);
    });

    it('should toggle column visibility and keep at least one column', () => {
      component.toggleColumn('status');
      expect(component.isColumnVisible('status')).toBe(false);
      component.toggleColumn('status');
      expect(component.isColumnVisible('status')).toBe(true);

      // Force every column off except code, then refuse to turn code off
      for (const col of component.allColumns) {
        if (col.key === 'code') continue;
        // Ensure optional columns that start off are not flipped on; only turn off those currently on.
        if (component.isColumnVisible(col.key)) component.toggleColumn(col.key);
      }
      expect(component.visibleColumns().map(c => c.key)).toEqual(['code']);
      component.toggleColumn('code'); // attempt to turn off last
      expect(component.isColumnVisible('code')).toBe(true);
      expect(component.visibleColumns()).toHaveLength(1);
    });

    it('should initialize with correct default values', () => {
      expect(component.gettingReport).toBe(false);
      expect(component.combine).toBe(true);
    });

    it('should have correct menu items configuration', () => {
      expect(component.items).toHaveLength(3);
      expect(component.itemsWithDelete).toHaveLength(4);

      expect(component.items[0].label).toBe('Map to TOC');
      expect(component.items[1].label).toBe('Update result');
      expect(component.items[2].label).toBe('Review result');
      expect(component.itemsWithDelete[3].label).toBe('Delete');
    });
  });

  describe('Column resize', () => {
    const titleColumn = RC_COLUMNS.find(c => c.key === 'title')!;

    beforeEach(() => {
      localStorage.removeItem(RC_COLUMN_WIDTHS_STORAGE_KEY);
      mockApiService.dataControlSE.resultsListSignal = signal([
        { result_code: '1001', title: 'Sample', results: [{ id: 1, result_code: '1001', title: 'Sample' }] }
      ] as any);
      fixture.detectChanges();
    });

    it('resolves columnWidth from defaults and custom widths', () => {
      expect(component.columnWidth(titleColumn)).toBe('280px');
      component.customWidths.set({ title: 360 });
      expect(component.columnWidth(titleColumn)).toBe('360px');
    });

    it('persists resized column widths on mouseup', () => {
      const th = document.createElement('th');
      th.getBoundingClientRect = jest.fn(() => ({ width: 280 }) as DOMRect);

      component.onResizeStart({ clientX: 100, preventDefault: jest.fn(), stopPropagation: jest.fn() } as unknown as MouseEvent, titleColumn, th);
      window.dispatchEvent(new MouseEvent('mousemove', { clientX: 150 }));
      window.dispatchEvent(new MouseEvent('mouseup'));

      expect(component.customWidths().title).toBe(330);
      expect(JSON.parse(localStorage.getItem(RC_COLUMN_WIDTHS_STORAGE_KEY) || '{}').title).toBe(330);
    });

    it('resets a column width on double-click handler', () => {
      component.customWidths.set({ title: 400 });
      component.onResizeReset(titleColumn, { preventDefault: jest.fn(), stopPropagation: jest.fn() } as unknown as MouseEvent);
      expect(component.customWidths().title).toBeUndefined();
    });

    it('swallows the phantom click the browser fires after a resize drag ends over the header, without swallowing a later unrelated click', () => {
      const th = document.createElement('th');
      th.getBoundingClientRect = jest.fn(() => ({ width: 280 }) as DOMRect);
      const validateOrderSpy = jest.spyOn(component, 'validateOrder');
      const sortState = { field: 'result_code', order: -1 };
      const sortSpy = jest.fn((field: string) => {
        if (sortState.field === field) {
          sortState.order = sortState.order === 1 ? -1 : 1;
        } else {
          sortState.field = field;
          sortState.order = 1;
        }
      });
      th.addEventListener('click', () => {
        sortSpy(titleColumn.attr);
        component.validateOrder(titleColumn.attr);
      });
      document.body.appendChild(th);
      component.combine = false;

      component.onResizeStart({ clientX: 100, preventDefault: jest.fn(), stopPropagation: jest.fn() } as unknown as MouseEvent, titleColumn, th);
      window.dispatchEvent(new MouseEvent('mousemove', { clientX: 150 }));
      window.dispatchEvent(new MouseEvent('mouseup'));

      // Stands in for the native click the browser synthesizes on <th> right after this drag's
      // mouseup — this is the click that would otherwise reach PrSortableColumnDirective/validateOrder.
      const phantomClick = new MouseEvent('click', { bubbles: true, cancelable: true });
      th.dispatchEvent(phantomClick);
      expect(phantomClick.defaultPrevented).toBe(true);
      expect(component.customWidths().title).toBe(330);
      expect(sortState).toEqual({ field: 'result_code', order: -1 });
      expect(sortSpy).not.toHaveBeenCalled();
      expect(validateOrderSpy).not.toHaveBeenCalled();
      expect(component.combine).toBe(false);

      const laterUnrelatedClick = new MouseEvent('click', { bubbles: true, cancelable: true });
      th.dispatchEvent(laterUnrelatedClick);
      expect(laterUnrelatedClick.defaultPrevented).toBe(false);
      expect(sortSpy).toHaveBeenCalledWith(titleColumn.attr);
      expect(sortState).toEqual({ field: titleColumn.attr, order: 1 });
      expect(validateOrderSpy).toHaveBeenCalledWith(titleColumn.attr);

      th.remove();
    });
  });

  describe('Menu Item Commands', () => {
    it('should set chagePhaseModal to true on command call of items[1]', () => {
      component.items[1].command();

      expect(mockApiService.dataControlSE.chagePhaseModal).toBeTruthy();
    });

    it('should call navigateToResult on items[2] command', () => {
      const spy = jest.spyOn(component, 'navigateToResult').mockImplementation();
      mockApiService.dataControlSE.currentResult = { id: '1', title: 'Test' };

      component.items[2].command();

      expect(spy).toHaveBeenCalledWith(mockApiService.dataControlSE.currentResult);
    });

    it('should call navigateToResult on itemsWithDelete[2] command', () => {
      const spy = jest.spyOn(component, 'navigateToResult').mockImplementation();
      mockApiService.dataControlSE.currentResult = { id: '1', title: 'Test' };

      component.itemsWithDelete[2].command();

      expect(spy).toHaveBeenCalledWith(mockApiService.dataControlSE.currentResult);
    });
  });

  describe('applyDefaultSort()', () => {
    it('should reset the app-pr-table so it re-asserts the default sort', () => {
      const mockTableWithSort = {
        reset: jest.fn()
      };
      component.table = mockTableWithSort as any;

      (component as any).applyDefaultSort();

      // app-pr-table has no sortSingle/sort({field,order}); the bound [sortField]/[sortOrder]
      // inputs define the default and reset() re-asserts it (+ page 0).
      expect(mockTableWithSort.reset).toHaveBeenCalled();
    });

    it('should do nothing when table is undefined', () => {
      component.table = undefined;

      expect(() => (component as any).applyDefaultSort()).not.toThrow();
    });
  });

  describe('programLabel()', () => {
    it('renders CODE - Name and keeps programCode (dot key) as the bare code', () => {
      const r = { submitter: 'SP10', submitter_name: 'Gender' } as any;
      expect(component.programLabel(r)).toBe('SP10 - Gender');
      expect(component.programCode(r)).toBe('SP10');
    });
    it('renders the code only when the name is missing and empty when neither exists', () => {
      expect(component.programLabel({ submitter: 'SP10' } as any)).toBe('SP10');
      expect(component.programLabel({} as any)).toBe('');
    });
    it('falls back to initiative_official_code and initiative_name when submitter is null', () => {
      const r = { submitter: null, initiative_official_code: 'SGP-02', initiative_name: 'X' } as any;
      expect(component.programLabel(r)).toBe('SGP-02 - X');
    });
    it('Program column is 200px wide with minPx 120', () => {
      const col = RC_COLUMNS.find(c => c.key === 'program');
      expect(col.width).toBe('200px');
      expect(col.minPx).toBe(120);
    });
  });

  describe('isW3BilateralsAvisa() (private)', () => {
    it('should return false when source_name is not W3/Bilaterals', () => {
      const result = { source_name: 'Other', submitter: 'SGP-02' } as any;

      const ret = (component as any).isW3BilateralsAvisa(result);

      expect(ret).toBe(false);
    });

    it('should return true when source_name is W3/Bilaterals and submitter is SGP-02', () => {
      const result = { source_name: 'W3/Bilaterals', submitter: 'SGP-02' } as any;

      const ret = (component as any).isW3BilateralsAvisa(result);

      expect(ret).toBe(true);
    });

    it('should return true when source_name is W3/Bilaterals and submitter is SGP02', () => {
      const result = { source_name: 'W3/Bilaterals', submitter: 'SGP02' } as any;

      const ret = (component as any).isW3BilateralsAvisa(result);

      expect(ret).toBe(true);
    });

    it('should fallback to initiative_official_code when submitter is null and code is SGP-02', () => {
      const result = { source_name: 'W3/Bilaterals', submitter: null, initiative_official_code: 'SGP-02' } as any;

      const ret = (component as any).isW3BilateralsAvisa(result);

      expect(ret).toBe(true);
    });

    it('should return false when source_name is W3/Bilaterals but code is not SGP-02 or SGP02', () => {
      const result = { source_name: 'W3/Bilaterals', submitter: 'OTHER' } as any;

      const ret = (component as any).isW3BilateralsAvisa(result);

      expect(ret).toBe(false);
    });

    it('should return false for null result', () => {
      const ret = (component as any).isW3BilateralsAvisa(null);

      expect(ret).toBe(false);
    });
  });

  describe('onPressAction() - W3/Bilaterals flow', () => {
    // P2-3229. "Update result" is no longer hidden outright: `canUpdateBilateral` decides.
    // A Pending Review result is not approved, so it stays hidden — which is why this case
    // still asserts `false` and did not need loosening.
    it('should hide map/update and show review with Pending Review status for W3/Bilaterals', () => {
      const result = {
        id: '1',
        title: 'Test',
        source_name: 'W3/Bilaterals',
        submitter: 'OTHER',
        status_name: 'Pending Review',
        acronym: 'P25',
        phase_year: 2023,
        result_level_id: 1
      } as any;
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2024, portfolioAcronym: 'P25' };

      component.onPressAction(result);

      expect(component.items[0].visible).toBe(false);
      expect(component.items[1].visible).toBe(false);
      expect(component.items[2].visible).toBe(true);
      expect(component.items[2].label).toBe('Review result');
      expect(component.items[2].icon).toBe('pi pi-pencil');
      expect(component.itemsWithDelete[0].visible).toBe(false);
      expect(component.itemsWithDelete[1].visible).toBe(false);
      expect(component.itemsWithDelete[2].visible).toBe(true);
      expect(component.itemsWithDelete[2].label).toBe('Review result');
      expect(component.itemsWithDelete[2].icon).toBe('pi pi-pencil');
    });

    it('should show "See result" for W3/Bilaterals with non-Pending status', () => {
      const result = {
        id: '1',
        title: 'Test',
        source_name: 'W3/Bilaterals',
        submitter: 'OTHER',
        status_name: 'Approved',
        acronym: 'P25',
        phase_year: 2023,
        result_level_id: 1
      } as any;
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2024, portfolioAcronym: 'P25' };

      component.onPressAction(result);

      expect(component.items[2].label).toBe('See result');
      expect(component.items[2].icon).toBe('pi pi-eye');
      expect(component.itemsWithDelete[2].label).toBe('See result');
      expect(component.itemsWithDelete[2].icon).toBe('pi pi-eye');
    });

    it('offers "Update result" on an approved bilateral when the rule allows it', () => {
      const result = {
        id: '1',
        title: 'Test',
        source_name: 'W3/Bilaterals',
        submitter: 'OTHER',
        status_name: 'Approved',
        acronym: 'P25',
        phase_year: 2023,
        lead_center: 'CIAT (Alliance)',
        result_level_id: 1
      } as any;
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2024, portfolioAcronym: 'P25' };
      mockApiService.canUpdateBilateral.mockReturnValue(true);

      component.onPressAction(result);

      expect(mockApiService.canUpdateBilateral).toHaveBeenCalledWith(result, {
        phaseYear: 2024,
        portfolioAcronym: 'P25'
      });
      expect(component.items[1].visible).toBe(true);
      expect(component.itemsWithDelete[1].visible).toBe(true);
      // Map to TOC stays hidden for bilaterals — only the update action changed.
      expect(component.items[0].visible).toBe(false);
    });

    it('keeps "Update result" hidden when the rule refuses', () => {
      const result = {
        id: '1',
        title: 'Test',
        source_name: 'W3/Bilaterals',
        status_name: 'Approved',
        acronym: 'P25',
        phase_year: 2023,
        lead_center: 'IITA',
        result_level_id: 1
      } as any;
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2024, portfolioAcronym: 'P25' };
      mockApiService.canUpdateBilateral.mockReturnValue(false);

      component.onPressAction(result);

      expect(component.items[1].visible).toBe(false);
      expect(component.itemsWithDelete[1].visible).toBe(false);
    });
  });


  describe('onPressAction() - admin delete tooltip', () => {
    it('should disable delete for admin when status is QAed', () => {
      mockApiService.rolesSE.isAdmin = true;
      const result = {
        id: '1',
        title: 'Test',
        status_id: '2',
        status_name: 'QAed',
        acronym: 'P25',
        phase_year: 2023,
        result_level_id: 1
      } as any;
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2024, portfolioAcronym: 'P25' };

      component.onPressAction(result);

      expect(component.itemsWithDelete[3].disabled).toBe(true);
      expect(component.itemsWithDelete[3].tooltipShow).toBe(true);
      expect(component.itemsWithDelete[3].tooltipText).toContain('QAed');
    });

    it('should not disable delete for admin when status is not QAed', () => {
      mockApiService.rolesSE.isAdmin = true;
      const result = {
        id: '1',
        title: 'Test',
        status_id: '1',
        status_name: 'Draft',
        acronym: 'P25',
        phase_year: 2023,
        result_level_id: 1
      } as any;
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2024, portfolioAcronym: 'P25' };

      component.onPressAction(result);

      expect(component.itemsWithDelete[3].disabled).toBe(false);
      expect(component.itemsWithDelete[3].tooltipShow).toBe(false);
    });
  });

  describe('onPressAction() - non-admin delete tooltip', () => {
    it('should disable delete for non-admin with role_id not 3, 4, or 5', () => {
      mockApiService.rolesSE.isAdmin = false;
      const result = {
        id: '1',
        title: 'Test',
        status_id: '1',
        role_id: 1,
        acronym: 'P25',
        phase_year: 2023,
        result_level_id: 1
      } as any;
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2024, portfolioAcronym: 'P25' };

      component.onPressAction(result);

      expect(component.itemsWithDelete[3].disabled).toBe(true);
      expect(component.itemsWithDelete[3].tooltipShow).toBe(true);
      expect(component.itemsWithDelete[3].tooltipText).toContain('leader or co-leader');
    });

    it('should not disable delete for non-admin with role_id 3', () => {
      mockApiService.rolesSE.isAdmin = false;
      const result = {
        id: '1',
        title: 'Test',
        status_id: '1',
        role_id: 3,
        acronym: 'P25',
        phase_year: 2023,
        result_level_id: 1
      } as any;
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2024, portfolioAcronym: 'P25' };

      component.onPressAction(result);

      expect(component.itemsWithDelete[3].disabled).toBe(false);
      expect(component.itemsWithDelete[3].tooltipShow).toBe(false);
    });

    it('should not disable delete for non-admin with role_id 4', () => {
      mockApiService.rolesSE.isAdmin = false;
      const result = {
        id: '1',
        title: 'Test',
        status_id: '1',
        role_id: 4,
        acronym: 'P25',
        phase_year: 2023,
        result_level_id: 1
      } as any;
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2024, portfolioAcronym: 'P25' };

      component.onPressAction(result);

      expect(component.itemsWithDelete[3].disabled).toBe(false);
    });

    it('should not disable delete for non-admin with role_id 5', () => {
      mockApiService.rolesSE.isAdmin = false;
      const result = {
        id: '1',
        title: 'Test',
        status_id: '1',
        role_id: 5,
        acronym: 'P25',
        phase_year: 2023,
        result_level_id: 1
      } as any;
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2024, portfolioAcronym: 'P25' };

      component.onPressAction(result);

      expect(component.itemsWithDelete[3].disabled).toBe(false);
    });

    it('should disable delete for non-admin with QAed status even with allowed role', () => {
      mockApiService.rolesSE.isAdmin = false;
      const result = {
        id: '1',
        title: 'Test',
        status_id: '2',
        role_id: 3,
        acronym: 'P25',
        phase_year: 2023,
        result_level_id: 1
      } as any;
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2024, portfolioAcronym: 'P25' };

      component.onPressAction(result);

      expect(component.itemsWithDelete[3].disabled).toBe(true);
      expect(component.itemsWithDelete[3].tooltipText).toContain('QAed');
    });
  });

  describe('onPressAction() - portfolioAcronym visibility', () => {
    it('should show delete button when portfolioAcronym matches result acronym', () => {
      const result = {
        id: '1',
        title: 'Test',
        status_id: '1',
        role_id: 3,
        acronym: 'P25',
        phase_year: 2023,
        result_level_id: 1
      } as any;
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2024, portfolioAcronym: 'P25' };

      component.onPressAction(result);

      expect(component.itemsWithDelete[3].visible).toBe(true);
    });

    it('should hide delete button when portfolioAcronym does not match result acronym', () => {
      const result = {
        id: '1',
        title: 'Test',
        status_id: '1',
        role_id: 3,
        acronym: 'P24',
        phase_year: 2023,
        result_level_id: 1
      } as any;
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2024, portfolioAcronym: 'P25' };

      component.onPressAction(result);

      expect(component.itemsWithDelete[3].visible).toBe(false);
    });
  });

  describe('onPressAction() - P25 update visibility', () => {
    it('should set itemsWithDelete[1].visible based on canUpdate when portfolioAcronym is P25', () => {
      mockApiService.shouldShowUpdate.mockReturnValue(true);
      const result = {
        id: '1',
        title: 'Test',
        status_id: '1',
        role_id: 3,
        acronym: 'P25',
        phase_year: 2023,
        result_level_id: 1
      } as any;
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2024, portfolioAcronym: 'P25' };

      component.onPressAction(result);

      expect(component.itemsWithDelete[1].visible).toBe(true);
    });

    it('should set itemsWithDelete[1].visible false when portfolioAcronym is P25 and canUpdate is false', () => {
      mockApiService.shouldShowUpdate.mockReturnValue(false);
      const result = {
        id: '1',
        title: 'Test',
        status_id: '1',
        role_id: 3,
        acronym: 'P25',
        phase_year: 2023,
        result_level_id: 1
      } as any;
      mockApiService.dataControlSE.reportingCurrentPhase = { phaseYear: 2024, portfolioAcronym: 'P25' };

      component.onPressAction(result);

      expect(component.itemsWithDelete[1].visible).toBe(false);
    });
  });

  describe('getResultLink() / getResultQueryParams()', () => {
    it('should link a W3/Bilaterals AVISA result to its result detail', () => {
      const result = { source_name: 'W3/Bilaterals', submitter: 'SGP-02', result_code: 'R-1', version_id: 10 } as any;

      expect(component.getResultLink(result)).toEqual(['/result', 'result-detail', 'R-1', 'general-information']);
      expect(component.getResultQueryParams(result)).toEqual({ phase: 10 });
    });

    it('should link an approved W3/Bilaterals result to its result detail', () => {
      const result = { source_name: 'W3/Bilaterals', submitter: 'OTHER', status_name: 'Approved', result_code: 'R-4', version_id: 11 } as any;

      expect(component.getResultLink(result)).toEqual(['/result', 'result-detail', 'R-4', 'general-information']);
      expect(component.getResultQueryParams(result)).toEqual({ phase: 11 });
    });

    it('should link a non-W3/Bilaterals result to its result detail', () => {
      const result = { source_name: 'Initiative', result_code: 'R-3', version_id: 10 } as any;

      expect(component.getResultLink(result)).toEqual(['/result', 'result-detail', 'R-3', 'general-information']);
      expect(component.getResultQueryParams(result)).toEqual({ phase: 10 });
    });

    it('should link a W3/Bilaterals result pending review to the bilateral-review screen carrying its code', () => {
      const result = { source_name: 'W3/Bilaterals', submitter: 'OTHER', result_code: 'R-2', version_id: 10, id: 'id-2' } as any;

      expect(component.getResultLink(result)).toEqual(['/result-framework-reporting', 'entity-details', 'OTHER', 'bilateral-review']);
      expect(component.getResultQueryParams(result)).toEqual({ reviewResult: 'R-2', reviewResultId: 'id-2' });
    });

    it('should link an Editing W3/Bilaterals result to the center editor', () => {
      const result = {
        source_name: 'W3/Bilaterals',
        submitter: 'OTHER',
        status_name: 'Editing',
        status_id: 1,
        lead_center: 'AfricaRice',
        result_code: '9368',
        version_id: 36,
        id: 'id-9'
      } as any;

      expect(component.getResultLink(result)).toEqual(['/bilateral', 'AfricaRice', 'result', '9368']);
      expect(component.getResultQueryParams(result)).toEqual({ phase: 36 });
    });

    it('should link an Approved W3/Bilaterals result with a lead center to the center editor', () => {
      const result = {
        source_name: 'W3/Bilaterals',
        submitter: 'OTHER',
        status_name: 'Approved',
        status_id: 6,
        lead_center: 'CIMMYT',
        result_code: '28728',
        version_id: 6,
        id: 'id-28728'
      } as any;

      expect(component.getResultLink(result)).toEqual(['/bilateral', 'CIMMYT', 'result', '28728']);
      expect(component.getResultQueryParams(result)).toEqual({ phase: 6 });
    });

    it('should return the same object identity for the same result (cached for routerLink)', () => {
      const result = { source_name: 'Initiative', result_code: 'R-3', version_id: 10 } as any;

      expect(component.getResultLink(result)).toBe(component.getResultLink(result));
      expect(component.getResultQueryParams(result)).toBe(component.getResultQueryParams(result));
    });
  });

  describe('onResultLinkClick()', () => {
    const bilateralResult = { source_name: 'W3/Bilaterals', submitter: 'OTHER', result_code: 'R-2', version_id: 10, id: 'id-2' } as any;

    beforeEach(() => {
      component.bilateralResultsService.currentResultToReview.set(null);
      component.bilateralResultsService.showReviewDrawer.set(false);
    });

    it('should not preload the review drawer for an Editing W3/Bilaterals result', () => {
      const editingResult = {
        source_name: 'W3/Bilaterals',
        submitter: 'OTHER',
        status_name: 'Editing',
        status_id: 1,
        lead_center: 'AfricaRice',
        result_code: '9368',
        version_id: 36,
        id: 'id-9'
      } as any;

      component.onResultLinkClick({ button: 0 } as MouseEvent, editingResult);

      expect(component.bilateralResultsService.currentResultToReview()).toBeNull();
      expect(component.bilateralResultsService.showReviewDrawer()).toBe(false);
    });

    it('should not preload the review drawer for an Approved W3/Bilaterals result', () => {
      const approvedResult = {
        source_name: 'W3/Bilaterals',
        submitter: 'OTHER',
        status_name: 'Approved',
        status_id: 6,
        lead_center: 'CIMMYT',
        result_code: '28728',
        version_id: 6,
        id: 'id-28728'
      } as any;

      component.onResultLinkClick({ button: 0 } as MouseEvent, approvedResult);

      expect(component.bilateralResultsService.currentResultToReview()).toBeNull();
      expect(component.bilateralResultsService.showReviewDrawer()).toBe(false);
    });

    it('should preload the review drawer state on a plain left click', () => {
      component.onResultLinkClick({ button: 0 } as MouseEvent, bilateralResult);

      expect(component.bilateralResultsService.currentResultToReview()).toBe(bilateralResult);
      expect(component.bilateralResultsService.showReviewDrawer()).toBe(true);
    });

    it('should do nothing when the click opens a new tab (ctrl/cmd/shift/middle)', () => {
      component.onResultLinkClick({ button: 0, ctrlKey: true } as MouseEvent, bilateralResult);
      component.onResultLinkClick({ button: 0, metaKey: true } as MouseEvent, bilateralResult);
      component.onResultLinkClick({ button: 0, shiftKey: true } as MouseEvent, bilateralResult);
      component.onResultLinkClick({ button: 1 } as MouseEvent, bilateralResult);

      expect(component.bilateralResultsService.currentResultToReview()).toBeNull();
      expect(component.bilateralResultsService.showReviewDrawer()).toBe(false);
    });

    it('should do nothing for results that do not use the bilateral review flow', () => {
      component.onResultLinkClick({ button: 0 } as MouseEvent, { source_name: 'Initiative', result_code: 'R-3', version_id: 10 } as any);

      expect(component.bilateralResultsService.currentResultToReview()).toBeNull();
      expect(component.bilateralResultsService.showReviewDrawer()).toBe(false);
    });
  });

  describe('navigateToResult()', () => {
    it('should navigate to result detail for W3/Bilaterals AVISA result', () => {
      const navigateSpy = jest.spyOn(component.router, 'navigate').mockResolvedValue(true);
      const result = {
        source_name: 'W3/Bilaterals',
        submitter: 'SGP-02',
        result_code: 'R-1',
        version_id: 10
      } as any;

      component.navigateToResult(result);

      expect(navigateSpy).toHaveBeenCalledWith(['/result', 'result-detail', 'R-1', 'general-information'], { queryParams: { phase: 10 } });
    });

    it('should navigate to entity-details for W3/Bilaterals non-AVISA result', () => {
      const navigateSpy = jest.spyOn(component.router, 'navigate').mockResolvedValue(true);
      const result = {
        source_name: 'W3/Bilaterals',
        submitter: 'OTHER',
        result_code: 'R-2',
        version_id: 10,
        id: 'id-2'
      } as any;

      component.navigateToResult(result);

      expect(navigateSpy).toHaveBeenCalledWith(['/result-framework-reporting', 'entity-details', 'OTHER', 'bilateral-review'], {
        queryParams: { reviewResult: 'R-2', reviewResultId: 'id-2' }
      });
    });

    it('should navigate to result detail for non-W3/Bilaterals result', () => {
      const navigateSpy = jest.spyOn(component.router, 'navigate').mockResolvedValue(true);
      const result = {
        source_name: 'Initiative',
        result_code: 'R-3',
        version_id: 10
      } as any;

      component.navigateToResult(result);

      expect(navigateSpy).toHaveBeenCalledWith(['/result', 'result-detail', 'R-3', 'general-information'], { queryParams: { phase: 10 } });
    });

    it('should set currentResultToReview and show review drawer for W3/Bilaterals non-AVISA', async () => {
      jest.spyOn(component.router, 'navigate').mockResolvedValue(true);
      const result = {
        source_name: 'W3/Bilaterals',
        submitter: 'OTHER',
        result_code: 'R-2',
        version_id: 10
      } as any;

      component.navigateToResult(result);

      expect(component.bilateralResultsService.currentResultToReview()).toBe(result);
    });
  });

  describe('onDeleteREsult() - with selected phases', () => {
    it('should refresh the list after delete using current filter params', () => {
      mockResultsListFilterService.selectedPhases.set([{ id: 1 }, { id: 2 }]);
      mockApiService.buildResultsListSearchParams = jest.fn(() => ({ version_id: '1,2' }));
      const spyUpdateResultsList = jest.spyOn(mockApiService, 'updateResultsList');

      mockApiService.alertsFe.show = jest.fn().mockImplementation((config, callback) => {
        if (callback) callback();
      });

      document.getElementById = jest.fn().mockReturnValue({
        scrollIntoView: jest.fn(),
        querySelectorAll: jest.fn(() => [])
      });
      component.onDeleteREsult();
      jest.runAllTimers();

      expect(spyUpdateResultsList).toHaveBeenCalledWith();
    });
  });

  describe('Where to report guide', () => {
    it('should expose a hero CTA and open the reporting guide', () => {
      fixture.detectChanges();
      const buttons = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
      const cta = buttons.find(btn => btn.textContent?.includes('Where to report'));
      expect(cta).toBeTruthy();

      expect(component.reportingGuideOpen()).toBe(false);
      component.openReportingGuide(new MouseEvent('click'));
      expect(component.reportingGuideOpen()).toBe(true);
    });
  });

  describe('Results Center tour (POT-T-4)', () => {
    it('exposes a Tour CTA and calls startResultsCenterTour with update permission', () => {
      mockApiService.dataControlSE.myInitiativesListReportingByPortfolio = [{ id: 1 }];
      fixture.detectChanges();

      const tourBtn = fixture.nativeElement.querySelector('[data-guide="platform-tour-rc-trigger"]') as HTMLButtonElement;
      expect(tourBtn).toBeTruthy();
      expect(tourBtn.textContent).toContain('Tour');

      component.startResultsCenterTour(new MouseEvent('click'));
      expect(mockReportingGuideService.startResultsCenterTour).toHaveBeenCalledWith({ canUpdateResult: true });
    });
  });

  describe('Results Center info popover', () => {
    it('should toggle the info popover and close it via closeInfo()', () => {
      expect(component.infoOpen()).toBe(false);

      component.toggleInfo(new MouseEvent('click'));
      expect(component.infoOpen()).toBe(true);

      component.closeInfo();
      expect(component.infoOpen()).toBe(false);
    });

    it('should close the info popover on document click', () => {
      component.toggleInfo(new MouseEvent('click'));
      expect(component.infoOpen()).toBe(true);

      component.onDocumentClick();
      expect(component.infoOpen()).toBe(false);
    });

    it('should close the info popover when opening the columns panel', () => {
      component.toggleInfo(new MouseEvent('click'));
      component.toggleColumnsPanel(new MouseEvent('click'));

      expect(component.infoOpen()).toBe(false);
      expect(component.columnsOpen()).toBe(true);
    });
  });

  describe('ActivatedRoute query parameters handling', () => {
    it('should apply query parameters to resultsListFilterSE on init', () => {
      component.activatedRoute = {
        queryParams: of({
          funding: 'w1w2',
          status: '2',
          program: 'SP01',
          category: 'Knowledge product',
          search: 'query'
        })
      } as any;

      component.ngOnInit();

      expect(mockResultsListFilterService.selectedFundingSource()).toEqual([{ id: 1, name: 'W1/W2' }]);
      expect(mockResultsListFilterService.selectedStatus()).toEqual([{ status_id: 2 }]);
      expect(mockResultsListFilterService.text_to_search()).toBe('SP01');
    });

    it('keeps the ?phase= of a Portfolio overview link and names the status when its options are loaded', () => {
      mockResultsListFilterService.statusOptions.set([{ status_id: 2, name: 'Quality Assessed' }]);
      component.activatedRoute = { queryParams: of({ status: '2', phase: '36' }) } as any;

      component.ngOnInit();

      expect(mockResultsListFilterService.requestedPhaseId()).toBe(36);
      expect(mockResultsListFilterService.selectedStatus()).toEqual([{ status_id: 2, name: 'Quality Assessed' }]);
    });

    describe('?status= as a comma list (PSB-R-3 S-3.1)', () => {
      const run = (status: string) => {
        component.activatedRoute = { queryParams: of({ status }) } as any;
        component.ngOnInit();
      };

      it('selects one status for a single id', () => {
        run('3');
        expect(mockResultsListFilterService.selectedStatus()).toEqual([{ status_id: 3 }]);
      });

      it('selects every status of a comma list, resolved against the options', () => {
        mockResultsListFilterService.statusOptions.set([{ status_id: 5, name: 'Pending Review' }]);
        run('3,5');
        expect(mockResultsListFilterService.selectedStatus()).toEqual([{ status_id: 3 }, { status_id: 5, name: 'Pending Review' }]);
      });

      it.each(['3,x', '3,'])('keeps only the valid pieces of "%s"', status => {
        run(status);
        expect(mockResultsListFilterService.selectedStatus()).toEqual([{ status_id: 3 }]);
      });

      it('leaves the selection untouched when no piece is a positive integer', () => {
        mockResultsListFilterService.selectedStatus.set([{ status_id: 9 }]);
        run('0,-1');
        expect(mockResultsListFilterService.selectedStatus()).toEqual([{ status_id: 9 }]);
      });
    });
  });

  describe('Emerging result chip (EMG-T-3)', () => {
    const p25Base = {
      phase_year: 2026,
      acronym: 'P25',
      phase_name: 'Reporting 2026 P25'
    };

    it('isEmerging returns true only for planned_result 0 in P25 2025-2030', () => {
      expect(component.isEmerging({ ...p25Base, planned_result: 0 } as any)).toBe(true);
    });

    it('isEmerging returns false for planned_result 1', () => {
      expect(component.isEmerging({ ...p25Base, planned_result: 1 } as any)).toBe(false);
    });

    it('isEmerging returns false for planned_result null (EMG-R-5 / D-3)', () => {
      expect(component.isEmerging({ ...p25Base, planned_result: null } as any)).toBe(false);
    });

    it('isEmerging returns false when planned_result key is absent', () => {
      expect(component.isEmerging({ ...p25Base } as any)).toBe(false);
    });

    it('isEmerging returns false outside P25 reporting window', () => {
      expect(
        component.isEmerging({ phase_year: 2024, acronym: 'P24', planned_result: 0 } as any)
      ).toBe(false);
    });

    // Every W3/bilateral result is unplanned by construction, so planned_result 0 there labels
    // the whole population instead of a subset. The chip is W1/W2 only.
    it('isEmerging returns false for a bilateral result that would otherwise qualify', () => {
      const bilateral = { ...p25Base, planned_result: 0, source_name: 'W3/Bilaterals' };
      expect(component.isEmerging(bilateral as any)).toBe(false);
    });

    it('isEmerging still returns true for the same row reported as W1/W2', () => {
      const w1w2 = { ...p25Base, planned_result: 0, source_name: 'W1/W2' };
      expect(component.isEmerging(w1w2 as any)).toBe(true);
    });

    it('isEmerging ignores a bare "Bilateral" source_name too', () => {
      const bilateral = { ...p25Base, planned_result: 0, source_name: 'Bilateral' };
      expect(component.isEmerging(bilateral as any)).toBe(false);
    });
  });

  describe('is_replicated handling in table rows', () => {
    it('should distinguish replicated results for Previously reported badge', () => {
      const replicated = { id: 1, title: 'Result A', is_replicated: 1 } as any;
      const original = { id: 2, title: 'Result B', is_replicated: 0 } as any;

      expect(Boolean(replicated.is_replicated)).toBe(true);
      expect(Boolean(original.is_replicated)).toBe(false);
    });
  });
});
