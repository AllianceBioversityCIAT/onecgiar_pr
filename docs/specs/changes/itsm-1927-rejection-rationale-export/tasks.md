# Tasks — Rejection justification in the Center results exports (ITSM-1927)

> **Answer first:** three tasks. T-1 adds the server SQL and the MDS pass-through. T-2 adds the shared client helper and the CSV columns. T-3 adds the MDS workbook columns. They form one change set, about 170 LOC including tests, merged into `staging` on the owner's OK; PRs go only `staging → master`. T-1 hands Santiago two **TEST** queries that settle P-5 and P-13.

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/itsm-1927-rejection-rationale-export` |
| Depth | Lite |
| Inputs | `requirements.md`, `design.md` (judged: `judgment.md` APPROVED, post-verdict Adjust applied) |
| Budget (from design) | 3 tasks · ~170 LOC · 4 review rounds |
| Verification policy | Touched specs only, `--maxWorkers=2`; CI runs the full suite |

## Coverage (scenario/clause → task)

| Clause | Task |
|---|---|
| RRX-S-1.1 (rejected row, header ends with the 3 columns) | T-2 |
| RRX-S-1.2 (empty when not rejected; BUT never an older comment) | T-1 (SQL guard) + T-2 (client gate) |
| RRX-S-1.3 (present when picker columns are hidden; AND IT MUST escape quotes/commas/newlines) | T-2 |
| RRX-S-2.1 (MDS Summary after Status; non-rejected empty) | T-3 |
| RRX-S-2.2 (truncate at 32,767) | T-3 |
| RRX-S-3.1 (newest wins; AND IT MUST accept `REJECTED`) | T-1 (SQL-shape Jest; P-12: not exercisable on TEST) |
| RRX-S-3.2 (same rows and order; BUT no per-row requests) | T-1 (Jest + TEST row count/EXPLAIN) |
| RRX-S-3.3 (null SP → `Rejected by` empty) | T-1 (LEFT JOIN `rci`) + T-2 (helper) |
| RRX-R-3 "`null` otherwise" | T-1 (`?? null` in the MDS service) |

---

## T-1 — Server: rejection fields on the Center list rows and MDS rows

| Field | Value |
|---|---|
| Status | [x] |
| Size | S (~70 LOC incl. tests) |
| Depends on | — |
| Requirements | RRX-R-3 (S-3.1, S-3.2, S-3.3); RRX-S-1.2 (server guard) |
| Design | §6, §7, DD-1, DD-2, DD-3; P-5, P-7, P-12, P-13, P-14 |
| Skills | `nestjs-data`, `nestjs-testing`, `tdd` (Skill Map `nestjs-expert` is not installed) |
| Review | `full`: the SQL feeds 4 readers, and row multiplication or a wrong record is silent |

**Scope**
- Backend route: `nestjs-data` + `nestjs-testing` · repository SQL + service pass-through · test-first
- `result.repository.ts` `getResultsByBilateralCenter`: SELECT `rrh.comment AS rejection_comment`, `rci.official_code AS rejection_initiative_code`, `rci.name AS rejection_initiative_name`, `DATE_FORMAT(rrh.created_at, '%Y-%m-%d') AS rejected_at`. Add `LEFT JOIN result_review_history rrh ON rrh.id = CASE WHEN r.status_id = 7 THEN (newest REJECT/REJECTED sub-select) END` and `LEFT JOIN clarisa_initiatives rci ON rci.id = rrh.initiative_id`. No new `?`.
- `mds-export.types.ts` (server): `MdsExportRow` gains the 4 fields (`string | null`).
- `mds-export.service.ts`: `collectScope` keeps `{ role, rejection fields ?? null }`; `exportRows` spreads them.
- **First step (settles P-5, P-13):** hand Santiago two queries, labelled **TEST**: `SHOW INDEX FROM result_review_history` and `EXPLAIN` of the new list SQL for one large center and phase. Record both outputs in `execution.md`. If `EXPLAIN` shows a dependent sub-query over every row, or no `result_id` index, follow the Pivot Protocol (never a silent edit).

**Tests**
- `result.repository.spec.ts`:
  - the SQL contains the CASE guard, `IN ('REJECT', 'REJECTED')`, `ORDER BY h2.created_at DESC, h2.id DESC` (or the chosen inner alias) and `LIMIT 1`;
  - it joins `rrh` on `rrh.id`, never on `rrh.result_id`;
  - it selects the 4 aliases;
  - `expectCenterResultsParams` is unchanged.
- `mds-export.service.spec.ts`: a rejected scope row's fields land on the exported row; a scope row without them yields `null`, not `undefined`, for all 4; `role` is unchanged.

**Verification**
- `cd onecgiar-pr-server && npx jest src/api/results/result.repository.spec.ts src/api/results/mds-export --silent --reporters=summary --forceExit --maxWorkers=2`
- `npx eslint "src/api/results/**/*.ts" --quiet`
- Manual on **TEST** (HITL): row count of the list GET for one center/phase before and after equals; one known rejected result shows the same comment and date as the dialog.

| Verification field | Value |
|---|---|
| Falsifier | (a) Join on `rrh.result_id = r.id` instead of the `id` sub-select → the "never on `result_id`" assertion goes red. (b) Remove `?? null` → the `toBeNull()` assertion receives `undefined` and goes red. (c) Drop the CASE guard → the guard assertion goes red |
| Red run | predicted — greenfield artifact (observed in T-1): the new assertions do not exist yet. T-1's `execution.md` entry quotes each red verbatim before the fix |
| Disqualifier | A red caused by setup, mocks or the bind-param helper is not the behavioral red. SQL-text assertions prove shape, not MySQL behavior, so the TEST row count and EXPLAIN are required, not optional. An EXPLAIN run on a tiny center proves nothing about cost: report it as inconclusive |
| Consumers | `result.repository.spec.ts` (`expectCenterResultsParams` :119-135, category/scope tests :617-772); `mds-export.service.spec.ts` (:34-165); `results.service.spec.ts` :987-1013; `results.controller.spec.ts` :357-410; client readers via the GET (P-6): `bilateral-overview.service.ts:177`, `centers-block.component.ts:301`, `bilateral-results-list.component.ts:814-815` |

**Done criteria**
- Touched specs green.
- The 3 falsifiers observed red, then green, quoted in `execution.md`.
- TEST outputs for P-5/P-13 recorded.
- No new `?`; no logging of comments.

---

## T-2 — Client: shared rejection helper + CSV columns

| Field | Value |
|---|---|
| Status | [x] |
| Size | S (~60 LOC incl. tests) |
| Depends on | T-1 (field names only; tests mock the payload) |
| Requirements | RRX-R-1 (S-1.1, S-1.2, S-1.3); RRX-S-3.3 (label) |
| Design | §8 DD-4, DD-5, DD-7; P-1, P-8, P-9 |
| Skills | `angular-developer`, `tdd` |
| Review | `checklist`: a pure helper plus an append in one writer |

**Scope**
- Design route: n/a. There is no rendered surface (export file only), so the CSV is not a UI change.
- `services/bilateral-center-result.interface.ts`: 4 optional `string | null` fields.
- **New** `services/bilateral-rejection-export.ts`: `REJECTION_EXPORT_HEADERS`, and `rejectionExportCells(fields, isRejected)` built on `scienceProgramLabel`.
- `bilateral-results-list.component.ts` `exportCsv()`: append the 3 headers and the cells, with `isRejected = Number(r.status_id) === 7`, through the existing `escape`. `BILATERAL_COLUMNS`, the picker, the template and the storage key are untouched.
- `bilateral-results-list/CLAUDE.md` → Columns: one paragraph on the export-only exception.

**Tests**
- New `bilateral-rejection-export.spec.ts`:
  - rejected → `[comment, 'SP03 - Breeding for Tomorrow', '2026-11-10']`;
  - not rejected but with fields present → `['', '', '']`;
  - null SP → the label is `''`;
  - all null → empties.
- `bilateral-results-list.component.spec.ts` `exportCsv`: capture the Blob text.
  - The header ends with the 3 titles.
  - The rejected row ends with the 3 values.
  - A status-6 row that has fields ends with `"","",""`.
  - With all but one picker column hidden, the 3 columns are still present.
  - A comment `He said "no", see\nline 2` is one cell with doubled quotes.

**Verification**
- `cd onecgiar-pr-client && npx jest src/app/pages/bilateral/services/bilateral-rejection-export.spec.ts src/app/pages/bilateral/pages/bilateral-results-list/bilateral-results-list.component.spec.ts --silent --reporters=summary --no-coverage --maxWorkers=2`
- `npx ng lint --quiet`
- `npx ng build` (compile gate)

| Verification field | Value |
|---|---|
| Falsifier | (a) Gate on non-null fields only (ignore `isRejected`) → the status-6 case goes red. (b) Append the columns only when they are visible → the hidden-columns case goes red. (c) Bypass `escape` → the quote/newline case goes red. (d) Compile gate: type `rejected_at` as `number | null` in the production `BilateralCenterResult` interface → `ng build` red (`TS2345` at the `rejectionExportCells` call). *Amended 2026-12-16 at execute: `ng build` excludes specs (`tsconfig.app.json`), so a spec-fixture mutation can never turn it red* |
| Red run | predicted — greenfield artifact (observed in T-2): the helper and the new CSV assertions do not exist yet. The `execution.md` entry quotes the red verbatim |
| Disqualifier | A red from a missing import or a Blob/URL mock (`URL.createObjectURL` undefined in jsdom) is not the behavioral red. If the Blob text cannot be read, the test proves nothing, so fix the harness first |
| Consumers | `bilateral-results-list.component.spec.ts` (`exportCsv` :496-510, :2181; `BILATERAL_COLUMNS` pins :190-233, unchanged); `bilateral-results-list.mds-export.spec.ts` (shares the component); `BilateralCenterResult` importers: `bilateral-result-filter.ts`, `bilateral-overview.aggregate.ts` (additive optional fields) |

**Done criteria**
- Specs green, lint clean, `ng build` green.
- Falsifiers (a) to (d) observed red, then green, in `execution.md`.
- `CLAUDE.md` updated.

---

## T-3 — Client: MDS workbook rejection columns

| Field | Value |
|---|---|
| Status | [ ] |
| Size | S (~40 LOC incl. tests) |
| Depends on | T-2 (helper) |
| Requirements | RRX-R-2 (S-2.1, S-2.2) |
| Design | §8 DD-6, DD-7; P-10, P-11, P-15 |
| Skills | `angular-developer`, `tdd` |
| Review | `checklist`: catalog entries, `cellValue` cases and the spec header fixture |

**Scope**
- Design route: n/a (an Excel file, no rendered surface).
- Client `mds-export/mds-export.types.ts`: `MdsExportRow` gains the 4 optional fields (no `status_id`).
- `mds-field-catalog.ts`: after `status`, add `f(S, 'rejection_comment', 'Rejection justification')`, `f(S, 'rejected_by', 'Rejected by')` and `f(S, 'rejected_at', 'Rejected on')`; add the 3 keys to `MDS_IDENTITY_KEYS`.
- `mds-workbook.ts` `cellValue`: the 3 cases use `rejectionExportCells(row, isRejectedStatusName(row.status))`; `isRejectedStatusName` is a trim plus a case-insensitive comparison with `rejected`. The comment is cut to a local `EXCEL_CELL_LIMIT = 32767`. An empty string becomes `null`, so the cell stays empty.

**Tests**
- `mds-workbook.spec.ts`:
  - `EXPECTED_HEADERS.Summary` gains the 3 headers after `Status`;
  - a `status: 'Rejected'` row with fields fills the 3 cells;
  - a `status: 'Approved'` row with fields leaves them empty;
  - a 40,000-character comment gives a cell of length 32,767;
  - type sheets are unchanged.

**Verification**
- `cd onecgiar-pr-client && npx jest src/app/pages/bilateral/pages/bilateral-results-list/mds-export src/app/pages/bilateral/pages/bilateral-results-list/bilateral-results-list.mds-export.spec.ts --silent --reporters=summary --no-coverage --maxWorkers=2`
- `npx ng build`
- HITL on **TEST**: export MDS for a center with a rejected result; the Summary row shows the same three values as the CSV.

| Verification field | Value |
|---|---|
| Falsifier | (a) Put the keys in values (not `MDS_IDENTITY_KEYS`) → the cells read `row.values[key]` = undefined, and the filled-cells case goes red. (b) Drop the status-name gate → the `Approved` case goes red. (c) Drop the slice → the length assertion receives 40,000 and goes red |
| Red run | Baseline (observed at specify, `mds-workbook.spec.ts:127-130`): the header test pins the current Summary list, so adding the catalog entries before updating `EXPECTED_HEADERS` turns it red. The quoted message is recorded in T-3's `execution.md` entry. The new cell assertions: predicted — greenfield artifact (observed in T-3) |
| Disqualifier | A red from the lazy `import('exceljs')` failing in Jest is not the behavioral red. The truncation test must read the actual cell value, not the input string |
| Consumers | `mds-workbook.spec.ts` (`EXPECTED_HEADERS` :54-130); `bilateral-results-list.mds-export.spec.ts` (`buildMdsWorkbook` call path); server `MDS_VALUE_KEYS` pin `mds-export.repository.spec.ts:195` (unchanged, by DD-6) |

**Done criteria**
- Specs green, `ng build` green.
- Falsifiers (a) to (c) observed red, then green.
- TEST HITL export matches the CSV.

---

## PR strategy

One change set, about 170 LOC across server and client, which is coherent and below the ~400 split threshold. **No PR into `staging`**: the owner's rule is that PRs go only `staging → master`. The branch is merged into `staging` on the owner's OK, and the change ships in the next `staging → master` release PR. That release PR's description states: **"Not an `/api/bilateral/*` change. Both routes are `/api/results/*`, no W3/Bilateral form or payload contract changes, Fetcher untouched (AGENTS.md §6)."**

`skip-eligible` tasks: **none**.
