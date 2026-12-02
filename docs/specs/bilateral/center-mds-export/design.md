# Design — Bilateral center MDS export (CME)

> **In one line:** a new authorized `POST` in the results module resolves the center once and recomputes its row set for **every selected phase**. It keeps only the result ids the list sent and returns MDS **rows as JSON**, read with a bounded number of batched queries. The client turns those rows into a multi-sheet `.xlsx` with the `exceljs` and `file-saver` it already has. Nothing streams binary through the API, and the per-result bilateral summary builder is not used.

## 1. Document Control

| Field | Value |
|---|---|
| Spec | `bilateral/center-mds-export` (CME) · ticket ITSM-1317 |
| Depth | Standard |
| Verified at | `537f19204` (branch `qa-development-2026-ss`) |
| Requirements | CME-R-1..R-7 (`requirements.md`, amended in judgment round 1) |
| Skills | Backend: `nestjs-feature`, `nestjs-data` · Frontend: `angular-developer`, `impeccable-bridge` (menu polish only) |
| Exploration | Delegated to a scout. Findings are cited as run |
| Review | judgment-day round 1 → fixes C-1..C-10, S-1, S-2 applied here (`judgment.md`) |

## 2. Executive Summary

| Concern | Decision |
|---|---|
| Where the file is built | Client (DD-2). The server returns rows |
| How data is read | New MDS export repository: set-based queries over `IN (:ids)`. The query count is bounded and does not depend on the number of results (DD-3) |
| Which rows | The server resolves the center once and runs `getResultsByBilateralCenter` per requested version. It intersects the result with the sent ids (DD-4) |
| Who may export | Admin, or a role-9 user of that center. The option is hidden for everyone else (DD-5) |
| Which columns | The §8 catalog, which mirrors each section's MDS tracker declarations (DD-1) |
| UI | Export becomes a two-option menu on the page's existing menu pattern (DD-6) |

**Budget (tripwire):** 5 tasks · about 2,600 LOC including tests · 10 review rounds. Raised 2026-12-02 by Santi at the CME-T-1 tripwire (actual ~1,700 LOC after 2 of 5 tasks; see `execution.md`). Previous: ~900 LOC / 8 rounds (server ~500, client ~400), itself raised from 750 / 7 after judgment round 1.

## 3. Premise Ledger

