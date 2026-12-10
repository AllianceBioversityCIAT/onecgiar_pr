import {
  CenterFocalPointCreateBody,
  CenterFocalPointUpdateBody,
  CenterFocalPointView,
  CenterRoutingResult,
  CenterRoutingView,
  ReminderCampaignList, ReminderCampaignView, ReminderCreateBody, ReminderEnvelope, ReminderPreview, ReminderSendOutcome } from '../../interfaces/replicated-innovation-reminders.interface';
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { catchError, map, of, tap, throwError, Observable, firstValueFrom } from 'rxjs';
import { ResultBody } from '../../interfaces/result.interface';
import { GeneralInfoBody } from '../../../pages/results/pages/result-detail/pages/rd-general-information/models/generalInfoBody';
import { PartnersBody } from '../../../pages/results/pages/result-detail/pages/rd-partners/models/partnersBody';
import { GeographicLocationBody } from '../../../pages/results/pages/result-detail/pages/rd-geographic-location/models/geographicLocationBody';
import { LinksToResultsBody } from '../../../pages/results/pages/result-detail/pages/rd-links-to-results/models/linksToResultsBody';
import { PartnersRequestBody } from '../../../pages/results/pages/result-detail/components/partners-request/models/partnersRequestBody.model';
import { EvidencesBody, EvidencesCreateInterface } from '../../../pages/results/pages/result-detail/pages/rd-evidences/model/evidencesBody.model';
import { TheoryOfChangeBody } from '../../../pages/results/pages/result-detail/pages/rd-theory-of-change/model/theoryOfChangeBody';
import { SaveButtonService } from '../../../custom-fields/save-button/save-button.service';
import { KnowledgeProductSaveDto } from '../../../pages/results/pages/result-detail/pages/rd-result-types-pages/knowledge-product-info/model/knowledge-product-save.dto';
import { IpsrDataControlService } from '../../../pages/ipsr/services/ipsr-data-control.service';
import { UpdateUserStatus } from '../../interfaces/updateUserStatus.interface';
import { UserLastLoginRow } from '../../interfaces/user.interface';
import { SearchParams } from './api.service';
import { EntityDetails } from '../../../pages/result-framework-reporting/pages/entity-details/interfaces/entity-details.interface';
import { ExtraGeographicLocationBody } from '../../../pages/results/pages/result-detail/pages/rd-geographic-location/models/extraGeographicLocationBody';
import { BilateralApiService } from './bilateral-api.service';
import { BilateralOverviewService } from '../../../pages/bilateral/services/bilateral-overview.service';
import { toDisplayBasis } from '../../constants/achieved-display-basis';
import { PortfolioTocCoverage } from '../../interfaces/portfolio-toc-coverage.interface';
import { PortfolioBilateralProjectList, PortfolioBilateralProjects } from '../../interfaces/portfolio-bilateral-projects.interface';
import { PortfolioResultDimensions } from '../../interfaces/portfolio-result-dimensions.interface';
import { PortfolioContributionRequests } from '../../interfaces/portfolio-contribution-requests.interface';
import { ReportingApiResponse } from '../../interfaces/reporting-api.response';
import { ImpactLevelInfo, ImpactPreviousResultsSearchParams, ImpactPreviousResultsSearchResponse, ImpactStudyType, SaveImpactLevelBody } from '../../interfaces/impact-level.interface';

/**
 * @akili-spec notifications/detail-side-panel (DSP-T-2)
 * Client mirror of the server `ApprovalChainDto` (design.md §4.1,
 * `onecgiar-pr-server/src/api/results/share-result-request/dto/approval-chain.dto.ts`). Carries
 * only names, codes, dates, statuses and initiative ids — never an email or a user id.
 */
export type ApprovalChainSubmissionState = 'submitted' | 'not_submitted';
export type ApprovalChainStepRole = 'primary' | 'contributor';
export type ApprovalChainStepStatus = 'accepted' | 'pending' | 'declined';

export interface ApprovalChainSubmissionDto {
  state: ApprovalChainSubmissionState;
  result_status_id: number;
  result_status_name: string;
  actor_name: string | null;
  date: string | null;
}

export interface ApprovalChainStepDto {
  initiative_id: number;
  official_code: string;
  short_name: string;
  name: string;
  role: ApprovalChainStepRole;
  status: ApprovalChainStepStatus;
  actor_name: string | null;
  date: string | null;
  is_viewer_program: boolean;
}

export interface ApprovalChainDto {
  result_id: number;
  submission: ApprovalChainSubmissionDto;
  steps: ApprovalChainStepDto[];
}

@Injectable({
  providedIn: 'root'
})
export class ResultsApiService {
  private readonly bilateralApiSE = inject(BilateralApiService);
  private readonly bilateralOverviewSE = inject(BilateralOverviewService);

  constructor(
    public http: HttpClient,
    private readonly saveButtonSE: SaveButtonService,
    public ipsrDataControlSE: IpsrDataControlService
  ) {}
  apiBaseUrl = environment.apiBaseUrl + 'api/results/';
  apiBaseUrlV2 = environment.apiBaseUrl + 'v2/api/results/';
  baseApiBaseUrl = environment.apiBaseUrl + 'api/';
  baseApiBaseUrlV2 = environment.apiBaseUrl + 'v2/api/';
  currentResultId: number | string = null;
  currentResultCode: number | string = null;
  currentResultPhase: number | string = null;
  GET_AllResultLevel() {
    return this.http.get<any>(`${this.apiBaseUrl}levels/all`);
  }
  GET_TypeByResultLevel() {
    return this.http.get<any>(`${this.apiBaseUrl}type-by-level/get/all`);
  }
  GET_AllResults() {
    return this.http.get<any>(`${this.apiBaseUrl}get/all`);
  }
  GET_AllResultsWithUseRole(userId, searchParams?: SearchParams) {
    const queryParams: string[] = [];

    if (searchParams) {
      if (searchParams.limit) queryParams.push(`limit=${searchParams.limit}`);
      if (searchParams.page) queryParams.push(`page=${searchParams.page}`);
      // Encoded: titles carry spaces, ampersands and percent signs, any of which would otherwise
      // truncate or corrupt the query string.
      if (searchParams.title) queryParams.push(`title=${encodeURIComponent(searchParams.title)}`);
      if (searchParams.status_id) queryParams.push(`status_id=${searchParams.status_id}`);
      if (searchParams.portfolio_id) queryParams.push(`portfolio_id=${searchParams.portfolio_id}`);
      if (searchParams.result_type_id) queryParams.push(`result_type_id=${searchParams.result_type_id}`);
      if (searchParams.submitter_id) queryParams.push(`submitter_id=${searchParams.submitter_id}`);
      if (searchParams.version_id) queryParams.push(`version_id=${searchParams.version_id}`);
      if (searchParams.filter_created_by_me) queryParams.push('filter_created_by_me=true');
      if (searchParams.filter_submitted_by_me) queryParams.push('filter_submitted_by_me=true');
      // @akili-spec changes/my-work-board (MWB-T-3, MWB-R-8)
      if (searchParams.include_completeness) queryParams.push('include_completeness=true');
    }

    const qs = queryParams.length ? `?${queryParams.join('&')}` : '';
    return this.http.get<any>(`${this.apiBaseUrl}get/all/roles/filter/${userId}${qs}`).pipe(
      map(resp => {
        resp.response.items.map(result => {
          result.id = Number(result.id);
          result.result_code = Number(result.result_code);
          result.full_name = `${result.create_last_name} ${result.create_first_name}`;
        });
        return resp;
      })
    );
  }

  /**
   * P2-3856 — every delete path (the shared `ResultDeletionService` and the legacy Results list)
   * goes through this request, so the Center Overview's cached counts are dropped here, once, on
   * success only. A failed delete leaves the cache untouched.
   */
  PATCH_DeleteResult(resultIdToDelete: string | number) {
    return this.http
      .delete<any>(`${this.baseApiBaseUrl}manage-data/result/${resultIdToDelete}/delete`)
      .pipe(tap(() => this.bilateralOverviewSE.invalidateAll()));
  }

  GET_checkTitleUniqueness(title: string, excludeResultId?: number) {
    const params: Record<string, string> = { title: title ?? '' };
    if (excludeResultId !== undefined && excludeResultId !== null) {
      params['excludeResultId'] = String(excludeResultId);
    }
    return this.http.get<{
      response: {
        isUnique: boolean;
        existing?: {
          id: number;
          result_code: number;
          title: string;
          version_id: number;
        } | null;
      };
      message: string;
      statusCode?: number;
      status?: number;
    }>(`${this.apiBaseUrl}check-title-uniqueness`, { params });
  }

  POST_resultCreateHeader(body: ResultBody, v2: boolean = false) {
    return this.http.post<any>(`${v2 ? this.apiBaseUrlV2 : this.apiBaseUrl}create/header`, body).pipe(this.saveButtonSE.isCreatingPipe());
  }

  GET_allGenderTag() {
    return this.http.get<any>(`${this.apiBaseUrl}gender-tag-levels/all`).pipe(
      map(resp => {
        resp.response.map(institution => (institution.full_name = `(${institution?.id - 1}) ${institution?.title}`));
        return resp;
      })
    );
  }

  GET_newInstitutionTypes() {
    return this.http.get<any>(`${this.apiBaseUrl}get/institutions-type/new`);
  }

  GET_legacyInstitutionTypes() {
    return this.http.get<any>(`${this.apiBaseUrl}get/institutions-type/legacy`);
  }

  GET_allInstitutionTypes() {
    return this.http.get<any>(`${this.apiBaseUrl}get/institutions-type/all`);
  }

  GET_allChildlessInstitutionTypes() {
    return this.http.get<any>(`${this.apiBaseUrl}get/institutions-type/childless`);
  }

  GET_allInstitutions() {
    return this.http.get<any>(`${this.apiBaseUrl}get/institutions/all`).pipe(
      map(resp => {
        resp.response.map(
          institution =>
            (institution.full_name = `(Id:${institution?.institutions_id}) <strong>${institution?.institutions_acronym || ''}</strong> ${
              institution?.institutions_acronym ? ' - ' : ''
            } ${institution?.institutions_name} - ${institution?.headquarter_name}`)
        );
        return resp;
      })
    );
  }

