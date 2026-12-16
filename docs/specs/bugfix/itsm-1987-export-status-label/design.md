# Design — Pending Review label in the Portfolio results export (ITSM-1987)

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1987-export-status-label` |
| Type / Depth | Bug · **Lite** |
| Requirements | `requirements.md` (EXL-R-1..3, EXL-NFR-1..2), approved 2026-12-16 |
| Skills | `angular-developer`, `tdd` (Skill Map) · backend: none, no server change |
| Verified at | `13ae4b476` (`origin/staging`, 2026-12-16) |

## 2. Executive Summary

The row label stops being the bucket label for Pending Review only. `toDetailRows` resolves the bucket as today (still used for the rejection columns and every aggregate). For the label, a Pending Review row in the `submitted` bucket gets the canonical `resultStatusLabel(5)` (`Pending review`). Every other row keeps `statusLabels.get(slot)`. One file changes, plus its spec.

## 3. Architecture Overview

```text
GET_AllResultsWithUseRole ─► RawResult[] ─► toDetailRows ─┬─► screen column (html:117)
                                                          ├─► sortRows key 'status' (rows.ts:156)
                                                          └─► toExportRows 'Status' (rows.ts:213) ─► exportExcel
                     resolveStatusSlot (unchanged) ──► bucket ──► rejection columns + all aggregates
                     NEW: label rule ──► DetailRow.status
