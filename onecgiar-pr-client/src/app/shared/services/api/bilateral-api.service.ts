import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { SaveButtonService } from '../../../custom-fields/save-button/save-button.service';

@Injectable({
  providedIn: 'root'
})
export class BilateralApiService {
  private readonly http = inject(HttpClient);
  private readonly saveButtonSE = inject(SaveButtonService);

  private readonly baseApiBaseUrl = environment.apiBaseUrl + 'api/';
  private readonly resultsApiBaseUrl = environment.apiBaseUrl + 'api/results/';

  /**
   * `changes/project-multiselect-filter` (`PMF-DD-5`): the optional `year` scopes the
   * catalog to a reporting phase year. Omitted, the request is byte-for-byte the
   * pre-existing one (no `year` param) and the endpoint answers for the active year —
   * every existing single-arg caller keeps that behavior.
   */
  GET_bilateralProjects(centerId: string | number, year?: number, versionId?: number) {
    let params = new HttpParams().set('centerId', String(centerId));
    if (year !== undefined && year !== null) {
      params = params.set('year', String(year));
    }
    if (versionId !== undefined && versionId !== null) {
      params = params.set('versionId', String(versionId));
    }
    return this.http.get<any>(`${environment.apiBaseUrl}api/bilateral/center/projects`, { params });
  }

  /**
   * INC-165171 — `includeProjectTagging` (center Overview) also returns the W1/W2 results that tag
   * a center project without the center on the result. Omitted, the request is the previous one.
   * CWS-R-7 — `scope: 'bilateral'` asks for the Overview row set; it is sent only when set.
   */
  GET_bilateralCenterResults(
    centerId: string,
    versionId: number,
    options: { includeProjectTagging?: boolean; scope?: 'bilateral' | null } = {},
  ) {
    const params: Record<string, string> = { centerId, versionId: String(versionId) };
    if (options.includeProjectTagging) params['includeProjectTagging'] = 'true';
    if (options.scope) params['scope'] = options.scope;
    return this.http.get<any>(`${this.resultsApiBaseUrl}bilateral-center-results`, { params });
  }

  /**
   * CME-T-4 — MDS (Excel) export of the center list. `centerId` is a center code or acronym, the same
   * value `GET_bilateralCenterResults` sends. The payload is `{ rows, excludedCount }` under `response`.
   */
  POST_bilateralCenterMdsExport(body: { centerId: string; versionIds: number[]; scope?: 'bilateral'; resultIds: number[] }) {
    return this.http.post<any>(`${this.resultsApiBaseUrl}bilateral-center-results/mds-export`, body);
  }

  /** SR-164368 — figures of the center Overview "Total results" card, counted server-side. */
  GET_bilateralCenterOverviewTotals(centerId: string, versionId: number) {
    return this.http.get<any>(
      `${this.resultsApiBaseUrl}bilateral-center-overview-totals`,
      { params: { centerId, versionId: String(versionId) } }
    );
  }

  POST_createBilateralHeader(body: Record<string, unknown>) {
    return this.http.post<any>(`${environment.apiBaseUrl}api/bilateral/center/create-header`, body);
  }