**Count:** 17 verified · 3 `UNVERIFIED` (1 High, 2 Low).
**Blast-radius triggers fired:**
- `live-path`: the user action *pick MDS (Excel)* (P-1).
- `consumer`: the Export button DOM hook and `exportCsv` (P-12).
- `shared-state`: not fired. The list's signals (`filteredResults`, `selectedPhaseIds`, `canManageW3`) are read and never written. Only new state is added.

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | The list's Export button calls client-only `exportCsv()` over `visibleColumns()` × `filteredResults()` | live-path | Route `/bilateral/:acronym` → `bilateral-routing.module.ts:8` → `bilateral-results-list.component.html:306` `(click)="exportCsv()"` → `.ts:1432-1452` | 537f19204 | Wrong surface; DD-6 retargets (High) | — |
| P-2 | The list endpoint returns every status: its WHERE has no status condition (it inner-joins active result types and statuses) | data-env | `result.repository.ts:4417-4430` | 537f19204 | CME-R-2 needs another row source (High) | — |
| P-3 | List rows include `source='Result'` (W1/W2) results as well as `'API'` | data-env | `result.repository.ts:4418`; `results.controller.ts:871` | 537f19204 | DD-3 could reuse `BilateralService.findOne`, which 404s non-API rows (`bilateral.service.ts:943-945`) (High) | — |
| P-4 | The bilateral summary builder has no bulk path | existence | `bilateral.service.ts:980-991, 1166-1178, 1262-1266` = `Promise.all(map(findOne))` (re-run by judge B) | 537f19204 | DD-3 could reuse it (Low) | — |
| P-5 | `ResponseInterceptor` wraps non-array bodies, so a binary response would break | other | `shared/Interceptors/Return-data.interceptor.ts:21-30`; `results.controller.ts:45` | 537f19204 | DD-2 could stream the xlsx (Low) | — |
| P-6 | The MDS fields are exactly what the sections pass to `setSectionFields` (labels in §8). `docs/context-ai/mds.md` is stale | location | Under `onecgiar-pr-client/src/app/pages/bilateral/components/`: `section-general-info…ts:360-367` · `bilateral-annual-updating…ts:315-342` · `section-contributors…ts:1008-1035` · `section-toc…ts:601-645` · `section-geography…ts:676-716` · `section-evidence…ts:632-644` · `section-type-specific/type-knowledge-product…ts:270-290` · `…/type-innovation-use…ts:999-1027` · `…/type-innovation-dev…ts:377-401` · `…/type-capacity-sharing…ts:269-277` · `…/type-policy-change…ts:226-233` | 537f19204 | The §8 columns change (High) | — |
| P-7 | Admin check: `RoleByUserRepository.isUserAdmin(userId)` returns a truthy value for admins and null when there are no rows | existence | `auth/modules/role-by-user/RoleByUser.repository.ts:20-48` | 537f19204 | DD-5 needs a new check (Low) | — |
| P-8 | Center check: `validationCenterPermissions(userId, centerCode)` = role 9 + `center_id` + active. The same admin-then-center order exists in `bilateral-handoff.service.ts:148-157` | existence | `RoleByUser.repository.ts:455-478` | 537f19204 | DD-5 needs a new check (Low) | — |
| P-9 | There is no PPU role check in the server or the client | existence | `grep -rnE "\bPPU\b\|isPPU\|is_ppu"` over `onecgiar-pr-server/src` and `onecgiar-pr-client/src/app` (non-spec): 0 relevant hits (judge B re-ran it) | 537f19204 | PPU could be allowed (Low) | — |
| P-10 | `ctx.centerId` is a center **code** and falls back to the **acronym**. The list SQL resolves either with `cc.code = ? OR ci.acronym = ?`, and also uses the raw value in `rcx.center_id = ?` | data-env | `bilateral-results-list.component.ts:766-775`; `result.repository.ts:4272-4276, 4295` | 537f19204 | DD-5 resolution changes (High) | — |
| P-11 | The client has `exceljs` and `file-saver` | existence | `onecgiar-pr-client/package.json:56-57`; `export-tables.service.ts:528` | 537f19204 | DD-2 adds a dependency (Low) | — |
| P-12 | The only consumers of the Export button and `exportCsv` are the component spec | consumer | `grep -rn "Export CSV\|exportCsv"` over `onecgiar-pr-client` (excluding node_modules): html:274,306,308 · spec:496,510,2181 · `programme-results.component.ts:1711` (a comment). `grep -rln "Export CSV\|rc-btn--primary" cypress` → 0 files | 537f19204 | More tests to update (Low) | — |
| P-13 | The list is multi-phase: one `GET` per id in `selectedPhaseIds`, merged by `forkJoin`. It sends only `scope` and never `includeProjectTagging` | data-env | `bilateral-results-list.component.ts:783-803` | 537f19204 | The single-version body drops rows; CME-R-2 breaks (High) | — |
| P-14 | `canManageW3()` = `rolesService.isAdmin`, or any Center-level role of the user matches the list's center. This is equivalent in practice to the server's role 1 / role 9 rule; if a non-role-9 center-level role exists, that user sees the option and gets a 403 (the server stays authoritative) | existence | `bilateral-results-list.component.ts:443-448` | 537f19204 | DD-5's hide rule needs a new signal (Low) | — |
| P-15 | Child tables (`evidence`, `result_country`, `result_region`, `results_center`) have no `version_id`; they do have `is_active` | data-env | `grep -c version_id` on their entity files → 0 each; `grep -c is_active` → 2 each (architect re-run, judgment S-2) | 537f19204 | Queries filter by a column that does not exist (High) | — |
| P-16 | ToC names are read by cross-schema SQL on the same connection (`${env.DB_TOC}.toc_results`, `toc_results_indicators`) | location | `contribution-to-indicators/repositories/contribution-to-indicator-result.repository.ts:44-48`; `results-toc-results.service.ts:978` | 537f19204 | ToC names need an API call (High) | — |
| P-17 | The phase name comes from plain `version.phase_name`. The list's `phase_name` at `:602, :757` is concatenated with the portfolio acronym, so the Phase column must not reuse it | data-env | `result.repository.ts:1025` (`ANY_VALUE(version.phase_name)`) | 537f19204 | The Phase column needs another source (Low) | — |
| P-18 | Every §8 source column exists and can be joined set-based over `IN (ids)`. The judges confirmed most of it (ToC tables, `results_by_projects.is_lead`, KP MELIA columns, `non_pooled_proyect_budget`, `use_expansion_narrative`). The exact join for each column is still open, especially owner-initiative ToC rows and the Innovation Use actor and measure groups | data-env | `UNVERIFIED — confirm at source before relying on it` | — | One column needs a per-type sub-query, or is dropped with a note (**High**: CME-R-3/R-4 completeness) | **CME-T-1, first step**: write the column map (`key → table.column, join, is_active rule`) into `execution.md` before any code |
| P-19 | Which sub-national table the bilateral form writes: `result_country_subnational` or `result_countries_sub_national` (both entities exist) | location | `UNVERIFIED — confirm at source before relying on it`. Entities: `result-countries-sub-national/entities/*.entity.ts:11,13`; bilateral imports `ResultCountrySubnational` (`bilateral-resubmission.service.ts:30`) | — | The sub-national column reads the wrong table (Low) | CME-T-1, column map |
| P-20 | 500 results × ~45 columns build in the browser well under 15 s | data-env | `UNVERIFIED — confirm at source before relying on it` | — | Move the workbook step to the server (Low) | CME-T-5 timing on TEST |

