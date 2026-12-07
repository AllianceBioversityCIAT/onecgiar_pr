# Tasks: Full-metadata export from the Science Program results page

> **Answer first:** Three tasks. T-1 (server `resultIds`) and T-2 (catalog extraction) are independent. T-3 (SP menu + export) needs both. About 330 LOC with tests, in one PR. Starts after sibling 1 (`lead-center`) is done, because T-2 moves the constants that sibling 1 edits.

## 1. Scope of this task list

- **Module / feature:** results (reporting filters) + result-framework-reporting (`programme-results`)
- **Linked spec:** `requirements.md` + `design.md` (this folder); family `../family.md`
- **Owner / driver:** Santiago Sanchez
- **Status:** done — PFE-T-1..T-4 `[x]` PASS 2026-12-03 (PFE-T-4 added at validate for F-1; budget overrun accepted)
- **Baseline commit:** `cdd77d9e5`

## 2. Pre-flight checklist

- [ ] Sibling 1 `lead-center` is `done` (family order). T-2 must start from the constants that have `lead_center`
- [ ] Never open a PR into `staging` (staging → master only)
- [ ] PR text states that `/api/bilateral/*` is unchanged (PFE-N-1)

## 3. Task list

### PFE-T-1: Server `resultIds` filter

- **Type:** server
- **Description:** add optional `resultIds` to `BasicReportFiltersDto` (Swagger docs) and to `BasicReportFiltersNormalized`. Validate it in `_normalizeBasicReportFilters`: every entry a positive integer, at most 5,000 entries, otherwise `BadRequestException`. Run the same check in `enqueueExport` before queueing. Make sure the RMQ job payload carries `resultIds`. In `getResultDataForBasicReport`, add `r.id IN (?, …)` with bound params when the list is non-empty.
- **Implements:** PFE-R-4 (S-4.1 incl. AND IT MUST active rules; S-4.2 incl. BUT empty = today), PFE-N-2
- **Design refs:** §5, PFE-DD-1, P-3, P-4, P-6, P-9, P-13
- **Files:** `onecgiar-pr-server/src/api/results/dto/basic-report-filters.dto.ts`, `dto/reporting-metadata-export-job.payload.ts` (verify only), `results.service.ts`, `result.repository.ts`, `services/reporting-full-metadata-export.service.ts` + specs (`result.spec.ts` or `results.service.spec`, `reporting-full-metadata-export.service.spec.ts`)
- **Scope:** `Backend route: reporting filter contract on the existing results module — nestjs-expert, api-design-principles; test-first: yes`
- **Depends on:** — · **Blocks:** PFE-T-3
- **Estimate:** S
- **Review:** `full`. It changes a public filter contract and an SQL where clause with user input
- **Skills:** `nestjs-expert`, `api-design-principles`, `tdd`
- **Verification:**
  1. Jest, normalizer: `[1, 2]` passes through; `['x']`, `[1.5]`, `[0]`, `[-3]` → `BadRequestException`; 5,001 ids → `BadRequestException`; `[]` and absent → `resultIds` undefined.
  2. Jest, repository: with `resultIds = [7, 9]`, the SQL holds `r.id IN (?, ?)` and the params include `7, 9`. The SQL text must NOT contain the literals `7` or `9` in that clause. With no `resultIds`, the SQL equals today's (snapshot of the where clause).
  3. Jest, enqueue: invalid `resultIds` → throws before `publish`/`setImmediate`. A valid one reaches `getResultDataForBasicReport` with the ids.
  4. DB check (dev, manual): `POST get/reporting/list` with `resultIds` of 3 known ids (one inactive) → 2 rows.
  5. `npx tsc --noEmit -p tsconfig.json`; `npx jest --silent --reporters=summary --forceExit`; `npx eslint "{src,apps,libs,test}/**/*.ts" --quiet`.
- **Falsifier:** interpolate the ids (`` `r.id IN (${ids.join(',')})` ``) → case 2 goes red on the no-literal assertion. Drop the enqueue check → case 3 goes red (publish called). Allow `0` → case 1 goes red.
- **Red run:** baseline observed 2026-12-03: `grep -c resultIds basic-report-filters.dto.ts results.service.ts` → `0`, `0`; repository where-builder (`:940-1035`) → `0`. Cases 1–3 must be observed red on their assertion before the fix and quoted in `execution.md`.
- **Disqualifier:** a repository test that reads the SQL from a mock built inside the test, rather than from the real method, proves nothing. Same for a 400 test that never reaches the normalizer (e.g. it mocks it).
- **Consumers:** `results.controller.ts` (list + enqueue bodies), `reporting-metadata-export-job.payload.ts` (queue payload), `results-list-filters.component.ts:872-886` and `ipsr-list-filters.component.ts:197` (senders, which never send `resultIds`, so they are unchanged). Tests: `result.spec.ts:1728-1739,4524+`, `results.controller.spec.ts`, `reporting-full-metadata-export.service.spec.ts`.
- **Definition of done:** cases 1–3 green with observed reds quoted; the dev DB check gives 2 rows; tsc, Jest and lint green.

