import { CommonModule } from '@angular/common';
import { TermPipe } from '../../../../../../internationalization/term.pipe';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { of } from 'rxjs';
import { RdContributorsAndPartnersComponent } from './rd-contributors-and-partners.component';
import { ApiService } from '../../../../../../shared/services/api/api.service';
import { RolesService } from '../../../../../../shared/services/global/roles.service';
import { InstitutionsService } from '../../../../../../shared/services/global/institutions.service';
import { CentersService } from '../../../../../../shared/services/global/centers.service';
import { CustomizedAlertsFeService } from '../../../../../../shared/services/customized-alerts-fe.service';
import { RdContributorsAndPartnersService } from './rd-contributors-and-partners.service';
import { ResultLevelService } from '../../../result-creator/services/result-level.service';
import { InnovationUseResultsService } from '../../../../../../shared/services/global/innovation-use-results.service';
import { FieldsManagerService } from '../../../../../../shared/services/fields-manager.service';
import { isP25ImpactResult } from '../../../../../../shared/utils/impact-result.util';

/**
 * @akili-spec results/impact-results-reporting/result-detail-impact IRD-T-5 (IRD-R-8 Scenarios 8.1 / 8.2, IRD-R-13).
 * Impact result (P25 + type 9): no ToC block, no generic linked-results block, link fields omitted from the PATCH.
 * Type 1 (policy change): DOM and PATCH body unchanged.
 */
