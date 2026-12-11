# Execution — Contribution requests export (ITSM-2153, child 1)

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export` |
| Branch | `feature/itsm-2153-contribution-requests-export` (from `origin/staging` eb3cec332, 2026-12-10) |
| Approval Mode | gated |
| Leader | Claude Code, `opus` (T1) |
| Implementer | `akili-implementer` wrapper (T2) |
| Reviewer | `akili-reviewer` wrapper (T3, model differs from the Implementer) |
| Started | 2026-12-10 |
| Persona drift check | not run: `akili doctor --agents` fails because `node` is not on the CLI shim's PATH. Wrappers present in `.claude/agents/` |
| Environment note | Node lives at `C:/Program Files/nodejs`, not on the bash PATH; every brief prefixes `export PATH="/c/Program Files/nodejs:$PATH"` |
| Budget (tripwire) | 2 tasks · ~300 LOC · 3 review rounds (stop above 4 / ~400 / 5) |

## 2. Task Execution History

### CRX-T-1 — Pure sheet builders + `exportExcelSheets` service method

| Field | Value |
|---|---|
| Final status | **PASS** (attempt 1) |
| Date | 2026-12-10 |
| Attempts | 1 |
| Skills | `angular-developer`, `tdd` (as listed in the task; no deviation) |
| Effort | medium, steered "think carefully" in the brief |
| Requirements covered | CRX-R-2 (S-2.1, S-2.2), CRX-R-3 (S-3.1, S-3.2, S-3.3), CRX-R-4 file name (S-4.1, S-4.2 name part, S-4.4 sheet content), CRX-NFR-2, CRX-NFR-4 |

**Attempt 1**
- Files changed (all under `onecgiar-pr-client/src/app/`):
  - NEW `pages/result-framework-reporting/pages/portfolio-overview/components/contribution-requests-block/contribution-requests.export.ts` (83 lines) and `.export.spec.ts` (165)
  - NEW `shared/services/export-tables.service.sheets.spec.ts` (112, real exceljs)
  - `shared/services/export-tables.service.ts`: +48 / −0 (`ExcelSheetSpec` interface + `exportExcelSheets` with its own sanitiser copy)
  - `shared/services/export-tables.service.spec.ts`: +40 / −0 (3 cases appended; existing cases byte-identical)
- Red run (stubs returning `[]` / no-op), first failing assertion as reported by the Implementer:
  - F1: `expect(received).toEqual(expected)` — `Expected - 8 / Received + 1` (empty count array)
  - F3: `Expected: 3  Received: 0`
  - F6: `Expected: "PRMS_contribution_requests_2026_2026-12-10_filtered.xlsx"  Received: ""`
  - F7: `Expected number of calls: 1  Received number of calls: 0` (saveAs never called)
  - F7 sanitiser-removed mutation: `sanitises an invalid sheet name…` → `Expected number of calls: 0  Received number of calls: 1` (exceljs threw on `A/B`, alert fired). Settles P-10 in practice. The `worksheet.js:156` frame itself was not captured. Mutation reverted.
  - F2, F4, F5 and the S-4.4 header-only case went red on a missing `.key`, a missing `'None'`, or the row count. F2's red was a TypeError (setup failure), not its behavioural assertion.
  - F8: green only, no separate mutation run.
- Implementer verification: `npx jest … --testPathPattern="contribution-requests.export|export-tables.service|results-list-filters.component"` → `Test Suites: 4 passed · Tests: 184 passed`. `npx ng lint --quiet` → `All files pass linting.`
- Evidence re-run (Leader, inline, non-author): **VERIFIED**. Same command → `Test Suites: 4 passed, 4 total · Tests: 184 passed, 184 total`. Lint → `All files pass linting.` `git diff -U0` on `export-tables.service.ts` → 0 removed lines.
- Reviewer (`akili-reviewer`, lens checklist): **STATUS: PASS**. The service change is purely additive. The sanitiser is a copy, not an extraction. Values are written as given, the hyperlinks and the file name are correct, and there is no `console.*`. The uuid mock leaves exceljs real. F2 and F8 were traced by the Reviewer: each mutation turns its encoded assertion red.
- runtime events: none
- spawns: Implementer 28 calls, 176161 tokens, ended partial (Not Done / Assumptions, no blocker, no owed item); Reviewer 10 calls, 59331 tokens, ended complete

**Not Done / Assumptions (Implementer, verbatim)**
1. The real-workbook spec needed a `jest.mock('uuid', …)` line. In jsdom, `uuid` resolves to its ESM build, which Jest cannot parse. exceljs only uses `uuid` for conditional-formatting ids, and exceljs itself stays real, so the disqualifier does not apply. The mock is spec-local and I did not touch the Jest config.
2. Copy strings: I did not touch `portfolio-overview.copy.ts` (T-2's file). The builders take a `ContributionsExportLabels` object: `sheetPrograms`, `sheetPending`, `noCode`, `noDate`, plus `headers` keyed by column key (`code`, `shortName`, `receivedPending`, …, `resultCode`, `title`, `requestedBy`, `requestedTo`, `requestedDate`, `daysWaiting`, `link`). T-2 must add those header keys to the copy file and pass `copy` through. Header text in my spec is a fixture.
3. `toPendingSheet(pending, {versionId, origin, loadedAt}, labels)` and `contributionsExportFileName(phaseYear, date, filtered)` are my signatures. The brief gave none.
4. A pending request with an empty link value gets no hyperlink cell (a small guard).
5. The service passes `exactFileName=true` to the existing `saveAsExcelFile`. The service file was LF in the working tree, and git warns it will convert to CRLF; the diff still shows additions only.
6. Pivot flag: none. The existing service spec and `results-list-filters.component.spec.ts` stayed green, unmodified apart from the added cases.

Leader adjudication: assumptions only, with no blocker and no owed item. No continuation is needed. Item 2 is a **forward pointer to CRX-T-2**: add the `ContributionsExportLabels` keys to `portfolio-overview.copy.ts` and pass them through.

**Decisions made**
- Accepted deviation: `export-tables.service.sheets.spec.ts` carries a spec-local `jest.mock('uuid')`. The tasks.md wording "no module mock" targets exceljs, which stays real. Reason: uuid's ESM build cannot be parsed under jsdom Jest.
- F2 and F8 rest on the Reviewer's trace of each mutation against its encoded assertion, not on an observed behavioural red. The DoD requires quotes only for F1, F3, F6 and F7, and all four are quoted.

**ADVISORY (Reviewer, 4R, non-gating)**
- The DoD line "export-tables.service.spec.ts unmodified" should read "existing cases unmodified".
- Two sheet specs that sanitise to the same name would make exceljs throw (generic alert). Harmless with today's fixed names.
- `formatWorksheet` sets body font to black, so link cells do not look like links. This matches the other exports. Check at the HITL file open.
- `String(url)` on a non-string link would write `[object Object]`. Builder always passes a string.

**Running totals vs budget (Step 2.4 tripwire)**

| Measure | Actual after T-1 | Budget | Tripwire |
|---|---|---|---|
| Tasks | 1 of 2 | 2 | 4 |
| LOC (prod + tests) | **448** (prod 131 = 83 + 48; tests 317 = 165 + 112 + 40) | ~300 | **~400: EXCEEDED** |
| Review rounds | 1 | 3 | 5 |

**Budget tripwire fired.** LOC is already 448 against a ~400 tripwire, before T-2 (budgeted at ~150 LOC more). Cause: tests are 317 LOC against ~180 planned. Most of the overrun is the separate real-exceljs spec (112 lines, added at re-judgment JR-2 after the budget was set) plus one fixture per falsifier. Production code is at 131 against ~120 planned. Execution stops for the owner before T-2.

**Tripwire decision (owner, in chat, 2026-12-10):** option 1. Accept the overrun, raise the LOC tripwire to ~700 (recorded in design §12 and in the tasks.md Scope table), commit T-1 and continue with T-2. Not auto-approved.

### CRX-T-2 — Export button in the block, copy and docs

| Field | Value |
|---|---|
| Final status | **PASS** (attempt 1). Task stays `[~]` until the owner HITL pause, which is a DoD item |
| Date | 2026-12-10 |
| Attempts | 1 |
| Skills | `angular-developer`, `spartan`, `tailwind-design-system`, `impeccable-bridge` (as listed in the task) |
| Effort | medium |
| Requirements covered | CRX-R-1 (S-1.1, S-1.2, S-1.3), CRX-R-4 (S-4.2, S-4.3, S-4.4), CRX-NFR-1, CRX-NFR-5 (CI) |
| Review intensity | Not skip-eligible (`checklist`). Override (b) applies: a new DOM hook `contributions-export` |

**Attempt 1**
- Files changed (under `onecgiar-pr-client/src/app/`):
  - `.../contribution-requests-block/contribution-requests-block.component.ts` (+35): `exporting` signal, `exportable` computed, `filteredPending` computed (`allPending` wraps it), `exportToExcel()` with lazy `injector.get(ExportTablesService)`, header comment updated
  - `.../contribution-requests-block.component.html` (+17): outline button `contributions-export`, header comment updated
  - `.../contribution-requests-block.component.spec.ts` (+124): "Excel export" describe, 9 tests
  - `internationalization/portfolio-overview.copy.ts` (+24): `exportLabel`, `exporting`, `sheetPrograms`, `sheetPending`, `headers` (15 keys); `noCode` and `noDate` reused
  - `.../portfolio-overview/CLAUDE.md` (+4): line 91 documents the export; `Verified:` re-stamped to 2026-12-10
- Red run, before the implementation existed (Implementer's quote):
  ```
  Tests: 7 failed, 18 skipped, 2 passed, 27 total
  ready: ...  Expected: "Export to Excel"  Received: ""
  TypeError: f.componentRef.instance.exportToExcel is not a function   (x4)
  no filter: TypeError: Cannot read properties of null (reading 'click')
  falsifier 5: expect(q(f, BTN)).not.toBeNull()  Received: null
  ```
- Mutations, each reverted afterwards:
  - F1 (no render condition): the loading/error/empty case finds the button
  - F2 (no early return, deferred promise): `Expected number of calls: 1 / Received number of calls: 2`
  - F3 (no `finally`): `Expected: "Export to Excel" / Received: "Exporting…"`
  - F4 (unfiltered byProgram): `Expected length: 1 / Received length: 3`
  - F5 (`{SP99}`) and S-4.3 (`notAffected=['funding']`): green in the real code
- F6, observed once and reverted: eager field injection gives `Test Suites: 1 failed, 1 passed, 2 total; Tests: 5 failed, 106 passed` (red suite `portfolio-overview.component.spec`). This is the justification for CRX-DD-7.
- Implementer verification: Jest → `Test Suites: 24 passed · Tests: 637 passed`; `ng lint` clean; `npm run build` exit 0.
- Evidence re-run (Leader, inline, non-author): **VERIFIED**. Same Jest command → `Test Suites: 24 passed, 24 total · Tests: 637 passed, 637 total`. Lint → `All files pass linting.` `npm run build` exit 0, `Application bundle generation complete`; only pre-existing NG8112/NG8113 warnings, in unrelated components. `git diff` of the two page specs → 0 lines.
- Reviewer (`akili-reviewer`, lens checklist): **STATUS: PASS**. Checked the render condition, S-4.4, the guard and `finally`, the lazy lookup, the filtered sheets with no refetch, the `_filtered` flag, the outline control with token focus ring, aria-busy and `[attr.disabled]`, NFR-1, the three statements and the `Verified:` re-stamp, and that there is no logging.
- runtime events: none
- spawns: Implementer 38 calls, 226303 tokens, ended partial (Not Done: HITL is the owner's); Reviewer 7 calls, 60309 tokens, ended complete

**Not Done / Assumptions (Implementer, verbatim)**
- The HITL checks are not done (they belong to you): real file, 1,070-row timing (P-9), screenshots, keyboard and focus (the J-10 accepted risk).
- Header labels are my choice, e.g. "Received - Pending" with a plain hyphen. Product can change them in the copy file.
- The `.ts` and `.html` files use CRLF line endings, and I preserved them.
- A stray `/tmp/ed.js` from my first edit attempts is outside the repo. I left it alone, along with a `/tmp/ed3.js` that I did not create.

Leader adjudication: the first item names an owed DoD item that only the owner can do (HITL pause). It is not a continuation, because an Implementer cannot do it. The task stays `[~]` until the owner records the HITL result.

**ADVISORY (Reviewer, 4R, non-gating)**
- The coverage-map row for S-1.1 asks for a `variant=outline` class assert. The "no brand style" test checks only `ml-auto` and `focus-visible`. The template itself is correct.
- The test "mounting the block never resolves the export service (CRX-DD-7)" passes for both eager and lazy injection. DD-7 is proven by the F6 observation instead. Rename the test or drop it.
- The handler has `finally` but no `catch`. Safe today because the service resolves on failure.
- `extraProviders as never[]`: `Provider[]` would read better.

**Running totals vs budget**

| Measure | Actual after T-2 | Budget | Tripwire (amended) |
|---|---|---|---|
| Tasks | 2 of 2 | 2 | 4 |
| LOC (prod + tests + docs) | ~652 (T-1 448 + T-2 204: prod 76, tests 124, docs 4) | ~300 | ~700: within |
| Review rounds | 2 | 3 | 5 |

**HITL pause (owner Santiago): pending**
- [ ] Real export from a PROD-size phase: 2 sheets, the link opens the result, numbers match the screen
- [ ] Timing for about 1,070 pending rows (P-9, target ≈2 s)
- [ ] Screenshots of the block header at 1280 and 390 px
- [ ] Export pressed with the keyboard; observe focus (J-10)
- [ ] Product look at the column header wording

**HITL result (recorded 2026-12-11; check run on prtest 2026-12-10 by the Leader in Chrome, at the owner's request):** **PASS**.
- Real export: 2 sheets with 13 and 755 rows, and links correct.
- Timing (P-9): built in 0.76 s.
- Keyboard: the button works by keyboard. After the export, focus goes to `body` (accepted risk J-10).
- Not done: the 390 px check (the window did not resize). Accepted.
- Incident: the test clicks downloaded 4 files to the owner's machine. The owner deleted them.

CRX-T-2 closed `[x]`.
