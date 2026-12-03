# Tasks — Bilateral center MDS export (CME)

> **Plan in one line:** server first (column map → batched repository → authorized endpoint), then client (catalog + workbook → menu and wiring), then a TEST check on real data. 5 tasks, about 900 LOC, 2 PRs.

## 1. Scope of this task list

| Field | Value |
|---|---|
| Spec | `bilateral/center-mds-export` · ITSM-1317 |
| Requirements | CME-R-1..R-7 · Design `design.md` (JUDGMENT: APPROVED, `judgment.md`) |
| Budget (tripwire, design §2) | 5 tasks · ~2,600 LOC · 10 review rounds (raised 2026-12-02 from ~900 / 8 at the CME-T-1 tripwire) |
| Skill Map | Server: `nestjs-feature`, `nestjs-data`, `nestjs-testing` · Client: `angular-developer`, `impeccable-bridge` |
| `skip-eligible` tasks | **none** |

## 2. Pre-flight checklist

- [ ] Work on a spec branch from `staging` (not on `qa-development-2026-ss`, which holds unrelated in-progress work)
- [ ] `docs/specs/bilateral/center-mds-export/` committed on that branch
- [ ] Server and client install cleanly; `npm run build` is green on both at baseline

## 3. Task list

### CME-T-1 — Column map and batched MDS repository

