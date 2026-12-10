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
