import { Injectable, inject } from '@angular/core';
import { ResultsApiService } from './results-api.service';
import { BilateralApiService } from './bilateral-api.service';
import { CustomizedAlertsFsService } from '../customized-alerts-fs.service';
import { AuthService } from './auth.service';
import { CustomizedAlertsFeService } from '../customized-alerts-fe.service';
import { DataControlService } from '../data-control.service';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ResultsListFilterService } from '../../../pages/results/pages/results-outlet/pages/results-list/services/results-list-filter.service';
import { WordCounterService } from '../word-counter.service';
import { RolesService } from '../global/roles.service';
import { TocApiService } from './toc-api.service';
import { QualityAssuranceService } from '../../../pages/quality-assurance/quality-assurance.service';
import { Title } from '@angular/platform-browser';
import { IpsrListFilterService } from '../../../pages/ipsr/pages/innovation-package-list-content/pages/innovation-package-list/services/ipsr-list-filter.service';
import { ResultsListService } from '../../../pages/results/pages/results-outlet/pages/results-list/services/results-list.service';
import { GlobalVariablesService } from '../global-variables.service';
import { EndpointsService } from './endpoints/endpoints.service';
import { IpsrDataControlService } from '../../../pages/ipsr/services/ipsr-data-control.service';
import { CurrentResult } from '../../interfaces/current-result.interface';
import { FieldsManagerService } from '../fields-manager.service';
import { isResultLockedByQaReview } from '../../utils/qa-review-lock.util';

/**
 * P2-3653. `ResultTypeEnum.KNOWLEDGE_PRODUCT` on the server
 * (`shared/constants/result-type.enum.ts`). A local constant because the client has no shared
 * ResultTypeEnum — the same choice `complementary-innovation.component.ts` and
 * `section-geography.component.ts` already made, for the same reason.
 */
const RESULT_TYPE_KNOWLEDGE_PRODUCT = 6;

export interface SearchParams {
  limit?: number;
  page?: number;
  /**
   * Free-text filter on the result title. The server turns it into
   * `LOWER(title) LIKE LOWER('%<title>%')` (result.repository.ts) — a substring match, with no
   * relevance ranking and no typo tolerance. Added for the global search palette.
   */
  title?: string;
  status_id?: string;
  portfolio_id?: string;
  result_type_id?: string;
  submitter_id?: string;
  version_id?: string;
  filter_created_by_me?: boolean;
  filter_submitted_by_me?: boolean;
  // @akili-spec changes/my-work-board (MWB-T-3, MWB-R-8)
  /** Opt-in flag so the My work board's list request gets `completeness` per eligible row. Never
   *  sent by the Results tab or any other existing caller (`MWB-R-8` "flag absent keeps the
   *  contract"). */
  include_completeness?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  fieldsManagerSE = inject(FieldsManagerService);
  constructor(
    private readonly titleService: Title,
    public endpointsSE: EndpointsService,
    public resultsListSE: ResultsListService,
    public resultsSE: ResultsApiService,
    public bilateralSE: BilateralApiService,
    public alertsFs: CustomizedAlertsFsService,
    private readonly qaSE: QualityAssuranceService,
    public authSE: AuthService,
    public alertsFe: CustomizedAlertsFeService,
    public dataControlSE: DataControlService,
    public resultsListFilterSE: ResultsListFilterService,
    public wordCounterSE: WordCounterService,
    public rolesSE: RolesService,
    public tocApiSE: TocApiService,
    public ipsrListFilterService: IpsrListFilterService,
    public globalVariablesSE: GlobalVariablesService,
    public ipsrDataControlSE: IpsrDataControlService
  ) {}
  isStepTwoTwo: boolean = false;
  isStepTwoOne: boolean = false;

