# Tasks — Contribution requests export (ITSM-2153, child 1)

## 1. Scope

| Field | Value |
|---|---|
| Feature | Export to Excel on the Portfolio Overview "Contribution requests by Program/Accelerator" block |
| Linked spec | `./requirements.md` (CRX-R-1..R-4, NFR-1..5) · `./design.md` (CRX-DD-1..DD-8, Premise Ledger P-1..P-10) · `./judgment.md` (APPROVED) |
| Baseline | `docs/prd.md`, `docs/ux-ui/design.md`, `docs/trd/trd.md`, `onecgiar-pr-client/CLAUDE.md`, `portfolio-overview/CLAUDE.md` |
| Status | in-progress (T-1 done; tripwire raised, T-2 next) |
| Budget (tripwire) | 2 tasks · ~300 LOC incl. tests · 3 review rounds. Stop and escalate above 4 tasks, ~700 LOC (raised from ~400 by the owner on 2026-12-10, see design §12) or 5 rounds |
| Bilateral contract | Unchanged (`/api/bilateral/*` not touched): say so in the PR |

## 2. Pre-flight

- [x] `requirements.md` and `design.md` approved at the gates (owner, 2026-12-10); Judgment Day APPROVED.
- [x] No migration, no server, no CLARISA dependency.
- [x] No conflicting in-flight spec on the same files. Sibling child 2 touches `projects-block/` only (`family.md`).
- [ ] Open: P-9 (speed on ~1,070 pending rows) is settled at the HITL pause after CRX-T-2.

## 3. Task list

### [x] CRX-T-1 — Pure sheet builders + `exportExcelSheets` service method

- **Type:** client
- **Description:** Add `contribution-requests.export.ts` with three pure functions and no Angular:
  - `toProgramSheet` builds sheet 1 rows from the block's `rows()` shape.
  - `toPendingSheet` builds sheet 2 rows from the filtered pending list, plus `versionId`, origin and `loadedAt`. It reuses `resultUrl`, `formatRequestedDate` and `daysWaiting`.
  - `contributionsExportFileName` builds the file name.

  Add `ExportTablesService.exportExcelSheets(sheets, fileName)`:
  - per-sheet columns and per-sheet hyperlink columns;
  - values kept as given;
  - its own copy of the sheet-name sanitiser;
  - `formatWorksheet` styling;
  - exact file name;
  - on failure, the alert, then resolve, with no `console.error`.

  Existing service methods stay byte-for-byte unchanged.
- **Implements:** CRX-R-2 (S-2.1 incl. BUT no totals row and AND numbers, S-2.2 incl. BUT no "Not provided"), CRX-R-3 (S-3.1 incl. AND hyperlink and AND days/UTC, S-3.2 incl. BUT, S-3.3), CRX-R-4 file name (S-4.1, S-4.2 name part, S-4.4 sheet content), CRX-NFR-2, CRX-NFR-4. Design §5, §9, CRX-DD-1..DD-5, DD-8.
- **Files (expected):**
  - `.../portfolio-overview/components/contribution-requests-block/contribution-requests.export.ts` + `.spec.ts` (NEW)
  - `onecgiar-pr-client/src/app/shared/services/export-tables.service.ts` (one method added)
  - `onecgiar-pr-client/src/app/shared/services/export-tables.service.spec.ts` (mocked-exceljs cases for the new method)
  - `onecgiar-pr-client/src/app/shared/services/export-tables.service.sheets.spec.ts` (NEW, real exceljs, no module mock; capture the buffer from a mocked `file-saver` and read it back)
