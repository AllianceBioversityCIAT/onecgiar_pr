# Tasks — Projects behind the W3/Bilateral KPIs (ITSM-2153, child 2)

## 1. Scope

| Field | Value |
|---|---|
| Feature | Drill-down list and export behind the three W3/Bilateral KPIs, plus the Discontinued rule for "Contributing to W1/W2" |
| Linked spec | `./requirements.md` (WCP-R-1..R-4, NFR-1..7) · `./design.md` (WCP-DD-1..DD-7, Premise Ledger P-1..P-12) · `./judgment.md` (APPROVED) |
| Baseline | `docs/prd.md`, `docs/ux-ui/design.md` §7–§8, `docs/trd/trd.md`, `onecgiar-pr-client/CLAUDE.md`, `portfolio-overview/CLAUDE.md`, `onecgiar-pr-server/CLAUDE.md` |
| Status | in-progress (T-1, T-2 done; T-3 code done, HITL pending) |
| Budget (tripwire) | 3 tasks · ~850 LOC incl. tests · 4 review rounds. Stop and escalate above 5 tasks, ~1,500 LOC (raised from ~1,100 by the owner on 2026-12-10, design §12) or 6 rounds |
| Bilateral contract | Unchanged (`/api/bilateral/*` not touched): say so in the PR |

## 2. Pre-flight

- [x] `requirements.md` and `design.md` approved at the gates (owner, 2026-12-10). Judgment Day APPROVED.
- [x] No migration and no CLARISA sync change.
- [x] Sibling child 1 is executed. Its `exportExcelSheets` and the lazy-Injector export pattern are reused unchanged.
- [ ] Open: P-10 (list size and ≤ ~2 s) is settled at the HITL pause after WCP-T-3.

## 3. Task list

### [x] WCP-T-1 — Server: Discontinued rule, two reads and the list endpoint

- **Type:** server
- **Description:**
  - **Repository** (`clarisa-projects.repository.ts`):
    - add the Discontinued condition to the `has_w1w2` EXISTS, bound right after the `Result`/version pair, and update the bind-order docblock (`:82-84`);
    - add `getPortfolioProjectNames(ids)` returning id, short_name, full_name;
    - add `getPortfolioProjectW1w2Results(ids, versionId)`: `SELECT DISTINCT` per (project, result), a `MIN(official_code)` scalar lead sub-select (role 1, active), a LEFT JOIN `result_status`, the same live W1/W2 predicate. Both reads return `[]` without querying for an empty id list.
  - **Service** (`results-framework-reporting.service.ts`):
    - extract the private "mapped codes" helper from `:1167-1176` and use it in the aggregate;
    - add `getPortfolioBilateralProjectList(versionId?)` per design §7, with owner Center and acronym as `:1196-1206`, programCodes sorted, and projects ordered by code;
    - error handling as the sibling (`:1246-1264`), no data in logs.
  - **Controller:** route `GET portfolio/bilateral-projects/list`, with the same `@Roles(ADMIN, APPLICATION)`, `ValidRoleGuard` and versionId coercion as `:352-388`, plus `@ApiOperation`. Correct the existing route's Swagger text at `:359`.
  - **DTOs:** new `dto/portfolio-bilateral-project-list.dto.ts`. Correct `portfolio-bilateral-projects.dto.ts:21` "(no status filter)".