  updateUserData(callback) {
    if (!this.authSE?.localStorageUser?.id) return;
    forkJoin([
      this.authSE.GET_allRolesByUser().pipe(catchError(err => {
        console.error(err);
        return of(null);
      })),
      this.authSE.GET_initiativesByUser().pipe(catchError(err => {
        console.error(err);
        return of({ response: [] });
      })),
      this.authSE.GET_initiativesByUserByPortfolio().pipe(catchError(err => {
        console.error(err);
        return of({ response: { reporting: [], ipsr: [] } });
      }))
    ]).subscribe({
      next: resp => {
        const [GET_allRolesByUser, GET_initiativesByUser, GET_initiativesByUserByPortfolio] = resp;
        this.rolesSE.applyRolesResponse(GET_allRolesByUser?.response);
        this.dataControlSE.myInitiativesList = GET_initiativesByUser?.response;
        this.dataControlSE.myInitiativesListReportingByPortfolio =
          GET_initiativesByUserByPortfolio?.response?.reporting?.sort((a, b) => a.initiative_id - b.initiative_id) ?? [];
        this.dataControlSE.myInitiativesListIPSRByPortfolio =
          GET_initiativesByUserByPortfolio?.response?.ipsr?.sort((a, b) => a.initiative_id - b.initiative_id) ?? [];
        this.dataControlSE.myInitiativesLoaded = true;
        this.qaSE.$qaFirstInitObserver?.next();
        this.dataControlSE.myInitiativesList.forEach(myInit => {
          myInit.role = GET_allRolesByUser?.response?.initiative?.find(initRole => initRole?.initiative_id == myInit?.initiative_id)?.description;
          myInit.name = myInit.official_code;
          myInit.official_code_short_name = myInit.official_code + ' ' + myInit.short_name;
        });
        this.dataControlSE.myInitiativesListIPSRByPortfolio.forEach(myInit => {
          myInit.role = GET_allRolesByUser?.response?.initiative?.find(initRole => initRole?.initiative_id == myInit?.initiative_id)?.description;
          myInit.name = myInit.official_code;
          myInit.official_code_short_name = myInit.official_code + ' ' + myInit.short_name;
        });
        this.resultsListFilterSE.updateMyInitiatives(this.dataControlSE.myInitiativesList);
        this.ipsrListFilterService.updateMyInitiatives(this.dataControlSE.myInitiativesListIPSRByPortfolio);
        callback();
      },
      error: err => {
        this.resultsListFilterSE.updateMyInitiatives(this.dataControlSE.myInitiativesList);
        this.ipsrListFilterService.updateMyInitiatives(this.dataControlSE.myInitiativesListIPSRByPortfolio);
        this.dataControlSE.myInitiativesLoaded = true;
        console.error(err);
      }
    });
  }

  GETInnovationPackageDetail(onDetailLoaded?: () => void) {
    this.fieldsManagerSE.inIpsr.set(true);
    this.dataControlSE.currentResultSignal.set(null);
    this.resultsSE.GETInnovationPackageDetail().subscribe(({ response }) => {
      response.initiative_id = response?.inititiative_id;
      response.official_code = response?.initiative_official_code;
      const roleCheck = this.rolesSE.validateReadOnly(response);
      this.dataControlSE.currentResult = response;
      this.dataControlSE.currentResultSignal.set(response);
      this.applyIpsrReadOnlyLock(response);

      // QA review lock: Innovation Packages enter QA too (the QA feed counts the IPSR versions of the
      // year), and the server refuses their saves while QA holds them, except to a global admin
      // (PAU-R-4 / DD-7).
      // `validateReadOnly` is async (it re-reads the roles over HTTP) and, for an admin or a member,
      // ends by writing `readOnly = false` AFTER the first apply, which would undo the lock for a
      // non-admin; and the first apply may have run with a stale / not-yet-known admin flag, which
      // would leave an admin locked. So the lock is re-applied once the roles refresh settles, while
      // this package is still the open one (same pattern as `CurrentResultService` for W1/W2).
      if (isResultLockedByQaReview(response)) {
        Promise.resolve(roleCheck).then(() => {
          if (this.ipsrDataControlSE.detailData !== response) return;
          // DD-8: `isAdmin` is read HERE, after the refresh, never before awaiting it. An admin gets
          // `readOnly = false` first and the rules that still apply to everyone (closed phase,
          // discontinued) run on top; a non-admin keeps the lock.
          if (this.rolesSE.isAdmin) this.rolesSE.readOnly = false;
          this.applyIpsrReadOnlyLock(response);
        });
      }

      this.ipsrDataControlSE.initiative_id = response?.inititiative_id;
      this.ipsrDataControlSE.resultInnovationPhase = response?.version_id;
      this.ipsrDataControlSE.detailData = response;
      onDetailLoaded?.();
    });
  }

