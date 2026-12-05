# Design: Lead Center in the Results Center Excel exports

> **Answer first:** One scalar subquery `lead_center` is added to `getResultDataForBasicReport`. That single change feeds the summary Excel (one new `wscols` entry), the legacy full export (it dumps those rows as they are), and the P25 full export (the value is copied into each view row by `results_id` before columns are picked). In the client picker, `result_lead` becomes `lead_center`. No migration, no view change, no new query.

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/complete-metadata-export/lead-center` |
| Requirements | `requirements.md` (REL-R-1..4, REL-N-1..5) |
| Depth | Standard (short) |
| Approval Mode | gated |
| Verified at | `cdd77d9e5` |
| Skills | `nestjs-expert` (server), `angular-developer` (client), `tdd` (T-2 merge logic) |
| Backend route | read query + export service on the existing `results` module; `api-design-principles` not needed (response gains one field; no new endpoint) |
| UI/UX | none. One label in an existing checkbox list; no `impeccable-bridge` route needed |

## 1. Summary

| Output | Change | Requirement |
|---|---|---|
| `POST results/get/reporting/list` rows | + `lead_center` (string or NULL) | REL-R-1, R-3 |
| Summary Excel (client) | + `{ header: 'Lead Center', key: 'lead_center' }` right after `centers` | REL-R-1 |
| Legacy full export | nothing to code: it exports every basic-row key; header via `titleCaseSnakeColumn` → `Lead Center` | REL-R-3 |
| P25 full export | `_fillRowsForP25` sets `lead_center` on each view row from a `results_id → lead_center` map of the basic rows, before `pickColumns` | REL-R-2 |
| Picker | `result_lead` → `lead_center`; label override `Lead Center` | REL-R-4 |

## 1A. Premise Ledger

Count: 9 verified, 1 UNVERIFIED (Low: 1, High: 0).
Blast-radius triggers: `live-path` (user actions: Download Excel, Full metadata export), `shared-state` (`getResultDataForBasicReport` rows are read by three outputs), `consumer` (response shape of `get/reporting/list` changes).

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | `result_lead` is not a column of `result_phase_2025_excel`, so the picked value is always `''` | existence | `SHOW COLUMNS FROM result_phase_2025_excel` (server `.env` DB, 2026-12-03): no `result_lead` (full list: Appendix A); `pickColumns` → `row[c] ?? ''` at `reporting-full-metadata-export.service.ts:143-152` | `cdd77d9e5` | DD-4 rationale changes (Low; rename still needed for a filled column) | — |
| P-1b | The PROD view has no `result_lead` either | data-env | `UNVERIFIED — confirm at source before relying on it` | — | Only the ticket reply wording changes (Low) | HITL pause at `/akili-validate` (owner: Santiago) |
| P-2 | Lead rule `is_leading_result = 1 OR is_primary = 1` via `results_center → clarisa_center → clarisa_institutions`, acronym else name, `LIMIT 1` | other | `result.repository.ts:1676-1697` (P2-3458); CTE `:3285-3327` | `cdd77d9e5` | DD-1 picks another rule (High) | — |
| P-3 | The basic query already joins `results_center` as `rc` / `clarisa_center cc` / `clarisa_institutions c_inst` and groups by `r.id`, so the subquery needs its own aliases and stays one row per result | shared-state | `result.repository.ts:1354-1356` joins, `GROUP BY r.id` at `:1380` | `cdd77d9e5` | Alias clash or row multiplication; DD-1 adjusts (Low) | — |
| P-4 | Live path, summary: Download → `onDownLoadTableAsExcel` (`results-list-filters.component.ts:888`) → `GET_reportingList` (`results-api.service.ts:926`) → controller `results.controller.ts:629-633` → `results.service.ts:2729-2740` → `result.repository.ts:940` → `buildAndDownloadExcelReport` `:1179` | live-path | the `file:line`s listed | `cdd77d9e5` | Wrong file patched (High) | — |
| P-5 | Live path, full export: `onClickFullMetadataExport` (`:911`) → async job → `_getBasicRows` (`reporting-full-metadata-export.service.ts:484-493`) → `_hasP25Rows` (`:556`) branches: P25 → `_fillRowsForP25` (`:575-613`), else `_fillRowsForLegacy` (`:615-627`, exports basic rows as they are) → `_addTypeSheets` (`:677-689`, header `p25ExcelColumnHeader` → `titleCaseSnakeColumn`, `:220-230`) | live-path | the `file:line`s listed | `cdd77d9e5` | DD-2/DD-3 move (High) | — |
| P-6 | Basic rows and view rows both carry `results_id`; `result_code` is not unique in the view (two P25 phases) | data-env | basic select `r.id AS results_id` at `result.repository.ts:1038`; view: `COUNT(*)=2724, COUNT(DISTINCT results_id)=2724, COUNT(DISTINCT result_code)=2586`; phases `Reporting 2025` 1525, `Reporting 2026` 1199 (`.env` DB, run 2026-12-03) | `cdd77d9e5` | Merge by `result_code` would copy another version's lead; DD-2 key (High) | — |
| P-7 | `filterP25SheetColumnsByResultType` drops only `s7_*` columns, so `lead_center` survives on every sheet | location | `reporting-full-metadata-export.service.ts:245-263` | `cdd77d9e5` | Column missing on some sheets; T-2 adjusts (Low) | — |
| P-8 | Consumers of `get/reporting/list` rows: results summary Excel (fixed `wscols`), IPSR list Excel (fixed `wscols`, `ipsr-list-filters.component.ts:197-222`, so a new key is ignored), full export (both paths). Tests pinning: `results-list-filters.component.spec.ts:383-388` (`wscols` array, `pdf_link` index computed, not hard-coded), `result.spec.ts:1728-1739,4524+` and `reporting-full-metadata-export.service.spec.ts` (mock rows, no column list) | consumer | `grep -rn "GET_reportingList\|get/reporting/list" onecgiar-pr-client/src --include=*.ts` → 4 hits (2 in results-list-filters, 1 IPSR, 1 api service); `grep -rln "getResultDataForBasicReport" onecgiar-pr-server/src onecgiar-pr-server/test` → 7 files (repo, service, controller, export service + their specs) | `cdd77d9e5` | Unplanned breakage; T-1/T-3 scope grows (Low) | — |
| P-9 | Picker selection is not persisted (signal only, reset to all optional on open), so removing `result_lead` breaks no saved state | existence | `grep -n "localStorage\|sessionStorage" results-list-filters.component.ts` → 0 hits; reset at `:925` | `cdd77d9e5` | DD-4 needs a migration of saved selections (Low) | — |

## 2. Architecture Overview

### 2.1 Where this lives
Existing `results` module only: `result.repository.ts` (query), `services/reporting-full-metadata-export.service.ts` (async job), client `results-list-filters` component. No new module, provider or endpoint.

### 2.2 Sequence
Download Excel: client → `get/reporting/list` → rows now carry `lead_center` → `wscols` writes it.
Full export: job → basic rows (with `lead_center`) → P25: view rows + lead copied by `results_id` → pick selected columns → sheets; legacy: basic rows → sheets.

## 3. Data Model Changes
None. No entity, no migration (REL-N-1). `result_phase_2025_excel` untouched.

## 4. API Surface

| Endpoint | Change |
|---|---|
| `POST results/get/reporting/list` | Each row gains `lead_center: string \| null`. Additive |
| Full-metadata export request | `selectedColumns` may contain `lead_center`. An old client sending `result_lead` still gets a blank column, as today (no regression) |

**Bilateral / platform-report impact:** none. `/api/bilateral/*` is not touched (REL-N-4).

## 5. Server Workflow / Business Rules
- Lead rule = P-2, as a scalar subquery with its own aliases (P-3). NULL when no lead.
- P25 merge: map `results_id → lead_center` from the basic rows; a view row whose `results_id` is not in the map gets `''` (never a lookup by `result_code`, P-6).

## 6. Frontend Plan
- `buildAndDownloadExcelReport`: insert `{ header: 'Lead Center', key: 'lead_center', width: 20 }` right after the `centers` entry.
- `P25_OPTIONAL_EXPORT_SECTIONS` → "Contributors and partners": `result_lead` → `lead_center` (same position). `P25_COLUMN_LABEL_OVERRIDES`: drop `result_lead`, add `lead_center: 'Lead Center'`.
- No template, style or token change.

## 7. Security & Authorization
Unchanged. The same rows (same scope filters) gain one read-only field; the lead center is already visible in the result detail and the list popover.

## 8. Performance & Capacity
One correlated scalar subquery per row on indexed `results_center.result_id` (same cost as the existing `lead_center` in the list query, `:1676-1697`). The P25 merge is an in-memory map, O(n). No extra round trip (REL-N-2).

## 9. Observability
None new. The existing job log lines are enough.

## 10. Testing Plan
| Layer | Test | Covers |
|---|---|---|
| SQL (manual, dev DB) | Run the patched basic query for three known results (lead via `is_leading_result` only, via `is_primary`, no lead) + row count before/after for the same filters | S-1.1..1.3, S-3.1 |
| Server Jest | `_fillRowsForP25`: two view rows, same `result_code`, different `results_id` → each gets its own lead; unmatched → `''`; `lead_center` not selected → absent | S-2.1, S-2.2 |
| Server Jest | Legacy path keeps `lead_center` from basic rows; header `Lead Center` | S-3.1 |
| Client Jest | `wscols` has `lead_center` right after `centers`; picker has `lead_center`, not `result_lead`; label `Lead Center` | S-1.x column, S-4.1 |
| Build | server `npx tsc --noEmit`, client `npx ng build` | compile class |

## 11. Backwards Compatibility
Additive field. Old clients ignore `lead_center`. Removing the picker option only drops a column that was always blank (P-1, P-9).

## 12. Design Decisions

### REL-DD-1: Compute the lead in `getResultDataForBasicReport`
Scalar subquery right after `centers` in the SELECT, same rule as P2-3458 (P-2), own aliases (P-3). **Why:** one place feeds all three outputs (P-4, P-5). **Rejected:** a view change (DDL lives outside the repo and migrations; per-env drift), or a separate batched query in the job (extra round trip, two definitions).

### REL-DD-2: Merge into P25 rows by `results_id`
Before `pickColumns`, set `lead_center` on each normalized view row from the basic-row map. **Why:** `result_code` is not unique in the view (P-6); `results_id` is exact per version. Unmatched → `''`, never another version's value (S-2.1 BUT clause).

### REL-DD-3: Header label
Add `lead_center: 'Lead Center'` to `P25_EXCEL_COLUMN_HEADER_LABELS`. `titleCaseSnakeColumn` already yields the same text, but an explicit label pins it against future helper changes.

### REL-DD-4: Replace `result_lead` with `lead_center` in the picker (reversion)
**Step 2.3 challenge, "what does removing `result_lead` break?":** saved selections, none (P-9); server, it has no special handling of `result_lead`, so nothing breaks (an old client sending it gets the same blank column as today); tests, `grep -rn "result_lead"` over client/server src and tests → only `results-list-filters.component.ts:143,187` (the other hits are archived PDF fixtures in `docs/specs/archive/2026-11-23-changes--bilateral-pdf-mds-only/fixtures/`, a different payload). **Outcome:** no breakage; the design stands.

## 13. Open Gaps & Follow-ups
| ID | Item |
|---|---|
| G-1 | The view's `[Primary]` marker in `contributing_centers` still ignores `is_leading_result` (~245 P25 results on the `.env` DB). Follow-up ticket; needs view access per env |
| G-2 | Observation, not in scope: the P25 path queries the view by `result_code`, so a code present in both 2025 and 2026 (138 codes) brings the other phase's row into the export. Pre-existing; report as a separate ticket |
| G-3 | ITSM-1739 OQ-1 ("complete metadata"): settled by the owner on 2026-12-03 as 85–90 % of form fields per result type, delivered from the SP results page. Covered by siblings `program-full-export` and `field-coverage` (see `../family.md`) |

## Budget (tripwire for `/akili-execute`)

| Measure | Estimate |
|---|---|
| Tasks | 3 |
| LOC (code + tests) | ~140 (server ~25 code + ~60 tests; client ~6 code + ~45 tests) |
| Review rounds | 4 (one per task + one margin) |

Size check (Step 2.4): the estimate fits Standard-short. It is too large for Lite's single task, since it spans server and client plus a manual SQL check, but far from Full.

## Appendix A: P-1 column snapshot of `result_phase_2025_excel`

Added at execute time on 2026-12-03 (REL-T-3), as evidence for P-1. Premise P-1 itself is unchanged. This is the source REL-T-3 case 4 uses, so its list is never copied from the client constants. Command: `SHOW COLUMNS FROM result_phase_2025_excel` on the server `.env` DB, 2026-12-03, with the result in field order. 99 columns. Neither `result_lead` nor `lead_center` is among them.

`results_id`, `result_code`, `version_id`, `phase_name`, `phase_year`, `portfolio_acronym`, `result_level`, `result_type`, `result_type_id`, `submission_status`, `title`, `result_description`, `primary_submitter_name`, `primary_submitter_acronym`, `lead_contact_email`, `gender_tag_score`, `gender_tag_components`, `climate_tag_score`, `climate_tag_components`, `nutrition_tag_score`, `nutrition_tag_components`, `environmental_tag_score`, `environmental_tag_components`, `poverty_tag_score`, `poverty_tag_components`, `contributing_initiatives_text`, `bilateral_projects`, `contributing_centers`, `partners`, `authors_affiliations_kp`, `geo_focus`, `regions`, `countries`, `subnational`, `evidences`, `qa_badge`, `toc_primary_url`, `toc_contributor_name`, `toc_planned_result`, `toc_primary_mapping`, `s7_pc_policy_type_id`, `s7_pc_policy_type_name`, `s7_pc_policy_amount`, `s7_pc_status_policy_change`, `s7_pc_stage_policy_change`, `s7_pc_implementing_organizations`, `s7_pc_result_related`, `s7_pc_result_related_engagement`, `s7_iu_actors`, `s7_iu_organization_lines`, `s7_iu_measures`, `s7_iu_readiness_level`, `s7_cd_female_using`, `s7_cd_male_using`, `s7_cd_non_binary_using`, `s7_cd_unknown_using`, `s7_cd_capdev_term`, `s7_cd_delivery_method`, `s7_cd_is_attending_for_organization`, `s7_cd_organizations`, `s7_kp_handle`, `s7_kp_knowledge_product_type`, `s7_kp_authors`, `s7_kp_licence`, `s7_kp_agrovocs`, `s7_kp_keywords`, `s7_kp_comodity`, `s7_kp_sponsors`, `s7_kp_cgspace_isi`, `s7_kp_cgspace_open_access`, `s7_kp_cgspace_issue_year`, `s7_kp_cgspace_online_year`, `s7_kp_cgspace_doi`, `s7_kp_cgspace_peer_reviewed`, `s7_kp_wos_isi`, `s7_kp_wos_open_access`, `s7_kp_wos_issue_year`, `s7_kp_wos_doi`, `s7_kp_wos_peer_reviewed`, `s7_kp_altmetric_url`, `s7_kp_altmetric_score`, `s7_kp_fair_findable`, `s7_kp_fair_accessible`, `s7_kp_fair_interoperable`, `s7_kp_fair_reusable`, `s7_id_innovation_nature`, `s7_id_innovation_type`, `s7_id_innovation_developers`, `s7_id_innovation_collaborators`, `s7_id_readiness_level`, `s7_id_readiness_level_justification`, `s7_id_published_ipsr`, `s7_id_actors`, `s7_id_organization_lines`, `s7_id_measures`, `s7_id_innovation_investments`, `s7_id_pictures_evidence`, `s7_id_materials_evidence`, `s7_id_url_readiness`