- **Implements:** WCP-R-1 (S-1.1, S-1.2 server side), WCP-R-2 data (S-2.1 "same N", lead/status nulls, empty-results project; S-2.2 flags), WCP-R-3 portfolio-wide list (S-3.1 data), WCP-NFR-1, NFR-3, NFR-5. Design §5, §6, §7, DD-1..DD-4, §10.1.
- **Files (expected):** `onecgiar-pr-server/src/clarisa/clarisa-projects/clarisa-projects.repository.ts` + spec · `onecgiar-pr-server/src/api/results-framework-reporting/results-framework-reporting.{controller,service}.ts` + specs · `dto/portfolio-bilateral-project-list.dto.ts` (NEW) · `dto/portfolio-bilateral-projects.dto.ts`
- **Depends on:** —
- **Blocks:** WCP-T-2
- **Estimate:** M–L
- **Review:** full. It changes a KPI rule, a shared repository method and adds an admin endpoint.
- **Backend route:** `lead: nestjs-data · stack: TypeORM raw query (project convention), nestjs-testing · test-first: yes`
- **Verification:**
  - **Falsifier:**
    1. Leave `has_w1w2` without the Discontinued condition. The rewritten test "excludes Discontinued from the W1/W2 probe" (old `:145-153`) must assert that the W1/W2 slice contains `status_id`, that `r.status_id` count is 6 (corrected at execute time: the mirrored condition names it twice) and `?` count is 13, and that params hold Discontinued right after `Result`, version. The unmutated old SQL fails all of them.
    2. The service mapped helper treats whitespace-only codes as mapped. A fixture row with `approvedProgramCodes: ['  ']` must be absent from both the totals and the list.
    3. The list builds its set from all facts rows instead of the shared helper. On one fixture of 5 rows (2 unmapped, 1 `hasW1w2` among the unmapped), the same-fixture test asserts list length = `totals.mapped`, `hasBilateral` count = `totals.withBilateralResults` and `hasW1w2` count = `totals.w1w2Contributors`. The mutation makes the list length 5 against 3.
    4. Group results without DISTINCT handling. Repository rows with the same (project, result) twice must collapse to one in the service output, and a result with `leadProgramCode: null` must still appear. Assert the length and the null.
    5. Project with `hasW1w2` and no result rows. It must still be in the list with `w1w2Results: []`.
    6. Empty id list. `getPortfolioProjectW1w2Results([])` and `getPortfolioProjectNames([])` must not call `dataSource.query` (spy 0 calls).
    7. Guard. The controller spec reads the route metadata: `@Roles` contains ADMIN and APPLICATION, and `ValidRoleGuard` is in the guards. Removing the decorator goes red.
  - **Red run:** falsifier 1 is observable at baseline against the existing SQL. Before editing the repository, write the rewritten test and run it. It fails on `expect(w1w2).toContain('status_id')`, and the observed assertion line is quoted in `execution.md`. Falsifiers 2–7: predicted — greenfield artifact (observed in WCP-T-1), each run against a stub before the implementation and quoted.
  - **Disqualifier:**
    - A repository test that asserts only that a method "was called" proves no predicate. Assert the SQL text and the params.
    - If an existing service, controller or repository case other than the five named spec edits (design §4) turns red, stop and report it (Pivot). Do not patch it.
  - **Consumers:** P-5 and P-6, 14 files. The server ones run here: `clarisa-projects.repository.spec.ts` (five named edits only), `results-framework-reporting.service.spec.ts` and `results-framework-reporting.controller.spec.ts` (additions only). The client readers are unaffected because the response shape is unchanged; they run in T-2 and T-3.
- **Commands:**
  - `cd onecgiar-pr-server && npx jest --silent --reporters=summary --forceExit --maxWorkers=2 --testPathPattern="clarisa-projects.repository|results-framework-reporting.(service|controller)"`
  - `npx eslint "src/clarisa/clarisa-projects/**/*.ts" "src/api/results-framework-reporting/**/*.ts" --quiet`
  - `npm run build` (server, Nest type-check)
- **Definition of done:**
  - [ ] Falsifiers 1–7 encoded. Red quoted, then green.
  - [ ] Only the five named repository spec edits; other existing cases are unchanged and green.
  - [ ] The three "no status filter" texts are corrected (`repository.ts:82-84`, `controller.ts:359`, `dto.ts:21`).
  - [ ] No `console.*` and no data in the logger calls. Lint and build are clean.
  - Skills: `nestjs-data`, `nestjs-testing`, `tdd` (the Skill Map names `nestjs-expert`, which is not installed in this environment; these are the installed NestJS skills for TypeORM reads and Jest)

