# Design — Rejection justification in the Center results exports (ITSM-1927)

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/itsm-1927-rejection-rationale-export` |
| Depth | Lite |
| Requirements | `requirements.md` (approved 2026-12-16) |
| Verified at | `13ae4b476` (`origin/staging`) |
| Skills | `nestjs-data` + `nestjs-testing` (server; the Skill Map names `nestjs-expert`, which is not installed in this environment), `angular-developer` (client). No UI/UX skill: no rendered surface changes |
| Backend route | `nestjs-data`: repository SQL + service pass-through, no new endpoint (`backend-routing.md` not consulted, Lite) |

## 2. Executive Summary

One SQL change: `getResultsByBilateralCenter` LEFT JOINs the newest rejection record, 1:1 and only for status 7. Its four new fields reach both exports along paths that already exist:
- **CSV:** the list rows are what `exportCsv()` writes.
- **MDS:** `collectScope()` already reads those rows to compute `role`, and it now carries the rejection fields beside `role`.

On the client, a **single pure helper** turns a row into the three cell texts. Both writers use it, so the CSV and the workbook cannot disagree.

## 3. Architecture Overview

```text
result_review_history ──(newest REJECT, status 7, 1:1)──► getResultsByBilateralCenter
   ├─► GET /api/results/bilateral-center-results ─► list rows ─► exportCsv() ─► 3 trailing CSV columns
   └─► MdsExportService.collectScope ─► MdsExportRow (+rejection) ─► POST …/mds-export
                                                        └─► buildMdsWorkbook ─► 3 Summary columns after Status