  /** Phase / status / discontinued / QA read-only lock for the open Innovation Package detail. */
  private applyIpsrReadOnlyLock(response: any): void {
    switch (response?.is_phase_open) {
      case 0:
        this.rolesSE.readOnly = !this.rolesSE.isAdmin;
        break;

      case 1: {
        if (response.status_id !== '1' && !this.rolesSE.isAdmin) this.rolesSE.readOnly = true;
        const rt = Number(response?.result_type_id);
        if (response?.is_discontinued && rt !== 7 && rt !== 2) {
          this.rolesSE.readOnly = response?.is_discontinued;
        }
        break;
      }
    }

    if (isResultLockedByQaReview(response, this.rolesSE.isAdmin)) {
      this.rolesSE.readOnly = true;
    }
  }

  clearAll() {
    this.dataControlSE.myInitiativesList = [];
  }

  /**
   * Query params for GET get/all/roles/filter aligned with the results list filters drawer.
   */
  buildResultsListSearchParams(): SearchParams | undefined {
    const p: SearchParams = {};
    const phases = this.resultsListFilterSE.selectedPhases();
    const versionIds = phases?.map(phase => phase.id).join(',');
    if (versionIds) {
      p.version_id = versionIds;
    }
    if (this.resultsListFilterSE.filterCreatedByMe()) {
      p.filter_created_by_me = true;
    }
    if (this.resultsListFilterSE.filterSubmittedByMe()) {
      p.filter_submitted_by_me = true;
    }
    return Object.keys(p).length ? p : undefined;
  }

  updateResultsList(searchParams?: SearchParams) {
    const params = searchParams ?? this.buildResultsListSearchParams();
    this.resultsListSE.showLoadingResultSpinner = true;
    this.resultsSE.GET_AllResultsWithUseRole(this.authSE.localStorageUser.id, params).subscribe({
      next: resp => {
        this.dataControlSE.resultsListNoDataMessage.set(null);

        resp.response.items.forEach((result: any) => {
          result.full_status_name_html = `<div>${result.status_name} ${result.inQA ? '<div class="in-qa-tag">In QA</div>' : ''}</div>`;
        });

        this.dataControlSE.resultsList = resp.response.items;
        this.dataControlSE.resultsListSignal.set(resp.response.items);

        this.resultsListSE.showLoadingResultSpinner = false;
      },
      error: err => {
        this.resultsListSE.showLoadingResultSpinner = false;

        if (err?.status === 404) {
          this.dataControlSE.resultsList = [];
          this.dataControlSE.resultsListSignal.set([]);
          this.dataControlSE.resultsListNoDataMessage.set(
            'No results match the filters you applied. Try changing phases or other filters, or clear the My activity options.'
          );
          return;
        }

        console.error(err);
      }
    });
  }

  setTWKAttributes() {
    try {
      window['Tawk_API'] = window['Tawk_API'] || {};

      window['Tawk_LoadStart'] = new Date();

      // pass attributes to tawk.to on widget load
      window['Tawk_API'].onLoad = () => {
        window['Tawk_API'].setAttributes(
          {
            name: this.authSE.localStorageUser.user_name,
            email: this.authSE.localStorageUser.email
          },
          err => {
            console.error(err);
          }
        );
      };

      window['Tawk_API'].onChatEnded = function () {
        window['Tawk_API'].hideWidget();
        window['Tawk_API'].minimize();
      };
    } catch (error) {
      console.error(error);
    }
  }