### [x] WCP-T-2 — Client: API method, types and pure list/export builders

- **Type:** client
- **Description:**
  - **API and types:** add `GET_PortfolioBilateralProjectList(versionId?)` to `results-api.service.ts`, mirroring `GET_PortfolioBilateralProjects` (`:1743-1749`), with the `auth` header via the interceptor. Add the list types to `portfolio-bilateral-projects.interface.ts`.
  - **Builders:** new pure `projects-block/projects.list.ts`:
    - `projectsForKpi(items, kpi)` (`mapped` = all, `withBilateral` = `hasBilateral`, `w1w2` = `hasW1w2`);
    - `listRowView(item, ctx, copy)`: owner "Unassigned", lead "None", status "No status", empty results flag;
    - `toProjectsSheet(items, kpi, ctx, labels)`: W1/W2 is one row per (project, result), and a project with no results is still one row with empty result cells. Mapped and with-W3 are one row per project, with P/As joined by ", " and Yes/No;
    - `projectsExportFileName(kpi, phaseYear, date)`;
    - links through `resultUrl(code, ctx.versionId, ctx.origin)`.
- **Implements:** WCP-R-2 row content (S-2.1 cells and fallbacks, S-2.2 flags), WCP-R-4 (S-4.1 rows and hyperlink, S-4.2, S-4.3 file name). Design §8 (Export), §9.
- **Files (expected):** `onecgiar-pr-client/src/app/shared/services/api/results-api.service.ts` + spec · `onecgiar-pr-client/src/app/shared/interfaces/portfolio-bilateral-projects.interface.ts` · `.../projects-block/projects.list.ts` + `.spec.ts` (NEW)
- **Depends on:** WCP-T-1 (the response contract)
- **Blocks:** WCP-T-3
- **Estimate:** M
- **Review:** checklist. Pure functions plus one API method that mirrors an existing one.
- **Design route:** n/a (no rendering in this task)
- **Verification:**
  - **Falsifier:**
    1. `projectsForKpi('w1w2')` returns all items. A fixture of 4 items with 2 `hasW1w2` must give 2.
    2. The W1/W2 sheet writes one row per project with joined results. For a project with 2 results, the sheet must have 2 rows for it, with its project code repeated.
    3. Drop the empty-results project from the W1/W2 sheet. A project with `w1w2Results: []` must still give 1 row.
    4. Write `null` for a missing lead or status. The cells must read "None" and "No status", not `null`.
    5. Swap the kpi slug. The file names for the 3 KPIs must be `PRMS_w3_projects_{mapped|with_w3_results|contributing_w1w2}_2026_2026-12-10.xlsx`.
    6. The hyperlink ignores `ctx.versionId`. The link cell must equal `resultUrl(code, 36, 'https://x')`.
    7. The API method uses the wrong path. The spec asserts the request URL ends with `portfolio/bilateral-projects/list?versionId=36`.
  - **Red run:** predicted — greenfield artifact (observed in WCP-T-2). Run against stub exports and quote the first failing assertion of falsifiers 1, 2 and 5.
  - **Disqualifier:** a builder test whose fixture has one result per project cannot see falsifier 2. The fixture must have a project with 2 results.
  - **Consumers:** `results-api.service.spec.ts` (existing cases unchanged); `portfolio-bilateral-projects.interface.ts` readers (P-6 client set) still compile under `npm run build`.
- **Commands:**
  - `cd onecgiar-pr-client && npx jest --silent --reporters=summary --no-coverage --maxWorkers=2 --testPathPattern="projects.list|results-api.service"`
  - `npx ng lint --quiet`
- **Definition of done:**
  - [ ] Falsifiers 1–7 encoded. Reds quoted, then green.
  - [ ] No Angular imports in `projects.list.ts`. Lint is clean.
  - Skills: `angular-developer`, `tdd`.