### PFE-T-2: Extract the P25 export column catalog

- **Type:** client (refactor)
- **Description:** move `P25_REQUIRED_EXPORT_COLUMNS`, `P25_SECTION_7_PREFIX_BY_RESULT_TYPE_ID`, `P25_SECTION_7_EXPORT_COLUMNS`, `P25_OPTIONAL_EXPORT_SECTIONS` and `P25_COLUMN_LABEL_OVERRIDES` into a new pure file `onecgiar-pr-client/src/app/pages/results/pages/results-outlet/pages/results-list/export/p25-export-columns.ts`. Add `defaultP25ExportColumns(resultTypeIds?: number[])`, which returns the column list the drawer sends when every optional column is checked. Make the component's `expandP25SelectedColumnsForExport` delegate to the shared expansion. Behavior identical.
- **Implements:** PFE-R-2 (supplies the full column set; design P-1)
- **Design refs:** §6.1, PFE-DD-2, P-1, P-2, P-10, P-12
- **Files:** new `export/p25-export-columns.ts` + `export/p25-export-columns.spec.ts`; `results-list-filters.component.ts`
- **Scope:** `Design route: none — no UI change; platform: web`
- **Depends on:** sibling `lead-center` done · **Blocks:** PFE-T-3
- **Estimate:** S
- **Review:** `checklist` (pure move, plus one function under a golden test)
- **Skills:** `angular-developer`, `tdd`
- **Verification:**
  1. **Golden (step 1, before moving anything):** in the current component spec, capture what `confirmP25ColumnsAndExport()` sends with every optional column checked, for no type filter and for type filter `[6]` (KP). Save both arrays as fixtures.
  2. After the move: `defaultP25ExportColumns()` and `defaultP25ExportColumns([6])` equal the fixtures, order included. The component's drawer still sends the same arrays (re-run step 1's test unchanged).
  3. `grep -c "const P25_" results-list-filters.component.ts` → `0` after the move. The template's `p25OptionalSections`/`p25RequiredColumns` still render (existing spec green).
  4. `npx jest --silent --reporters=summary --no-coverage`; `npx ng build`; `npx ng lint --quiet`.
- **Falsifier:** drop `lead_center` from the moved optional list, or reorder the `s7` list → the golden test goes red. A golden fixture built from the new module instead of the pre-move component would be inert, so case 1 MUST run before the move.
- **Red run:** `predicted — greenfield artifact (observed in PFE-T-2)`. The file `export/p25-export-columns.ts` does not exist at specify time (`ls` → "No such file or directory", run 2026-12-03). The golden test must be observed red against a stub `defaultP25ExportColumns` that returns `[]` (expected ≈ 100 columns, received 0), and that red quoted in `execution.md`.
- **Disqualifier:** if the golden arrays were captured after any edit to the constants, they are not a baseline. Re-capture from `cdd77d9e5` plus sibling 1's merge.
- **Consumers:** `results-list-filters.component.ts` (11 hits), `results-list-filters.component.html` (2 hits), per design P-10 (grep run 2026-12-03). No spec references the constants.
- **Definition of done:** golden equality green for both fixtures, with the observed red quoted; the build, the client Jest and lint green; no `const P25_` left in the component.

### PFE-T-3: SP Export menu and Full metadata (Excel)

- **Type:** client
- **Description:** on `programme-results`, replace the **Export CSV** button with an **Export ▾** menu copied from the bilateral list (design P-7). It has two items:
  - **List (CSV)** calls the unchanged `exportCsv()`.
  - **Full metadata (Excel)** calls the new `exportFullMetadata()`. It sends `resultIds` (unique non-null ids of `filteredRows()`), plus `selectedColumns = defaultP25ExportColumns(unique resultTypeIds)` when every row is P25 (year 2025–2030), to `POST_reportingFullMetadataExportJob`.

  Add the guard `fullExportDisabledReason`, the `fullExportBusy` state and the toasts (success, partial note, error) through the page's `PrToastService`.