## 4. Architecture Overview

```mermaid
sequenceDiagram
  participant U as Center user
  participant L as Bilateral list (client)
  participant API as ResultsController
  participant S as MdsExportService
  participant R as Repositories
  U->>L: Export ▸ MDS (Excel)  (visible only if canManageW3)
  L->>API: POST results/bilateral-center-results/mds-export {centerId, versionIds[], scope?, resultIds[]}
  API->>S: (user, validated body)
  S->>R: resolve center (code or acronym): 0 → 404, more than 1 → 400
  S->>R: isUserAdmin / validationCenterPermissions(user, code)
  alt not allowed
    S-->>L: 403
  else allowed
    loop each versionId
      S->>R: getResultsByBilateralCenter(code, versionId, false, scope)
    end
    S->>S: allowed ids ∩ resultIds
    S->>R: bounded batched MDS queries IN (ids)
    S-->>L: { rows: MdsExportRow[], excludedCount }
    L->>L: mds-workbook (Summary + one sheet per type) → saveAs
  end
```

## 5. Data Model

No migrations and no entity changes. The export only reads.

- **Version scoping:** `version_id` is applied on `result` only. Child tables are joined through `result_id`, and `is_active = 1` is applied only where the column exists (P-15). The per-table rule is part of the CME-T-1 column map.
- **Tables read:**
  - `result` + `version`
  - `results_center` + CLARISA centers
  - `results_by_projects` (`is_lead`)
  - `results_toc_result`, `results_toc_result_indicators`, `result_indicators_targets` + `${DB_TOC}` names (P-16)
  - `result_region`, `result_country` and the sub-national table (P-19)
  - `results_by_institution` (PARTNER role)
  - `evidence` (MAIN type)
  - `results_knowledge_product`
  - `results_innovations_dev`
  - `results_innovations_use` + actors + measures + `non_pooled_proyect_budget`
  - `results_policy_changes` + implementing institutions
  - `results_capacity_developments`
  - the annual-update columns and their discontinued/merge-split children
  - CLARISA lookups

## 6. API Design

| Method | Path | Body | Response (`ResponseInterceptor` envelope) | Errors |
|---|---|---|---|---|
| POST | `results/bilateral-center-results/mds-export` | `centerId` (code or acronym), `versionIds: number[]` (1..10), `scope?: 'bilateral'`, `resultIds: number[]` (1..5000, ints) | `{ rows: MdsExportRow[], excludedCount }` | 400 invalid body or ambiguous center · 403 not allowed · 404 unknown center |