  GET_generalInformationByResultId(isV2: boolean = false) {
    return this.http
      .get<any>(`${isV2 ? this.apiBaseUrlV2 : this.apiBaseUrl}get/general-information/result/${this.currentResultId}`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  PATCH_generalInformation(body: GeneralInfoBody, isV2: boolean = false) {
    this.saveButtonSE.showSaveSpinner();
    return this.http
      .patch<any>(`${isV2 ? this.apiBaseUrlV2 : this.apiBaseUrl}create/general-information`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  GET_resultById() {
    return this.http.get<any>(`${this.apiBaseUrl}get/${this.currentResultId}`);
  }

  /**
   * Similar-results suggestions for the result creator, served by our own backend.
   *
   * P2-3527: this list used to come from Elastic. That host stopped resolving and both callers
   * swallowed the failure into an empty list, so the screen silently claimed "no similarities" for
   * every title. `get/depth-search` is the same search on MySQL — it existed before Elastic and is
   * still live — now with a capped, relevance-ordered page.
   *
   * Two contract details are normalized here so the callers and the template stay simple:
   *  - a 404 is how the backend says "no matches"; that is an empty list, not a failed search,
   *    and telling those two apart is what P2-3526 is about.
   *  - MySQL bigints arrive as strings, so `version_id` is coerced to a number. Without it the
   *    phase lookup (`phase.id === version_id`, strict) never matches and every suggestion renders
   *    as "This result does not exist in this reporting phase" with Map-to-ToC disabled.
   *
   * @param title free text typed by the user
   * @param type legacy indicator type (Innovation / Policy / OICR); narrows legacy rows only
   * @param limit maximum suggestions; the backend defaults to 20 and caps at 50
   */
  GET_depthSearch(title: string, type?: string, limit?: number) {
    const params: Record<string, string> = {};
    if (type) params['type'] = type;
    if (limit !== undefined && limit !== null) params['limit'] = String(limit);

    return this.http.get<{ response: any[] }>(`${this.apiBaseUrl}get/depth-search/${encodeURIComponent(title ?? '')}`, { params }).pipe(
      map(resp =>
        (resp?.response ?? []).map(item => ({
          ...item,
          version_id: item?.version_id === null || item?.version_id === undefined ? null : Number(item.version_id),
          is_legacy: Number(item?.legacy) === 1
        }))
      ),
      catchError(err => (err?.status === 404 ? of([]) : throwError(() => err)))
    );
  }

  GET_ostMeliaStudiesByResultId() {
    return this.http.get<any>(`${this.apiBaseUrl}melia-studies/get/all/result/${this.currentResultId}`);
  }

  GET_meliaStudiesByToc(programId: string | number) {
    return this.http.get<{ response: Array<{ melia_id: string; title: string; official_code: string }> }>(
      `${this.baseApiBaseUrlV2}results/melia-studies/get/all/toc/${programId}`
    );
  }

  PATCH_partnersSection(body: PartnersBody) {
    return this.http
      .patch<any>(`${this.apiBaseUrl}results-by-institutions/create/partners/${this.currentResultId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  PATCH_knowledgeProductSection(body: KnowledgeProductSaveDto) {
    return this.http
      .patch<any>(`${this.apiBaseUrl}results-knowledge-products/upsert/${this.currentResultId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  // Standard envelope: the section body arrives under `response`.
  GET_partnersSection() {
    return this.http
      .get<{ response: PartnersBody }>(`${this.apiBaseUrl}results-by-institutions/partners/result/${this.currentResultId}`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  GET_AllPrmsGeographicScope() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/geographic-scope/get/all/prms`);
  }

  /** @deprecated P2-3911 — legacy QA iframe token via CLARISA; use `GET_QaSpLink`. Remove once the new QA is in PROD. */
  GET_ClarisaQaToken(offcial_code) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/clarisa/qa/token/${offcial_code}`);
  }

  /**
   * P2-3911 — one-time code for the Science Program view of the new QA. Call it on EVERY iframe
   * (re)load; the code works once and lasts 60 s, so it must never be cached.
   */
  GET_QaSpLink(programCode: string | null) {
    const params = programCode ? new HttpParams().set('programCode', programCode) : undefined;
    return this.http.get<{ response: { code: string; expiresAt: string } }>(`${this.baseApiBaseUrl}qa/sp-link`, { params });
  }

  GET_AllCLARISARegions() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/regions/get/all`);
  }

  POST_partnerRequest(body: PartnersRequestBody) {
    return this.http.post<any>(
      `${environment.apiBaseUrl}api/clarisa/partner-request/${
        this.ipsrDataControlSE.inIpsr ? this.ipsrDataControlSE.resultInnovationId : this.currentResultId
      }`,
      body
    );
  }

  GET_AllCLARISACountries() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/countries/get/all`).pipe(
      map(resp => {
        resp.response.map(institution => (institution.full_name = `${institution?.iso_alpha_2} - ${institution?.name}`));
        return resp;
      })
    );
  }

  GET_AllCLARISACenters() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/centers/get/all`).pipe(
      map(resp => {
        //(resp);
        resp.response.map(center => {
          center.lead_center = center.code;
          center.full_name = `<strong>${center.acronym} - </strong> ${center.name}`;
        });
        return resp;
      })
    );
  }

  GET_AllWithoutResults(portfolioId?: string) {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/initiatives/get/all/without/result/${this.currentResultId}/${portfolioId}`).pipe(
      map(resp => {
        resp.response.map(
          initiative => (initiative.full_name = `${initiative?.official_code} - <strong>${initiative?.short_name}</strong> - ${initiative?.name}`)
        );
        return resp;
      })
    );
  }

  PATCH_geographicSection(body: GeographicLocationBody) {
    return this.http.patch<any>(`${this.apiBaseUrl}update/geographic/${this.currentResultId}`, body).pipe(this.saveButtonSE.isSavingPipe());
  }

  PATCH_geographicSectionp25(body: ExtraGeographicLocationBody) {
    return this.http
      .patch<any>(`${this.baseApiBaseUrlV2}geographic-location/update/geographic/${this.currentResultId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  GET_geographicSection() {
    return this.http.get<any>(`${this.apiBaseUrl}get/geographic/${this.currentResultId}`);
  }

  GET_geographicSectionp25() {
    return this.http.get<any>(`${this.baseApiBaseUrlV2}geographic-location/get/geographic/${this.currentResultId}`);
  }

  GET_resultsLinked(isIpsr: boolean) {
    return this.http.get<any>(`${this.apiBaseUrl}linked/get/${isIpsr ? this.ipsrDataControlSE.resultInnovationId : this.currentResultId}`);
  }

  POST_resultsLinked(body: LinksToResultsBody, isIpsr: boolean, showSpinner = true) {
    if (!showSpinner) {
      return this.http.post<any>(
        `${this.apiBaseUrl}linked/create/${isIpsr ? this.ipsrDataControlSE.resultInnovationId : this.currentResultId}`,
        body
      );
    }

    return this.http
      .post<any>(`${this.apiBaseUrl}linked/create/${isIpsr ? this.ipsrDataControlSE.resultInnovationId : this.currentResultId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  GET_evidences() {
    return this.http.get<any>(`${this.apiBaseUrl}evidences/get/${this.currentResultId}`).pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  POST_evidences(body: EvidencesBody) {
    const formData = new FormData();
    formData.append('jsonData', JSON.stringify(body));
    body.evidences.forEach((evidence: EvidencesCreateInterface) => {
      formData.append('files', evidence.file);
    });
    return this.http.post<any>(`${this.apiBaseUrl}evidences/create/${this.currentResultId}`, formData).pipe(this.saveButtonSE.isSavingPipe());
  }

  PUT_loadFileInUploadSession(file: File, link) {
    const options = {
      headers: new HttpHeaders({
        'Content-Type': 'application/octet-stream',
        'Content-Range': `bytes 0-${file.size - 1}/${file.size}`,
        eampleee: 'asasas'
      })
    };
    return firstValueFrom(this.http.put<any>(link, file, options));
  }

  /**
   * Uploads ONE byte range of an existing upload session.
   *
   * P2-3318 — Microsoft Graph refuses any single upload request of 60 MiB or more
   * ("the maximum bytes in any given request is less than 60 MiB",
   * https://learn.microsoft.com/en-us/graph/api/driveitem-createuploadsession), while the evidence
   * forms advertise and validate files up to 1 GB. `PUT_loadFileInUploadSession` sends the whole
   * file as one request, so anything that big — a PowerPoint deck is the usual one — could never
   * arrive. Large files come through here instead, one fragment per call, in order.
   *
   * Graph answers every fragment but the last with 202 and no driveItem, so only the response of
   * the final call carries `webUrl`/`id`/`name`.
   */
  PUT_loadFileFragmentInUploadSession(fragment: Blob, link: string, start: number, end: number, total: number) {
    const options = {
      headers: new HttpHeaders({
        'Content-Type': 'application/octet-stream',
        'Content-Range': `bytes ${start}-${end}/${total}`
      })
    };
    return firstValueFrom(this.http.put<any>(link, fragment, options));
  }

  GET_loadFileInUploadSession(link) {
    return firstValueFrom(this.http.get<any>(link));
  }

  POST_createUploadSession(body: { fileName: string; resultId: string | number; count: number }) {
    return firstValueFrom(this.http.post<any>(`${this.apiBaseUrl}evidences/createUploadSession`, body));
  }

  POST_toc(body: TheoryOfChangeBody) {
    return this.http.post<any>(`${this.apiBaseUrl}toc/create/toc/result/${this.currentResultId}`, body).pipe(this.saveButtonSE.isSavingPipe());
  }

  GET_mqapValidation(handle) {
    return this.http.get<any>(`${this.apiBaseUrl}results-knowledge-products/mqap?handle=${handle}`);
  }

  GET_cgspaceSearch(params: any): Observable<any> {
    return this.http.get<any>(`${this.apiBaseUrl}results-knowledge-products/cgspace/search`, { params });
  }

  // @akili-spec changes/progress-tracker-pull-bridge/progress-tracker-results-browse (PTB-T-1, PTB-R-6a/6b/7)
  /**
   * Progress Tracker drafting proposals for one PRMS ToC indicator.
   *
   * ⚠️ `baseApiBaseUrl` (`api/`), NOT `apiBaseUrl` (`api/results/`) — this route is not under
   * `api/results/`. Getting this wrong yields a 404 that looks like the `not_found` envelope
   * status (`design.md` §4).
   *
   * `tocIndicatorId` is the PRMS id; the client never sends a Progress Tracker `indicator_id`.
   * `params` is a plain object — pass `refresh` as a literal `true`/`false` only, never `1`/`0`:
   * the server DTO uses a strict boolean with `forbidNonWhitelisted: true` and rejects anything
   * else with 400.
   *
   * `center` is the PRMS center acronym of the row being reported (PT keeps one KPI per indicator
   * and center). Sent as the `center` query param only when non-empty; the server uses it to pick
   * the mapping row and never forwards it upstream.
   */
  GET_progressTrackerResults(tocIndicatorId: string | number, params: any, center?: string | null): Observable<any> {
    const trimmed = (center ?? '').trim();
    return this.http.get<any>(`${this.baseApiBaseUrl}progress-tracker/indicators/${tocIndicatorId}/results`, {
      params: trimmed ? { ...params, center: trimmed } : params
    });
  }

  // @akili-spec changes/progress-tracker-pull-bridge/progress-tracker-results-browse (PTB-T-1, PTB-R-6a/6b/7)
  /**
   * Progress Tracker ready-counts for one PRMS program. Ships unused for now — the badge that
   * consumes it is a follow-up (`design.md` §4, `S-out-2`).
   *
   * ⚠️ Same `baseApiBaseUrl` note as `GET_progressTrackerResults` above.
   */
  GET_progressTrackerReadyCounts(programId: string | number, params: any): Observable<any> {
    return this.http.get<any>(`${this.baseApiBaseUrl}progress-tracker/programs/${programId}/ready-counts`, { params });
  }

  /**
   * Progress Tracker activity per Reporting row for one program: every mapped (ToC indicator,
   * center) of the active reporting version with its `matched` flag and evidence count, in ONE
   * call (server-cached a few minutes). Feeds the Reporting tab's `PT · N` badges.
   *
   * ⚠️ Same `baseApiBaseUrl` note as `GET_progressTrackerResults` above.
   */
  GET_progressTrackerIndicatorActivity(programId: string): Observable<any> {
    return this.http.get<any>(`${this.baseApiBaseUrl}progress-tracker/programs/${encodeURIComponent(programId)}/indicator-activity`);
  }

  // @akili-spec changes/kp-multi-repository-browse — KPM-R-9 / design §6.2
  /**
   * Facet values for one logical name, unioned over the selected repositories.
   * `repositories` is sent comma-joined as `repository` (the server also accepts the
   * repeatable form); omitting it keeps the server default of all three repositories.
   */
  GET_cgspaceFacet(name: string, prefix?: string, size?: number, repositories?: readonly string[]): Observable<any> {
    const params: any = {};
    if (prefix) params.prefix = prefix;
    if (size) params.size = size;
    if (repositories && repositories.length > 0) params.repository = repositories.join(',');
    return this.http.get<any>(`${this.apiBaseUrl}results-knowledge-products/cgspace/facets/${name}`, { params });
  }

  GET_resultknowledgeProducts() {
    return this.http
      .get<any>(`${this.apiBaseUrl}results-knowledge-products/get/result/${this.currentResultId}`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  PATCH_resyncKnowledgeProducts() {
    return this.http
      .patch<any>(`${this.apiBaseUrl}results-knowledge-products/resync/${this.currentResultId}`, null)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  POST_createWithHandle(body) {
    return this.http.post<any>(`${this.apiBaseUrl}results-knowledge-products/create`, body).pipe(this.saveButtonSE.isCreatingPipe());
  }

  PATCH_createWithHandleChangeType(body, init_id) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/manage-data/change/result/${init_id}`, body).pipe(this.saveButtonSE.isCreatingPipe());
  }

  GET_toc() {
    return this.http.get<any>(`${this.apiBaseUrl}toc/get/result/${this.currentResultId}`).pipe(
      map(resp => {
        resp?.response?.contributing_initiatives?.accepted_contributing_initiatives.map(
          initiative =>
            (initiative.full_name = `${initiative?.official_code} - <strong>${initiative?.short_name || ''}</strong> - ${
              initiative?.initiative_name
            }`)
        );
        return resp;
      }),
      this.saveButtonSE.isGettingSectionPipe()
    );
  }

  GET_centers() {
    return this.http.get<any>(`${this.apiBaseUrl}get/centers/${this.currentResultId}`);
  }

  Get_indicator(id_toc, init) {
    if (this.currentResultId == null) {
      return this.http
        .get<any>(`${this.apiBaseUrl}toc/get/indicator/${id_toc}/result/${this.ipsrDataControlSE.resultInnovationId}/initiative/${init}`)
        .pipe(this.saveButtonSE.isGettingSectionPipe());
    } else {
      return this.http
        .get<any>(`${this.apiBaseUrl}toc/get/indicator/${id_toc}/result/${this.currentResultId}/initiative/${init}`)
        .pipe(this.saveButtonSE.isGettingSectionPipe());
    }
  }
  get_vesrsionDashboard(init, isP25: boolean = false) {
    const dynamicApiBaseURl = isP25 ? this.apiBaseUrlV2 : this.apiBaseUrl;
    return this.http.get<any>(
      `${dynamicApiBaseURl}toc/get/version/${
        this.ipsrDataControlSE.inIpsr ? this.ipsrDataControlSE.resultInnovationId : this.currentResultId
      }/initiative/${init}/resultToc`
    );
  }

  GET_resultActionArea(resultId, initiative) {
    return this.http.get<any>(`${this.apiBaseUrl}toc/get/result/${resultId}/initiative/${initiative}`).pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  PATCH_innovationUse(body) {
    return this.http
      .patch<any>(`${this.apiBaseUrl}summary/innovation-use/create/result/${this.currentResultId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  GET_innovationUse() {
    return this.http
      .get<any>(`${this.apiBaseUrl}summary/innovation-use/get/result/${this.currentResultId}`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  PATCH_innovationUseP25(body) {
    return this.http
      .patch<any>(`${this.baseApiBaseUrlV2}innovation-use/create/result/${this.currentResultId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  GET_innovationUseResults() {
    return this.http.get<any>(`${this.apiBaseUrlV2}get/innov-use-linked-results`);
  }

  /**
   * P2-3420 / P2-3421 — QA'd Innovation Development results from past phases, portfolio-wide.
   * Only `QaInnovationDevelopmentResultsService` calls this: one catalogue for the three W1/W2
   * creation surfaces. Do NOT reuse `GET_innovationUseResults` here — that one feeds the wider
   * Contributors & Partners multi-select and carries no status.
   */
  GET_qaInnovationDevelopmentResults() {
    return this.http.get<any>(`${this.apiBaseUrlV2}get/qa-innovation-development-results`);
  }

  /**
   * P2-3292 Steps 3A / 3B — the innovations offered when a reporter closes an innovation and says
   * it merged into another one, or was split into several.
   *
   * 🛑 NOT `GET_qaInnovationDevelopmentResults` above, even though the names read alike. That one
   * backs the Innovation Use link dropdown and its catalogue deliberately INCLUDES discontinued
   * innovations, pinned to one phase. Step 3 asks for the reverse: every phase, and never a
   * discontinued one — you cannot declare that your innovation continued inside a closed one.
   *
   * `search` filters server-side on purpose: the list is portfolio-wide, so shipping every
   * innovation to the browser is what the story's "searchable" is trying to avoid.
   */
  GET_mergeSplitTargetInnovations(resultId: number, search?: string) {
    const query = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    return this.http.get<any>(`${this.apiBaseUrlV2}get/merge-split-target-innovations/${resultId}${query}`);
  }
  GET_innovationUseP25() {
    return this.http
      .get<any>(`${this.baseApiBaseUrlV2}innovation-use/get/result/${this.currentResultId}`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  PATCH_capacityDevelopent(body) {
    return this.http
      .patch<any>(`${this.apiBaseUrl}summary/capacity-developent/create/result/${this.currentResultId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  GET_capacityDevelopent() {
    return this.http.get<any>(`${this.apiBaseUrl}summary/capacity-developent/get/result/${this.currentResultId}`).pipe(
      this.saveButtonSE.isGettingSectionPipe(),
      map((resp: any) => {
        resp?.response?.institutions?.map(
          institution =>
            (institution.full_name = `(Id:${institution?.institutions_id}) <strong>${institution?.institutions_acronym || ''}</strong> ${
              institution?.institutions_acronym ? ' - ' : ''
            } ${institution?.institutions_name}`)
        );
        return resp;
      })
    );
  }

  GET_capdevsTerms() {
    return this.http.get<any>(`${this.apiBaseUrl}capdevs-terms/get/all`);
  }

  GET_capdevsDeliveryMethod() {
    return this.http.get<any>(`${this.apiBaseUrl}capdevs-delivery-methods/get/all`);
  }

  GET_AllInitiatives(portfolioId?: string) {
    let url = `${environment.apiBaseUrl}clarisa/initiatives`;
    if (portfolioId) url += `/${portfolioId}`;

    return this.http.get<any>(url).pipe(
      map(resp => {
        //(resp);
        resp?.response.map(initiative => (initiative.initiative_id = initiative?.id));
        resp?.response.map(
          initiative => (initiative.full_name = `${initiative?.official_code} - <strong>${initiative?.short_name}</strong> - ${initiative?.name}`)
        );
        return resp;
      })
    );
  }

  GET_AllInitiativesEntities() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/initiatives/entities`).pipe(
      map(resp => {
        return resp;
      })
    );
  }

  GET_clarisaInnovationType() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/innovation-type/get/all`).pipe(
      map(resp => {
        resp?.response.map(
          innovation =>
            (innovation.extraInformation = `<strong>${innovation.name}</strong> <br> <div class="select_item_description">${innovation.definition}</div>`)
        );
        return resp;
      })
    );
  }

  GET_clarisaInnovationCharacteristics() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/innovation-characteristics/get/all`).pipe(
      map(resp => {
        resp?.response.map(
          innovation =>
            (innovation.extraInformation = `<strong>${innovation.name}</strong> <br> <div class="select_item_description">${innovation.definition}</div>`)
        );
        return resp;
      })
    );
  }

  GET_clarisaInnovationReadinessLevels() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/innovation-readiness-levels/get/all`);
  }

  GET_clarisaInnovationUseLevels() {
    return this.http.get<any>(`${environment.apiBaseUrl}v2/clarisa/innovation-use-levels`);
  }

  PATCH_innovationDev(body) {
    return this.http
      .patch<any>(`${this.apiBaseUrl}summary/innovation-dev/create/result/${this.currentResultId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  PATCH_innovationDevP25(body) {
    return this.http
      .patch<any>(`${this.baseApiBaseUrlV2}innovation-development/innovation-dev/create/result/${this.currentResultId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  GET_innovationDev() {
    return this.http
      .get<any>(`${this.apiBaseUrl}summary/innovation-dev/get/result/${this.currentResultId}`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  GET_innovationDevP25() {
    return this.http
      .get<any>(`${this.baseApiBaseUrlV2}innovation-development/innovation-dev/get/result/${this.currentResultId}`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  GET_evidenceDemandP25() {
    return this.http
      .get<any>(`${this.baseApiBaseUrlV2}innovation-development/evidence_demand/${this.currentResultId}`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  POST_createUploadSessionP25(body) {
    return this.http.post<any>(`${this.baseApiBaseUrlV2}innovation-development/evidence_demand/createUploadSession`, body).pipe();
  }

  POST_createEvidenceDemandP25(body) {
    const formData = new FormData();
    formData.append('jsonData', JSON.stringify(body));
    if (Array.isArray(body?.evidences)) {
      body.evidences.forEach((evidence: any) => {
        if (evidence?.file) formData.append('files', evidence.file);
      });
    }
    return this.http.post<any>(`${this.baseApiBaseUrlV2}innovation-development/evidence_demand/create/${this.currentResultId}`, formData).pipe();
  }

  PATCH_policyChanges(body) {
    return this.http
      .patch<any>(`${this.apiBaseUrl}summary/policy-changes/create/result/${this.currentResultId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  GET_policyChangesQuestions() {
    return this.http.get<any>(`${this.apiBaseUrl}questions/policy-change/${this.currentResultId}`).pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  GET_policyChanges() {
    return this.http.get<any>(`${this.apiBaseUrl}summary/policy-changes/get/result/${this.currentResultId}`).pipe(
      this.saveButtonSE.isGettingSectionPipe(),
      map((resp: any) => {
        resp?.response?.institutions?.map(
          institution =>
            (institution.full_name = `(Id:${institution?.institutions_id}) <strong>${institution?.institutions_acronym || ''}</strong> ${
              institution?.institutions_acronym ? ' - ' : ''
            } ${institution?.institutions_name}`)
        );
        return resp;
      })
    );
  }

  GET_clarisaPolicyTypes() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/policy-types/get/all`);
  }

  GET_clarisaPolicyStages() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/policy-stages/get/all`).pipe(
      map(resp => {
        resp?.response.map(stage => (stage.full_name = `<strong>${stage.name}</strong> - ${stage.definition}`));
        return resp;
      })
    );
  }

  GET_AllClarisaImpactAreaIndicators() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/impact-area-indicators/get/all`);
  }

  GET_AllLarisaImpactArea() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/impact-area/get/all`);
  }

  GET_AllglobalTarget() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/global-target/get/all`);
  }

  GET_allClarisaMeliaStudyTypes() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/melia-study-type/get/all`);
  }

  POST_createRequest(body) {
    return this.http.post<any>(`${this.apiBaseUrl}request/create/${this.currentResultId}`, body);
  }

  GET_requestIPSR() {
    return this.http.get<any>(`${this.apiBaseUrl}request/get/all`);
  }

  // @akili-spec notifications/inbox-paginated-load
  // PAGE-T-4: `versionId`/`scope`/`cursor` are now accepted as a single options object (design.md
  // §4.1 — "no new method names needed"). The only caller of these 3 methods is
  // ResultsNotificationsService, so this is not a breaking change for any other consumer.
  // Cursor is opaque and MUST NOT be logged (.cursorrules) — it is only ever forwarded verbatim.
  private buildPagingQueryParams(options?: { versionId?: any; scope?: 'pending' | 'history'; cursor?: string; limit?: number; seen?: boolean }): string {
    if (!options) return '';
    const params = new URLSearchParams();
    // PAGE-T-4 rework (Reviewer L3): a plain truthy check — `0` is not a real phase id either, same
    // as `''`/`null`/`undefined`; keep this on the safe/conservative side rather than threading a
    // "0 is valid" special case through every caller.
    if (options.versionId) {
      params.set('version_id', String(options.versionId));
    }
    if (options.scope) {
      params.set('scope', options.scope);
    }
    if (options.cursor) {
      params.set('cursor', options.cursor);
    }
    // BRS-T-4: `limit` is the history page size on updates. PPG-T-4: with `scope=pending` both the
    // received and the updates endpoints also honour it (bounded bell groups); WITHOUT it they answer
    // the legacy full pending set, so callers that must stay unbounded simply omit it.
    if (options.limit) {
      params.set('limit', String(options.limit));
    }
    // PPG-T-4: `seen` splits the received pending set into the bell's unseen / seen groups.
    if (typeof options.seen === 'boolean') {
      params.set('seen', String(options.seen));
    }
    const qs = params.toString();
    return qs ? `?${qs}` : '';
  }

  GET_allRequest(options?: { versionId?: any; scope?: 'pending' | 'history'; cursor?: string; limit?: number; seen?: boolean }) {
    return this.http.get<any>(`${this.apiBaseUrl}request/get/received${this.buildPagingQueryParams(options)}`);
  }

  /** @akili-spec notifications/notifications-excel-export (NEX-T-4, design.md section 6): JSON rows for the workbook. */
  GET_notificationsExport(versionId: number | string) {
    return this.http.get<any>(`${this.apiBaseUrl}request/export?version_id=${encodeURIComponent(String(versionId))}`);
  }

  GET_sentRequest(options?: { versionId?: any; scope?: 'pending' | 'history'; cursor?: string }) {
    return this.http.get<any>(`${this.apiBaseUrl}request/get/sent${this.buildPagingQueryParams(options)}`);
  }

  /**
   * @akili-spec notifications/detail-side-panel (DSP-T-2, DSP-R-12)
   * `GET /api/results/request/get/result/:resultId/approval-chain` (design.md §4.1). Mirrors the
   * server `ApprovalChainDto` 1:1 — see `onecgiar-pr-server/src/api/results/share-result-request/dto/approval-chain.dto.ts`.
   * Additive, read-only; the envelope's `response` is an `ApprovalChainDto`.
   */
  GET_requestApprovalChain(resultId: number | string) {
    return this.http.get<any>(`${this.apiBaseUrl}request/get/result/${resultId}/approval-chain`);
  }

  GET_requestUpdates(options?: { versionId?: any; scope?: 'pending' | 'history'; cursor?: string; limit?: number }) {
    return this.http.get<any>(`${this.baseApiBaseUrl}notification/updates${this.buildPagingQueryParams(options)}`);
  }

  /** PPG-T-4: server-truth bell counts. `response: { unseenRequests, pendingRequests, unreadUpdates }`. */
  GET_notificationAttentionCounts() {
    return this.http.get<any>(`${this.baseApiBaseUrl}notification/attention-counts`);
  }

  GET_notificationsPopUp() {
    return this.http.get<any>(`${this.baseApiBaseUrl}notification/updates-pop-up`);
  }

  PATCH_readNotification(notificationId) {
    return this.http.patch<any>(`${this.baseApiBaseUrl}notification/read/${notificationId}`, {});
  }

  /** BRS-T-4: records that the caller has seen one pending request. `response: { seen: true }`; 404 when not pending. */
  PATCH_markRequestSeen(shareResultRequestId: number | string) {
    return this.http.patch<any>(`${this.apiBaseUrl}request/seen/${shareResultRequestId}`, {});
  }

  /** BRS-T-4: records every request currently pending for the caller as seen. `response: { recorded: n }`. */
  PATCH_markAllRequestsSeen() {
    return this.http.patch<any>(`${this.apiBaseUrl}request/seen-all`, {});
  }

  PATCH_readAllNotifications() {
    return this.http.patch<any>(`${this.baseApiBaseUrl}notification/read-all`, {});
  }

  PATCH_handlePopUpViewed(userId) {
    return this.http.patch<any>(`${environment.apiBaseUrl}auth/user/last-pop-up-viewed/${userId}`, {});
  }

  GET_userById(userId: number | string) {
    return this.http.get<any>(`${environment.apiBaseUrl}auth/user/${userId}`);
  }

  GET_userAllNotificationSettings() {
    return this.http.get<any>(`${this.baseApiBaseUrl}user-notification-settings/all`);
  }

  PATCH_userNotificationSettingsByInitiativeId(body) {
    return this.http.patch<any>(`${this.baseApiBaseUrl}user-notification-settings/update`, body);
  }

  GET_reportingList(
    filtersParams: {
      inits?: any[];
      phases?: any[];
      searchText?: string;
      indicatorCategories?: any[];
      status?: any[];
      clarisaPortfolios?: any[];
      fundingSource?: any[];
      leadCenters?: any[];
      filterCreatedByMe?: boolean;
      filterSubmittedByMe?: boolean;
    } = {}
  ) {
    const dynamicBaseUrl = this.ipsrDataControlSE.inIpsr
      ? `${environment.apiBaseUrl}api/ipsr/get`
      : `${environment.apiBaseUrl}api/results/get/reporting`;

    if (this.ipsrDataControlSE.inIpsr) {
      return this.http.post<any>(`${dynamicBaseUrl}/excel-report`, filtersParams);
    }

    return this.http.post<any>(`${dynamicBaseUrl}/list`, filtersParams);
  }

  /** Queues async full-metadata export (same filters as GET_reportingList / reporting list). IPSR not supported. */
  POST_reportingFullMetadataExportJob(filtersParams: Record<string, unknown> = {}) {
    if (this.ipsrDataControlSE.inIpsr) {
      throw new Error('Full metadata export is only available from the Results module.');
    }
    return this.http.post<any>(`${this.apiBaseUrl}get/reporting/full-metadata-export/jobs`, filtersParams);
  }

  GET_reportingFullMetadataExportJob(jobId: string) {
    return this.http.get<any>(`${this.apiBaseUrl}get/reporting/full-metadata-export/jobs/${jobId}`);
  }

  POST_AdminKPExcelReport(body) {
    return this.http.post<any>(`${this.apiBaseUrl}results-knowledge-products/get/excel-report`, body);
  }

  PUT_updateAdminKPConfidenceLevel(body) {
    return this.http.put<any>(`${environment.apiBaseUrl}api/global-parameters/update/variable`, body);
  }

  // @akili-spec changes/mass-reporting-flow
  PUT_updateGlobalVariable(body: { name: string; value: string }) {
    return this.http.put<any>(`${environment.apiBaseUrl}api/global-parameters/update/variable`, body);
  }

  PATCH_updateRequest(body, isP25: boolean = false) {
    return this.http.patch<any>(`${isP25 ? this.apiBaseUrlV2 : this.apiBaseUrl}request/update`, body);
  }

  POST_updateRequest(body) {
    return this.http.post<any>(`${this.apiBaseUrl}map/legacy`, body);
  }

  GET_greenChecksByResultId() {
    return this.http.get<any>(`${this.apiBaseUrl}results-validation/get/green-checks/${this.currentResultId}`);
  }

  GET_p25GreenChecksByResultId() {
    return this.http.get<any>(`${this.baseApiBaseUrlV2}results/results-validation/get/green-checks/${this.currentResultId}`);
  }

  PATCH_submit(comment) {
    return this.http.patch<any>(`${this.apiBaseUrl}submissions/submit/${this.currentResultId}`, { comment });
  }

  PATCH_unsubmit(comment) {
    return this.http.patch<any>(`${this.apiBaseUrl}submissions/unsubmit/${this.currentResultId}`, { comment });
  }

  POST_reportSesultsCompleteness(initiatives: any[], phases: any[], rol_user?) {
    return this.http.post<any>(`${this.apiBaseUrl}admin-panel/report/results/completeness`, { rol_user, initiatives, phases }).pipe(
      map(resp => {
        resp?.response.map(result => {
          result.full_name = `${result.result_title} ${result.result_code} ${result.official_code}${result.initiative_name ? ` ${result.initiative_name}` : ''} ${result.result_type_name}`;
          result.result_code = Number(result.result_code);
          result.completeness = Number(result.completeness);
          result.general_information_value = Number(result?.general_information?.value);
          result.theory_of_change_value = Number(result?.theory_of_change.value);
          result.partners_value = Number(result?.partners.value);
          result.geographic_location_value = Number(result?.geographic_location.value);
          result.links_to_results_value = Number(result?.links_to_results.value);
          result.evidence_value = Number(result?.evidence.value);
          result.section_seven_value = Number(result?.section_seven.value);
        });
        return resp;
      })
    );
  }

  GET_historicalByResultId(resultId) {
    return this.http.get<any>(`${this.apiBaseUrl}admin-panel/report/results/${resultId}/submissions`);
  }

  GET_userLastLoginReport() {
    return this.http.get<{ response: UserLastLoginRow[] }>(`${this.apiBaseUrl}admin-panel/report/users/last-login`);
  }

  GET_reportUsers() {
    return this.http.get<any>(`${this.apiBaseUrl}admin-panel/report/users`).pipe(
      map(resp => {
        resp?.response.map(user => {
          user.full_name = `${user.user_id} ${user.user_first_name} ${user.user_last_name} ${user.user_email} ${user.initiative_name} ${user.official_code} ${user.initiative_role_name}`;
          user.init_name_official_code = `${user?.official_code ? '(' + user?.official_code + ') ' : ''}${user?.initiative_name}`;
        });
        return resp;
      })
    );
  }

  GET_resultIdToCode(resultCode, phase: any = null) {
    return this.http.get<any>(`${this.apiBaseUrl}get/transform/${resultCode}?phase=${phase}`);
  }

  POST_excelFullReport(resultIds: number[]) {
    return this.http.post<any>(`${this.apiBaseUrl}admin-panel/report/results/excel-full-report`, { resultIds });
  }

  GET_factSheetByInitiativeId(initiativeId) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/type-one-report/fact-sheet/initiative/${initiativeId}`);
  }

  GET_keyResultStoryInitiativeId(initiativeId, phase) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/type-one-report/key-result-story/initiative/${initiativeId}?phase=${phase}`);
  }

  GET_excelFullReportByInitiativeId(initiativeId, phase) {
    return this.http.get<any>(`${this.apiBaseUrl}admin-panel/report/results/excel-full-report/${initiativeId}?phase=${phase}`);
  }

  PATCH_primaryImpactAreaKrs(body) {
    return this.http
      .patch<any>(`${environment.apiBaseUrl}api/type-one-report/primary/primary-impact-area/create`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  GETallInnovations(initiativesList) {
    return this.http.post<any>(`${environment.apiBaseUrl}api/ipsr/all-innovations`, initiativesList);
  }

  GETInnovationByResultId(resultId, isP25: boolean = false) {
    const p22Url = `${environment.apiBaseUrl}api/ipsr/innovation/${resultId}`;
    const p25Url = `${this.baseApiBaseUrlV2}ipsr-framework/ipsr-general-information/innovation/${resultId}`;
    const url = isP25 ? p25Url : p22Url;

    return this.http.get<any>(url).pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  GET_globalNarratives(name: string) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/global-narratives/name/${name}`);
  }

  GET_downloadPDF(resultCode, resultPhase) {
    return this.http.get(`${environment.apiBaseUrl}api/platform-report/result/${resultCode}?phase=${resultPhase}&downloadable=true`, {
      responseType: 'blob',
      observe: 'response'
    });
  }

  POSTResultInnovationPackage(body) {
    return this.http
      .post<any>(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/create-header`, body)
      .pipe(this.saveButtonSE.isCreatingPipe());
  }

  GETAllInnovationPackages() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/ipsr/all-innovation-packages`);
  }

  PATCHIpsrGeneralInfo(body, resulId, isP25: boolean = false) {
    const p22Url = `${environment.apiBaseUrl}api/ipsr/results-innovation-package/general-information/${resulId}`;
    const p25Url = `${this.baseApiBaseUrlV2}ipsr-framework/ipsr-general-information/general-information/${resulId}`;
    const url = isP25 ? p25Url : p22Url;

    return this.http.patch<any>(url, body).pipe(this.saveButtonSE.isSavingPipe());
  }

  GETContributorsByIpsrResultId(isP25: boolean = false) {
    const p22Url = `${environment.apiBaseUrl}api/ipsr/contributors/get/${this.ipsrDataControlSE.resultInnovationId}`;
    const p25Url = `${this.baseApiBaseUrlV2}ipsr-framework/ipsr-contributors-partners/${this.ipsrDataControlSE.resultInnovationId}`;
    const url = isP25 ? p25Url : p22Url;
    return this.http.get<any>(url).pipe(
      map(resp => {
        resp?.response?.contributing_initiatives?.accepted_contributing_initiatives.map(
          initiative =>
            (initiative.full_name = `${initiative?.official_code} - <strong>${initiative?.short_name || ''}</strong> - ${
              initiative?.initiative_name
            }`)
        );
        return resp;
      }),
      this.saveButtonSE.isGettingSectionPipe()
    );
  }

  PATCHContributorsByIpsrResultId(body, isP25: boolean = false) {
    const p22Url = `${environment.apiBaseUrl}api/ipsr/contributors/save/${this.ipsrDataControlSE.resultInnovationId}`;
    const p25Url = `${this.baseApiBaseUrlV2}ipsr-framework/ipsr-contributors-partners/${this.ipsrDataControlSE.resultInnovationId}`;
    const url = isP25 ? p25Url : p22Url;
    return this.http.patch<any>(url, body).pipe(this.saveButtonSE.isSavingPipe());
  }

  GETInnovationPackageDetail() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/ipsr/innovation-package-detail/${this.ipsrDataControlSE.resultInnovationId}`);
  }

  GETInnovationPathwayByStepOneResultId() {
    return this.http
      .get<any>(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/get-step-one/${this.ipsrDataControlSE.resultInnovationId}`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  PATCHInnovationPathwayByStepOneResultId(body) {
    return this.http
      .patch<any>(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-one/${this.ipsrDataControlSE.resultInnovationId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  PATCHInnovationPathwayByStepOneResultIdNextStep(body, descrip) {
    return this.http
      .patch<any>(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-one/${this.ipsrDataControlSE.resultInnovationId}`, body)
      .pipe(this.saveButtonSE.isSavingPipeNextStep(descrip));
  }

  GETAllClarisaActionAreasOutcomes() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/action-areas-outcomes/all`);
  }

  GETAllClarisaSdgsTargets() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/sdgs-targets/all`);
  }

  GETAllActorsTypes() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/results/actors/type/all`);
  }

  GETInstitutionsTypeTree() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/institutions-type/tree`);
  }

  DELETEInnovationPackage(resultId) {
    return this.http.delete<any>(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/${resultId}`);
  }
  GETinnovationpathwayStepTwo() {
    return this.http
      .get<any>(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/get/complementary-innovations`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  GETInnovationPathwayStepTwoInnovationSelect() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/get/step-two/${this.ipsrDataControlSE.resultInnovationId}`);
  }

  GETAllInnovationPackagingExpertsExpertises() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/ipsr/innovation-packaging-experts/expertises`);
  }

  getAllInnoPaActiveBackstopping() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/active-backstopping`);
  }
  getAllInnoPaConsensusInitiativeWorkPackage() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/consensus-initiative-work-package`);
  }
  getAllInnoPaRegionalIntegrated() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/regional-integrated`);
  }
  getAllInnoPaRegionalLeadership() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/regional-leadership`);
  }
  getAllInnoPaRelevantCountry() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/relevant-country`);
  }

  PATCHComplementaryInnovation(body) {
    return this.http
      .patch<any>(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-two/${this.ipsrDataControlSE.resultInnovationId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  PATCHComplementaryInnovationPrevious(body, descrip) {
    return this.http
      .patch<any>(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-two/${this.ipsrDataControlSE.resultInnovationId}`, body)
      .pipe(this.saveButtonSE.isSavingPipeNextStep(descrip));
  }

  GETComplementaryById(idInnovationPackages) {
    return this.http
      .get<any>(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/get/complementary-innovation/${idInnovationPackages}`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  GETComplementataryInnovationFunctions() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/get/complementary-innovations-functions`);
  }

  POSTNewCompletaryInnovation(body) {
    return this.http
      .post<any>(
        `${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/complementary-innovation/${this.ipsrDataControlSE.resultInnovationId}`,
        body
      )
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  GETInnovationPathwayByRiId() {
    return this.http
      .get<any>(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/get/step-three/${this.ipsrDataControlSE.resultInnovationId}`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  PATCHInnovationPathwayByRiId(body) {
    return this.http
      .patch<any>(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-three/${this.ipsrDataControlSE.resultInnovationId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  PATCHInnovationPathwayByRiIdNextPrevius(body, descrip) {
    return this.http
      .patch<any>(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-three/${this.ipsrDataControlSE.resultInnovationId}`, body)
      .pipe(this.saveButtonSE.isSavingPipeNextStep(descrip));
  }

  GETAllClarisaInnovationReadinessLevels() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/innovation-readiness-levels/get/all`);
  }

  GETAllClarisaInnovationUseLevels() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/innovation-use-levels`);
  }

  GETAllClarisaInnovationUseLevelsV2() {
    return this.http.get<any>(`${environment.apiBaseUrl}v2/clarisa/innovation-use-levels`);
  }

  PATCHInnovationPathwayStepFourBilaterals(body) {
    return this.http.patch<any>(
      `${this.baseApiBaseUrlV2}ipsr-framework/ipsr-pathway/save/step-four/bilaterals/${this.ipsrDataControlSE.resultInnovationId}`,
      body
    );
  }

  GETInnovationPathwayStepFourByRiId(isP25: boolean = false) {
    const p22Url = `${environment.apiBaseUrl}api/ipsr/innovation-pathway/get/step-four/${this.ipsrDataControlSE.resultInnovationId}`;
    const p25Url = `${this.baseApiBaseUrlV2}ipsr-framework/ipsr-pathway/get/step-four/${this.ipsrDataControlSE.resultInnovationId}`;

    return this.http.get<any>(isP25 ? p25Url : p22Url).pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  PATCHInnovationPathwayStepFourByRiId(body, isP25: boolean = false) {
    const p22Url = `${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-four/${this.ipsrDataControlSE.resultInnovationId}`;
    const p25Url = `${this.baseApiBaseUrlV2}ipsr-framework/ipsr-pathway/save/step-four/${this.ipsrDataControlSE.resultInnovationId}`;
    const url = isP25 ? p25Url : p22Url;
    return this.http.patch<any>(url, body).pipe(this.saveButtonSE.isSavingPipe());
  }

  PATCHInnovationPathwayStepFourByRiIdPrevious(body, descrip) {
    return this.http
      .patch<any>(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-four/${this.ipsrDataControlSE.resultInnovationId}`, body)
      .pipe(this.saveButtonSE.isSavingPipeNextStep(descrip));
  }

  GETAllResultsInnovationPackageUnitTime() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/ipsr/results-innovation-package/unit-time`);
  }

  PATCHInnovationPathwayStep4Partners(body) {
    return this.http.patch<any>(
      `${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-four/partners/${this.ipsrDataControlSE.resultInnovationId}`,
      body
    );
  }

  PATCHInnovationPathwayStep4BilateralsnonPooledProjects(idNonPoolen, body) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/results/non-pooled-projects/${idNonPoolen}`, body);
  }

  PATCHInnovationPathwayStep4Bilaterals(body) {
    return this.http.patch<any>(
      `${environment.apiBaseUrl}api/ipsr/innovation-pathway/save/step-four/bilaterals/${this.ipsrDataControlSE.resultInnovationId}`,
      body
    );
  }

  getCompletenessStatus(isP25: boolean = false): Observable<any> {
    return this.http.get<any>(
      `${isP25 ? this.baseApiBaseUrlV2 : this.baseApiBaseUrl}ipsr/results-innovation-packages-validation-module/get/green-checks/${this.ipsrDataControlSE.resultInnovationId}`
    );
  }

  getSubNationalLevelOne(isoAlpha) {
    return this.http
      .get<any>(`${environment.apiBaseUrl}clarisa/first-order-administrative-division/iso-alpha-2/${isoAlpha}`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  getSubNationalLevelTwo(isoAlpha, adminCode) {
    return this.http
      .get<any>(`${environment.apiBaseUrl}clarisa/second-order-administrative-division/iso-alpha-2/${isoAlpha}/admin-code-1/${adminCode}`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  PATCHsubmissionsSubmitIpsr(comment) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/results/submissions/submit-ipsr/${this.ipsrDataControlSE.resultInnovationId}`, {
      comment
    });
  }

  PATCHSubmissionsUnsubmitIpsr(comment) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/results/submissions/unsubmit-ipsr/${this.ipsrDataControlSE.resultInnovationId}`, {
      comment
    });
  }

  getStepTwoComentariesInnovation() {
    return this.http
      .get<any>(`${environment.apiBaseUrl}api/ipsr/results-innovation-packages-enabler-type`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  PostStepTwoComentariesInnovation(body) {
    return this.http
      .post<any>(`${environment.apiBaseUrl}api/ipsr/results-innovation-packages-enabler-type/createInnovationEnablers`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  PostStepTwoComentariesInnovationPrevius(body, descrip) {
    return this.http
      .post<any>(`${environment.apiBaseUrl}api/ipsr/results-innovation-packages-enabler-type/createInnovationEnablers`, body)
      .pipe(this.saveButtonSE.isSavingPipeNextStep(descrip));
  }

  getStepTwoComentariesInnovationId() {
    return this.http
      .get<any>(`${environment.apiBaseUrl}api/ipsr/results-innovation-packages-enabler-type/${this.ipsrDataControlSE.resultInnovationId}`)
      .pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  getAssessedDuringExpertWorkshop() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/ipsr/assessed-during-expert-workshop`);
  }

  PATCHcomplementaryinnovation(body, idResult) {
    return this.http
      .patch<any>(`${environment.apiBaseUrl}api/ipsr/innovation-pathway/updated/complementary-innovation/${idResult}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  DELETEcomplementaryinnovation(idResult) {
    return this.http.delete<any>(`${environment.apiBaseUrl}v2/api/ipsr/innovation-pathway/delete/complementary-innovation/${idResult}`);
  }

  GET_versioning(status, modules) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/versioning?status=${status}&module=${modules}`).pipe(
      map(resp => {
        resp?.response.map(phase => (phase.phase_name_status = `${phase.phase_name} - (${phase.status ? 'Open' : 'Closed'})`));
        return resp;
      })
    );
  }

  PATCH_versioningProcess(id) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/versioning/phase-change/process/result/${id}`, null);
  }

  PATCH_versioningProcessV2(id, entityId) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/versioning/phase-change/process/result/${id}`, {
      entityId
    });
  }

  PATCH_updatePhase(id, phase) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/versioning/${id}`, phase);
  }

  DELETE_updatePhase(id) {
    return this.http.delete<any>(`${environment.apiBaseUrl}api/versioning/${id}`);
  }

  POST_createPhase(phase) {
    return this.http.post<any>(`${environment.apiBaseUrl}api/versioning`, phase);
  }

  // Phase Science Programs Access Control (P2-2821)
  GET_phaseReportingInitiatives(phaseId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/results/admin-panel/phases/${phaseId}/reporting-initiatives`);
  }

  GET_phaseInitiativeStatus(phaseId: number, initiativeId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/results/admin-panel/phases/${phaseId}/reporting-initiatives/${initiativeId}/status`);
  }

  PATCH_phaseReportingInitiativeToggle(phaseId: number, initiativeId: number, body: { reporting_enabled: boolean }) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/results/admin-panel/phases/${phaseId}/reporting-initiatives/${initiativeId}`, body);
  }

  PATCH_phaseReportingInitiativesBulk(phaseId: number, body: { reporting_enabled: boolean }) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/results/admin-panel/phases/${phaseId}/reporting-initiatives/bulk`, body);
  }

  GET_tocPhases() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/toc-phases`);
  }

  GET_resultYears() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/results/years`);
  }

  GET_questionsInnovationDevelopment() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/results/questions/innovation-development/${this.currentResultId}`);
  }

  GET_questionsInnovationDevelopmentP25() {
    return this.http.get<any>(`${this.baseApiBaseUrlV2}results/questions/innovation-development/${this.currentResultId}`);
  }

  /**
   * P2-3292 — `phase_year` picks the reason generation: the 2026 set from the 2026 phase on, the
   * six original ones before that. Omitting it answers the pre-P2-3292 catalogue, so callers that
   * do not know about phases (IPSR) keep working unchanged.
   */
  GET_investmentDiscontinuedOptions(result_type_id, phase_year?: number) {
    const phaseYearParam = typeof phase_year === 'number' ? `?phaseYear=${phase_year}` : '';
    return this.http.get<any>(`${environment.apiBaseUrl}api/results/investment-discontinued-options/${result_type_id}${phaseYearParam}`);
  }

  GET_versioningResult() {
    return this.http.get<any>(
      `${environment.apiBaseUrl}api/versioning/result/${
        this.ipsrDataControlSE.inIpsr ? this.ipsrDataControlSE.resultInnovationId : this.currentResultId
      }`
    );
  }

  /**
   * Phases in which a result CODE exists. `GET_versioningResult()` answers the same question but
   * needs the internal id, which is exactly what the result-detail screen does NOT have when the
   * code/phase pair in the URL was never reported (the "no 2026 version" case).
   */
  GET_versioningResultByCode(resultCode: string | number) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/versioning/result/code/${resultCode}`);
  }

  PATCH_versioningAnnually(replicateIPSR = false) {
    return this.http.patch<any>(
      `${environment.apiBaseUrl}api/versioning/execute/annual/replicate/${replicateIPSR ? 'innovation-package' : 'result'}`,
      {}
    );
  }

  PATCH_versioningAnnuallyInnovationUse() {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/versioning/execute/annual/replicate/innovation-use`, {});
  }

  GET_numberOfResultsByResultType(statusId, resultTypeId) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/versioning/number/results/status/${statusId}/result-type/${resultTypeId}`);
  }

  GET_allResultStatuses() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/results/result-status/all`);
  }

  GET_subNationalByIsoAlpha2(isoAlpha2: string) {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/subnational-scope/get/by-country-iso2/${isoAlpha2}`);
  }

  GET_platformGlobalVariables() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/global-parameters/platform/global/variables`);
  }

  GET_platformGlobalVariablesByCategoryId(categoryId) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/global-parameters/category/${categoryId}`);
  }

  GET_cgiarEntityTypes() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/cgiar-entity-types`);
  }

  GET_fullReport() {
    return this.http.get<any>(`${environment.apiBaseUrl}contribution-to-indicators/get/full-report`);
  }

  GET_contributionsToIndicatorsEOIS(initiativeCode: string) {
    return this.http.get<any>(`${environment.apiBaseUrl}contribution-to-indicators/eois/${initiativeCode}`);
  }

  GET_contributionsToIndicatorsWPS(initiativeCode: string) {
    return this.http.get<any>(`${environment.apiBaseUrl}contribution-to-indicators/outcomes/${initiativeCode}`);
  }

  GET_contributionsToIndicators_indicator(tocId: string) {
    return this.http.get<any>(`${environment.apiBaseUrl}contribution-to-indicators/get/indicator/${tocId}`);
  }

  POST_contributionsToIndicators(tocId) {
    return this.http.post<any>(`${environment.apiBaseUrl}contribution-to-indicators?tocId=${tocId}`, {});
  }

  PATCH_contributionsToIndicators(body, tocId) {
    return this.http.patch<any>(`${environment.apiBaseUrl}contribution-to-indicators?tocId=${tocId}`, body);
  }

  POST_contributionsToIndicatorsSubmit(tocId) {
    return this.http.post<any>(`${environment.apiBaseUrl}contribution-to-indicators/change-submission-state?tocId=${tocId}`, {});
  }

  GET_contributionsDetailsResults(userId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/results/get/all/roles/${userId}`);
  }

  // NOTION API
  getNotionData() {
    return this.http.get<any>(
      `${environment.releasesNotesApiUrl}/databases/035e13d090ff4251acb12f8e5e2171f4/query?projects=PRMS%20Reporting%20tool,QA%20Platform,CGIAR%20Results%20Dashboard,CLARISA`
    );
  }

  getNotionPage(pageId: string) {
    return this.http.get<any>(`${environment.releasesNotesApiUrl}/pages/${pageId}`);
  }

  getNotionBlockChildren(blockId: string) {
    return this.http.get<any>(`${environment.releasesNotesApiUrl}/blocks/${blockId}/children`);
  }

  GET_loginWithAzureAd(provider: string, redirectUri?: string) {
    const params = new URLSearchParams({ provider });
    if (redirectUri) params.set('redirectUri', redirectUri);
    return this.http.get<any>(`${environment.apiBaseUrl}auth/login/provider?${params.toString()}`);
  }

  POST_validateCognitoCode(code: string, redirectUri?: string) {
    const body: Record<string, string> = { code };
    if (redirectUri) body['redirectUri'] = redirectUri;
    return this.http.post<any>(`${environment.apiBaseUrl}auth/validate/code`, body);
  }

  PATCH_updateUserStatus(body: UpdateUserStatus) {
    return this.http.patch<any>(`${environment.apiBaseUrl}auth/user/change/status`, body);
  }

  GET_searchUser(
    search?: string,
    cgIAR?: 'Yes' | 'No' | '',
    status?: 'Active' | 'Inactive' | 'Read Only' | '',
    entityIds?: number[],
    platformRoleIds?: number[],
    reportingRoleIds?: number[]
  ) {
    const queryParams: string[] = [];

    if (search) queryParams.push(`user=${search}`);
    if (cgIAR) queryParams.push(`cgIAR=${cgIAR}`);
    if (status) queryParams.push(`status=${status}`);

    // The multiselects hand back either ids or whole option objects depending on the control, so both
    // shapes are normalised before they reach the query string.
    const toIdList = (values?: any[]): string =>
      (values ?? []).map(value => (value && typeof value === 'object' ? value.id : value)).join(',');

    if (entityIds?.length) queryParams.push(`entityIds=${toIdList(entityIds)}`);
    if (platformRoleIds?.length) queryParams.push(`platformRoleIds=${toIdList(platformRoleIds)}`);
    if (reportingRoleIds?.length) queryParams.push(`reportingRoleIds=${toIdList(reportingRoleIds)}`);

    const queryString = queryParams.length > 0 ? `?${queryParams.join('&')}` : '';
    return this.http.get<any>(`${environment.apiBaseUrl}auth/user/search${queryString}`);
  }

  POST_createUser(body: any) {
    return this.http.post<any>(`${environment.apiBaseUrl}auth/user/create`, body);
  }

  GET_portfolioList() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/portfolios`);
  }

  /**
   * P2-2043: `levelId` selects the role level. Omitted, the server keeps answering the Initiative
   * roles it has always answered (Lead / Co-Lead / Coordinator / Member), so every existing caller
   * is untouched. Level 1 returns the Platform roles (Admin / Guest).
   */
  GET_roles(levelId?: number) {
    const query = levelId ? `?levelId=${levelId}` : '';
    return this.http.get<any>(`${environment.apiBaseUrl}auth/role${query}`);
  }
  PATCH_changeUserStatus(body: any) {
    return this.http.patch<any>(`${environment.apiBaseUrl}auth/user/change/status`, body);
  }
  GET_findRoleByEntity(email: string) {
    return this.http.get<any>(`${environment.apiBaseUrl}auth/user/find/role_by_entity?email=${email}`);
  }
  PATCH_updateUserRoles(body: {
    email: string;
    role_assignments: { role_id: number; entity_id: number; force_swap?: boolean }[];
    center_assignments?: { center_id: string }[];
    role_platform: number;
    first_name: string;
    last_name: string;
  }) {
    return this.http.patch<any>(`${environment.apiBaseUrl}auth/user/update/roles`, body);
  }

  POST_uploadFile(formData: FormData, headers: HttpHeaders) {
    return this.http.post<any>(`${environment.fileManagerUrl}api/file-management/prms/upload-file`, formData, { headers });
  }

  POST_fileMining(formData: FormData, headers: HttpHeaders) {
    return this.http.post<any>(`${environment.textMiningUrl}prms/text-mining`, formData, { headers });
  }

  GET_impactAreasScoresComponentsAll() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/results/impact-areas-scores-components/all`);
  }
  GET_ScienceProgramsProgress(versionId?: number) {
    let url = `${environment.apiBaseUrl}api/results-framework-reporting/get/science-programs/progress`;
    if (typeof versionId === 'number' && Number.isFinite(versionId)) {
      url += `?versionId=${encodeURIComponent(String(versionId))}`;
    }
    return this.http.get<any>(url);
  }