- **Status:** [x] PASS on attempt 2, 2026-12-01 (see `execution.md`)
- **Type:** server
- **Description:**
  - **First step (settles P-18, P-19 and judge B's R-4):** write the column map into `execution.md` before any code. It holds one line per §8.2 catalog key: `key → table.column, join path, is_active rule, multi-value order`. The map settles three open points:
    - the sub-national table the bilateral form writes (P-19)
    - the ToC owner-initiative rule and the `${DB_TOC}` name joins (P-16)
    - whether each `result.id` belongs to exactly one version
  - **Then:** implement `mds-export.repository.ts`. Its methods take `ids: number[]` and return rows keyed by `result_id`:
    - identity + scalars (version filter on `result` only, phase from plain `version.phase_name`)
    - one query per multi-value group
    - one or more queries per result type present
  - **If a column cannot be read set-based:** add a per-type sub-query, or drop the column with a recorded note and stop for the user (Pivot).
- **Implements:** CME-R-3, CME-R-4, CME-R-5 (server side), NFR Performance (bounded queries)
- **Files (expected):**
  - `onecgiar-pr-server/src/api/results/mds-export/mds-export.repository.ts`
  - `mds-export.repository.spec.ts`
  - `mds-export.types.ts`
- **Backend route:** `nestjs-data` (lead: SQL and repository) + `nestjs-testing`. `test-first` is not set.
- **Depends on:** —
- **Blocks:** CME-T-2
- **Estimate:** L
- **Review:** `full`. New SQL across about 15 tables, plus cross-schema DB_TOC
- **Verification:**
  - **Falsifier:** a fixture with 2 results × 3 countries and 2 ToC mappings. Correct output: countries as `"A; B; C"`, and both ToC mappings joined in id order. The mutations "drop the GROUP_CONCAT" and "take the first ToC row" each produce a different output on that fixture. A second fixture with 3 results checks that the query count does not grow with N (the spy call count stays the same for 3 vs 30 ids).
  - **Red run:** predicted — greenfield artifact (observed in CME-T-1). The spec is written first and must fail on the missing repository, quoted in `execution.md`.
  - **Disqualifier:** unit tests mock the query runner, so a green spec does **not** prove the SQL runs on real tables. That is covered only in CME-T-5. A column the map cannot place → Pivot, not a silent omission.
  - **Consumers:** none (no shared symbol changed; new files only)
- **Definition of done:**
  - [x] Column map in `execution.md`, every §8.2 key placed or explicitly dropped with the user's OK
  - [x] Spec green; red quoted; N-independence assertion green
  - [x] `npm run build` (server) green
  - [x] Commit: `✨ feat(bilateral-mds-export) [ITSM-1317]: add the batched MDS export repository [SPEC:bilateral/center-mds-export]`

### CME-T-2 — Authorized MDS export endpoint with per-version row scoping

- **Status:** [x] PASS on attempt 1, 2026-12-02 (see `execution.md`)
- **Type:** server
- **Description:** adds the DTO, the service and the controller route.
  - **DTO:** `centerId`; `versionIds` (1..10); `scope?` (`'bilateral'`); `resultIds` (1..5000, ints). `includeProjectTagging` is rejected.
  - **Service:**
    - Resolve the center with the list's rule: 0 matches → 404, more than 1 → 400.
    - Allow the request when `isUserAdmin` is true or `validationCenterPermissions(user.id, code)` passes; otherwise 403.
    - For each version, call `getResultsByBilateralCenter(code, v, false, scope)`.
    - Intersect with `resultIds`, then call the T-1 repository.
    - Assemble `MdsExportRow[]` in the client's id order, with `role` following the list's null rule.
    - Return `{ rows, excludedCount }`.
    - Log one line: center, versions, requested/exported/excluded counts, ms. No PII.
  - **Route:** `POST results/bilateral-center-results/mds-export` with `@UserToken()` and `@Body(new ValidationPipe({ whitelist, forbidNonWhitelisted, transform }))`.
- **Implements:** CME-R-2, CME-R-6, CME-R-5 (`0` kept, `null` stays `null`), NFR Security/Validation
- **Files (expected):**
  - `onecgiar-pr-server/src/api/results/mds-export/mds-export.dto.ts`, `mds-export.service.ts`, `mds-export.service.spec.ts`
  - `results.controller.ts` (one new route), `results.module.ts` (providers)
- **Backend route:** `nestjs-feature` (lead) + `nestjs-auth` (authorization check) + `nestjs-testing`. `test-first`: recommended (`tdd`), since authz and scoping are logic-heavy.
- **Depends on:** CME-T-1
- **Blocks:** CME-T-4, CME-T-5
- **Estimate:** M
- **Review:** `full` (auth plus a new API surface)
- **Verification:**
  - **Falsifier:** the service spec covers these cases:
    - (a) a role-9 user of center A asking for B → 403
    - (b) an admin → 200
    - (c) versions [v1, v2] where the scope mocks return {1,2} and {3}, with `resultIds` [1,3,99] → rows for 1 and 3, `excludedCount` 1
    - (d) mutation "use only `versionIds[0]`" → (c) loses row 3 and goes red
    - (e) mutation "skip the intersection" → 99 leaks (the repository mock returns it) and the test goes red
    - (f) a body with `includeProjectTagging` → 400 through the pipe
    - (g) an acronym that matches 2 centers → 400
  - **Red run:** predicted — greenfield artifact (observed in CME-T-2)
  - **Disqualifier:** if (d) or (e) stays green under its mutation, the spec is inert and must be rewritten before closing. A 403 that only the client prevents is not evidence; the test must hit the service.
  - **Consumers:**
    - `results.controller.ts` (route added; existing routes untouched)
    - `results.controller.spec.ts`, if it enumerates routes: one grep for the controller's route list, in the T-2 execution notes
- **Definition of done:**
  - [x] Cases (a)–(g) green; mutations (d) and (e) observed red, then reverted
  - [x] Swagger summary on the new route (centerId documented as a **code or acronym**)
  - [x] `npm run build` and server `npm test` green (CME suites green; 21 boot-crash suites + qa-catalog snapshot fail identically on a branch without CME code, Node 26 — see `execution.md`)
  - [x] Commit: `✨ feat(bilateral-mds-export) [ITSM-1317]: add the authorized MDS export endpoint scoped per phase [SPEC:bilateral/center-mds-export]`

### CME-T-3 — MDS field catalog and workbook builder (client)

- **Status:** [x] PASS on attempt 2, 2026-12-01 (see `execution.md`)
- **Type:** client
- **Description:** adds `mds-field-catalog.ts`, the design §8.2 catalog as ordered data, and `mds-workbook.ts`, a pure function `(rows, catalog) → ExcelJS.Workbook` that builds:
  - a Summary sheet
  - one sheet per type that has at least 1 row, in the catalog's sheet order
  - a bold, frozen header row
  - `null` → empty cell, numbers kept as numbers (`0` stays `0`)
- **Implements:** CME-R-3, CME-R-4, CME-R-5
- **Files (expected):** `onecgiar-pr-client/src/app/pages/bilateral/pages/bilateral-results-list/mds-export/mds-field-catalog.ts`, `mds-workbook.ts`, `mds-workbook.spec.ts`
- **Design route:** n/a. No UI: a pure data module.
- **Depends on:** — (it can run in parallel with T-1 and T-2, against the `MdsExportRow` shape in design §6)
- **Blocks:** CME-T-4
- **Estimate:** M
- **Review:** `checklist`
- **Verification:**
  - **Falsifier:**
    - (a) Rows of Policy change and Innovation development only → sheet names exactly `[Summary, Policy change, Innovation development]`. The mutation "build every type sheet" gives 6 sheets (Summary + the 5 type sheets of §8.2; corrected from "7" at execute time, 2026-12-01) and goes red.
    - (b) Each sheet's header row equals the catalog headers for that sheet, compared value by value against a fixture list copied from design §8.2. It is a static list, not derived from the catalog file.
    - (c) A row with `lead_contact_person: null` and `capdev_female: 0` → cell `''` and number `0`. The mutation `value || ''` turns the 0 into `''` and goes red.
  - **Red run:** predicted — greenfield artifact (observed in CME-T-3)
  - **Disqualifier:** if (b) derives its expected headers from the catalog file itself, it is tautological and must be replaced with the static fixture.
  - **Consumers:** none (new files only)
- **Definition of done:**
  - [x] Spec green, with reds quoted; client `npm run build` green
  - [x] Commit: `✨ feat(bilateral-mds-export) [ITSM-1317]: add the MDS field catalog and workbook builder [SPEC:bilateral/center-mds-export]`

### CME-T-4 — Export menu and MDS export wiring on the center list

- **Status:** [x] PASS on attempt 2, 2026-12-02 (see `execution.md`)
- **Type:** client
- **Description:**
  - **API method:** `POST_bilateralCenterMdsExport(body)` in `bilateral-api.service.ts`.
  - **Menu:** the Export button opens a `role="menu"` with **List (CSV)**, which calls the existing `exportCsv()` unchanged, and **MDS (Excel)**.
  - **MDS (Excel) states:**
    - hidden when `!canManageW3()`
    - disabled with a tooltip when the flat `filteredResults()` count is 0 or above 5,000 (the same signal the export uses, not `totalCount()`)
    - busy while `mdsExporting`
  - **`exportMds()`:** sends the ids from `filteredResults()`, `selectedPhaseIds()` and `fetchScope()`; builds the workbook with T-3; calls `saveAs` with `bilateral-mds-<ACRONYM>-<PHASE|multi-phase>-<YYYY-MM-DD>.xlsx`.
  - **Toasts (`PrToastService`):** an error toast on failure (busy state is cleared); an info toast when `excludedCount > 0`.
  - **Keyboard:** arrow keys, Enter and Escape, with focus returning to the button. The menu closes through the existing document listeners.
- **Implements:** CME-R-1, CME-R-2 (client side), CME-R-6 (hidden option), CME-R-7, NFR Accessibility
- **Files (expected):** `bilateral-results-list.component.html`, `.ts`, `.scss` (if needed), `.spec.ts`, `shared/services/api/bilateral-api.service.ts`
- **Design route:** existing page · mode `product` · `ENV-1` · reuses `rc-btn--primary` and the `pr-row-menu` pattern · platform: web. Evidence sentence for Done: "the menu renders with the page's existing button and menu styles, checked at 1440 px and 390 px".
- **Depends on:** CME-T-2 (contract), CME-T-3
- **Blocks:** CME-T-5
- **Estimate:** M
- **Review:** `full`. It changes a DOM hook (the Export button) that existing tests use.
- **Verification:**
  - **Falsifier:**
    - (a) `canManageW3` false → no MDS item in the DOM.
    - (b) Two phases selected, filtered rows {1,3} → the API spy receives `versionIds` = both and `resultIds` = [1,3]. The mutation "send `selectedPhase()` only" goes red.
    - (c) API error → toast called and `mdsExporting()` false.
    - (d) 0 rows → item disabled; 5,001 rows → item disabled and the API spy not called. The mutation "check `totalCount()` instead" goes red on a fixture where the group count differs from the row count.
    - (e) **CSV unchanged:** the existing `exportCsv` specs (`:496`, `:510`, `:2181`) still pass without edits.
  - **Red run:** predicted — greenfield artifact (observed in CME-T-4) for (a)–(d). Not applicable to (e), which is a regression guard and is green before and after.
  - **Disqualifier:** if any existing `exportCsv` spec has to be edited to pass, the CSV path changed, which violates CME-R-1. Stop and report. A presence check of the menu item does not prove it is keyboard-operable; that needs the manual check in T-5.
  - **Consumers:** `bilateral-results-list.component.spec.ts:496, 510, 2181` (`exportCsv`). Cypress: `grep -rln "Export CSV|rc-btn--primary" cypress` → 0 files (design P-12).
- **Definition of done:**
  - [x] Specs (a)–(e) green; client `npm run build` green; lint clean
  - [x] New user-facing strings follow the page's existing copy pattern
  - [x] Commit: `✨ feat(bilateral) [ITSM-1317]: turn Export into a menu with List CSV and MDS Excel on the center list [SPEC:bilateral/center-mds-export]`

### CME-T-5 — Real-data check on TEST (HITL)

- **Status:** [x] PASS, 2026-12-02 (see `execution.md`)

- **Type:** rollout
- **Description:** with the two PRs deployed to TEST, as a CIP center user, an admin, and another center's user:
  1. Export with one phase, then with two phases. The Summary row count equals the list count each time.
  2. For 1 result of each type, compare every cell with the result's detail page.
  3. Time 3 runs on CIP's full list; target ≤ 15 s for 500 results (P-20).
  4. The other center's user does not see the option, and a forced request gets 403.
  5. Keyboard-only use of the menu.
  6. The CSV is unchanged.

  Record the evidence in `execution.md`.
- **Implements:** CME-R-1..R-7 (real data), NFR Performance; settles P-20, and confirms the T-1 SQL on real tables
- **Files (expected):** `docs/specs/bilateral/center-mds-export/execution.md` (evidence only)
- **Depends on:** CME-T-4
- **Blocks:** —
- **Estimate:** S
- **Review:** `checklist`
- **Verification:**
  - **Falsifier:** any cell that differs from the detail page; a row count different from the list; a 200 for the other center's user.
  - **Red run:** n/a (no test gate; manual check)
  - **Disqualifier:** if the 3 timing runs vary by more than 30 %, report the spread, not a single number. If a column is wrong for a whole type, reopen T-1 (Pivot); do not patch the client.
  - **Consumers:** none (no shared symbol changed)
- **Definition of done:**
  - [x] Checks 1–6 recorded with screenshots or cell values
  - [x] Reply drafted for Nicoleta (ITSM-1317)

## 4. Dependency graph

```mermaid
graph LR
  T1[CME-T-1 repository] --> T2[CME-T-2 endpoint]
  T3[CME-T-3 catalog + workbook] --> T4[CME-T-4 menu + wiring]
  T2 --> T4
  T4 --> T5[CME-T-5 TEST check]
```

No cycles. T-3 can run in parallel with T-1 and T-2.

## 5. Coverage (scenario level)

| Requirement · scenario / clause | Owner |
|---|---|
| R-1 List CSV unchanged · BUT no new endpoint | T-4 (e) |
| R-1 MDS only when *Can export* | T-4 (a) |
| R-2 Every status | T-2 (c: scope from the list query, no status filter), T-5 #1 |
| R-2 Several phases · BUT no phase dropped | T-2 (c, d), T-4 (b), T-5 #1 |
| R-2 Filters respected · BUT no hidden rows | T-4 (b: sends only the `filteredResults` ids), T-5 #1 |
| R-3 Summary columns and order | T-3 (b) |
| R-3 Multi-value `; ` · AND IT MUST one row per result | T-1 falsifier, T-3 (b) |
| R-3 Conditional field always a column | T-3 (b) |
| R-4 Type sheets · BUT no empty sheet | T-3 (a) |
| R-5 Blank · BUT no placeholders · AND IT MUST keep 0 | T-3 (c), T-2 (row assembly) |
| R-6 Option hidden | T-4 (a) |
| R-6 Other center (forced) → 403 | T-2 (a), T-5 #4 |
| R-6 Result outside center · AND IT MUST NOT leak | T-2 (c, e) |
| R-7 File name, single phase and `multi-phase` | T-4 (b) and DoD |
| R-7 Server error · BUT not stuck busy | T-4 (c) |
| R-7 Empty scope | T-4 (d) |
| R-7 Too many results · BUT no request | T-4 (d) |
| NFR Performance | T-1 (N-independence), T-5 #3 |
| NFR Security / Validation | T-2 (a, f, g) |
| NFR Accessibility | T-4 (keyboard), T-5 #5 |

## 6. Rollout & roll-back

- **PR 1:** server (T-1, T-2), into `staging`. It adds a route only, with no migration.
- **PR 2:** client (T-3, T-4), into `staging`, after PR 1.
- **Roll-back:** revert PR 2. The CSV comes back as a single button, and the unused endpoint is harmless. Then revert PR 1 if needed.
- **Follow-ups (not tasks here):**
  - bug for the list endpoint's center check
  - `docs/context-ai/mds.md` refresh at archive
  - PPU access, if business asks