### [~] WCP-T-3 — Client: KPI toggles, list panel, export button, copy and docs

- **Type:** client
- **Description:**
  - **KPI cards:** in `projects-block` the three cards become `<button type="button">` toggles keeping their test ids and inner spans, with `aria-expanded` and `aria-controls`.
  - **State:**
    - signals `openKpi`, `listStatus` and a list cache per `versionId`;
    - the first open fetches through `switchMap`, and a version change clears the cache and closes the panel;
    - Retry refetches the list only.
  - **Panel:** heading with N, the whole-portfolio caption when filters are active, rows per design §8, 50 rows plus "Show all (N)", and the loading, error and empty states.
  - **Export button:** the same control and handler as child 1 (lazy `Injector`, early return, `exporting`, `finally`).
  - **Copy:** keys per design §4, plus the KPI help sentence "Discontinued W1/W2 results are not counted".
  - **Docs:** update the "W3/Bilateral projects" section of `portfolio-overview/CLAUDE.md` and re-stamp `Verified:`.
- **Implements:** WCP-R-2 (S-2.1 open and N, S-2.3, S-2.4, S-2.5, S-2.6), WCP-R-3 (S-3.1 caption, S-3.2), WCP-R-4 (S-4.3 busy and second press), WCP-NFR-2, NFR-4, NFR-6. Design §8, DD-5, DD-7.
- **Files (expected):** `.../projects-block/projects-block.component.{ts,html,spec.ts}` · `onecgiar-pr-client/src/app/internationalization/portfolio-overview.copy.ts` · `.../portfolio-overview/CLAUDE.md`
- **Depends on:** WCP-T-2
- **Blocks:** —
- **Estimate:** M
- **Review:** full. It touches selectors and DOM hooks that existing specs pin (override b).
- **Design route:** `lead: impeccable-bridge (existing surface ENV-2, reuse the block's KPI card and the contribution-requests list and export look) · stack: angular-developer, spartan, tailwind-design-system · platform: web`. Evidence: screenshots of the open W1/W2 panel at 1280 px and 390 px, attached at the HITL pause.
- **Verification:**
  - **Falsifier:**
    1. Fetch the list on first paint. With the block mounted and no KPI opened, the HTTP mock must record 0 list calls and 1 aggregate call (NFR-4).
    2. Do not cache. Opening W1/W2, closing it and opening Mapped must give 1 list call.
    3. Stale rows on phase change. With deferred responses, open a list for version 35, switch to 36 before 35 resolves, then resolve 35. No rows from 35 may render, and the panel is closed or shows 36.
    4. Toggle semantics. After a click, `aria-expanded` is `"true"` on that card and `"false"` on the other two. Clicking again closes the panel.
    5. Show all. A 51-project fixture shows 50 `projects-list-row`, then 51 after `projects-list-show-all`. The export spy receives 51 projects either way.
    6. Export guard. Two export calls while the first deferred promise is pending give 1 `exportExcelSheets` call, and a rejected promise leaves the label reset.
    7. Existing selector. `[data-testid=projects-kpi-w1w2] [data-testid=projects-kpi-value]` still reads the KPI value. The existing spec case at `:148` stays unmodified and green.
  - **Red run:** predicted — greenfield artifact (observed in WCP-T-3). Write falsifiers 1, 3 and 5 first and quote the failing assertion lines.
  - **Disqualifier:**
    - Falsifier 3 must use deferred responses. A green under synchronous mocks does not count.
    - If `npm run build` fails on the template, Jest green is not evidence.
  - **Consumers:** `projects-block.component.spec.ts` (existing cases unchanged), `projects.charts.spec.ts`, `projects.format.spec.ts`, `portfolio-overview.component.spec.ts` (mounts the block). All green, with no providers added to the page spec.
- **Commands:**
  - `cd onecgiar-pr-client && npx jest --silent --reporters=summary --no-coverage --maxWorkers=2 --testPathPattern="projects-block|projects.(charts|format|list)|portfolio-overview.component|portfolio-selection-breakdown.integration"`
  - `npx ng lint --quiet`
  - `npm run build`