- **Implements:**
  - PFE-R-1: S-1.1 (BUT no server call); S-1.2 (AND IT MUST role/expanded state).
  - PFE-R-2: S-2.1 (BUT hidden rows); S-2.2; S-2.3 (AND IT MUST no double queue); S-2.4.
  - PFE-R-3: S-3.1 (BUT CSV enabled); S-3.2.
  - PFE-N-3.
- **Design refs:** §6.2, §6.3, PFE-DD-1, DD-3, DD-4, DD-5, P-5, P-7, P-8, P-8b, P-11
- **Files:** `programme-results.component.ts`, `.html`, `.spec.ts`
- **Scope:** `Design route: reuse — bilateral Export menu (P-7), existing tokens, no new direction; platform: web`
- **Depends on:** PFE-T-1, PFE-T-2 · **Blocks:** —
- **Estimate:** M
- **Review:** `full` (UI, async, a11y)
- **Skills:** `angular-developer`, `impeccable-bridge`, `tailwind-design-system`
- **Verification:**
  1. **First step (settles P-8b):** confirm the key name `RESULT_FULL_METADATA_P25_PHASE_YEARS` in the deploy config (`serverless.yaml` / env templates) without printing values, and ask the owner whether any environment overrides it. Record the answer.
  2. **Jest, request body:** with rows filtered by AoW + replication (fixture of 5 rows, 3 visible, including 1 W3 row), the body's `resultIds` equals exactly those 3 ids.
  3. **Jest, guard:** rows with years 2025 and 2024 make the Excel item disabled with the mixed reason, while the CSV item is enabled. Empty rows give "No results to export". When loading, the item is disabled.
  4. **Jest, double click:** two clicks before the observable resolves (deferred subject, not `of()`) → one API call.
  5. **Jest, errors and partial:** error → error toast and busy cleared. `isPartial` → the success toast mentions the loaded count.
  6. **Jest, columns:** all-P25 rows → `selectedColumns` equals `defaultP25ExportColumns(types)`. All-2024 rows → no `selectedColumns`.
  7. **Jest, menu:** the trigger has `aria-haspopup="menu"` and `aria-expanded`. ArrowDown opens, Escape closes and returns focus to the trigger.
  8. **Existing CSV specs** (`spec.ts:1453-1467,2128,2212`) green, unchanged. Update the text assertion at `spec.ts:422` to the new labels. **New:** clicking **List (CSV)** in the menu calls `exportCsv()`, and the `POST_reportingFullMetadataExportJob` spy is not called (S-1.1 BUT clause).
  9. `npx jest --silent --reporters=summary --no-coverage`; `npx ng build`; `npx ng lint --quiet`.
  10. **Manual (dev):** one export from an SP page, then compare the Excel row count with the page's row count, and check that the Lead Center column is present. Also a keyboard pass of the menu, and a visual check of the menu in the toolbar at 1280 px and 1024 px (human check at `/akili-validate`).
- **Falsifier:**
  - Send ids from `data.rows()` instead of `filteredRows()` → case 2 goes red (5 ids instead of 3).
  - Drop the busy check → case 4 goes red (2 calls). This only works with a deferred observable; with `of()` both clicks resolve synchronously and the test stays green, so the case must use a `Subject`.
  - Treat 2024 as P25 → case 6 goes red.
- **Red run:** baseline observed 2026-12-03: `grep -c "Full metadata" programme-results.component.html` → `0`. Cases 2–7 must be observed red on their assertion before the change and quoted in `execution.md`.
- **Disqualifier:** a fixture where every row is visible makes case 2 unable to tell `rows()` from `filteredRows()`, so it is no evidence. Likewise, a guard test whose rows are all one year proves nothing about mixing.
- **Consumers:** `programme-results.component.spec.ts:422` (label text; update), `:1453-1467,2128,2212` (call `exportCsv()` directly; unchanged). `grep -rn "Export CSV" onecgiar-pr-client/cypress` → 0 hits (run 2026-12-03).
- **Definition of done:** cases 2–8 green with observed reds quoted; build, Jest and lint green; P-8b answer recorded; manual checks carried to `/akili-validate`. The Design route evidence: the menu matches the bilateral menu's markup, roles and tokens (side-by-side diff in `execution.md`).

### PFE-T-4: P25 export keeps only the requested result versions (validation F-1)

