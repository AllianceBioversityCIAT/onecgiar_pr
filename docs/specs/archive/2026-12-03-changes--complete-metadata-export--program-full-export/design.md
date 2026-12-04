# Design: Full-metadata export from the Science Program results page

> **Answer first:** Three pieces.
> 1. **Server:** an optional `resultIds` filter on the basic report, bound as parameters, max 5,000.
> 2. **Client refactor:** move the P25 export column catalog out of the Results Center component into a shared, pure module, so both pages request the same full column set. Without it the SP request would get only the 10 required columns.
> 3. **SP page:** an **Export ▾** menu copying the bilateral list's menu. **Full metadata (Excel)** sends `{ resultIds, selectedColumns }` to the existing job endpoint.
>
> No migration, no new endpoint.

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/complete-metadata-export/program-full-export` |
| Parent Spec | `changes/complete-metadata-export` (child 2 of 3) |
| Requirements | `requirements.md` (PFE-R-1..4, PFE-N-1..4) |
| Depth | Standard |
| Approval Mode | gated |
| Verified at | `cdd77d9e5` |
| Skills | `nestjs-expert`, `api-design-principles` (T-1); `angular-developer` (T-2, T-3); `impeccable-bridge` + `tailwind-design-system` (T-3 menu) |
| Backend route | DTO + normalizer + repository on the existing `results` module. `api-design-principles` because a public filter contract gains a field |
| Page mode / env | SP results page: existing product surface, `ENV-*` per `impeccable-bridge`. Direction: **reuse**. The menu is the shipped bilateral Export menu (P-7), so no new visual direction |

## 1. Summary

| Piece | Change | Requirement |
|---|---|---|
| `BasicReportFiltersDto` / normalizer / repository | + `resultIds?: number[]` on the DTO (Swagger + decorators for documentation); **validated in the normalizer** (no pipe on these routes, P-13) → `r.id IN (?, …)` | PFE-R-4 |
| Client shared module `p25-export-columns.ts` | Holds today's required, optional and `s7` lists, the labels, and a pure `defaultP25ExportColumns(resultTypeIds?)` that does what `expandP25SelectedColumnsForExport` does with every optional column selected | PFE-R-2 (full column set) |
| `results-list-filters.component.ts` | Imports the catalog instead of defining it. Behavior identical | none (refactor) |
| `programme-results` | Export ▾ menu; `exportFullMetadata()`; guard computed; busy signal | PFE-R-1..3 |

## 1A. Premise Ledger

Count: 13 verified, 1 UNVERIFIED (Low: 1, High: 0). P-8b was later settled by the owner during execution (2026-12-03, see `execution.md`).
Blast-radius triggers:
- `live-path`: user action "Full metadata (Excel)" on the SP page.
- `shared-state`: the P25 column catalog is read by the Results Center drawer and, after this change, by the SP page.
- `consumer`: `BasicReportFiltersDto` gains a field; the export column constants move.

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | A P25 job request without `selectedColumns` exports only the required columns | location | `normalizeRequestedP25Columns` → `[...P25_REQUIRED_COLUMNS, ...requested]` (`reporting-full-metadata-export.service.ts:136-141`), required list `:120-131` | `cdd77d9e5` | The DD-2 refactor would be unnecessary (Low) | — |
| P-2 | The P25 column catalog and its expansion are module-private in the Results Center component | location | `results-list-filters.component.ts:33,47,56,118,160` (`const`, not exported); `expandP25SelectedColumnsForExport` `:1058-1088` (private) | `cdd77d9e5` | DD-2 reduces to an import (Low) | — |
| P-3 | The job endpoint has no role guard. Access is the JWT middleware on `api/*path` plus the global throttler | location | `results.controller.ts:636-660` (no `@UseGuards`/`@Roles`); `app.module.ts:134-137` (`APP_GUARD` = `ThrottlerExcludeBilateralGuard`), `:146-168` (`JwtMiddleware` for `api/*path`) | `cdd77d9e5` | P/A users blocked; a permission task is needed (High) | — |
| P-4 | The basic report already scopes by active result/version, so adding `r.id IN` cannot widen access beyond what the list endpoint serves | location | joins and where-builder `result.repository.ts:940-1035,1300-1330` | `cdd77d9e5` | `resultIds` could leak inactive rows (High) | — |
| P-5 | SP rows carry the numeric result id (`id`) and `phaseYear` | data-env | `programme-results.service.ts:301` (`id: num(raw.id)`), `:320` (`phaseYear: num(raw.phase_year)`) | `cdd77d9e5` | Ids or guard input missing; T-3 adds mapping (Low) | — |
| P-6 | Live path: Export ▾ → `exportFullMetadata()` (new) → `api.resultsSE.POST_reportingFullMetadataExportJob` (`results-api.service.ts:952-956`) → `POST get/reporting/full-metadata-export/jobs` (`results.controller.ts:636`) → `enqueueExport` → `_getBasicRows` → `getResultDataForBasicReport` (normalizer `results.service.ts:2766+`, repository `:940`) → P25 / legacy branch (`service.ts:519-537`) | live-path | the `file:line`s listed | `cdd77d9e5` | Wrong layer patched (High) | — |
| P-7 | The bilateral list ships the menu pattern: trigger with `aria-haspopup`, `role="menu"`, `role="menuitem"`, disabled reason as `title` + inline text, arrow/Escape handler | other | `bilateral-results-list.component.html:315-360`; `toggleExportMenu` / `onExportMenuKeydown` `bilateral-results-list.component.ts:1457-1500` | `cdd77d9e5` | DD-4 designs a new menu (Low) | — |
| P-8 | The P25 rule on the client is year 2025–2030, the same as the server default | other | `shouldOpenP25ColumnsDrawer` `results-list-filters.component.ts:1159-1167`; server default `p25PhaseYears` → `[2025..2030]` (`service.ts:48-58`) | `cdd77d9e5` | The guard disagrees with the job (Low) | — |
| P-8b | The deployed `RESULT_FULL_METADATA_P25_PHASE_YEARS` matches the default in every environment | data-env | Owner-confirmed 2026-12-03: "No, 2025–2030 everywhere"; the key is absent from `serverless.yaml`/CI and the local `.env` equals the default (execution.md, PFE-T-3 step 1) | — | The guard lets through a mix that the job then refuses by email (Low) | T-3 first step: read the deploy config key name only, then ask the owner for its value |
| P-9 | Consumers of `BasicReportFiltersDto` | consumer | `grep -rln "BasicReportFiltersDto" onecgiar-pr-server/src` → 5 files: `basic-report-filters.dto.ts`, `reporting-metadata-export-job.payload.ts` (RMQ job payload, so `resultIds` must survive serialization into the queue), `results.controller.ts`, `results.service.ts`, `reporting-full-metadata-export.service.ts` (run 2026-12-03). Client senders: `results-list-filters.component.ts:872-886` (summary + full), `ipsr-list-filters.component.ts:197` | `cdd77d9e5` | Unplanned breakage (Low; the field is optional) | — |
| P-10 | Consumers of the moved constants: only the Results Center filters component and its template | consumer | `grep -rn "P25_OPTIONAL_EXPORT_SECTIONS\|P25_REQUIRED_EXPORT_COLUMNS\|P25_SECTION_7_EXPORT_COLUMNS\|P25_COLUMN_LABEL_OVERRIDES\|p25OptionalSections\|p25RequiredColumns" onecgiar-pr-client/src` → 2 files: `results-list-filters.component.ts` (11 hits) and `results-list-filters.component.html` (2 hits, template reads `p25OptionalSections` / `p25RequiredColumns`); no spec file references them (run 2026-12-03) | `cdd77d9e5` | More files to update (Low) | — |
| P-11 | The CSV tests pin `exportCsv()` by calling it directly, not through the button | consumer | `programme-results.component.spec.ts:1453-1467,2128,2212` call `component.exportCsv()`; `:422` asserts the text `Export CSV` (it will become `List (CSV)` / `Export`, so update it) | `cdd77d9e5` | CSV tests break on the template change (Low) | — |
| P-13 | There is no global ValidationPipe, and the reporting endpoints use a plain `@Body()` | location | `grep -rln "useGlobalPipes\|new ValidationPipe" onecgiar-pr-server/src`: per-controller hits only, no `main.ts`/`lambda.ts`. `results.controller.ts` uses a pipe only at `:934` (MDS export); the list endpoint's body at `:630` is plain `@Body()` (run 2026-12-03) | `cdd77d9e5` | DTO decorators would validate, and the normalizer check would be redundant (Low) | — |
| P-12 | Sibling 1 renames `result_lead` → `lead_center` in the same constants | shared-state | `lead-center/tasks.md` REL-T-3 | `cdd77d9e5` | Merge conflict. Mitigation: this spec depends on sibling 1 (family order) | — |

## 2. Architecture Overview

```
SP page ──Export▾──> List (CSV) ──> exportCsv() (unchanged, browser)
                 └─> Full metadata ──> { resultIds: filteredRows().id, selectedColumns: defaultP25ExportColumns(types) }
                                        └─> POST …/full-metadata-export/jobs ─> existing job ─> email
```

## 3. Data Model Changes
None.

## 4. API Surface

| Endpoint | Change |
|---|---|
| `POST results/get/reporting/list` and `POST …/full-metadata-export/jobs` | Body gains optional `resultIds: number[]` (integers, 1..5000 entries). Absent or `[]` → no restriction (today's behavior) |

Bilateral / platform-report impact: none (PFE-N-1).

## 5. Server Workflow / Business Rules
- Normalizer: `resultIds` → `this._emptyToUndefined(ids)`. Repository: `whereParts.push('r.id IN (?, …)')` with params, AND-combined (PFE-N-2).
- There is **no** global ValidationPipe, and the reporting endpoints take a plain `@Body()`, so DTO decorators are documentation only on these routes (P-13). Validation therefore lives in the normalizer. A non-integer or non-positive id, or more than 5,000 entries → `BadRequestException` (400). `getResultDataForBasicReport` already rethrows `BadRequestException` (`results.service.ts:2744`). The job path calls the same normalizer when the job runs. **The enqueue endpoint validates up front too:** `enqueueExport` runs the same `resultIds` check before queueing, so a bad request gets a 400 and not a failure email (PFE-S-4.2).

## 6. Frontend Plan

### 6.1 Shared catalog (`results/.../results-list/export/p25-export-columns.ts`)
Pure TypeScript, no Angular. It holds the four lists, the `s7` prefix map and the labels, plus two functions: `expandP25Columns(selected, resultTypeIds?)` (the shared expansion the component delegates to) and `defaultP25ExportColumns(resultTypeIds?)` (corrected at validate 2026-12-03 to match what PFE-T-2 shipped). The function returns required + every optional column, with `section_5_metadata` expanded to the `s7_*` set filtered by type, the same logic as `expandP25SelectedColumnsForExport`. The Results Center component imports it, and its private method delegates to it.

### 6.2 SP menu
Copy the bilateral menu markup and behavior (P-7): trigger `Export` with chevron, `role="menu"`, two `menuitem`s, disabled reason shown inline and in `title`, arrow keys / Escape / outside click (the existing `onDocumentClick` closes popovers, `programme-results.component.ts:1738+`). Visual direction: reuse, existing tokens only (PFE-N-3).

### 6.3 State
- `fullExportBusy = signal(false)`.
- `fullExportDisabledReason = computed(...)`:
  - no rows → "No results to export";
  - rows on both sides of 2025 → mixed-phase reason;
  - `data.loading()` → disabled, no reason.
- `exportFullMetadata()`:
  - guard, then busy;
  - `resultIds` = unique non-null `id`s of `filteredRows()`;
  - `selectedColumns = defaultP25ExportColumns(unique resultTypeIds)` only when all rows are P25, otherwise omitted (the legacy path ignores it);
  - on success, toast "Export queued — you'll receive an email…", plus "Only the N loaded results were exported" when `data.isPartial()`;
  - on error, an error toast; busy is cleared in both branches.
  - Toast: the page's existing `PrToastService` (`programme-results.component.ts:718`), not `customAlertsSE`.

## 7. Security & Authorization
- **Access:** no new access path. The same JWT-only endpoint (P-3) serves the same rows the user could already list. `resultIds` narrows a query and never widens it (P-4).
- **Abuse:** limited by the 5,000-entry cap, plus the existing throttler and the `defaultMaxRows` job limit (`service.ts:495-501`).

## 8. Performance & Capacity
- **Query:** `r.id IN` with ≤ 5,000 bound params is cheap on the PK.
- **Request body:** about 30 KB at the cap.

## 9. Observability
- **Job log:** the existing job logs already cover it.
- **Request flag:** add nothing; the request carries `resultIds.length` implicitly.

## 10. Testing Plan

| Layer | Test |
|---|---|
| Server Jest | Normalizer validation: non-int or ≤ 0 → 400, 5001 entries → 400, `[]` → as today, both on the list endpoint and at enqueue. Valid ids pass through; `resultIds` survives the RMQ job payload. Repository SQL contains `r.id IN (?, ?)` with ids in params and no interpolation |
| Client Jest (catalog) | `defaultP25ExportColumns()` equals what the Results Center drawer sends when everything is checked (golden list built from the pre-refactor component) |
| Client Jest (SP) | Request body carries exactly the filtered ids, after an AoW and replication filter; W3 rows included; mixed phases → disabled + reason, CSV enabled; double click → one call; error → toast + re-enabled; partial → extra toast line; menu roles and keys |
| Manual (dev) | One SP export: Excel row count = page count; Lead Center column present |

## 11. Backwards Compatibility
`resultIds` is optional. The catalog move is a pure refactor, guarded by the golden test.

## 12. Design Decisions

### PFE-DD-1: Send result ids, not translated filters
The page filters on display values and has three dimensions the job lacks (requirements §4). Sending ids makes screen = file by construction. **Rejected:** translating filters, because it loses AoW, replication and created-by (proposal R-3), and adding those three filters server-side triples the change.

### PFE-DD-2: Extract the P25 column catalog to a shared pure module
Without it the SP request exports only the required columns (P-1). Copying the lists into the SP page would make them drift from sibling 1 and sibling 3. **Rejected:** a server-side "absent → all columns" default. It would change what the Results Center sends today and push the label catalog server-side, which is a larger change better taken in sibling 3 if needed.

### PFE-DD-3: Client guard mirrors the job's P25 rule
Years 2025–2030, as both existing sides use (P-8). If an environment overrides the years (P-8b), the job still refuses and the user is told by the existing failure path.

### PFE-DD-4: Reuse the bilateral Export menu
Same markup, roles and keyboard handling (P-7). This is consistency, not a new direction.

### PFE-DD-5 (reversion check): the "Export CSV" button becomes a menu
**Step 2.3 challenge, "what does removing the one-click CSV break?":**
- CSV specs call `exportCsv()` directly (P-11), so they survive. Only the text assertion at `spec.ts:422` must change.
- Users now need two clicks for the CSV. That is accepted, and it matches the bilateral list.
- No Cypress test clicks the SP Export button: `grep -rn "Export CSV" onecgiar-pr-client/cypress` → 0 hits, exit 1 (run 2026-12-03).

**Outcome:** no functional breakage. One test text update is planned.

## 13. Open Gaps & Follow-ups

| ID | Item |
|---|---|
| G-1 | Contributor-only results are not in the page or the export (non-goal) |
| G-2 | Sibling 3 may move the column catalog server-side; DD-2 keeps that open |

## Budget (tripwire for `/akili-execute`)

| Measure | Estimate |
|---|---|
| Tasks | 3 (T-1 server filter, T-2 catalog extraction, T-3 SP menu + export) |
| LOC (code + tests) | ~330 (T-1 ~70, T-2 ~80, T-3 ~180) |
| Review rounds | 5 (T-3 is a UI + async task: two rounds expected) |

Size check: the scope sits inside Standard. One PR is fine (< 400 LOC). Splitting server and client is optional.
