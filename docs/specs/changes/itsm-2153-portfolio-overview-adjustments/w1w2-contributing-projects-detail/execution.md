# Execution — Projects behind the W3/Bilateral KPIs (ITSM-2153, child 2)

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail` |
| Branch | `feature/itsm-2153-contribution-requests-export` (family branch; spec commit 87d1b5b65) |
| Approval Mode | gated |
| Leader | Claude Code, `opus` (T1) |
| Implementer | `akili-implementer` wrapper (T2) |
| Reviewer | `akili-reviewer` wrapper (T3, model differs from the Implementer) |
| Started | 2026-12-10 |
| Persona drift check | not run: `akili doctor --agents` fails because `node` is not on the CLI shim's PATH (same as child 1) |
| Environment note | Node at `C:/Program Files/nodejs`; every brief prefixes `export PATH="/c/Program Files/nodejs:$PATH"` |
| Budget (tripwire) | 3 tasks · ~850 LOC · 4 review rounds (stop above 5 / ~1,100 / 6) |

## 2. Task Execution History

### WCP-T-1 — Server: Discontinued rule, two reads and the list endpoint

| Field | Value |
|---|---|
| Final status | **PASS** (attempt 1) |
| Date | 2026-12-10 |
| Attempts | 1 |
| Skills | `nestjs-data`, `nestjs-testing`, `tdd`. The Skill Map's `nestjs-expert` is not installed; the substitution was recorded at specify time |
| Requirements covered | WCP-R-1 (S-1.1, S-1.2 server), WCP-R-2 data (S-2.1, S-2.2), WCP-R-3 S-3.1 data, WCP-NFR-1, NFR-3, NFR-5 |

**Attempt 1**
- Files changed (`onecgiar-pr-server/src/`):

  | File | Lines |
  |---|---|
  | `clarisa/clarisa-projects/clarisa-projects.repository.ts` | +120 / −2 |
  | its spec | +117 / −6, only the five named edits to existing cases |
  | `api/results-framework-reporting/results-framework-reporting.service.ts` | +154 / −5 |
  | its spec | +223 |
  | `.controller.ts` | +41 / −1 |
  | `.controller.spec.ts` | +57 |
  | `dto/portfolio-bilateral-projects.dto.ts` | +1 / −1 |
  | `dto/portfolio-bilateral-project-list.dto.ts` | NEW, 110 |
- Red at baseline, falsifier 1, against the old SQL:
  - `Expected substring: "(r.status_id IS NULL OR r.status_id <> ?)"`, received the old W1/W2 EXISTS without it
  - `Expected length: 13 / Received length: 12`
  - The params `toEqual` is missing the Discontinued bind
- Falsifiers 2–7, red against stubs:
  - Service: 8 `getPortfolioBilateralProjectList` cases failed
  - Repository: `Expected: [] / Received: undefined`
  - Controller route: `Expected "portfolio/bilateral-projects/list" / Received "portfolio/bilateral-projects"`
  - Guard metadata: `Expected: undefined / Received: {"roles": 1, "type": "Application"}`
- Implementer verification: `Test Suites: 4 passed · Tests: 261 passed`; eslint exit 0; `nest build` clean.
- Evidence re-run (Leader, inline, non-author): **VERIFIED**
  - Same Jest command → `Test Suites: 4 passed, 4 total · Tests: 261 passed, 261 total`
  - eslint exit 0; `npm run build` exit 0
  - `git diff --name-only` shows no file under `src/api/bilateral*`
- Reviewer (`akili-reviewer`, lens checklist): **STATUS: PASS**
  - Discontinued rule mirrors `has_bilateral`, bound right after Result/version
  - Only the five named spec edits
  - Helper extraction is behaviour-preserving
  - New reads: bound, DISTINCT, MIN lead, LEFT JOIN status, empty list skips the query
  - Acronym comes through `centerIndex`; admin guard metadata; no data in logs; three texts corrected
- runtime events: none
- spawns:
  - Implementer: 38 calls, 189541 tokens, ended partial (assumptions only)
  - Reviewer: not reported by host at writing

**Not Done / Assumptions (Implementer, verbatim)**
1. **Spec discrepancy, your call.** The task says the `r.status_id` count goes from 4 to 5. The mandated wording `(r.status_id IS NULL OR r.status_id <> ?)`, which mirrors `has_bilateral`, mentions `r.status_id` twice per condition. The count therefore goes from 4 to 6. I kept the mandated wording and asserted 6. Getting 5 would need different wording, such as `COALESCE`. The `?` count of 13 and the params edit are as specified. design §10.1 and falsifier 1 should be corrected to 6.
2. The service always calls both repository reads, and each returns `[]` itself when its id list is empty. The service does not guard the empty list separately.
3. The service also de-duplicates (project, result) pairs in code, on top of the SQL `DISTINCT`, to meet falsifier 4.
4. Project order uses `localeCompare` on the project code, with ties broken by id. A project with no name row sorts first because its code is null.
5. Files here use CRLF. I edited them with scripts that preserve CRLF and then ran prettier, so there should be no line-ending noise in the diff.

Leader adjudication: there is no blocker and no owed item. Item 1 is a factual correction of the spec, so the spec was edited (below).

**Decisions made**
- **Execute-time spec edit:** `design.md` §4 (line 33) and `tasks.md` WCP-T-1 falsifier 1 now say the `r.status_id` count goes 4 → **6**, not 5. Reason: the mirrored condition names the column twice. This is a factual correction and requirement meaning is unchanged. It was carried to the Reviewer as a named conformance check, and is carried again to the WCP-T-2 Reviewer. `judgment.md` J-1 keeps the historical "4→5" as a record of round 1.

**ADVISORY (Reviewer, 4R, non-gating)**
- The spec's count regex lost its escaped dot (`/r.status_id/g`). It should be restored to `\.`.
- `ORDER BY rbp.project_id, r.result_code` sorts by project id. The service regroups by project, so this is harmless; a comment would help.
- A project with no name row (null code) sorts first. Nulls-last would read better.
- The lead code is `MIN(official_code)` without TRIM. This matches the facts query.

**Running totals vs budget**

| Measure | After T-1 | Budget | Tripwire |
|---|---|---|---|
| Tasks | 1 of 3 | 3 | 5 |
| LOC | **838** (prod ~315 incl. 110 DTO, tests ~397, spec edits ~126) | ~850 (server share ~400) | ~1,100: not exceeded |
| Review rounds | 1 | 4 | 6 |

Projection: T-2 and T-3 were budgeted at ~450 LOC, which would put the total near ~1,290, above the tripwire. The owner is told at this gate, before T-2 starts.

**Gate decision (owner, in chat, 2026-12-10):** "Sigue". The Leader read it as option 1: continue with WCP-T-2 and raise the LOC tripwire to ~1,500, recorded in design §12 and in the tasks.md Scope table. Not auto-approved.

### WCP-T-2 — Client: API method, types and pure list/export builders

**Attempt 1: FAIL**
- Files changed (`onecgiar-pr-client/src/app/`):
  - `shared/interfaces/portfolio-bilateral-projects.interface.ts` (+36)
  - `shared/services/api/results-api.service.ts` (+11 / −1) and its spec (+22)
  - `.../projects-block/projects.list.ts` (NEW, 158 lines) and `.spec.ts` (NEW, 152 lines)
- Reds against stubs:
  - F1: `Expected - 0 / + Received + 2`
  - F2: `Expected: 2  Received: 0`
  - F3: `Expected: 1  Received: 0`
  - F4: `Expected: "None"  Received: undefined`
  - F5: `Expected: "PRMS_w3_projects_mapped_2026_2026-12-10.xlsx"  Received: "x.xlsx"`
  - F6: `Expected: "https://x/result/result-detail/101/general-information?phase=36"  Received: undefined`
  - F7 was not observed red. The Reviewer judged it acceptable, because Red run requires F1, F2 and F5.
- Implementer verification: `Test Suites: 2 passed · Tests: 365 passed`; lint clean.
- Evidence re-run (Leader, inline, non-author): **VERIFIED**
  - Same Jest → `2 passed / 365 passed`
  - `ng lint` exit 0
  - `npm run build` exit 0. The Leader ran this Consumers gate because the Implementer skipped it.
- Reviewer: **STATUS: FAIL**. Verbatim issue:
  > 1. **Discovered Issue:** In the W1/W2 sheet the `resultCode` cell holds a plain number. The hyperlink sits in a separate `link` column (`linkKeys: ['link']`). `ExportTablesService.exportExcelSheets` (`export-tables.service.ts:170-173`) only turns `linkKeys` cells into links, with the URL as the visible text, so the result code cell in the file is never clickable. Child 1 does not set a precedent here: its requirement (`contribution-requests-export/requirements.md:109`) asked for "the Link cell", while this spec names the result code cell. **Violated Rule:** `requirements.md` WCP-S-4.1 line 145: "AND the result code cell is a hyperlink to the same result URL the screen opens". **Remediation:** (a) builder writes `resultCode: { text: String(r.resultCode), hyperlink: r.url }` (exceljs accepts a hyperlink value; the service passes values as given), plus an assertion on the cell's `hyperlink`, ideally a real-exceljs check; or (b) amend S-4.1.
- Reviewer ADVISORY:
  - The no-results row is keyed on `results.length === 0` and not on `noLiveResults`.
  - The mapped and with-W3 branch duplicates `listRowView`.
  - `headers` is typed as `Record<string,string>`.
- Leader adjudication: the finding is in scope and is a real spec violation. The remedy is **(a), conform**: the spec text stands and is not amended. Attempt 2 is spawned with this report verbatim, at effort medium → high.
- spawns: Implementer 29 calls, 172703 tokens, ended partial (assumptions only); Reviewer not reported by host.

**Attempt 2: PASS**
- Effort raised to high. The brief carried the Reviewer FAIL report verbatim, plus the Attempt History.
- Files changed:
  - `projects.list.ts`: the W1/W2 result rows write `resultCode: { text, hyperlink: r.url }`, and the no-results row is keyed on `view.noLiveResults` (an advisory-grade item, which the Implementer took).
  - `projects.list.spec.ts`: a new hyperlink assertion, and two existing assertions now read `.text`.
  - `export-tables.service.sheets.spec.ts`: one real-exceljs case appended, no removed lines.
  - The `link` column is kept.
- Source check by the Implementer: `exportExcelSheets` passes values to `addRow` unchanged, and `formatWorksheet` only styles.
- New red against the old builder: `makes the result code cell itself a hyperlink to the screen URL (WCP-S-4.1)`, with `Expected: {"hyperlink": "https://x/result/result-detail/101/general-information?phase=36", "text": "101"}` and `Received: 101`.
- Implementer verification: `Test Suites: 4 passed · Tests: 432 passed`; lint clean.
- Evidence re-run (Leader, inline, non-author): **VERIFIED**
  - The same Jest command gives `4 passed / 432 passed`.
  - `ng lint` exits 0.
  - The `export-tables.service.ts` diff is empty, and the sheets spec has 0 removed lines.
  - `npm run build` exit 0 is carried from attempt 1, on the same interface and API files.
- Reviewer: **STATUS: PASS**. S-4.1 is met: the code cell is a hyperlink built from the same `resultUrl` inputs as the screen. The real-exceljs read-back asserts `ValueType.Hyperlink`. The shared service is unchanged, the adjusted assertions are equivalent, and everything from attempt 1 still holds.
- Reviewer ADVISORY:
  - A comment saying the w1w2 sheet input is pre-filtered.
  - The `link` column now duplicates the code-cell hyperlink; review this before release.
  - Type `headers` as a keyed record.
- runtime events: none
- spawns:
  - Implementer: 18 calls, 140473 tokens, ended complete.
  - Reviewer: not reported by host.
- Requirements covered: WCP-R-2 row content (S-2.1, S-2.2), WCP-R-4 (S-4.1, S-4.2, S-4.3 file name).

**Forward pointer to WCP-T-3 (copied into its brief):** `ProjectsListLabels` = `{sheetMapped, sheetWithW3, sheetW1w2, unassigned, none, noStatus, noLiveResults, yes, no, headers{projectCode, projectName, ownerCenter, programs, hasBilateral, hasW1w2, resultCode, title, leadProgram, status, link}}`. The exports of `projects.list.ts` are `ProjectsKpi`, `ProjectsListContext`, `ProjectsListLabels`, `ProjectsListRowView`, `projectsForKpi`, `listRowView`, `toProjectsSheet` and `projectsExportFileName`.

**Running totals vs budget**

| Measure | After T-2 | Budget | Tripwire (amended) |
|---|---|---|---|
| Tasks | 2 of 3 | 3 | 5 |
| LOC | ~1,250 (T-1 838 + T-2 ~410) | ~850 | ~1,500: within |
| Review rounds | 3 (T-1: 1, T-2: 2) | 4 | 6 |

### WCP-T-3 — Client: KPI toggles, list panel, export button, copy and docs

**Attempt 1: FAIL**
- Files changed (`onecgiar-pr-client/src/app/`, uncommitted):
  - `.../projects-block/projects-block.component.ts` (+116 / −6), `.html` (+90 / −6), `.spec.ts` (+185)
  - `internationalization/portfolio-overview.copy.ts` (+38)
  - `.../portfolio-overview/CLAUDE.md` (+3 / −1), re-stamped `Verified: 2026-12-11`
- Reds (Implementer, against the unimplemented component):
  - F3: `TypeError: Cannot read properties of undefined (reading 'versionId')` at `expect(listCalls[0].versionId).toBe(35);`
  - F5: `TypeError: Cannot read properties of undefined (reading 'subject')` in `resolveList`
  - F1 green at red time (0 list calls is trivially true with no feature); it guards the lazy fetch from here on
  - Run: `Tests: 7 failed, 28 passed, 35 total`; F4/F7 failed with `Expected: BUTTON, Received: DIV`
- Implementer verification: Jest `25 passed / 660 passed`; `ng lint` "All files pass linting."; `npm run build` "Application bundle generation complete."
- Evidence re-run (Leader, inline, non-author): **VERIFIED**. Same Jest pattern gives `Test Suites: 25 passed, 25 total` / `Tests: 660 passed, 660 total`.
- Reviewer (full): **STATUS: FAIL**. Verbatim issue:
  > 1. Discovered Issue: Falsifier 3 (`projects-block.component.spec.ts:537-549`) passes whether or not the stale guard and cache reset exist. After `setInput('versionId', 36)`, `resetList()` emits `'cancel'`, so `switchMap` drops the v35 Subject; `listCalls[0].subject.next(...)` reaches no one and the three assertions (0 rows, panel null, `aria-expanded="false"`) are met by `openKpi.set(null)` alone. Mutation: delete the `'cancel'` emit (:249) and the version guard (:167) → v35 data lands in `listData` with `listStatus='ready'`, test stays green; reopening Mapped then shows v35 rows under phase 36 (S-3.2, S-2.4). Delete only `listStatus.set('idle')` (:251) → stuck in `'loading'`, never refetches v36; still green. Violated: tasks.md WCP-T-3 falsifier 3; requirements.md §8 row "Wrong rows on phase change… Client Jest with deferred responses"; WCP-S-3.2. Remediation: extend F3 — after the switch, reopen Mapped and assert `listCalls[1].versionId === 36`; resolve `listCalls[0]` late with `P35-x` codes while call 1 is pending; resolve `listCalls[1]` with `P36-x` and assert only `P36-*` render. Optionally a case that exercises the version guard alone.
- Reviewer advisory (non-gating): no toggle aria-label accepted as a design deviation (content is the accessible name; design §4 listed toggle aria labels); export hidden when N=0 (matches child 1; R-4 "each open list SHALL offer" read as non-empty lists); `afterEach` uses `http.match` instead of `verify()`; no assertion on `aria-busy`/`disabled` while exporting (S-4.3); chevron drawn with CSS borders rather than `lucideChevronDown`.
- Running LOC after attempt 1: T-3 ~432 → spec total **~1,666**, above the ~1,500 tripwire. Escalated to the owner at the T-3 gate.

**Attempt 2: PASS** (effort high; tests only)
- File changed: `.../projects-block/projects-block.component.spec.ts` only. Production files are byte-identical to attempt 1 (the Implementer diffed them against a backup after reverting every mutation).
  - F3 rewritten: after the switch, reopening Mapped asserts `listCalls[1].versionId === 36`; a late v35 resolve (`P35-*`) renders nothing; the v36 resolve renders exactly `['P36-1','P36-2']`.
  - F3c (new): a late v35 response lands while the panel is closed → `listStatus()` is `'idle'`, reopening refetches v36, no P35 rows.
  - F3b (new, version guard alone): `setInput(36)` then a synchronous v35 emit before the reset effect runs → status stays `'loading'` and count 0.
  - F6 extended: `aria-busy="true"` and `disabled` on `projects-list-export` while the export is pending (S-4.3).
- Mutation reds (Implementer, each applied, run, reverted):
  - M1, remove the cancel emit and the guard: `> 568 | expect(f.componentInstance.listStatus()).toBe('idle');` (F3c) and `> 585 | expect(f.componentInstance.listStatus()).toBe('loading');` (F3b), giving `Tests: 2 failed, 35 passed, 37 total`
  - M2, remove the guard only: `> 585 | …toBe('loading');` (F3b), giving `Tests: 1 failed, 36 passed, 37 total`
  - M3, remove `listStatus.set('idle')`: `> 550 | expect(listCalls[1].versionId).toBe(36);` (F3), `> 568` (F3c) and `> 591` (F3b), giving `Tests: 3 failed, 34 passed, 37 total`
- Implementer verification: Jest `25 passed / 662 passed`; `ng lint` gives "All files pass linting." The build was not re-run because no template or production code changed; the attempt-1 build ran on the same production tree.
- Evidence re-run (Leader, inline, non-author): **VERIFIED**. `Test Suites: 25 passed, 25 total` / `Tests: 662 passed, 662 total`.
- Reviewer (scoped re-audit): **STATUS: PASS**. The mutation trace was confirmed by reading the code. F3b's reliance on effect timing was judged sound: if Angular ever ran the effect synchronously, the test would go red loudly instead of passing for the wrong reason.
- Reviewer advisory (non-gating):
  1. A mutation that removes only the `'cancel'` emit survives. The guard still hides it, so S-3.2 holds, but the stale request is no longer aborted. Fix: add `expect(listCalls[0].subject.observed).toBe(false)` in F3c.
  2. Under M3, F3 and F3b fail with a TypeError rather than an assertion. Fix: assert `toHaveBeenCalledTimes(2)` before reading `listCalls[1]`.
- Status: code done. The task stays `[~]` until the HITL pause on prtest (DoD: open each KPI, list N equals the KPI, P-10 timing, 1280/390 px screenshots, keyboard).

**Running totals vs budget**

| Measure | After T-3 | Budget | Tripwire |
|---|---|---|---|
| Tasks | 3 of 3 | 3 | 5 |
| LOC | **~1,714** (T-1 838, T-2 ~396, T-3 ~480) | ~850 | ~1,500: **exceeded by ~214**, escalated to the owner |
| Review rounds | 5 (T-1 1, T-2 2, T-3 2) | 4 | 6 |

**Gate decision (owner, in chat, 2026-12-11):** "1". Accept the LOC overrun (~1,714 vs ~1,500), commit WCP-T-3 and move on to child 4 (P2). The HITL on prtest runs later with all children together. Not auto-approved.

### WCP-T-3 — HITL on prtest (2026-12-11, run by the Leader in Chrome at the owner's request: "haz la prueba tu completa del 2 y 3")

- Build: TEST deploy run 48789958892 (performance-refactor b016e9442), prtest `index.html` Last-Modified Fri, 11 Dec 2026 13:27:28 GMT.
- KPI toggles: all three are `BUTTON`s with `aria-expanded` false → true on open, the other two false; a second activation closes the panel. Enter on the focused W1/W2 card opens it (keyboard).
- Same N (TEST data):
  - Mapped: KPI 991 → 50 rows, Show all 991.
  - With W3: KPI 136 → 50 rows, Show all 136.
  - Contributing to W1/W2: KPI **14** (TEST), 14 rows. The card shows "Discontinued W1/W2 results are not counted".
- P-10 timing: the mapped list opened in **417 ms** (first fetch, 991 projects). Show all 991 rendered without a visible stall. The W1/W2 export built in 165 ms.
- Export W1/W2 (read in-page, not downloaded): `PRMS_w3_projects_contributing_w1w2_2026_2026-12-11.xlsx`, 1 sheet "Contributing to W1-W2", 21 rows (header + 20 project-result pairs), result-code hyperlinks to `/result/result-detail/<code>/general-information?phase=36`. While exporting: `aria-busy="true"`, disabled, "Exporting…".
- Incident: the first pass's download guard missed FileSaver's `dispatchEvent`, so 3 xlsx files (one per KPI) downloaded to the owner's machine. The owner was told; the guard was fixed for the W1/W2 read.
- Not done: 390 px screenshot (the window did not resize in the earlier child-1 check). Accepted as for child 1.
- Screenshot at 1280 px: the open W1/W2 panel (session screenshot, not committed).
- Result: **PASS**. WCP-T-3 closed `[x]`.