describe('RdContributorsAndPartnersComponent — impact result without ToC (IRD-T-5)', () => {
  let fixture: ComponentFixture<RdContributorsAndPartnersComponent>;
  let component: RdContributorsAndPartnersComponent;
  let currentResultSignal: any;
  let partnersBody: any;
  let patchSpy: jest.Mock;

  const build = (result: any) => {
    currentResultSignal.set(result);
    fixture.detectChanges();
  };
  const q = (testId: string) => (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${testId}"]`);
  // app-alert-status is unrendered here (NO_ERRORS_SCHEMA): read the bound [description] property instead of text.
  const alertDescriptions = (): string[] =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('app-alert-status')).map(e => String((e as any).description ?? ''));
  const savedPayload = () => patchSpy.mock.calls[0][0];

  beforeEach(async () => {
    currentResultSignal = signal<any>({});
    partnersBody = {
      has_innovation_link: true,
      linked_results: [9053],
      institutions: [],
      mqap_institutions: [],
      contributing_center: [],
      contributing_initiatives: { pending_contributing_initiatives: [], accepted_contributing_initiatives: [] },
      no_applicable_partner: false,
      is_lead_by_partner: false,
      result_toc_result: { planned_result: null },
      contributing_and_primary_initiative: [],
      bilateral_projects: []
    };
    patchSpy = jest.fn().mockReturnValue(of({ response: {} }));

    await TestBed.configureTestingModule({
      imports: [CommonModule, TermPipe],
      declarations: [RdContributorsAndPartnersComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        {
          provide: ApiService,
          useValue: {
            dataControlSE: {
              currentResult: {},
              currentResultSignal,
              isP25ImpactResultSignal: () => isP25ImpactResult(currentResultSignal()),
              currentResultSectionName: signal(''),
              findClassTenSeconds: jest.fn().mockResolvedValue(true),
              isKnowledgeProduct: false
            },
            rolesSE: { readOnly: false },
            resultsSE: {
              GET_resultById: jest.fn().mockReturnValue(of({ response: {} })),
              GET_AllWithoutResults: jest.fn().mockReturnValue(of({ response: [] })),
              PATCH_ContributorsPartners: patchSpy
            }
          }
        },
        { provide: RolesService, useValue: {} },
        { provide: InstitutionsService, useValue: {} },
        { provide: CentersService, useValue: { getData: jest.fn().mockResolvedValue(true), centers: signal([]), centersList: [] } },
        { provide: CustomizedAlertsFeService, useValue: { show: jest.fn() } },
        {
          provide: RdContributorsAndPartnersService,
          useValue: {
            partnersBody,
            resetState: jest.fn(),
            getSectionInformation: jest.fn(),
            setPossibleLeadCenters: jest.fn(),
            loadFilteredBilateralProjects: jest.fn(),
            loadClarisaProjects: jest.fn(),
            getConsumed: signal(true),
            loadingBilateralProjects: signal(false),
            sectionLoading: signal(false),
            hasTocResultMapped: () => false,
            initiativeIdSignal: signal(null),
            possibleLeadCenters: [],
            possibleLeadPartners: [],
            cgspaceDisabledList: [],
            contributingInitiativeNew: [],
            leadPartnerId: null,
            leadCenterCode: null,
            updatingLeadData: false,
            otherCentersSelected: [],
            otherPartnersSelected: [],
            scienceSelected: [],
            otherScienceSelected: [],
            loadedAcceptedScienceIds: new Set<number>(),
            tocReferenceCenterInstitutionIds: signal<number[]>([]),
            tocReferenceSynergyInitiativeIds: signal<number[]>([]),
            loadedPendingScience: [],
            sectionHydratedFromToc: signal(true),
            tocSelectionTouched: signal(false)
          }
        },
        { provide: ResultLevelService, useValue: {} },
        { provide: InnovationUseResultsService, useValue: { resultsList: [] } },
        { provide: FieldsManagerService, useValue: { isP25: () => true, isContributorsPartners2026: () => true, fields: signal({}) } },
        { provide: ChangeDetectorRef, useValue: { detectChanges: jest.fn() } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(RdContributorsAndPartnersComponent);
    component = fixture.componentInstance;
  });

  describe('isImpactResult', () => {
    it('is true only for P25 + type 9', () => {
      currentResultSignal.set({ result_type_id: 9, portfolio: 'P25', phase_year: 2026 });
      expect(component.isImpactResult()).toBe(true);
      currentResultSignal.set({ result_type_id: 9, portfolio: 'P22', phase_year: 2026 });
      expect(component.isImpactResult()).toBe(false);
      currentResultSignal.set({ result_type_id: 1, portfolio: 'P25', phase_year: 2026 });
      expect(component.isImpactResult()).toBe(false);
    });
  });

  describe('type 9 (P25) — Scenario 8.1', () => {
    it('renders no ToC question and no linked-results control in the DOM, and shows the placeholder copy', () => {
      build({ result_type_id: 9, portfolio: 'P25', phase_year: 2026 });
      expect(q('cp-field-result_toc_result.planned_result')).toBeNull();
      expect(q('cp-field-has_innovation_link')).toBeNull();
      expect(q('cp-field-has_innovation_link~generic')).toBeNull();
      expect(q('cp-field-linked_results')).toBeNull();
      expect(fixture.nativeElement.querySelector('app-cp-multiple-wps')).toBeNull();
      expect(q('cp-impact-copy')).not.toBeNull();
    });

    it('hides the "inherited from the HLO/Outcome in the ToC" partners note (IRD-T-8 F-6)', () => {
      (component as any).fieldsManagerSE.isContributorsPartners2026 = () => true;
      build({ result_type_id: 9, portfolio: 'P25', phase_year: 2026 });
      expect(alertDescriptions().some(d => d.includes('Partner information is inherited'))).toBe(false);
    });

    it('still shows the partners note for a non-impact P25 result (IRD-T-8 F-6)', () => {
      (component as any).fieldsManagerSE.isContributorsPartners2026 = () => true;
      build({ result_type_id: 1, portfolio: 'P25', phase_year: 2026 });
      expect(alertDescriptions().some(d => d.includes('Partner information is inherited'))).toBe(true);
    });

    it('omits has_innovation_link and linked_results from the PATCH body', () => {
      currentResultSignal.set({ result_type_id: 9, portfolio: 'P25', phase_year: 2026 });
      component.onSaveSection();
      expect('has_innovation_link' in savedPayload()).toBe(false);
      expect('linked_results' in savedPayload()).toBe(false);
    });
  });

  /**
   * @akili-spec changes/qa-toc-aow-kpi-type-change QTA-T-3 (QTA-R-2 S-2.4): the KPI question is mandatory for every non-AVISA
   * initiative, 2026 included. Reads the `required` / `readOnly` input bound on the rendered `app-pr-yes-or-not`
   * (NO_ERRORS_SCHEMA keeps the element unrendered, so the bound property is the evidence).
   */
  describe('KPI question required binding — QTA-R-2 S-2.4', () => {
    const plannedEl = () => q('cp-field-result_toc_result.planned_result') as any;

    it('non-AVISA 2026 non-impact result: required=true', () => {
      build({ result_type_id: 1, portfolio: 'P25', phase_year: 2026, initiative_id: 5, initiative_official_code: 'INIT-05' });
      expect(component.isCP2026()).toBe(true);
      expect(plannedEl().required).toBe(true);
      expect(plannedEl().readOnly).toBe(false);
    });

    it('AVISA 2026 non-impact result: required=false and readOnly=true (BUT: AVISA stays read-only and not required)', () => {
      build({ result_type_id: 1, portfolio: 'P25', phase_year: 2026, initiative_id: 41, initiative_official_code: 'SGP-02' });
      expect(component.isAvisaInitiative()).toBe(true);
      expect(plannedEl().required).toBe(false);
      expect(plannedEl().readOnly).toBe(true);
    });
  });

  describe('type 1 (P25) — Scenario 8.2: unchanged', () => {
    it('keeps the ToC question and the generic linked-results question, without the impact copy', () => {
      build({ result_type_id: 1, portfolio: 'P25', phase_year: 2026 });
      expect(q('cp-field-result_toc_result.planned_result')).not.toBeNull();
      expect(q('cp-field-has_innovation_link~generic')).not.toBeNull();
      expect(q('cp-impact-copy')).toBeNull();
    });

    it('still sends both link fields in the PATCH body', () => {
      currentResultSignal.set({ result_type_id: 1, portfolio: 'P25', phase_year: 2026 });
      component.onSaveSection();
      expect(savedPayload().has_innovation_link).toBe(true);
      expect(savedPayload().linked_results).toEqual([9053]);
    });
  });
});