```

## 4. Extended Directory Structure

| File | Change |
|---|---|
| `onecgiar-pr-server/src/api/results/result.repository.ts` | SELECT + 2 LEFT JOINs in `getResultsByBilateralCenter` (no new bound params) |
| `onecgiar-pr-server/src/api/results/mds-export/mds-export.service.ts` | `collectScope` keeps `{ role, rejection }` per id; `exportRows` spreads it |
| `onecgiar-pr-server/src/api/results/mds-export/mds-export.types.ts` | `MdsExportRow` gains the 4 fields |
| `onecgiar-pr-client/src/app/pages/bilateral/services/bilateral-center-result.interface.ts` | `BilateralCenterResult` gains the 4 optional fields |
| `onecgiar-pr-client/src/app/pages/bilateral/services/bilateral-rejection-export.ts` (**new**) | Pure helper: headers + `rejectionExportCells(row)` |
| `bilateral-results-list.component.ts` | `exportCsv()` appends the helper's headers and cells |
| `bilateral-results-list/mds-export/{mds-export.types.ts, mds-field-catalog.ts, mds-workbook.ts}` | 3 identity keys after `status`; `cellValue` cases; truncation |
| `bilateral-results-list/CLAUDE.md` | Columns: the CSV export-only exception |
| Specs | `result.repository.spec.ts`, `mds-export.service.spec.ts`, `bilateral-results-list.component.spec.ts` (exportCsv), `mds-workbook.spec.ts`, new `bilateral-rejection-export.spec.ts` |

## 5. Data Model

No schema change and no migration. Read only: `result_review_history (id, result_id, action, initiative_id, comment, created_at)` and `clarisa_initiatives (id, official_code, name)`.

## 6. API Design

Additive fields on each row of `GET /api/results/bilateral-center-results` and of `POST /api/results/bilateral-center-results/mds-export` → `rows[]`:

| Field | Type | Value |
|---|---|---|
| `rejection_comment` | string \| null | Newest REJECT/REJECTED `comment`, only when `status_id = 7` |
| `rejection_initiative_code` | string \| null | `clarisa_initiatives.official_code` of that record |
| `rejection_initiative_name` | string \| null | `clarisa_initiatives.name` |
| `rejected_at` | string \| null | `DATE_FORMAT(created_at, '%Y-%m-%d')` |

Not `/api/bilateral/*`: the payload doc and the Fetcher are untouched (RRX scope; AGENTS.md §6 not triggered).

## 7. Backend Module Design

- **Repository (DD-1, DD-2):** two LEFT JOINs after the existing joins.
  - `result_review_history` aliased `rrh`, joined on `rrh.id = CASE WHEN r.status_id = 7 THEN (correlated sub-select: same result, action IN ('REJECT','REJECTED'), ORDER BY created_at DESC, id DESC, LIMIT 1) END`. The status guard sits **inside** the join value, so the sub-select is intended to run only for rejected rows; other rows join on NULL and get nothing (JD-1, P-13). The TEST `EXPLAIN` shows an index seek of about 2 rows per result; it cannot show that MySQL skips the sub-select for other rows (validation W-3).
  - `clarisa_initiatives`, aliased `rci`, joined on `rrh.initiative_id`. Neither alias is used elsewhere in the query (P-14).
  - Because the join key is a single `id`, rows cannot multiply. The status guard and the action literals sit in the SQL text, so there are no new `?` placeholders and the bind order pinned by the spec is unchanged (P-7).
- **MDS service (DD-3):** `collectScope` returns `Map<number, { role, rejection fields }>`. Each rejection field is normalized with `?? null`, so a scope row that lacks it still yields `null`, never `undefined` (RRX-R-3, JD-5). The first-seen rule is unchanged. `exportRows` spreads both into the row. `roleOf` is unchanged.

## 8. Frontend / UX Component Architecture

- **Helper (DD-4):** `REJECTION_EXPORT_HEADERS = ['Rejection justification', 'Rejected by', 'Rejected on']` and `rejectionExportCells(fields, isRejected) → [comment, byLabel, date]`.
  - Every cell is `''` unless `isRejected` is true. Null fields give `''`.
  - The caller decides `isRejected`: the CSV uses `Number(row.status_id) === 7`; the MDS uses the row's `status` name, trimmed and compared case-insensitively with `rejected` (DD-7).
  - `byLabel` uses the shared `scienceProgramLabel(code, name)`, the same label the dialog shows through `reviewEntryProgramLabel` (P-8).
  - The client status check is redundant with the server guard on purpose: it protects against a stale or mocked payload, on both paths.
- **CSV (DD-5):** `exportCsv()` writes the visible columns, then the helper's 3 headers and cells, through the same `escape`. The picker, the table and `BILATERAL_COLUMNS` are untouched. No storage-key bump.
- **MDS (DD-6):**
  - Catalog: 3 Summary entries right after `status`, keys `rejection_comment`, `rejected_by` and `rejected_at`, all added to `MDS_IDENTITY_KEYS` (not `MDS_VALUE_KEYS`, P-11).
  - `cellValue` takes them from the helper, the comment truncated to 32,767 characters (local constant; the Portfolio one is private to a file the ITSM-1987 branch is editing).
  - The client `MdsExportRow` gains the 4 optional fields only (no `status_id`; JD-2).
- **DD-7:** the server's MDS row has `status`, the `result_status.status_name` text (`Rejected` for 7), not the id. The MDS path checks that name instead of adding the id. The CSV checks `status_id`, which list rows always carry (`bilateral-center-result.interface.ts:41`). The status-name premise is P-15.

## 9. Shared Contracts

`BilateralCenterResult` (client) and `MdsExportRow` (both sides) get optional or nullable additions only. Every existing consumer reads named fields (P-6).

## 10. Design Decisions

| ID | Decision | Rejected alternative | Req |
|---|---|---|---|
| DD-1 | 1:1 LEFT JOIN on `rrh.id = CASE WHEN r.status_id = 7 THEN (newest sub-select) END` (JD-1) | JOIN on `result_id` (multiplies rows); a separate query (2 sources); a client fetch per row (N+1) | RRX-R-3 |
| DD-2 | Copy the PRE rule exactly (newest by `created_at DESC, id DESC`, both spellings, date via SQL `DATE_FORMAT`) | `MAX(id)` (can differ from what the dialog shows) | RRX-R-3, S-3.1 |
| DD-3 | MDS gets the fields from `collectScope` rows, not from `MdsExportRepository` | Extending `getMdsRows` (a second SQL, `MDS_VALUE_KEYS` churn) | RRX-R-2 |
| DD-4 | One pure client helper for both writers | Separate logic in `cellText` and `cellValue` (drift) | RRX-R-1, R-2 |
| DD-5 | CSV columns are export-only, always appended | A picker column (missing when hidden or off by default) | RRX-R-1, S-1.3 |
| DD-6 | MDS: identity keys after `Status` | Value keys (would change the server `MDS_VALUE_KEYS` contract) | RRX-R-2 |
| DD-7 | The client gates on status too: the CSV by `status_id`, the MDS by the `status` name `Rejected` | Adding `status_id` to the MDS row (payload churn); trusting the server guard alone (no defence against a stale payload) | RRX-S-1.2, S-2.1 |

**Reversion challenge (Step 2.3):** no DD removes or inverts delivered behavior. DD-5 adds columns after the existing ones: the CSV keeps every column it wrote before, in the same order. Not triggered.

**Budget (tripwire):** 3 tasks · ~170 LOC including tests (~60 production) · 4 review rounds.

## 11. Premise Ledger

Verified: 13 · UNVERIFIED: 2 (High 0 / Low 2: P-5, P-13, both settled by T-1 on **TEST**)
Blast-radius triggers fired: `live-path` (user actions Export > List / Export > MDS), `shared-state` (the repository method has 2 direct callers, and its GET feeds 4 client readers; JD-6), `consumer` (the response shape changes).
Adjusted after Judgment Day round 1 (`judgment.md` JD-1..JD-7): P-4 softened, P-12..P-15 added.

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | Export > List writes `filteredResults()` rows, which come from `GET_bilateralCenterResults` | live-path | `bilateral-results-list.component.ts:1484-1486` `exportCsvFromMenu → exportCsv`; `:1552-1554` `cols = visibleColumns(); rows = filteredResults()`; fetch `:814-815` `GET_bilateralCenterResults` | 13ae4b476 | DD-5 targets the wrong writer (High) | — |
| P-2 | Export > MDS reaches `getResultsByBilateralCenter` and spreads scope data into each row | live-path | `component.ts:1493-1511` `exportMds → POST_bilateralCenterMdsExport → buildMdsWorkbook`; `results.controller.ts:922` `@Post('bilateral-center-results/mds-export')`; `mds-export.service.ts:57-64` (`rows.push({ ...row, role })`), `:111-129` `collectScope → getResultsByBilateralCenter` | 13ae4b476 | DD-3 is wrong; a repository change is needed instead (High) | — |
| P-3 | The newest-REJECT rule already exists in SQL | existence | `result.repository.ts:4673-4695` `rejectionsSql` (`IN ('REJECT','REJECTED')`, `ORDER BY h2.created_at DESC, h2.id DESC LIMIT 1`, `DATE_FORMAT`) | 13ae4b476 | DD-2 must be written from scratch (Low) | — |
| P-4 | The two **explicit** writers of status 7 both write a REJECT history row. A literal-assignment grep cannot exclude entity copies (for example versioning) or raw SQL; such rows would show empty cells (JD-4) | existence | `grep -rn "status_id = ResultStatusData.Rejected\|status_id: ResultStatusData.Rejected\|newStatusId = ResultStatusData.Rejected" onecgiar-pr-server/src --include=*.ts \| grep -v spec` → 2 hits: `results.service.ts:4466` (history `manager.create(ResultReviewHistory…)` at `:4479`) and `primary-program-request.service.ts:1163` (history `:1170-1178`) | 13ae4b476 | Some rejected rows show empty cells; S-1.1 still holds, accepted fallback (Low) | — |
| P-5 | `result_review_history.result_id` is indexed (the FK index), so the sub-select is an index seek | data-env | FK declared at `migrations/1768572302006-AuditoryTableApproveRejectBilaterals.ts:11`; the index on the real DB is `UNVERIFIED — confirm at source before relying on it` | — | Slow list on large centers; add an index in a follow-up (Low) | T-1 step 1: `SHOW INDEX FROM result_review_history` on **TEST** |
| P-6 | Consumers of the list rows read named fields only; additive fields are harmless | consumer | `grep -rn "GET_bilateralCenterResults\|bilateral-center-results" onecgiar-pr-client/src onecgiar-pr-client/cypress` → prod readers `bilateral-results-list.component.ts:814-815`, `bilateral-overview.service.ts:177`, `centers-block.component.ts:301`, `bilateral-api.service.ts:38-54`; specs/cy: `bilateral-results-list(.mds-export).component.spec.ts`, `bilateral-overview.component.spec.ts`, `bilateral-overview.cy.ts`, `bilateral-overview.service.spec.ts`, `centers-block.component.spec.ts`, `portfolio-selection-breakdown.integration.spec.ts`, `bilateral-projects-panel.component.spec.ts`, `bilateral-api.service.spec.ts`. `grep -rn "getResultsByBilateralCenter\|getBilateralCenterResults" onecgiar-pr-server/src onecgiar-pr-server/test` → `mds-export.service.ts:117`, `results.service.ts:6161`, controller `:906-914` and their specs. `grep -rn "Object.keys(\|Object.entries(" bilateral-overview.service.ts centers-block.component.ts` → 0 | 13ae4b476 | A consumer iterating keys would change output (Low) | — |
| P-7 | The repository spec pins the bind-param order of `getResultsByBilateralCenter` | consumer | `result.repository.spec.ts:119-135` `expectCenterResultsParams` (first 2 and last 5 params) | 13ae4b476 | DD-1 must not add `?` placeholders; if it does, the spec helper changes (Low) | — |
| P-8 | The dialog's "by" label is `scienceProgramLabel(code, name)` → `CODE - Name`, code or name alone | location | `bilateral-review-history.interface.ts:23-24` `reviewEntryProgramLabel`; `shared/utils/science-program-label.util.ts:15-21` | 13ae4b476 | DD-4's label would differ from the dialog (Low) | — |
| P-9 | The CSV `escape` wraps every cell in quotes and doubles inner quotes, so commas and newlines stay in one cell | other | `bilateral-results-list.component.ts:1555` | 13ae4b476 | S-1.3 needs a new escape (Low) | — |
| P-10 | `mds-workbook.spec.ts` pins every sheet's exact header list | consumer | `mds-workbook.spec.ts:54-65` `EXPECTED_HEADERS`, `:127-130` `toEqual(EXPECTED_HEADERS[ws.name])` | 13ae4b476 | — (it must be updated in T-3; Low) | — |
| P-11 | The server repository spec pins `MDS_VALUE_KEYS`, so new value keys would churn the server | other | `mds-export.repository.spec.ts:2,195` | 13ae4b476 | DD-6 is moot (Low) | — |
| P-12 | `'REJECTED'` is not an `action` enum member (only APPROVE, REJECT, UPDATE, RESUBMIT). The legacy spelling is matched in SQL as a harmless literal and can only be exercised in Jest, never with TEST data | data-env | `result-review-history.entity.ts:13-18`; `migrations/1790500000000-ReviewHistoryInitiativeAndResubmit.ts:58` (judges A and B) | 13ae4b476 | — (S-3.1's legacy clause is covered by the SQL-shape Jest only; Low) | — |
| P-13 | With the CASE guard (DD-1), MySQL reaches the correlated sub-select only for status-7 rows, and the outer join uses the `rrh` primary key | data-env | `UNVERIFIED — confirm at source before relying on it` | — | Overview, Centers block and list slow down on large centers; move the guard or use a derived table (Low) | T-1: `EXPLAIN` of the list query for one large center on **TEST** |
| P-14 | The aliases `rrh`/`rci` and the 4 output keys are unused in the current query | other | `result.repository.ts:4302-4498` read: aliases `r, rc, tg, rt, rs, ci, rbi, rbp, cp, cpx, rbpx, u, center*` (judges A and B) | 13ae4b476 | SQL error or a shadowed column (Low) | — |
| P-15 | The server MDS row's `status` is `result_status.status_name`, and status 7 is named `Rejected` | data-env | `mds-export.repository.ts:418` `rs.status_name AS status`; seed `migrations/1768396987422-AddNewResultStatusForBilateralAPI.ts:13` `INSERT … ('Rejected', 'API Bilateral Status')` | 13ae4b476 | DD-7's MDS name check never matches, leaving the MDS cells always empty (Low; also caught by the TEST HITL) | — |

**Shared-state siblings** (2 direct callers of the method, plus the client readers of its GET): the list GET (`results.service.ts:6161`), MDS scope (`mds-export.service.ts:117`), the Overview through the same GET (`bilateral-overview.service.ts:177`), and the Portfolio Centers block (`centers-block.component.ts:301`). Each gains the fields and ignores them (P-6). Row count is unchanged by DD-1.