- **Depends on:** —
- **Blocks:** CRX-T-2
- **Estimate:** M
- **Review:** full. It adds a method to a shared service that 4 files pin (P-4).
- **Design route:** n/a (no UI in this task)
- **Verification:**
  - **Falsifier** (each is a mutation plus the fixture row where correct and mutated output diverge):
    1. Builder writes counts with `String(n)`. The fixture P/A `SP03` with received `{pending: 0, …}` makes a `typeof cell === 'number'` assertion go red.
    2. Builder reads `shortName ?? code` only when it differs from the code. The fixture row `{code: 'A3', shortName: 'A3'}` must still write `'A3'` in the name cell.
    3. Builder appends a totals row. The fixture with 3 P/As makes the row-count assertion (3) go red.
    4. Pending builder sorts on its own instead of keeping the input order. The fixture input `[newer, older]` must come out as given, because the caller already sorted it.
    5. A null `requesterCode` and a null `requestedDate` must yield `'None'` and `'No date'`, with an empty days cell. Writing `null` or `'Not provided'` goes red.
    6. File name for `phaseYear 2026`, local date 2026-12-10:
       - no filter: `PRMS_contribution_requests_2026_2026-12-10.xlsx`;
       - filter active: `…_filtered.xlsx`.
       Swapping the flag goes red.
    7. Real-workbook spec:
       - the written workbook has sheets named exactly `By Program-Accelerator` and `Pending requests`, in that order;
       - a call with sheet name `A/B` produces a sheet `AB` instead of the alert;
       - removing the sanitiser makes exceljs throw at `worksheet.js:156`, so the alert fires and the read-back finds no file. Red.
    8. A failure path (stub `writeBuffer` to reject) shows the alert and resolves. A `console.error` spy must report 0 calls.
  - **Red run:** predicted — greenfield artifact (observed in CRX-T-1). Before writing each builder and the new method, run the new specs against stub exports that return `[]` / do nothing. Quote the first failing assertion of falsifiers 1, 3, 6 and 7 verbatim in `execution.md`. First step of the task: run falsifier 7's sanitiser-removed variant to observe the exceljs throw (settles P-10 in practice).
  - **Disqualifier:**
    - If the real-exceljs spec cannot run under Jest (e.g. ESM or `Blob` gaps in jsdom), do not fake it with the mock. Report it and route that check to the HITL manual open of the file. That gap is already a human check in requirements §8.
    - If an existing service spec turns red, the "untouched" claim is false. Stop: Pivot, do not patch.
  - **Consumers:**
    - `exportExcelMultipleSheets` / `formatWorksheet` are pinned by `results-list-filters.component.spec.ts` (4 refs) and `export-tables.service.spec.ts` (24 refs) (P-4). Run both; they must stay green, unchanged.
    - `resultUrl`, `formatRequestedDate` and `daysWaiting` are reused read-only, with no change.
- **Commands:**
  - `cd onecgiar-pr-client && npx jest --silent --reporters=summary --no-coverage --maxWorkers=2 --testPathPattern="contribution-requests.export|export-tables.service|results-list-filters.component"`
  - `npx ng lint --quiet`
- **Definition of done:**
  - [ ] The 8 falsifiers are encoded as assertions and observed red against stubs, then green. Reds are quoted in `execution.md`.
  - [ ] `export-tables.service.spec.ts` and `results-list-filters.component.spec.ts` green and unmodified.
  - [ ] `git diff` on `export-tables.service.ts` shows only added lines (no edited or removed line in existing methods).
  - [ ] No `console.*` in the new code; lint clean.
  - Skills: `angular-developer`, `tdd`.

### [ ] CRX-T-2 — Export button in the block, copy and docs

- **Type:** client
- **Description:** Wire the export into `PortfolioContributionRequestsBlockComponent`:
  - **Button:** outline `Export to Excel`, last child of the title row with `ml-auto`, rendered only when `status() === 'ready' && !isEmpty()`. It carries `[disabled]` + `[attr.disabled]`, `aria-busy` and the focus ring, testid `contributions-export`.
  - **State and handler:** an `exporting` signal, and a handler with an early return when the block is not exportable or `exporting()` is true. The handler resolves `ExportTablesService` lazily from the block `Injector`, builds both sheets from `rows()` and the same filtered pending list the "All pending" list uses, calls `exportExcelSheets` with the CRX-DD-5 file name, and resets `exporting` in `finally`.
  - **Copy:** add the copy keys under `contributions` (labels, sheet names, every column header).
  - **Docs, same commit:** update the "no export" or "read-only" statements in the component header comment (`.ts:34`), the template header comment (`.html:1-5`) and `portfolio-overview/CLAUDE.md:91`, and re-stamp that guide's `Verified:` line.