```

## 4. Extended Directory Structure

| File | Change |
|---|---|
| `onecgiar-pr-client/src/app/pages/result-framework-reporting/pages/portfolio-overview/components/results-detail/results-detail.rows.ts` | Label rule in `toDetailRows`; import `resultStatusLabel` from `shared/constants/result-status-tokens` |
| `…/results-detail/results-detail.rows.spec.ts` | Regression block EXL (statuses 1–7, by id and by name, row + export cell, bucket unchanged) |
| `…/portfolio-overview/CLAUDE.md` | One line: the detail label is per status; buckets are for aggregates only |

## 5. Data Model · 6. API Design · 7. Backend Module Design

None. No entity, endpoint, DTO, query or `/api/bilateral/*` change (EXL-NFR-1).

## 8. Frontend / UX Component Architecture

- No new component, no template change. The same `{{ row.status }}` cell shows the new text.
- Sort by Status keeps the collator order. `Pending review` now sorts between `Editing` and `Quality Assessed` (proposal R-2, accepted).
- No colour or token change (the detail column is plain text).

## 9. Shared Contracts or Package Extensions

`resultStatusLabel` / `RESULT_STATUS_LABELS` (`shared/constants/result-status-tokens.ts:69-85`) is **read**, not changed. `DetailRow` shape is unchanged; only the value of `status` for status-5 rows changes.

## 10. Design Decisions

| ID | Decision | Rationale | Rejected |
|---|---|---|---|
| EXL-DD-1 | Override only when the bucket is `submitted` **and** the row is Pending Review (`Number(status_id) === 5`, or `status_name` trimmed/lower-cased contains `pending review`, the same tests `resolveStatusSlot` uses at `portfolio-status-slot.ts:9-14`). **Precedence mirrors the bucket (JD-2):** the bucket is resolved first, so a row the bucket already sends elsewhere keeps that label (`status_id 5` + name `Approved` → bucket `approved` → `Approved`); inside `submitted`, id **or** name marks Pending Review (`status_id '3'` + name `Pending Review` → `Pending review`, the real fixture at `portfolio-overview.component.spec.ts:83`). `Number()` covers string ids (P-11) | Smallest change that fixes EXL-R-1 and cannot touch any other label (EXL-R-2). One precedence rule for bucket and label, so the row never reads a status its bucket contradicts (EXL-S-1.3) | Raw `status_name` for every row (proposal B): brings back DB wording such as "In QA" the page renamed (`e27deca62`); a 7th bucket (proposal C): changes charts/filters/URLs |
| EXL-DD-2 | Text = `resultStatusLabel(5)`, not a literal | EXL-NFR-2: one canonical wording across PRMS; the Centers block already labels status 5 this way (`centers-block.component.ts:171`) | New literal `'Pending Review'`: a second wording to drift |
| EXL-DD-3 | The rule stays private to `results-detail.rows.ts`; `resolveStatusSlot` and `PORTFOLIO_STATUS_SLOTS` are not edited | Every aggregate reader listed in P-6 reads those; editing them breaks EXL-R-3. The filter/chip label stays `Submitted / Pending review` on purpose (P-12) | Adding a label field to the slot table: every slot consumer would see it |
| EXL-DD-4 | Rejection columns still keyed on the **bucket** (`slot === 'rejected'`, `rows.ts:118`) | PRE-R-7 unchanged (EXL-S-2.1) | — |

Reversion challenge (Step 2.3): none of these removes delivered behaviour. EXL-DD-1 narrows what the row label shows for status 5. **Skipped:** Lite, and no decision takes anything away.

### Budget (tripwire for `/akili-execute`)

| Measure | Expected |
|---|---|
| Tasks | 2 (T-1 regression test + fix, T-2 module guide line) |
| LOC | ~15 production + ~45 test + 1 doc line |
| Review rounds | 1 per task |

## 11. Premise Ledger

**Count:** 11 verified at source · 1 `UNVERIFIED` (Low 1, High 0). P-8 is a git-history citation (both judges: `not re-run` read-only); re-run by the architect at `13ae4b476`. Recounted after `judgment.md` JD-6.
**Blast-radius triggers:** `live-path` (user action: Export button) · `shared-state` (`DetailRow.status` read by three places) · `consumer` (the value of an exported function's output changes).

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | The reported `.xlsx` is produced client-side by the Results detail export | `live-path` | Export → `results-detail.component.ts:143` `exportTables.exportExcel(...)` → `toExportRows` `Status: r.status` (`results-detail.rows.ts:213`) → `toDetailRows` `status: statusLabels.get(slot)` (`:132`) → `resolveStatusSlot` (`portfolio-status-slot.ts:14`). File name `PRMS_portfolio_results_…[_partial].xlsx` (`rows.ts:232`) matches the ticket attachment. No branch point (one export path) | `13ae4b476` | Fix targets the wrong code; spec void (**High**) | — |
| P-2 | Statuses 3 and 5 share bucket `submitted`, labelled `Submitted` | `location` | `portfolio-status-slot.ts:14` (`sid === 3 \|\| sid === 5`, `'pending review'`), `:28` | `13ae4b476` | Root cause wrong (**High**) | — |
| P-3 | 6 → `Approved`, 7 → `Rejected` already | `location` | `portfolio-status-slot.ts:12, 17, 29-30` | `13ae4b476` | Scope grows to 6/7 (**Low**) | — |
| P-4 | Canonical label for 5 is `Pending review` | `existence` | `shared/constants/result-status-tokens.ts:74` (`5: 'Pending review'`), `resultStatusLabel` `:80-85` | `13ae4b476` | EXL-DD-2 text changes (**Low**) | — |
| P-5 | `DetailRow.status` readers are exactly: screen cell, status sort, export cell | `shared-state` | `git grep -n -E "row\.status\b|r\.status\b|\[key\]" 13ae4b476 -- '…/results-detail/' ':!*.spec.ts'` → 3 hits: `results-detail.component.html:117` (`{{ row.status }}`), `results-detail.rows.ts:156` (`a[key]` with key `'status'`), `:213` (`Status: r.status`); `searchRows` reads code/title only (`:150`) | `13ae4b476` | Another surface changes text (**Low**) | — |
| P-6 | Aggregates read the bucket, never `DetailRow.status` | `shared-state` | `git grep -n -E "resolveStatusSlot\|PORTFOLIO_STATUS_SLOTS" 13ae4b476 -- onecgiar-pr-client/src ':!*.spec.ts'` → `portfolio-overview.service.ts:304, 362, 417`; `portfolio-filters.ts:86, 132, 252`; `centers-block.component.ts:64, 204`; `typology.aggregate.ts:97`; `typology.click.ts:53`; `rows.ts:100, 116` | `13ae4b476` | EXL-R-3 at risk (**High**) | — |
| P-7 | Test consumers of the row label: only `results-detail.rows.spec.ts` asserts a status text (`:110` `'Quality Assessed'`); `results-detail.component.spec.ts` builds rows with `status_id: 1` / rejected (`:21, :140`) and has no assertion on the text `Submitted` (0 hits); no Cypress/E2E pins the detail status | `consumer` | `git grep -n -E "Submitted\|status" 13ae4b476 -- '…/results-detail/*.spec.ts'` (hits listed); `git grep -n -i "portfolio_results\|results-detail" 13ae4b476 -- onecgiar-pr-client/cypress` → 0 hits | `13ae4b476` | Extra spec updates in T-1 (**Low**) | — |
| P-8 | Not fixed on any branch | `existence` | `git log --all -i --grep=1987` → only `e418371ed` (unrelated, "prtest 11987"); loop over `git branch -r` grepping "pending review" in `results-detail.rows.ts` → 0 hits | `13ae4b476` | Spec unnecessary (**High**) | — |
| P-9 | No server or bilateral-contract involvement | `other` | Chain traced (JD-5): `portfolio-overview.service.ts:495` `GET_AllResultsWithUseRole` → `results-api.service.ts:123` `get/all/roles/filter/:userId` → `results.controller.ts:174` (`:290` `findAllByRoleFiltered`) → `results.service.ts:1521` (`:1605`) → `result.repository.ts:725` `AllResultsByRoleUserAndInitiativeFiltered`, which selects `r.status_id` and `rs.status_name AS status_name` at `:760-761`. Change is client-only | `13ae4b476` | Needs server + contract change log (**High**) | — |
| P-10 | Full metadata export `submission_status` labels status 5 correctly | `data-env` | `UNVERIFIED — confirm at source before relying on it`. Grep `submission_status` over `onecgiar-pr-server/` (both judges): only the column list `reporting-full-metadata-export.service.ts:127`, its spec, contribution-to-indicators repos, and the legacy PDF function `1684500357181-BasicDataInfoFunctPDF.ts:57-61` (`r.status` 0/1 → Editing/Submitted, no status-5 case, not the P25 source). The P25 view is not defined in the repo | — | Separate server ticket (OQ-3), not this spec (**Low** for this spec) | Santiago, TEST export of a Q2 code after T-1 (HITL) |
| P-11 | `status_id` arrives as `number` or `string` and may be absent; `status_name` may be absent | `data-env` | `portfolio-overview.service.ts:44-46` (`status_name?: string`, `status_id?: number \| string`); string fixtures `'3'`, `'2'` at `portfolio-overview.component.spec.ts:83-85`; `resolveStatusSlot` coerces with `Number()` and `\|\| ''` at `portfolio-status-slot.ts:9-10` | `13ae4b476` | Label rule mis-reads `'5'` or throws on null (**Low**: T-1 test rows) | — |
| P-12 | The Status filter/chip label for the `submitted` bucket is deliberately `Submitted / Pending review`, unlike the per-row label | `other` | `portfolio-overview.copy.ts:76` (`statusOptionLabels: { submitted: 'Submitted / Pending review' }`), used by `statusSlotLabel` `portfolio-filters.ts:81-86` and options `:252` | `13ae4b476` | A reviewer "aligns" them and changes the filter (EXL-R-3) (**Low**) | — |