- **Definition of done:**
  - [ ] Falsifiers 1–7 encoded. Reds quoted, then green.
  - [ ] Consumer specs are green with no new providers.
  - [ ] All new strings are in the copy file. `CLAUDE.md` is updated and re-stamped.
  - [ ] **HITL pause (owner Santiago):** on prtest:
    - open each KPI;
    - check that the W1/W2 list count equals the KPI, and note the new KPI value against the old 35;
    - time the mapped list open and export (P-10);
    - take screenshots at 1280 and 390 px;
    - operate the KPI toggles and Show all by keyboard.
  - Skills: `angular-developer`, `spartan`, `tailwind-design-system`, `impeccable-bridge`.

## 4. Dependency graph

```
WCP-T-1 (server) ──► WCP-T-2 (client data + builders) ──► WCP-T-3 (client UI) ── HITL pause
```
Serial.

## 5. Coverage map (scenario and clause level)

| Clause | Owner | Gate |
|---|---|---|
| S-1.1 Discontinued-only project not counted, not listed | T-1 | F1 (SQL), F3 (list = totals) |
| S-1.2 Discontinued result hidden · BUT not shown | T-1 | F1 (same predicate in the results read, asserted on its SQL) |
| S-2.1 opens, heading N, exactly N · fallbacks · empty-results project · AND IT MUST same N | T-1 (data), T-2 (cells), T-3 (open + N) | T-1 F3, F5; T-2 F4; T-3 F4, F5 |
| S-2.2 mapped / with-W3 lists with flags | T-1, T-2 | T-1 F3; T-2 F1 |
| S-2.3 one list at a time, close, AND IT MUST aria-expanded | T-3 | F4 |
| S-2.4 loading / error + Retry / empty · BUT no stale rows | T-3 | F3 plus state cases |
| S-2.5 KPI 0 opens empty · BUT no rows | T-3 | Empty-state case with a 0 fixture |
| S-2.6 50 + Show all · BUT export not capped | T-3 | F5 |
| S-3.1 portfolio-wide + caption | T-1 (no filter params), T-3 (caption) | T-3 case with `notAffected` filters active |
| S-3.2 phase change · BUT no phase A rows | T-3 | F3 |
| S-4.1 one row per pair, N projects, hyperlink | T-2 | F2, F3, F6 |
| S-4.2 one row per project, Yes/No, P/As joined | T-2 | F1 plus a cell assertion |
| S-4.3 file name · busy · BUT no second file | T-2 (name), T-3 (busy, guard) | T-2 F5; T-3 F6 |
| NFR-1 admin guard | T-1 | F7 |
| NFR-2 copy | T-3 | DoD grep: no English literal in the template diff |
| NFR-3 no logging | T-1, T-3 | DoD |
| NFR-4 first paint unchanged | T-3 | F1 |
| NFR-5 bilateral unchanged | T-1 | No file under `src/api/bilateral*` in the diff |
| NFR-6 coverage | all | CI gate |
| NFR-7 speed | T-3 HITL | Manual timing (P-10) |

## 6. Rollout & verification

- [ ] Commits `<emoji> <type>(<scope>) [ITSM-2153]: …`, with no apostrophes, `$` or quotes in the subject.
- [ ] The PR says `/api/bilateral/*` is unchanged and that "Contributing to W1/W2" now excludes Discontinued results (the value can drop).
- [ ] CI is green: server and client Jest, lint, build, SonarCloud.
- [ ] TEST: the W1/W2 list count equals the KPI. Record the before and after KPI value in `execution.md`.
- [ ] The ticket reply explains the Discontinued rule and the new lists.

## 7. Roll-back

1. Revert the WCP commits. This is read-only SQL with no data or migration change.
2. The KPI returns to counting Discontinued links, and the list endpoint and panel disappear.