  setTitle(title) {
    this.titleService.setTitle(title);
  }

  shouldShowUpdate(result: CurrentResult, currentPhase: { phaseYear: number }): boolean {
    const initiativeMap = Array.isArray(result?.initiative_entity_map) ? result.initiative_entity_map : [];
    const hasInitiatives = initiativeMap.length > 0;
    const isPastPhase = this.isPastReportingPhase(result, currentPhase);

    if (this.rolesSE.isAdmin) {
      return hasInitiatives && isPastPhase;
    }

    return this.isUserIncludedInAnyInitiative(result) && isPastPhase;
  }

  /**
   * Whether to offer "Update result" on a W3/Bilateral row (P2-3229).
   *
   * Deliberately not `shouldShowUpdate`: that one measures membership through
   * `initiative_entity_map`, and for bilaterals the story asks for the **centre** that owns the
   * result — only the lead centre may carry one into a new phase. It also adds the status
   * check, which the W1/W2 rule does not have.
   *
   * This is UX. The same rules are enforced server-side in `versionProcessV2`; a hidden menu
   * item is not authorisation.
   */
  canUpdateBilateral(result: CurrentResult, currentPhase: { phaseYear: number }): boolean {
    if (!this.isPastReportingPhase(result, currentPhase)) return false;
    if (result?.status_name !== 'Approved') return false;

    // P2-3653. Knowledge Products are excluded from the carry-forward — CGSpace owns their
    // metadata, so a new one is reported with its own handle. The server already refuses them;
    // without this the user reaches a dead end after confirming. AC3 of P2-3229 sets the
    // treatment: an ineligible result does NOT display the action, it is not shown disabled.
    // The id, not `result_type` (the catalogue NAME), because both lists carry the id and only
    // one of them carries a name this rule could match.
    if (Number((result as any)?.result_type_id) === RESULT_TYPE_KNOWLEDGE_PRODUCT) return false;

    // ⚠️ `lead_center` in the results list is the ACRONYM (`ci2.acronym` in the list SQL), not
    // the CLARISA code. `rolesSE.validateCenterAccess` compares against `center_id`, which is
    // the code — passing an acronym there matches nothing and the action would simply never
    // appear. The roles payload carries `center_acronym` alongside `center_id`, so the
    // comparison is made on the acronym here.
    const leadCenterAcronym = (result as any)?.lead_center;
    if (!leadCenterAcronym) return false;

    if (this.rolesSE.isAdmin) return true;

    return (this.rolesSE.getMyCenters() ?? []).some(
      (center: any) => center?.center_acronym === leadCenterAcronym
    );
  }

  isPastReportingPhase(result: CurrentResult, currentPhase: { phaseYear: number }): boolean {
    const phaseYear = currentPhase?.phaseYear;
    return typeof result?.phase_year === 'number' && typeof phaseYear === 'number' && result.phase_year < phaseYear;
  }

  isUserIncludedInAnyInitiative(result: CurrentResult): boolean {
    const mapIds = this.getInitiativeIdsFromMap(result);
    const userInitiativeIds = this.getUserInitiativeIds(result);
    return mapIds.some(entityId => userInitiativeIds.includes(entityId));
  }

  getInitiativeIdsFromMap(result: CurrentResult): Array<string | number> {
    const mapArray = Array.isArray(result?.initiative_entity_map) ? result.initiative_entity_map : [];
    return mapArray.map((item: any) => item?.entityId).filter((id: unknown): id is string | number => id !== undefined && id !== null);
  }

  getUserInitiativeIds(result: CurrentResult): Array<string | number> {
    const userArray = Array.isArray(result?.initiative_entity_user) ? result.initiative_entity_user : [];
    return userArray.map((item: any) => item?.initiative_id).filter((id: unknown): id is string | number => id !== undefined && id !== null);
  }
}