  GET_RecentActivity() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/notification/recent-activity`);
  }

  GET_ClarisaGlobalUnits(entityId: string) {
    return this.http.get<{ message: string; response: EntityDetails; status: boolean }>(
      `${environment.apiBaseUrl}api/results-framework-reporting/clarisa-global-units?programId=${entityId}`
    );
  }

  /**
   * @akili-spec changes/results-aow-column-filter (RAC-T-2)
   * Each result's Area of Work scope bucket for one program at one phase — the same partition
   * and tie-break rule the Overview's `clarisa-global-units` `scopeBuckets` uses (RAC-R-1), but
   * without the W1/W2 source filter (the Results tab lists every source, RAC A-3). Joined
   * client-side by `result_id` in `ProgrammeResultsService` (RAC-DD-1).
   */
  GET_ResultsScope(programId: string, versionId: number) {
    return this.http.get<{
      response: {
        programId: string;
        versionId: number;
        buckets: Array<{ result_id: number | string; key: string; kind: 'aow' | 'outcome' | 'untagged'; codes: string[] }>;
      };
      message: string;
      status: boolean;
    }>(
      `${environment.apiBaseUrl}api/results-framework-reporting/results-scope?programId=${encodeURIComponent(
        programId
      )}&versionId=${encodeURIComponent(String(versionId))}`
    );
  }

  // @akili-spec bugfix/achieved-counts-submitted (ACS-DD-1) — piped through the display-basis
  // normaliser so every ToC-progress consumer reads the union ("Achieved") basis by default.
  GET_TocResultsByAowId(entityId: string, aowId?: string | null, year?: string, versionId?: number) {
    const queryParams: string[] = [`program=${entityId}`];

    if (aowId) queryParams.push(`areaOfWork=${aowId}`);
    if (year) queryParams.push(`year=${year}`);
    if (typeof versionId === 'number' && Number.isFinite(versionId)) {
      queryParams.push(`versionId=${encodeURIComponent(String(versionId))}`);
    }

    const queryString = queryParams.length > 0 ? `?${queryParams.join('&')}` : '';
    return this.http
      .get<{ message: string; response: any; status: boolean }>(
        `${environment.apiBaseUrl}api/results-framework-reporting/toc-results${queryString}`
      )
      .pipe(map(res => ({ ...res, response: toDisplayBasis(res?.response) })));
  }

  GET_IndicatorContributionSummary(entityId: string, versionId?: number) {
    let url = `${environment.apiBaseUrl}api/results-framework-reporting/programs/indicator-contribution-summary?program=${entityId}`;
    if (typeof versionId === 'number' && Number.isFinite(versionId)) {
      url += `&versionId=${encodeURIComponent(String(versionId))}`;
    }
    return this.http.get<any>(url);
  }

  /**
   * P2-3296 AC4 — the Science Program's ToC achievement, rolled up over its Areas of Work.
   *
   * Not the same as the science-program progress endpoint used elsewhere, which counts
   * reported results by status. This one answers how far along the ToC commitments are.
   */
  // @akili-spec bugfix/achieved-counts-submitted (ACS-DD-1) — piped through the display-basis
  // normaliser (re-points `progress` and every `areas[].progress`).
  GET_ScienceProgramTocProgress(entityId: string, versionId?: number) {
    let url = `${environment.apiBaseUrl}api/results-framework-reporting/toc-results/program-progress?programId=${entityId}`;
    if (typeof versionId === 'number' && Number.isFinite(versionId)) {
      url += `&versionId=${encodeURIComponent(String(versionId))}`;
    }
    return this.http.get<any>(url).pipe(map(res => ({ ...res, response: toDisplayBasis(res?.response) })));
  }

  // @akili-spec changes/portfolio-overview-revamp/toc-kpi-progress (TKP-R-3) — one portfolio-wide
  // coverage call. No `toDisplayBasis`: the payload has counts only, no achieved values.
  GET_PortfolioTocCoverage(versionId?: number) {
    let url = `${environment.apiBaseUrl}api/results-framework-reporting/toc-results/portfolio-coverage`;
    if (typeof versionId === 'number' && Number.isFinite(versionId)) {
      url += `?versionId=${encodeURIComponent(String(versionId))}`;
    }
    return this.http.get<ReportingApiResponse<PortfolioTocCoverage>>(url);
  }

  // @akili-spec changes/portfolio-overview-revamp/w3-projects-section (WPS-T-3) — W3/Bilateral
  // projects of the phase, by P/A and by Center. Same base and versionId encoding as the coverage call.
  GET_PortfolioBilateralProjects(versionId?: number) {
    let url = `${environment.apiBaseUrl}api/results-framework-reporting/portfolio/bilateral-projects`;
    if (typeof versionId === 'number' && Number.isFinite(versionId)) {
      url += `?versionId=${encodeURIComponent(String(versionId))}`;
    }
    return this.http.get<ReportingApiResponse<PortfolioBilateralProjects>>(url);
  }

  // @akili-spec changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail (WCP-T-2) — the
  // projects behind the three W3/Bilateral KPIs (every mapped project, with its W1/W2 results). Admin only.
  GET_PortfolioBilateralProjectList(versionId?: number) {
    let url = `${environment.apiBaseUrl}api/results-framework-reporting/portfolio/bilateral-projects/list`;
    if (typeof versionId === 'number' && Number.isFinite(versionId)) {
      url += `?versionId=${encodeURIComponent(String(versionId))}`;
    }
    return this.http.get<ReportingApiResponse<PortfolioBilateralProjectList>>(url);
  }

  // @akili-spec changes/portfolio-overview-feedback-round/contribution-requests-by-pa (CRP-T-3) — contribution
  // requests of the phase by P/A (sent / received, Pending / Accepted / Declined) + the pending list. Admin only.
  GET_PortfolioContributionRequests(versionId?: number) {
    let url = `${environment.apiBaseUrl}api/results-framework-reporting/portfolio/contribution-requests`;
    if (typeof versionId === 'number' && Number.isFinite(versionId)) {
      url += `?versionId=${encodeURIComponent(String(versionId))}`;
    }
    return this.http.get<ReportingApiResponse<PortfolioContributionRequests>>(url);
  }

  // @akili-spec changes/portfolio-overview-revamp/global-filters (GLF-T-2) — result <-> project and
  // result <-> Center links of the phase, for the Portfolio overview global filters. Admin only (server-side).
  GET_PortfolioResultDimensions(versionId?: number) {
    let url = `${environment.apiBaseUrl}api/results-framework-reporting/portfolio/result-dimensions`;
    if (typeof versionId === 'number' && Number.isFinite(versionId)) {
      url += `?versionId=${encodeURIComponent(String(versionId))}`;
    }
    return this.http.get<ReportingApiResponse<PortfolioResultDimensions>>(url);
  }

  // @akili-spec bugfix/achieved-counts-submitted (ACS-DD-1) — piped through the display-basis
  // normaliser (re-points every node's `progress` and `indicators[]` inside `tocResults[]`).
  GET_2030Outcomes(entityId: string, versionId?: number) {
    let url = `${environment.apiBaseUrl}api/results-framework-reporting/toc-results/2030-outcomes?programId=${entityId}`;
    if (typeof versionId === 'number' && Number.isFinite(versionId)) {
      url += `&versionId=${encodeURIComponent(String(versionId))}`;
    }
    return this.http.get<any>(url).pipe(map(res => ({ ...res, response: toDisplayBasis(res?.response) })));
  }

  // @akili-spec bugfix/achieved-counts-submitted (ACS-DD-1) — piped through the display-basis
  // normaliser (re-points every node's `progress` and `indicators[]` inside `tocResults[]`).
  GET_IntermediateOutcomes(entityId: string, versionId?: number) {
    let url = `${environment.apiBaseUrl}api/results-framework-reporting/toc-results/intermediate-outcomes?programId=${entityId}`;
    if (typeof versionId === 'number' && Number.isFinite(versionId)) {
      url += `&versionId=${encodeURIComponent(String(versionId))}`;
    }
    return this.http.get<any>(url).pipe(map(res => ({ ...res, response: toDisplayBasis(res?.response) })));
  }

  GET_W3BilateralProjects(tocResultId: string) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/results-framework-reporting/bilateral-projects?tocResultId=${tocResultId}`);
  }

  // P2-3001: full W3/Bilateral list of a Science Program (official code, e.g. SP01), bypassing the indicator-level filter.
  GET_W3BilateralProjectsByProgram(programId: string) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/results-framework-reporting/bilateral-projects/by-program?programId=${programId}`);
  }

  // @akili-spec changes/reporting-entry-hub
  // "Where to report" hub (REH-R-9) — the signed-in user's centers' bilateral projects allocating
  // to this program, active-reporting-phase only. NOT `this.apiBaseUrl` (already ends in
  // `api/results/`) — same convention as the sibling `GET_W3BilateralProjectsByProgram` above.
  GET_reportingEntryHubProjects(programId: string) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/results-framework-reporting/reporting-entry-hub/projects?programId=${programId}`);
  }

  // IRE-R-2 (impact results card): per impact-area counts for the program + version.
  GET_impactLevelCounts(initiativeId: string | number, versionId: string | number) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/results-framework-reporting/impact-level/counts?initiativeId=${initiativeId}&versionId=${versionId}`);
  }

  POST_createResult(body: any) {
    return this.http.post<any>(`${environment.apiBaseUrl}api/results-framework-reporting/create`, body).pipe(this.saveButtonSE.isCreatingPipe());
  }

  // @akili-spec changes/indicator-reported-results
  // `scope` is OPT-IN (IRR-R-3 / IRR-DD-2): the server defaults to today's reviewed-only population,
  // so the param is appended only when a caller asks for it and every existing URL stays byte-identical.
  // @akili-spec bugfix/reported-results-center-scoping (RRC-T-3, RRC-R-3)
  // `tocIndicatorTargetId` is OPT-IN as well: omitted = today's coarse `related_node_id` filtering, so
  // every existing URL stays byte-identical. Sent only when the row carries its combination-group id.
  GET_ExistingResultsContributors(
    resultTocResultId: string,
    tocResultIndicatorId: string,
    scope?: 'reviewed' | 'all',
    tocIndicatorTargetId?: string | number | null
  ) {
    const targetParam = tocIndicatorTargetId != null && `${tocIndicatorTargetId}` !== '' ? `&tocIndicatorTargetId=${encodeURIComponent(`${tocIndicatorTargetId}`)}` : '';
    return this.http.get<any>(
      `${environment.apiBaseUrl}api/results-framework-reporting/existing-result-contributors?resultTocResultId=${resultTocResultId}&tocResultIndicatorId=${tocResultIndicatorId}${scope ? `&scope=${scope}` : ''}${targetParam}`
    );
  }
  // @akili-spec result-framework-reporting/kpi-row-status-counts (KRC-T-2)
  // /api/results-framework-reporting/indicator-result-status-links: program-wide result/status links, read once per program + version.
  GET_IndicatorResultStatusLinks(program: string, versionId?: number | null) {
    const versionParam = versionId != null ? `&versionId=${encodeURIComponent(`${versionId}`)}` : '';
    return this.http.get<any>(
      `${environment.apiBaseUrl}api/results-framework-reporting/indicator-result-status-links?program=${encodeURIComponent(program)}${versionParam}`
    );
  }

  // /api/results-framework-reporting/dashboard
  GET_DashboardData(entityId: string) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/results-framework-reporting/dashboard?programId=${entityId}`);
  }

  GET_adUsersSearch(search?: string) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/ad-users/search?query=${search}`);
  }

  // /v2/api/contributors-partners/{resultId}
  GET_ContributorsPartners() {
    return this.http.get<any>(`${this.baseApiBaseUrlV2}contributors-partners/${this.currentResultId}`).pipe(this.saveButtonSE.isGettingSectionPipe());
  }

  // /v2/api/contributors-partners/{resultId}
  PATCH_ContributorsPartners(body: any) {
    return this.http.patch<any>(`${this.baseApiBaseUrlV2}contributors-partners/${this.currentResultId}`, body).pipe(this.saveButtonSE.isSavingPipe());
  }

  PATCH_updateUnplannedResult(body: any) {
    return this.http.patch<any>(`${this.baseApiBaseUrl}contributors-partners/update/unplanned/result/${this.currentResultId}`, body);
  }

  PATCH_BilateralTocMetadata(resultId: number | string, body: any) {
    return this.bilateralApiSE.PATCH_BilateralTocMetadata(resultId, body);
  }

  PATCH_BilateralDataStandard(resultId: number | string, body: any) {
    return this.bilateralApiSE.PATCH_BilateralDataStandard(resultId, body);
  }

  PATCH_BilateralResultTitle(resultId: number | string, body: any) {
    return this.bilateralApiSE.PATCH_BilateralResultTitle(resultId, body);
  }

  GET_ClarisaProjects() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/projects/get/all`);
  }

  GET_bilateralProjects(centerId: string | number) {
    return this.bilateralApiSE.GET_bilateralProjects(centerId);
  }

  GET_ClarisaPortfolios() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/portfolios`);
  }

  GET_ResultToReview(programId: string, centerIds?: string[], versionId?: string | number, statusIds?: string) {
    let url = `${environment.apiBaseUrl}api/results/by-program-and-centers?programId=${programId}`;
    if (centerIds?.length === 1) {
      url += `&centerIds=${centerIds.join(',')}`;
    }
    if (versionId !== undefined && versionId !== null && String(versionId).trim().length > 0) {
      url += `&versionId=${encodeURIComponent(String(versionId))}`;
    }
    if (statusIds !== undefined && statusIds !== null && String(statusIds).trim().length > 0) {
      url += `&statusIds=${encodeURIComponent(String(statusIds))}`;
    }

    return this.http.get<any>(url);
  }

  GET_PendingReviewCount(programId: string) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/results/pending-review?programId=${programId}`);
  }

  GET_BilateralResultDetail(resultId: string | number) {
    return this.bilateralApiSE.GET_BilateralResultDetail(resultId);
  }

  /** `justification` is mandatory on REJECT and an optional reviewer comment on APPROVE (P2-3157). */
  PATCH_BilateralReviewDecision(resultId: string | number, body: { decision: 'APPROVE' | 'REJECT'; justification?: string }) {
    return this.bilateralApiSE.PATCH_BilateralReviewDecision(resultId, body);
  }

  // ── RIR-T-6: replicated innovation reminders (admin) ────────────────────────────────────────
  private readonly reminderCampaignsUrl = environment.apiBaseUrl + 'api/replicated-innovation-reminders/campaigns';

  GET_reminderCampaigns() {
    return this.http.get<ReminderEnvelope<ReminderCampaignList>>(this.reminderCampaignsUrl);
  }

  POST_reminderCampaign(body: ReminderCreateBody) {
    return this.http.post<ReminderEnvelope<ReminderCampaignView>>(this.reminderCampaignsUrl, body);
  }

  PATCH_reminderCampaignDate(id: number, body: { scheduled_at: string }) {
    return this.http.patch<ReminderEnvelope<ReminderCampaignView>>(`${this.reminderCampaignsUrl}/${id}`, body);
  }

  PATCH_reminderCampaignCancel(id: number) {
    return this.http.patch<ReminderEnvelope<ReminderCampaignView>>(`${this.reminderCampaignsUrl}/${id}/cancel`, {});
  }

  GET_reminderCampaignPreview(id: number) {
    return this.http.get<ReminderEnvelope<ReminderPreview>>(`${this.reminderCampaignsUrl}/${id}/preview`);
  }

  POST_reminderCampaignSend(id: number) {
    return this.http.post<ReminderEnvelope<ReminderSendOutcome>>(`${this.reminderCampaignsUrl}/${id}/send`, {});
  }

  // @akili-spec changes/rir-center-focal-routing (RCF-T-4)
  private readonly centerFocalPointsUrl = environment.apiBaseUrl + 'api/replicated-innovation-reminders/center-focal-points';

  GET_centerFocalPoints() {
    return this.http.get<ReminderEnvelope<CenterRoutingView[]>>(this.centerFocalPointsUrl);
  }

  POST_centerFocalPoint(body: CenterFocalPointCreateBody) {
    return this.http.post<ReminderEnvelope<CenterFocalPointView>>(this.centerFocalPointsUrl, body);
  }

  PATCH_centerFocalPoint(id: number, body: CenterFocalPointUpdateBody) {
    return this.http.patch<ReminderEnvelope<CenterFocalPointView>>(`${this.centerFocalPointsUrl}/${id}`, body);
  }

  /** `code` goes exactly as the GET returned it. */
  PATCH_centerRouting(code: string, body: { route_all_to_center: boolean }) {
    return this.http.patch<ReminderEnvelope<CenterRoutingResult>>(`${this.centerFocalPointsUrl}/centers/${encodeURIComponent(code)}/routing`, body);
  }

  // @akili-spec results/impact-results-reporting/result-detail-impact (IRD-T-1, design §5)
  private get impactLevelUrl() {
    return `${this.baseApiBaseUrl}results-framework-reporting/impact-level`;
  }

  GET_impactStudyTypes() {
    return this.http.get<ReportingApiResponse<ImpactStudyType[]>>(`${this.impactLevelUrl}/study-types`);
  }

  GET_impactLevelInfo(resultId: number | string) {
    return this.http.get<ReportingApiResponse<ImpactLevelInfo>>(`${this.impactLevelUrl}/get/result/${resultId}`);
  }

  PATCH_impactLevelInfo(resultId: number | string, body: SaveImpactLevelBody) {
    return this.http.patch<ReportingApiResponse<ImpactLevelInfo>>(`${this.impactLevelUrl}/save/result/${resultId}`, body);
  }

  /** E5. Null/empty params are omitted; `typeIds` goes as a csv. */
  GET_impactPreviousResultsSearch(params: ImpactPreviousResultsSearchParams = {}) {
    const query: Record<string, string> = {};
    const { typeIds, ...rest } = params;
    Object.entries(rest).forEach(([key, value]) => {
      if (value !== null && value !== undefined && `${value}`.trim() !== '') query[key] = `${value}`;
    });
    if (typeIds?.length) query['typeIds'] = typeIds.join(',');
    return this.http.get<ReportingApiResponse<ImpactPreviousResultsSearchResponse>>(`${this.impactLevelUrl}/previous-results/search`, { params: query });
  }

  /** Plain result types catalog (every active `result_type`: `{ id, name, description }`). Picker type filter (IRD-T-4). */
  GET_resultTypes() {
    return this.http.get<ReportingApiResponse<Array<{ id: number; name: string; description?: string }>>>(`${this.apiBaseUrl}types/all`);
  }
}
