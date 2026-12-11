# Design — Projects behind the W3/Bilateral KPIs (ITSM-2153, child 2)

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail` |
| Requirements | `./requirements.md` (WCP-R-1..R-4, NFR-1..7) |
| Depth | Standard |
| Verified at | `28a7308ff` |
| Exploration | One read-only scout (citations as run), plus the architect's own reads (Premise Ledger) |
| Stack skills | `nestjs-data`, `nestjs-testing` (Skill Map lists `nestjs-expert`, not installed), `angular-developer`, `spartan`, `tailwind-design-system` (project Skill Map) · `impeccable-bridge` for the UI task |

## 2. Executive Summary

The server gets one new admin read, `GET portfolio/bilateral-projects/list?versionId=`, which returns every mapped project of the phase. Each project comes with its flags, owner Center, mapped P/As and its linking live W1/W2 results. It is built from the **same** per-project facts and the **same** "mapped" test that already produce the KPIs, so a list can never disagree with its number. The `has_w1w2` predicate gains the Discontinued exclusion. The client block fetches the list lazily the first time a KPI is opened, caches it per version, filters it per KPI and exports it with the shared `exportExcelSheets` from child 1.

## 3. Architecture Overview

| Layer | Today | After |
|---|---|---|
| Repository `getPortfolioProjectFacts` | Per-project flags; `has_w1w2` without a status condition | Same row shape (no new columns, J-6); `has_w1w2` excludes Discontinued |
| Repository (new) `getPortfolioProjectNames` | — | (id, short_name, full_name) for a given id list (mapped projects only; the aggregate path never pays for the TEXT columns, J-6) |
| Repository (new) `getPortfolioProjectW1w2Results` | — | Distinct (project id, result code, title, lead P/A code or null, status name or null) for live W1/W2 links of the version |
| Service | `getPortfolioBilateralProjects` aggregates the rows | Same aggregate. The "is mapped" test moves to one private helper that both methods use. New `getPortfolioBilateralProjectList` builds the list |
| Controller | `GET portfolio/bilateral-projects` | Plus `GET portfolio/bilateral-projects/list`, same roles and guard |
| Client `projects-block` | Counts only | KPI cards become toggle buttons. A list panel under the KPIs, lazily loaded, with an Export button |

## 4. Extended Directory Structure

- `onecgiar-pr-server/src/clarisa/clarisa-projects/clarisa-projects.repository.ts` (+ spec): predicate change, bind-order docblock at `:82-84` updated, two new methods. Spec edits owed by T-1 (J-1):
  - the test at `:145-153` "applies no status filter to the W1/W2 probe" is rewritten and retitled (W1/W2 probe excludes Discontinued);
  - `:147` SQL slice, `:152` `r.status_id` count 4 → 6 (the mirrored condition names `r.status_id` twice; corrected at execute time, WCP-T-1), `:158` `?` count 12 → 13, the params test at `:85-88` (its title lists the bind order) gains the Discontinued bind after the `Result`/version pair, in both the title and the `toEqual`.
  - The mapping `toEqual` at `:182` is unchanged, because the row shape is unchanged (J-6).
- `onecgiar-pr-server/src/api/results-framework-reporting/`:
  - `results-framework-reporting.controller.ts` (+ `.controller.spec.ts`): new route; the existing route's `@ApiOperation` text at `:359` "(no status filter)" is corrected (J-2); spec asserts `@Roles` and `ValidRoleGuard` metadata on the new route
  - `results-framework-reporting.service.ts` (+ spec): new method and shared mapped helper
  - `dto/portfolio-bilateral-project-list.dto.ts` (NEW)
  - `dto/portfolio-bilateral-projects.dto.ts` (existing): the `w1w2Contributors` `@ApiProperty` description at `:21` "(no status filter)" is corrected to "excluding Discontinued" (JR-2)
- `onecgiar-pr-client/src/app/shared/services/api/results-api.service.ts` (+ spec): `GET_PortfolioBilateralProjectList`
- `onecgiar-pr-client/src/app/shared/interfaces/portfolio-bilateral-projects.interface.ts`: list types added
- `.../portfolio-overview/components/projects-block/`:
  - `projects-block.component.{ts,html,spec.ts}`
  - `projects.list.ts` + spec (NEW: pure KPI filter, row view and export builders)
- `onecgiar-pr-client/src/app/internationalization/portfolio-overview.copy.ts`: `projects` group gains the list and export keys (J-9): toggle aria labels, panel heading, loading, error, `retry`, empty "No projects for this figure", `showAll(n)`, `noStatus` "No status", `noLead` "None", `unassigned` (reuse if present), Yes/No, export label/exporting, sheet names, every column header, and the KPI help text sentence "Discontinued W1/W2 results are not counted" (J-2)
- `.../portfolio-overview/CLAUDE.md` (W3/Bilateral projects section)

## 5. Data Model

No schema change and no migration. Read only.

| Field (list item) | Source |
|---|---|
| `id` | `clarisa_projects.id` |
| `code` | `clarisa_projects.short_name` (from `getPortfolioProjectNames`) |
| `name` | `clarisa_projects.full_name` (same) |
| `ownerCenter` `{code, acronym}` or null | `resolveProjectOwnerCenter(row, centerIndex)` returns `{code, institutionId}` (`project-owner-center.util.ts:60-79`); the acronym is looked up through `centerIndex` exactly as the By Center bucket does at `service.ts:1200-1206` (J-5) |
| `programCodes` | normalised approved mapping codes, sorted (the same set that decides "mapped") |
| `hasBilateral`, `hasW1w2` | facts row flags |
| `w1w2Results[]` `{resultCode, title, leadProgramCode: string \| null, statusName: string \| null}` | new repository read; empty unless `hasW1w2` |

`w1w2Results` rule (J-3):
- Links: `results_by_projects.is_active = 1`, `result.is_active = 1`, `source = 'Result'`, `version_id = ?`, status null or not Discontinued. Same predicate as the amended `has_w1w2`.
- One row per distinct (project id, result id): `SELECT DISTINCT`, so duplicate active links collapse.
- Lead P/A: a scalar sub-select picking `MIN(clarisa_initiatives.official_code)` over `results_by_inititiative` rows with `initiative_role_id = 1` and `is_active = 1`. No lead → `null` (the result still appears; never an INNER JOIN).
- Status: `result_status.status_name` through a LEFT JOIN on `result_status_id = r.status_id`; a null status → `null`.
- Order: project code, then result code.
- If a project has `hasW1w2 = true` and the read returns no row for it (the two reads ran on different data), the project still appears with an empty results list (J-8); the client shows "No live W1/W2 results".

## 6. API Design

`GET api/results-framework-reporting/portfolio/bilateral-projects/list?versionId=`

- Roles ADMIN and APPLICATION, `ValidRoleGuard`, `ResponseInterceptor`: copied from the sibling route (WCP-NFR-1).
- `versionId` is parsed exactly as the sibling route parses it (empty, non-numeric or non-positive means absent).
- Response: `{ versionId, phaseYear, projects: ListItem[] }`. Only mapped projects, ordered by project code.
- Errors follow the sibling: 4xx passes through, anything else becomes a generic 500 with no data in the log (WCP-NFR-3).
- The existing `GET portfolio/bilateral-projects` response shape is unchanged. Its `w1w2Contributors` values change only through the Discontinued rule (WCP-R-1).

## 7. Backend Module Design

- **Backend route** (per decision, `software-architect` → `backend-routing.md`): `lead: nestjs-data · stack: TypeORM raw query (project convention), nestjs-testing · test-first: yes`.
- **Shared mapped test (WCP-DD-2):** the loop at `service.ts:1167-1176` normalises the approved codes and skips the empty ones. That check moves into one private helper, which returns the normalised codes or none. The aggregate and the list both call it, so R-2 holds by construction.
- **List method:** resolve the version as `getPortfolioBilateralProjects` does, load the facts and the Center index, and keep the mapped rows. Then run two queries:
  - names, for the mapped ids;
  - W1/W2 results, **for the ids of mapped projects with `hasW1w2`**, as one `IN` list.

  An empty id list skips its query. Group the results by project id.
- **Same-fixture test (J-8):** a service test feeds one facts fixture to both methods. It asserts that the list's `hasW1w2` project count equals `totals.w1w2Contributors`, and likewise for mapped and `withBilateralResults`.
- **Predicate change (WCP-DD-1):** add `AND (r.status_id IS NULL OR r.status_id <> ?)` to the `has_w1w2` EXISTS, with `ResultStatusData.Discontinued.value` bound right after the `Result`/version pair. Wording and parameter style mirror `has_bilateral` at `:104-114`. The bind-order docblock (`repository.ts:82-84`) and the Swagger text (`controller.ts:359`) are updated in the same task (J-2).

## 8. Frontend / UX Component Architecture

- **Page mode:** existing admin dashboard block (Portfolio Overview). **Environment class:** `ENV-2`, an existing in-product surface with a design system (Spartan/Helm, `--pr-*` tokens, `docs/ux-ui/design.md` §7–§8). Direction: reuse the block's own KPI card look and the contribution-requests list look. No new visual language.
- **KPI cards → toggle buttons:** each card becomes a `<button type="button">` that keeps the card styling, with `aria-expanded`, `aria-controls` pointing at the panel, the token focus ring and a small chevron. The card test ids `projects-kpi`, `projects-kpi-with-bilateral` and `projects-kpi-w1w2` move onto the `<button>` (the card element itself becomes the button, so the element carrying the id is the same card), and the inner `projects-kpi-value` / `projects-kpi-percent` spans stay inside it. Existing selectors such as `[data-testid=projects-kpi-w1w2] [data-testid=projects-kpi-value]` (`projects-block.component.spec.ts:148`) keep working unchanged (J-10). No separate toggle id is added.
- **State:** `openKpi` signal (`null | 'mapped' | 'withBilateral' | 'w1w2'`), `listStatus` (`idle | loading | ready | error`), and the list cached by `versionId`. A version change resets the cache and closes the panel (S-3.2). The first open triggers the fetch, and later opens reuse the cache. `switchMap` cancels a stale fetch (S-2.4 "no stale rows"). The block's existing request is untouched (WCP-NFR-4).
- **Panel:** under the KPI grid and above the tabs. Heading = the KPI label plus the count, the whole-portfolio caption when filters are active (S-3.1), the Export button (right, outline, the CRX control), and a list.
  - **W1/W2 list rows:** project code and name, then owner Center ("Unassigned" when null) and P/As as a muted line, then a nested list of results: code link, title, lead P/A ("None" when null) and a status chip ("No status" when null). A project with no result rows shows "No live W1/W2 results" (J-8).
  - **Mapped / With W3 rows:** project code and name, owner Center, P/As, and two Yes/No chips.
  - **Long lists (S-2.6, J-4):** the heading always shows N. The panel shows the first 50 projects with a "Show all (N)" button (`projects-list-show-all`), as the Selection breakdown "Show all" does. The export always holds every row.
- **States:** loading line, error line with a Retry button (refetches the list only), empty "No projects for this figure" (S-2.4, S-2.5). Test ids: `projects-list-panel`, `projects-list-row`, `projects-list-loading`, `projects-list-error`, `projects-list-empty`, `projects-list-export`, `projects-list-show-all`.
- **Export:** pure builders in `projects.list.ts` produce one `ExcelSheetSpec` per KPI:
  - W1/W2: one row per (project, result) pair (S-4.1);
  - the others: one row per project with Yes/No (S-4.2).
  - File name per S-4.3.
  - The handler pattern is copied from child 1: lazy `Injector` lookup of `ExportTablesService` (CRX-DD-7), early return, `exporting` signal, `finally`.
- **Responsive:** the KPI grid already stacks at 390 px. The panel rows wrap and the result sub-rows stack.

## 9. Shared Contracts or Package Extensions

- Client interface: `PortfolioBilateralProjectListItem` and the response type are added to `portfolio-bilateral-projects.interface.ts`. The existing types are unchanged.
- Reuses `ExportTablesService.exportExcelSheets` and `ExcelSheetSpec` (child 1, no change) and `resultUrl(code, versionId, origin)` from `results-detail.rows.ts:180` (no change).
- **Link inputs (J-5):** the row-view and export builders take a context `{versionId, origin}`:
  - `versionId` is the list response's `versionId`, never a per-row field;
  - `origin` is `globalThis.location?.origin ?? ''`, read in the component as the contribution-requests block does (`contribution-requests-block.component.ts:48`, used at `:180`).

  Screen link and export hyperlink both call `resultUrl` with the same inputs (S-4.1).

## 10. Design Decisions

| ID | Decision | Why | Rejected |
|---|---|---|---|
| WCP-DD-1 | Exclude Discontinued from `has_w1w2` | Owner default for R-1. It matches `has_bilateral`, and the list must not show results the KPI should not count | Keep the KPI as is and filter only the list: the list would then disagree with the KPI (R-2 / proposal R-2) |
| WCP-DD-2 | One private "mapped codes" helper shared by aggregate and list | The list count equals the KPI by construction, not by a duplicated rule | Re-derive in the list method: two rules can drift |
| WCP-DD-3 | A separate list endpoint, fetched lazily on first KPI open | Keeps the block's first paint and payload as today (NFR-4). The list (size unverified, back-computed ~1,000 for 2026 PROD, P-10) is only paid for when asked | Embed the list in the existing response: every page load would pay for it, and the response shape changes for its 14 readers (P-6) |
| WCP-DD-4 | One endpoint for the three KPIs; the client filters by flag | One cache, one request per version. The KPI subsets are flags on the same rows | Three endpoints or a `kpi` query param: more surface for no gain |
| WCP-DD-5 | The list is portfolio-wide, like the KPI totals (S-3.1) | The number on the card and the list under it must match | Narrow by page filters: list ≠ card number |
| WCP-DD-6 | The W1/W2 export has one row per (project, result) | Filterable in Excel; no multi-value cells for results | One row per project with joined results: unreadable for analysis |
| WCP-DD-7 | KPI cards become buttons (`aria-expanded`) | Keyboard and screen-reader operable (S-2.3) | A separate "View list" link per card: duplicated affordance |

### 10.1 Reversion challenge — WCP-DD-1 ("what does removing Discontinued results from `has_w1w2` break?")

It reverts delivered behaviour, because the KPI value can drop. Answers:
1. **Repository spec.** Five assertions in `clarisa-projects.repository.spec.ts` encode the old rule, and they turn red (J-1):
   - the test at `:145-153`, titled "applies no status filter to the W1/W2 probe", with its `:150` `not.toContain('status_id')`;
   - `:152` `r.status_id` count 4;
   - `:158` `?` count 12;
   - the params title and `toEqual` at `:85-88`.

   All are updated **in the same task** as part of the change, not as a regression. The first one is rewritten and retitled.
1b. **Stale prose.** The repository bind-order docblock (`:82-84`), the existing route's Swagger description (`controller.ts:359`, "(no status filter)") and the DTO `@ApiProperty` text (`portfolio-bilateral-projects.dto.ts:21`, "(no status filter)") state the old rule, and are updated in T-1 (J-2).
2. **Service spec.** The service spec fixtures feed `hasW1w2` booleans and never see SQL, so they are unaffected.
3. **Bilateral module.** It has its own `has_w1w2` reads (`bilateral-projects.service.ts`) on a different code path, so it is unaffected (P-6).
4. **Users and the help text.** The phase's W1/W2 count may fall. The ticket reply says so. The KPI help text gains "Discontinued W1/W2 results are not counted".

## 11. Premise Ledger

Count: 11 verified · 1 UNVERIFIED (Low: 1).
Blast-radius triggers:
- `live-path` fires (the user action "open the W3 block"), with row P-1.
- `shared-state` fires (the `has_w1w2` flag is read by totals, per-P/A and per-Center counts), with row P-4.
- `consumer` fires (stored-field semantics of `w1w2Contributors`; the facts row type keeps its shape, J-6), with rows P-5 and P-6.

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | Opening the W3/Bilateral block calls `GET portfolio/bilateral-projects`. The controller routes it to `getPortfolioBilateralProjects`, which reads `getPortfolioProjectFacts` | live-path | `projects-block.component.ts:119` → `results-api.service.ts:1743-1749` → `controller.ts:352-388` → `service.ts:1105,1126-1130` → `clarisa-projects.repository.ts:86` | 28a7308ff | The predicate change is in the wrong place (DD-1) — High | — |
| P-2 | `has_w1w2` has no status condition, while `has_bilateral` excludes status 4 | existence | `clarisa-projects.repository.ts:104-114` vs `:115-124` (read in session) | 28a7308ff | R-1 is unnecessary (DD-1 dropped) — Low | — |
| P-3 | The KPI totals count only rows whose normalised approved codes are non-empty | location | `service.ts:1167-1178` (`codes.size === 0` → `continue` before `addProject(totals, …)`) | 28a7308ff | The list filter differs from the KPI (DD-2) — High | — |
| P-4 | `row.hasW1w2` is read for totals (`:1178`), per-P/A counts (`:1182`) and per-Center buckets (`:1210`). All three change together with the SQL flag | shared-state | `service.ts:1178`, `:1182`, `:1210` (`addProject(bucket.counts, row.hasBilateral, row.hasW1w2)`), read in session | 28a7308ff | Center or P/A counts disagree with the totals — Low | — |
| P-5 | Readers of `has_w1w2` / `hasW1w2` / `w1w2Contributors` | consumer | `grep -rnE "has_w1w2\|hasW1w2\|w1w2Contributors" onecgiar-pr-server/src onecgiar-pr-server/test onecgiar-pr-client/src onecgiar-pr-client/cypress`. Hits: server repo 3, repo spec 5, service 7, service spec 13, dto 1; client interface 1, projects-block ts 2 / html 3 / spec 1, charts 3 / spec 3, format 2 / spec 1, CLAUDE.md 1. Cypress 0 (scout, as run) | 28a7308ff | Unlisted reader breaks — Low | — |
| P-6 | Readers of the facts row type and of the DTO: 14 files (server dto, controller + spec, service + spec, repository + spec, constants comment; client CLAUDE.md, projects-block ts + spec, interface, results-api service + spec). The bilateral module's `has_w1w2` is a separate path (`bilateral-projects.service.ts`, P-5 grep) | consumer | `grep -rlwE "PortfolioBilateralProjects\|PortfolioBilateralProjectsResponseDto\|BilateralProjectCountsDto\|BilateralProjectsByProgramDto\|BilateralProjectsByCenterDto\|GET_PortfolioBilateralProjects\|getPortfolioProjectFacts\|PortfolioProjectFactsRow\|getPortfolioBilateralProjects" onecgiar-pr-server/src onecgiar-pr-client/src onecgiar-pr-client/cypress` piped to `wc -l` → 14 (architect, as run after J-7) | 28a7308ff | A reader breaks; row shape is now unchanged (J-6) — Low | — |
| P-7 | `resolveProjectOwnerCenter(row, centerIndex)` needs only `organizationCode` and `sourceCenterAcronym` from the facts row and returns `{code, institutionId}`; the acronym comes from `centerIndex.byCode.get(code)?.clarisa_institution` | location | `api/bilateral/utils/project-owner-center.util.ts:60-79`; used at `service.ts:1196`; acronym lookup `service.ts:1200-1206` (read in session) | 28a7308ff | The list needs another owner source — Low | — |
| P-8 | A project's code and name are `clarisa_projects.short_name` and `full_name` | data-env | `clarisa-projects.entity.ts:20-24` | 28a7308ff | Wrong columns in the list — Low | — |
| P-9 | Lead P/A is `results_by_inititiative.initiative_role_id = 1`; the status label is `result_status.status_name` joined on `result_status_id = r.status_id` | data-env | `repository.ts:20-21` comment (1 primary), `result-status.entity.ts:5-14`, join pattern `ipsr.repository.ts:319` | 28a7308ff | Wrong lead or status cell — Low | — |
| P-10 | The 2026 PROD mapped list is about 1,000 projects and opens and exports in ≤ ~2 s | data-env | UNVERIFIED — confirm at source before relying on it (back-computed from "35 = 3.5% of mapped" in the ticket screenshot; numbers from images are not sources) | — | Panel paging or export needs rework — Low | HITL timing on prtest, owner Santiago |
| P-11 | The repository spec pins the old W1/W2 rule in five places: the test at `:145-153` (with `:150` and `:152`), `:158` and the params test at `:85-88` | existence | `clarisa-projects.repository.spec.ts:85-88`, `:145-153`, `:158` (read in session after J-1) | 28a7308ff | T-1 misses a red spec — Low | — |
| P-12 | `results_by_projects` and `results_by_inititiative` carry no uniqueness guarantee the design can rely on for one row per (project, result) or one lead per result | data-env | Design does not rely on one: `DISTINCT` on (project, result) and a `MIN()` scalar lead sub-select (§5, J-3); a fixture with duplicate links and one with no lead pins it | 28a7308ff | Duplicate or dropped export rows — Low | — |

## 12. Budget (Step 2.4)

| Measure | Expected |
|---|---|
| Tasks | 3 (T-1 server: predicate, prose, two reads, list endpoint; T-2 client: data, interface, pure list/export builders; T-3 client: KPI toggles, panel, export button, copy, docs) |
| LOC (incl. tests) | ~850 (server prod ~160, server tests ~240; client prod ~180, client tests ~270), re-sized after J-1/J-3/J-8/J-9 |
| Review rounds | 4 (one per task + one margin) |

Above Standard's typical size, but each task stays one focused session. Tripwire: stop and escalate above 5 tasks, ~1,100 LOC or 6 review rounds.

**Tripwire amendment (2026-12-10, owner Santiago Sanchez, in chat: "Sigue"):** after WCP-T-1 measured 838 LOC, the projected total of about 1,290 exceeds the ~1,100 tripwire. The owner chose to continue, and the LOC tripwire is raised to **~1,500**. The task and review-round tripwires are unchanged (5 / 6).