- **Type:** server (fix)
- **Origin:** `/akili-validate` 2026-12-03, finding F-1. The user approved adding this task on 2026-12-03.
- **Description:** in `_fillRowsForP25` (`reporting-full-metadata-export.service.ts`), drop every view row whose `results_id` is not among the basic rows' `results_id`s, before rows are bucketed by type. `getP25ExcelRowsByResultCodes` selects the view by `result_code`, and on the dev DB 138 codes have both a Reporting 2025 and a Reporting 2026 row (for example 347 → 11009 / 11811). So the Excel today can hold the other phase's version of a requested result.
- **Implements:** PFE-R-2, S-2.1 AND ("the emailed Excel has exactly those results") and BUT ("must NOT include program results hidden by any filter").
- **Design refs:** PFE-DD-1 (screen = file); sibling `lead-center` design G-2 (the same over-inclusion in the Results Center P25 export is fixed by this task too).
- **Files:** `onecgiar-pr-server/src/api/results/services/reporting-full-metadata-export.service.ts` + `.spec.ts`
- **Scope:** `Backend route: export service on the existing results module — nestjs-testing; test-first: yes`
- **Depends on:** PFE-T-1 · **Blocks:** —
- **Estimate:** S (~10 LOC code + one test case + one test update)
- **Review:** `full`. It changes delivered behaviour of the Results Center P25 export (override d).
- **Skills:** `nestjs-testing`, `tdd`
- **Verification:**
  1. New Jest case: the basic rows hold `results_id` 2 only, and the view returns two rows with the same `result_code` (ids 1 and 2). The worksheet holds exactly the row for id 2, and the id-1 row is absent.
  2. **Consumer update (sibling `lead-center` REL-T-2 case 2):** today it asserts that a view row whose `results_id` has no basic row is written with `lead_center = ''`. After this fix that row is not written at all. Update the case to assert absence. It still proves REL-S-2.1 BUT ("must NOT take the value from another version"), because the other version is never exported. Record the change in `execution.md`.
  3. The legacy path is unchanged: existing legacy tests stay green.
  4. Dev DB check: take code 347. With the basic rows restricted to `resultIds = [11811]` (the 2026 version), run the real `_fillRowsForP25` path, or the view query plus the new filter, against the `.env` DB. The kept view rows are exactly 1 (results_id 11811). Without the filter there are 2.
  5. `npx tsc --noEmit -p tsconfig.json`; `npx jest --silent --reporters=summary --forceExit --maxWorkers=3`; eslint on the changed files.
- **Falsifier:** remove the filter. Case 1 goes red (2 rows written instead of 1).
- **Red run:** case 1 must be observed red on its assertion before the fix and quoted in `execution.md`.
- **Disqualifier:** a fixture where the two view rows have different `result_code`s cannot show the bug, so it is no evidence.
- **Consumers:** `reporting-full-metadata-export.service.spec.ts` (REL-T-2 cases 1–4 from the sibling; case 2 changes as above; the P25 test at `:350-393`). Client: none (the request is unchanged).
- **Definition of done:** case 1 green with its observed red quoted; the sibling case 2 updated and green; the dev DB check gives 1 row against 2; tsc, Jest and lint green.

## 4. Dependency graph

```
(sibling lead-center) ──> PFE-T-2 ──┐
PFE-T-1 ────────────────────────────┴──> PFE-T-3
```
T-1 and T-2 can run in parallel.

## 5. Test plan (scenario → task)

| Scenario / clause | Task / case |
|---|---|
| S-1.1 (+ BUT no server call) | T-3 case 8 + a spy that `POST_…` is not called on the CSV item |
| S-1.2 (+ AND IT MUST role/expanded) | T-3 case 7 |
| S-2.1 (+ BUT hidden rows) | T-3 case 2; T-1 cases 2, 4 |
| S-2.2 (W3 included) | T-3 case 2 (fixture has a W3 row) |
| S-2.3 (+ AND IT MUST no double queue) | T-3 case 4 |
| S-2.4 | T-3 case 5 |
| S-3.1 (+ BUT CSV enabled) | T-3 case 3 |
| S-3.2 | T-3 case 5 |
| S-4.1 (+ AND IT MUST active rules) | T-1 cases 2, 4 |
| S-4.2 (+ BUT empty = today) | T-1 cases 1, 3 |
| Full column set | T-2 cases 1–2; T-3 case 6 |

## 6. Rollout & verification
One PR with server and client. No migration and no flag. On dev: export from one SP page for P25, and from one for 2024 if the program has 2024 results.

## 7. Cleanup & follow-ups
Design G-1, G-2. Sibling 3 (`field-coverage`) next.

## 8. Roll-back plan
Revert. `resultIds` is optional and unused by other callers; the catalog move is behavior-neutral.