- **Implements:** CRX-R-1 (S-1.1 incl. BUT not brand and AND focus/keyboard, S-1.2 incl. BUT no file, S-1.3 incl. AND reset on failure and BUT no second file), CRX-R-4 (S-4.2 incl. BUT no refetch, S-4.3, S-4.4 incl. BUT not hidden), CRX-NFR-1, CRX-NFR-5. Design §8, CRX-DD-6, CRX-DD-7, §10.1.
- **Files (expected):**
  - `.../contribution-requests-block/contribution-requests-block.component.ts` / `.html` / `.spec.ts`
  - `onecgiar-pr-client/src/app/internationalization/portfolio-overview.copy.ts`
  - `.../portfolio-overview/CLAUDE.md`
- **Depends on:** CRX-T-1
- **Blocks:** —
- **Estimate:** S–M
- **Review:** checklist. It is scoped to one block. The shared surface (the service) was audited in T-1, and the page specs are run here as consumers.
- **Design route:** `lead: impeccable-bridge (existing surface, reuse the Results detail export control) · stack: angular-developer, spartan, tailwind-design-system · platform: web`. Evidence: a screenshot of the block header at 1280 px and 390 px, with the button visible and the phase chip beside the title, attached at the HITL pause.
- **Verification:**
  - **Falsifier:**
    1. Render the button without the `status/isEmpty` condition. The spec cases `loading`, `error` and `empty` must find no `[data-testid=contributions-export]`; the mutated template goes red.
    2. Remove the early return. Two `exportToExcel()` calls while the first service promise is pending (deferred, never synchronous) must give `exportExcelSheets` 1 call; the mutation makes it 2.
    3. Remove `finally`. A rejected service promise must still leave the label `Export to Excel` and the button enabled.
    4. Build sheet 1 from the unfiltered `byProgram`. With `programs = {SP01}` and a fixture of 3 P/As, sheet 1 must have 1 row; the mutation gives 3. Also the HTTP mock must record 1 call only (no refetch).
    5. Use `{SP99}`, which matches no P/A, with requests that exist. The button must still be present and the export called, with sheet 1 empty.
    6. Eager field injection of `ExportTablesService`. `portfolio-overview.component.spec.ts` setups without an export stub (P-8) are expected to go red. Observe this once as the justification of CRX-DD-7, then keep the lazy form.
  - **Red run:** predicted — greenfield artifact (observed in CRX-T-2). The `contributions-export` test id does not exist yet. Write falsifiers 1, 2 and 4 as specs first, run them, and quote the failing assertion lines in `execution.md`.
  - **Disqualifier:**
    - Falsifier 2 must use a deferred promise. A green under an immediately resolved stub does not prove the guard and does not count.
    - If `npm run build` fails on the template, the Jest green is not evidence (Jest does not type-check templates).
  - **Consumers:**
    - `portfolio-overview.component.spec.ts` mounts the real block by selector (P-7).
    - `portfolio-selection-breakdown.integration.spec.ts` mounts the real page (P-7).
    - The block's own spec.
    - All three run and stay green without adding export-service stubs.
    - No Cypress file references the block (P-7).
- **Commands:**
  - `cd onecgiar-pr-client && npx jest --silent --reporters=summary --no-coverage --maxWorkers=2 --testPathPattern="contribution-requests-block|portfolio-overview.component|portfolio-selection-breakdown.integration"`
  - `npx ng lint --quiet`
  - `npm run build`