  /** P2-3233: W3-safe type conversion for an AI draft already promoted to Editing. */
  PATCH_changeBilateralResultType(resultId: number | string, body: Record<string, unknown>) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/bilateral/center/change-type/${resultId}`, body);
  }

  PATCH_primaryAssignment(
    resultId: number | string,
    body: {
      project_id: number;
      primary_science_program_id: number;
      /** P2-3760 — omitted when the reporter did not touch the Contribution field. */
      contribution_percentage?: number;
    },
  ) {
    return this.http.patch<any>(
      `${environment.apiBaseUrl}api/bilateral/center/primary-assignment/${resultId}`,
      body,
    );
  }

  /**
   * `PSR-T-10` (design.md §4 "Bilateral center result initiative/header read"): the Center's
   * on-hold / sent-back banner and the ToC section notice both read `primary_request` from this
   * same owner-initiative read the picker already uses — `{ initiativeId, officialCode,
   * initiativeName, primary_request: { state, program_code, declined_by_codes } }`.
   */
  GET_resultInitiativeId(resultId: number | string) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/bilateral/center/initiative/${resultId}`);
  }

  PATCH_plannedResult(resultId: number | string, body: Record<string, unknown>) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/bilateral/center/planned-result/${resultId}`, body);
  }

  PATCH_tocMapping(resultId: number | string, body: Record<string, unknown>) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/bilateral/center/toc-mapping/${resultId}`, body);
  }

  PATCH_contributors(resultId: number | string, body: Record<string, unknown>) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/bilateral/center/contributors/${resultId}`, body);
  }

  GET_tocState(resultId: number | string) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/bilateral/center/toc-state/${resultId}`);
  }

  GET_BilateralResultDetail(resultId: string | number, versionId?: number) {
    const params = versionId ? { versionId: String(versionId) } : undefined;
    return this.http.get<any>(`${environment.apiBaseUrl}api/results/bilateral/${resultId}`, params ? { params } : {});
  }

  /** `justification` is mandatory on REJECT and an optional reviewer comment on APPROVE (P2-3157). */
  PATCH_BilateralReviewDecision(resultId: string | number, body: { decision: 'APPROVE' | 'REJECT'; justification?: string }) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/results/bilateral/${resultId}/review-decision`, body);
  }

  /** P2-3157 AC4: review trail of a bilateral result — the rejection justification lives in `comment`. */
  GET_bilateralReviewHistory(resultId: string | number) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/results/bilateral/${resultId}/review-history`);
  }

  /**
   * P2-3157 AC3: centres linked to a result, used on notification click to find the lead centre and
   * route to its bilateral dashboard. Fetched on demand so the notification list queries stay lean.
   */
  GET_centersByResultId(resultId: string | number) {
    return this.http.get<any>(`${this.resultsApiBaseUrl}get/centers/${resultId}`);
  }

  PATCH_generalInfo(resultId: number | string, body: Record<string, unknown>) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/results/bilateral/general-info/${resultId}`, body);
  }

  PATCH_geographic(resultId: number | string, body: Record<string, unknown>) {
    return this.http.patch<any>(
      `${environment.apiBaseUrl}v2/api/geographic-location/update/geographic/${resultId}`,
      body
    );
  }

  /**
   * Geographic Location belongs to the bilateral editor, so its read must use
   * the same resolved internal result id as its autosave PATCH.
   */
  GET_geographic(resultId: number | string) {
    return this.http.get<any>(
      `${environment.apiBaseUrl}v2/api/geographic-location/get/geographic/${resultId}`
    );
  }

  PATCH_BilateralResultTitle(resultId: number | string, body: any) {
    return this.http.patch<any>(`${this.baseApiBaseUrl}results/bilateral/${resultId}/title`, body);
  }

  PATCH_BilateralTocMetadata(resultId: number | string, body: any) {
    return this.http
      .patch<any>(`${this.baseApiBaseUrl}results/bilateral/review-update/toc-metadata/${resultId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  PATCH_BilateralDataStandard(resultId: number | string, body: any) {
    return this.http
      .patch<any>(`${this.baseApiBaseUrl}results/bilateral/review-update/data-standard/${resultId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  // --- Legacy result-review endpoints (same URLs as ResultsApiService) ---

  GET_capacityDevelopment(resultId: number | string) {
    return this.http.get<any>(`${this.resultsApiBaseUrl}summary/capacity-developent/get/result/${resultId}`);
  }

  PATCH_capacityDevelopment(resultId: number | string, body: Record<string, unknown>) {
    return this.http.patch<any>(`${this.resultsApiBaseUrl}summary/capacity-developent/create/result/${resultId}`, body);
  }

  GET_capdevsDeliveryMethod() {
    return this.http.get<any>(`${this.resultsApiBaseUrl}capdevs-delivery-methods/get/all`);
  }

  GET_capdevsTerms() {
    return this.http.get<any>(`${this.resultsApiBaseUrl}capdevs-terms/get/all`);
  }

  GET_innovationDev(resultId: number | string) {
    return this.http.get<any>(`${this.resultsApiBaseUrl}summary/innovation-dev/get/result/${resultId}`);
  }

  PATCH_innovationDev(resultId: number | string, body: Record<string, unknown>) {
    return this.http.patch<any>(`${this.resultsApiBaseUrl}summary/innovation-dev/create/result/${resultId}`, body);
  }

  GET_innovationUse(resultId: number | string) {
    return this.http.get<any>(`${this.resultsApiBaseUrl}summary/innovation-use/get/result/${resultId}`);
  }

  PATCH_innovationUse(resultId: number | string, body: Record<string, unknown>) {
    return this.http.patch<any>(`${this.resultsApiBaseUrl}summary/innovation-use/create/result/${resultId}`, body);
  }

  GET_actorsTypes() {
    return this.http.get<any>(`${this.resultsApiBaseUrl}actors/type/all`);
  }

  GET_institutionsTypeTree() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/institutions-type/tree`);
  }

  GET_policyChanges(resultId: number | string) {
    return this.http.get<any>(`${this.resultsApiBaseUrl}summary/policy-changes/get/result/${resultId}`);
  }

  GET_policyChangesQuestions(resultId: number | string) {
    return this.http.get<any>(`${this.resultsApiBaseUrl}questions/policy-change/${resultId}`);
  }

  PATCH_policyChanges(resultId: number | string, body: Record<string, unknown>) {
    return this.http.patch<any>(`${this.resultsApiBaseUrl}summary/policy-changes/create/result/${resultId}`, body);
  }

  GET_evidences(resultId: number | string) {
    return this.http.get<any>(`${this.resultsApiBaseUrl}evidences/get/${resultId}`);
  }

  POST_evidences(resultId: number | string, formData: FormData) {
    return this.http.post<any>(`${this.resultsApiBaseUrl}evidences/create/${resultId}`, formData);
  }

  GET_knowledgeProduct(resultId: number | string) {
    return this.http.get<any>(`${this.resultsApiBaseUrl}results-knowledge-products/get/result/${resultId}`);
  }

  /**
   * P2-3384: the MELIA answers are the only part of the Knowledge Product section a researcher
   * edits — the rest of the payload is metadata mirrored from the repository and is never sent.
   */
  PATCH_knowledgeProductMelia(resultId: number | string, body: Record<string, unknown>) {
    return this.http
      .patch<any>(`${this.resultsApiBaseUrl}results-knowledge-products/upsert/${resultId}`, body)
      .pipe(this.saveButtonSE.isSavingPipe());
  }

  /** Re-reads the repository record; the section reloads from the response. */
  PATCH_resyncKnowledgeProduct(resultId: number | string) {
    return this.http.patch<any>(`${this.resultsApiBaseUrl}results-knowledge-products/resync/${resultId}`, null);
  }

  /** MELIA studies declared in the result's OST section 6.3 — portfolios before 2025-2030. */
  GET_ostMeliaStudies(resultId: number | string) {
    return this.http.get<any>(`${this.resultsApiBaseUrl}melia-studies/get/all/result/${resultId}`);
  }

  /** MELIA studies of the science program's Theory of Change — the 2025-2030 portfolio. */
  GET_tocMeliaStudies(programId: number | string) {
    return this.http.get<{ response: Array<{ melia_id: string; title: string; official_code: string }> }>(
      `${environment.apiBaseUrl}v2/api/results/melia-studies/get/all/toc/${programId}`
    );
  }

  GET_clarisaMeliaStudyTypes() {
    return this.http.get<any>(`${environment.apiBaseUrl}clarisa/melia-study-type/get/all`);
  }

  // ── Bilateral AI endpoints ──────────────────────────────────────────

  POST_bilateralAiJob(formData: FormData) {
    return this.http.post<any>(`${environment.apiBaseUrl}api/bilateral/center/ai/jobs`, formData);
  }

  POST_bilateralQualityAssessment(resultId: number) {
    return this.http.post<any>(`${environment.apiBaseUrl}api/bilateral/center/quality-assessment/${resultId}`, {});
  }

  GET_bilateralQualityAssessmentLatest(resultId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/bilateral/center/quality-assessment/${resultId}/latest`);
  }

  /**
   * `BIL-QTS-T-9` (design.md §4 API Surface, `BIL-QTS-R-13`): records the provenance of one drawer
   * field save. The server — never the client — decides `AI_SUGGESTED` vs `USER_EDIT` by comparing
   * the result's current (just-saved) value against the kept suggestion.
   */
  POST_bilateralQualityFieldRevision(
    resultId: number,
    body: { field: 'title' | 'description'; assessment_id: number; old_value: string | null },
  ) {
    return this.http.post<any>(`${environment.apiBaseUrl}api/bilateral/center/quality-assessment/${resultId}/field-revisions`, body);
  }

  PATCH_bilateralSubmitForReview(
    resultId: number,
    body: { assessment_id: number; decision: 'submitted_anyway' | 'submitted_without_check' },
  ) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/bilateral/center/submit-for-review/${resultId}`, body);
  }

  /**
   * `AIQ-T-5` (`design.md` §4.1): the caller's active jobs plus jobs finished in the last 24h
   * (max 10), with a lane-usage summary. Declared before `jobs/:jobId` in the server controller —
   * the two never actually collide, but the literal-before-parameter convention is kept explicit.
   */
  GET_bilateralAiJobs() {
    return this.http.get<any>(`${environment.apiBaseUrl}api/bilateral/center/ai/jobs`);
  }

  GET_bilateralAiJob(jobId: string) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/bilateral/center/ai/jobs/${jobId}`);
  }

  GET_bilateralAiDrafts(centerId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/bilateral/center/ai/drafts?centerId=${centerId}`);
  }

  GET_bilateralAiDraft(draftId: number) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/bilateral/center/ai/drafts/${draftId}`);
  }

  PATCH_bilateralAiEvidence(draftId: number, evidenceId: number, body: { is_formal_evidence: boolean }) {
    return this.http.patch<any>(`${environment.apiBaseUrl}api/bilateral/center/ai/drafts/${draftId}/evidence/${evidenceId}`, body);
  }

  POST_promoteBilateralAiDraft(draftId: number) {
    return this.http.post<any>(`${environment.apiBaseUrl}api/bilateral/center/ai/drafts/${draftId}/promote`, {});
  }

  DELETE_bilateralAiDraft(draftId: number) {
    return this.http.delete<any>(`${environment.apiBaseUrl}api/bilateral/center/ai/drafts/${draftId}`);
  }

  POST_bilateralAiDraftsDiscard(draftIds: number[]) {
    return this.http.post<any>(`${environment.apiBaseUrl}api/bilateral/center/ai/drafts/discard`, { draftIds });
  }

  GET_bilateralAiFileSignedUrl(key: string) {
    return this.http.get<any>(`${environment.apiBaseUrl}api/bilateral/center/ai/files/signed-url`, {
      params: new HttpParams().set('key', key),
    });
  }

  /** `APF-R-5`/`APF-R-9`: re-enqueues the same stored sources under the same job id. 202 on success. */
  POST_bilateralAiJobRetry(jobId: string) {
    return this.http.post<any>(`${environment.apiBaseUrl}api/bilateral/center/ai/jobs/${jobId}/retry`, {});
  }

  /**
   * `APF-R-6` D: the route sits under `center/ai/`, NOT `center/ai/jobs/` — `jobs/expectations`
   * would be swallowed by the `jobs/:jobId` parameter route (`design.md` §4.1).
   */
  GET_bilateralAiJobExpectations(mix: 'documents' | 'audio') {
    return this.http.get<any>(`${environment.apiBaseUrl}api/bilateral/center/ai/expectations`, {
      params: new HttpParams().set('mix', mix),
    });
  }
}