- **Validation:** the body is validated with `@Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))` on the route, because there is no global pipe (judgment C-5).
- **Removed field:** `includeProjectTagging` is **not** accepted. The list never sends it (P-13), and the server always passes `false`.
- **`MdsExportRow`:**
  - Identity: `result_id`, `result_code`, `title`, `result_type_id`, `result_type`, `status`, `role` (`Lead` / `Contributor` / empty, using the list's rule: a null `is_leading_result` counts as contributor only for `source='Result'`, per `bilateral-result-filter.ts:87-90`), `phase_name` (P-17), `version_id`, `source`.
  - `values`: a map from catalog `key` to a string or number, or `null`.
- Multi-value fields arrive already joined with `; `, sorted by name, or by id for evidence and ToC.
- POST is used because the id list can exceed URL limits (the body limit is 50 MB, `main.ts:18`, per judge B).
- `/api/bilateral/*` and `bilateral-result-summaries.en.md` are untouched.

## 7. Backend Module Design

| Unit | Responsibility | Lead |
|---|---|---|
| `results/mds-export/mds-export.dto.ts` | class-validator DTO for the §6 body | `nestjs-feature` |
| `results/mds-export/mds-export.repository.ts` | One query for identity + scalar columns, then one query per multi-value group (centers, projects, ToC, regions, countries, sub-national, partners, evidence, annual-update children), then one or more per result type that is present. All use `IN (:ids)`. The count is bounded by the catalog, never by N | `nestjs-data` |
| `results/mds-export/mds-export.service.ts` | Resolve the center (one lookup with the list's `code = ? OR acronym = ?` rule: 0 → 404, more than 1 → 400) → authz → row scoping per version → fan-in → `MdsExportRow[]` in the client's id order. Logs counts and duration | `nestjs-feature` |
| `ResultsController` | New route next to `bilateral-center-results` (`results.controller.ts:867`), with `@UserToken()` and the route pipe | `nestjs-feature` |

The center resolution reuses the list's own rule, so any center the list can load, the export can load too. Aliases behave the same in both. All of this lives in the results module, with no import of BilateralModule, to avoid a module cycle.

## 8. Frontend / UX Component Architecture

### 8.1 Units

| Unit | Responsibility |
|---|---|
| `bilateral-results-list/mds-export/mds-field-catalog.ts` | The §8.2 catalog as ordered data: `{ key, header, sheet, kind }` |
| `bilateral-results-list/mds-export/mds-workbook.ts` | Pure function `(rows, catalog) → ExcelJS.Workbook`. Builds Summary plus one sheet per type with ≥ 1 row, a bold frozen header, `null` → empty cell, and numbers kept as numbers (`0` stays `0`) |
| `bilateral-api.service.ts` | `POST_bilateralCenterMdsExport(body)` |
| `bilateral-results-list.component.*` | Export menu; `exportMds()` sends the `filteredResults()` ids, `selectedPhaseIds()` and `fetchScope()`; signals `mdsExporting` and `mdsDisabledReason`; `PrToastService` error toast; file name from `ctx.centerAcronym()`, the phase name (or `multi-phase`) and today's date |

### 8.2 Field catalog

Headers equal the tracker labels, with two exceptions: dynamic labels get a fixed header (marked †), and Capacity Sharing's single "Number of people trained" item is split into 4 count columns. Every row of this table is **always a column**, blank when it does not apply (CME-R-3).

| Sheet | Section | Key | Header | Shape |
|---|---|---|---|---|
| Summary + every type sheet | Identity | `code`, `title`, `phase` | Code · Title · Phase | scalar |
| Summary | Identity | `type`, `status`, `role`, `origin` | Result type · Status · Role · Origin | scalar |
| Summary | General info | `description` | Description | scalar |
| Summary | General info | `lead_contact_person` | Lead Contact Person | scalar |
| Summary | Annual update | `annual_update` | Annual update | scalar (the answer) |
| Summary | Annual update | `annual_update_reasons` | Reason for discontinuation | multi `; ` |
| Summary | Annual update | `annual_update_targets` | Merge/split target | multi `; ` (result codes) |
| Summary | Contributors | `lead_center` | Lead center | scalar |
| Summary | Contributors | `contributing_centers` | Contributing centers (context, not MDS) | multi `; ` |
| Summary | Contributors | `lead_project` | Lead project | scalar |
| Summary | Contributors | `external_partners` | External partners | multi `; ` |
| Summary | ToC | `toc_planned` | Mapped to planned ToC indicator | Yes/No |
| Summary | ToC | `toc_level` | Level | multi `; ` |
| Summary | ToC | `toc_result` | ToC result † | multi `; ` |
| Summary | ToC | `toc_indicator` | Indicator | multi `; ` |
| Summary | ToC | `toc_contribution` | Contribution to indicator target | multi `; ` |
| Summary | Geography | `geo_scope` | Geographic scope | scalar |
| Summary | Geography | `regions` | Regions | multi `; ` |
| Summary | Geography | `countries` | Countries | multi `; ` |
| Summary | Geography | `sub_national` | Sub-national details | multi `; ` (`Country: area`) |
| Summary | Evidence | `evidence` | Evidence | multi `; ` (links) |
| Knowledge product | Type | `kp_handle` | Handle (identifier, not MDS) | scalar |
| Knowledge product | Type | `kp_is_melia` | Is this knowledge product a MELIA Product? | Yes/No |
| Knowledge product | Type | `kp_melia_planned` | MELIA planned question † | Yes/No |
| Knowledge product | Type | `kp_melia_type` | Select MELIA type | scalar |
| Knowledge product | Type | `kp_melia_study_toc` | Select the MELIA study from the drop-down | scalar |
| Knowledge product | Type | `kp_melia_study_ost` | Select MELIA from those included in OST Section 6.3 | scalar |
| Innovation development | Type | `innodev_typology` | Innovation typology (nature) | scalar |
| Innovation development | Type | `innodev_readiness` | Readiness level | scalar |
| Innovation development | Type | `innodev_short_title` | Short title | scalar |
| Innovation use | Type | `innouse_actors` | Actors | multi `; ` (`type: total`) |
| Innovation use | Type | `innouse_measures` | Other quantitative measures of innovation use | multi `; ` (`unit: quantity`) |
| Innovation use | Type | `innouse_investment` | Investment by CGIAR W3 or bilateral projects | multi `; ` (`project: amount`) |
| Innovation use | Type | `innouse_current_use` | Current use update † | scalar |
| Policy change | Type | `policy_type` | Policy type | scalar |
| Policy change | Type | `policy_stage` | Stage | scalar |
| Policy change | Type | `policy_implementing_orgs` | Whose policy is this? (Implementing organizations) | multi `; ` |
| Capacity sharing | Type | `capdev_female`, `capdev_male`, `capdev_non_binary`, `capdev_unknown` | People trained — Female · Male · Non-binary · Unknown | number ×4 |
| Capacity sharing | Type | `capdev_delivery_method` | Delivery method | scalar |
| Capacity sharing | Type | `capdev_length` | Length of training | scalar |

**Notes on the catalog:**
- **ToC rows:** the export includes every active ToC mapping of the result's owner initiative, in id order, joined with `; `. When there is one mapping, this equals what the form shows. When there are more, it shows all of them; it never quietly picks the form's first row (`getTocState` uses `[0]` with no ORDER BY, per the judges).
- **Short title:** `Short title` is declared to the tracker only when it is over the word limit. It is still exported as a column, because the field exists for every Innovation Development result.

### 8.3 Design route

- **Page:** existing page, mode `product`, environment class `ENV-1` (established PRMS UI). Evidence: it reuses `rc-btn--primary` and the page's `pr-row-menu` pattern (html:540-582).
- **Menu:** a chevron on the existing primary button opens a `role="menu"`. It closes through the page's existing document click/Escape listeners (`.ts:1206-1220`). Arrow keys and Enter work, and focus returns to the button.
- **MDS (Excel) states:**
  - hidden when `!canManageW3()` (P-14)
  - disabled with a tooltip when the List scope has 0 rows or more than 5,000
  - a spinner while `mdsExporting`

## 9. Design Decisions

### CME-DD-1 — Catalog = the tracker's declarations, written in the design and kept in the client
- **Decision:** §8.2 is the single list.
- **Why:** the progress ring is what users read as "MDS".
- **Rejected:** a server-side catalog (it would hold the labels in a third place); `mds.md` (stale).
- **Drift guard:** a client spec pins the catalog's keys and headers, and a server spec checks that every row carries every key. A new tracker field shows up as a failing test only when someone adds it to the catalog, so drift is still possible. That is recorded in §11.

### CME-DD-2 — Server returns JSON, client builds the xlsx
- **Why:** `ResponseInterceptor` wraps binary bodies (P-5), and the server has no streaming pattern (judge search: `StreamableFile|Content-Disposition` → 0 hits). The client already has exceljs (P-11).
- **Rejected:** a server-built xlsx (needs an interceptor bypass); an S3 + email job (async, overkill).
- **Fallback:** if P-20 fails, move only the workbook step to the server.

### CME-DD-3 — New batched repository, not `BilateralService.findOne`
- **Why:** `findOne` is N+1 (P-4) and 404s the W1/W2 rows the list includes (P-3).
- **Rejected:** `AdminPanelService.excelFullReportByResultCodes`. It is batched, but its columns are the W1/W2 full report, not MDS.

### CME-DD-4 — The server owns the row set, per version
- **Decision:** the client sends the visible ids, every selected version and the scope (P-13). The server calls `getResultsByBilateralCenter(resolvedCode, v, false, scope)` for each version and intersects the union with the sent ids.
- **Dropped ids:** `excludedCount` reports them. It is logged, and the client shows an info toast when it is > 0 ("N results changed since the list loaded and were left out").

### CME-DD-5 — Authorization and visibility
- **Server order:** resolve the center (§7) → `isUserAdmin` (P-7) or `validationCenterPermissions(user.id, resolvedCode)` (P-8) → otherwise 403.
- **Client:** the option is hidden when `!canManageW3()` (P-14), which is the same admin-or-my-center rule.
- **Excluded:** PPU, which has no role (P-9).
- **Out of scope:** the existing list endpoint's missing check.

### CME-DD-6 — Export button becomes a menu (reversion)
- **Change:** removes the single-click CSV.
- **Challenge, "what does removing this break?":** (a) the spec tests at `:496, :2181` call `exportCsv()` directly and still pass, because the method is kept; (b) no Cypress test targets the button (P-12); (c) users need one extra click for the CSV. That is accepted, because CME-R-1 asks for the menu.
- **Outcome:** no design change; `exportCsv()` stays byte-identical.

## 10. Security, Performance, Observability

- **Security:**
  - JWT (global), DD-5, and the route `ValidationPipe`.
  - Caps: `resultIds` ≤ 5,000 and `versionIds` ≤ 10. All SQL is parameterized.
  - Logs hold counts, center code and duration only (`.cursorrules`).
- **Performance:**
  - The number of queries is bounded by the catalog, not by the number of results. It is roughly 1 scope query per version plus about 15 data queries.
  - NFR: ≤ 15 s for 500 results, measured in T-5 (P-20).
- **Observability:** one log line per export, with center, versions, requested, exported and excluded counts, and ms.

## 11. Open Gaps & Follow-ups

- **Bug to raise (not in this spec):** `GET bilateral-center-results` does not check the user's center (`results.service.ts:6109-6146`). Its Swagger also says "Numeric CLARISA center ID", but the value is a code (`results.controller.ts:877`).
- **Doc drift to fix at archive:** `docs/context-ai/mds.md` (P-6); `integration-contracts.md:487,490`; proposal items superseded (GET → POST; "same permission as list" → CME-R-6).
- **Catalog drift:** a new tracker field reaches the export only when it is added to §8.2.
- **PPU access:** follow-up, if business asks.