- **Definition of done:**
  - [ ] Falsifiers 1–5 asserted, with red observed and quoted. Falsifier 6 observed once and recorded.
  - [ ] The three consumer specs are green, and no new provider was added to them.
  - [ ] `npm run build` is green.
  - [ ] All new strings are in `portfolio-overview.copy.ts`, with no English literal in the template.
  - [ ] The three "no export" statements are updated, and the folder `CLAUDE.md` `Verified:` line is re-stamped in the same commit.
  - [ ] **HITL pause (owner Santiago):**
    - open a real export from a PROD-size phase: 2 sheets, link opens the result, numbers match the screen;
    - time it (P-9, ≈2 s target);
    - screenshot the header at 1280 and 390 px;
    - press Export with the keyboard.
  - Skills: `angular-developer`, `spartan`, `tailwind-design-system`, `impeccable-bridge`.

## 4. Dependency graph

```
CRX-T-1 (builders + service method)
   └── CRX-T-2 (block UI + copy + docs)   ── HITL pause (P-9, real file, screenshots)
```
Serial. No parallel branch.

## 5. Coverage map (scenario and clause level)

| Clause | Owner | Gate |
|---|---|---|
| S-1.1 visible + enabled · BUT not brand · AND focus/keyboard | T-2 | Falsifier 1 (presence in ready state), class assert `variant=outline`, HITL keyboard check |
| S-1.2 no button loading/error/empty · BUT no file | T-2 | Falsifier 1 |
| S-1.3 Exporting… disabled aria-busy · AND reset on failure · BUT no second file | T-2 | Falsifiers 2, 3 |
| S-2.1 N rows, order, named sheet · AND numbers · BUT no totals row | T-1 | Falsifiers 1, 2, 3, 7 |
| S-2.2 zero row present · BUT no "Not provided" | T-1 | Falsifier 1 (SP03 fixture), 5 |
| S-3.1 N rows, named sheet · AND hyperlink · AND days/UTC | T-1 | Falsifier 4, 7, plus a link-cell assertion (hyperlink = `resultUrl(...)` output) |
| S-3.2 None / No date / empty days · BUT no "Not provided"/null | T-1 | Falsifier 5 |
| S-3.3 header-only sheet 2 | T-1 | Builder case with `[]` → 0 rows; real-workbook sheet exists |
| S-4.1 file name | T-1 | Falsifier 6 |
| S-4.2 filtered rows + `_filtered` · BUT no refetch | T-1 (name), T-2 (rows, no refetch) | T-1 falsifier 6; T-2 falsifier 4 |
| S-4.3 ignored filters do not change the file | T-2 | Spec: same export args with `notAffected = ['funding']` vs `[]` |
| S-4.4 zero table rows still exportable · BUT not hidden | T-1 (empty sheet), T-2 (button) | T-2 falsifier 5 |
| NFR-1 copy | T-2 | DoD grep: no English literal in the template diff |
| NFR-2 no logging | T-1 | Falsifier 8 |
| NFR-3 speed | T-2 HITL | Manual timing (P-9) |
| NFR-4 other callers unchanged | T-1 | Consumers run unmodified; diff shows only additions |
| NFR-5 coverage | T-1, T-2 | CI coverage gate |

## 6. Rollout & verification

- [ ] Commit format `<emoji> <type>(<scope>) [ITSM-2153]: …`. No apostrophes, `$` or quotes in the subject (Jenkins).
- [ ] PR description says `/api/bilateral/*` is unchanged (AGENTS.md §6). The PR follows the staging → master release flow.
- [ ] CI green (lint, Jest, build, SonarCloud).
- [ ] Manual check on TEST: export, open in Excel, compare with the screen.
- [ ] Reply on ITSM-2153 after the PROD deploy (item P1), signed per the reply convention.

## 7. Roll-back

1. Revert the CRX commits. The client is the only change, with no data or migration.
2. The block returns to read-only; the new service method has no other callers.
