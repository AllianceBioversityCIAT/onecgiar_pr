# Design — Contribution requests export (ITSM-2153, child 1)

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export` |
| Requirements | `./requirements.md` (CRX-R-1..R-4, CRX-NFR-1..5) |
| Depth | Standard (compact) — confirmed by the budget in §12 |
| Verified at | `b90b283c1` |
| Skills | `angular-developer`, `spartan`, `tailwind-design-system` (Skill Map, client); `impeccable-bridge` for the one control placement |
| Status | draft — Judgment Day APPROVED (0 severe in round 1 and in the scoped re-judgment); fixes applied (`judgment.md`) |

## 2. Executive Summary

Client-only. Three pieces:

1. **Pure builders** (new file next to the block) turn the block's existing data into sheet rows and a file name.
2. **One additive method on the shared `ExportTablesService`** writes several sheets, each with its own columns, and keeps values as given. The existing methods can't do this (P-3).
3. **The block** gets an outline Export button, an `exporting` flag, and a handler that calls 1 and 2.

No server, payload, route or migration change.

## 3. Architecture Overview

| Step | Where | What |
|---|---|---|
| Data | `PortfolioContributionRequestsBlockComponent` (unchanged load path) | Already holds `rows()` (filtered + table order) and the filtered pending list (P-1, P-2) |
| Build | `contribution-requests.export.ts` (new, pure, no Angular) | `toProgramSheet`, `toPendingSheet`, `contributionsExportFileName` |
| Write | `ExportTablesService.exportExcelSheets` (new, additive) | Workbook with N named sheets, per-sheet columns, per-sheet link columns, exact file name |
| Trigger | Block template header | Outline button, visible only in the ready + non-empty state |

## 4. Extended Directory Structure

```
portfolio-overview/components/contribution-requests-block/
  contribution-requests.export.ts        NEW  pure builders (CRX-R-2, R-3, R-4)
  contribution-requests.export.spec.ts   NEW
  contribution-requests-block.component.ts / .html / .spec.ts   CHANGED
shared/services/export-tables.service.ts / .spec.ts            CHANGED (one new method; existing methods untouched)
shared/services/export-tables.service.sheets.spec.ts           NEW  real exceljs (no module mock): reads the written workbook back
                                                                    (the existing spec mocks exceljs module-wide, `export-tables.service.spec.ts:12`)
internationalization/portfolio-overview.copy.ts                CHANGED (contributions: export keys)
portfolio-overview/CLAUDE.md                                   CHANGED (drop "no export", re-stamp Verified)
```

## 5. Data Model

No persistence. In-memory shapes only:

| Shape | Fields |
|---|---|
| Sheet 1 row | code, shortName, receivedPending, receivedAccepted, receivedDeclined, sentPending, sentAccepted, sentDeclined (numbers for the six counts) |
| Sheet 2 row | resultCode (number), title, requestedBy, requestedTo, requestedDate (`YYYY-MM-DD` or copy "No date"), daysWaiting (number or empty), link (absolute result URL) |
| Sheet spec (service input) | sheet name, column definitions (header, key, width), rows, link column keys |

## 6. API Design

None. Reuses `GET api/results-framework-reporting/portfolio/contribution-requests` as is (P-1).

## 7. Backend Module Design

None. No backend route line applies.

## 8. Frontend / UX Component Architecture

| Item | Decision |
|---|---|
| Page mode / environment | Existing admin dashboard surface; no new screen. Direction: reuse the Results detail export control (`results-detail.component.html:29-40`) |
| Placement | Last child of the existing title row (`flex flex-wrap items-center gap-[8px]`, `block.html:11`), after the h2 and the phase chip, with `ml-auto` so it sits at the right edge; at 390 px it wraps onto its own line (J-3) |
| Control | `hlmBtn variant="outline"`, `[disabled]` **and** `[attr.disabled]` (the Brain mock swallows `[disabled]`, folder guide gotcha), `[attr.aria-busy]`, focus ring `--pr-focus-ring`, testid `contributions-export` |
| Visibility | Rendered only when `status() === 'ready' && !isEmpty()` (CRX-S-1.2). Not shown while loading, on error, or with zero requests. Still shown when the Program filter leaves 0 table rows (CRX-S-4.4) |
| Busy + re-entry | `exporting` signal; label switches to `copy.exporting`; reset in `finally` (CRX-S-1.3). The handler returns at once when the block is not exportable or `exporting()` is true, like `results-detail.component.ts:139` (J-4) |
| Service access | The block does **not** inject `ExportTablesService` at construction. The handler resolves it from the block's `Injector` on first use (CRX-DD-7), so mounting the block never builds the service's dependency chain (J-1) |
| Copy | New keys under `contributions`: `exportLabel`, `exporting`, `sheetPrograms` = "By Program-Accelerator", `sheetPending` = "Pending requests", and every column header (sheet 1 name column = "Short name"). Reuse `noCode` ("None") and `noDate` ("No date") for missing values. Sheet 1 name cell = `shortName`, always written (J-5) |
| Program filter | The handler builds from `rows()` and from the same filtered pending list `allPending()` is built from (`pendingForPrograms`), so the file matches the screen and never refetches (CRX-R-4) |

## 9. Shared Contracts or Package Extensions

`ExportTablesService.exportExcelSheets(sheets, fileName)` (new, additive):
- One worksheet per sheet spec, in the given order, with its own columns; the header style comes from the existing private `formatWorksheet`.
- Sheet names go through a sanitiser **inside the new method**, with the same rule `exportExcelMultipleSheets` applies inline (strip `: \ / ? * [ ]` and `#`, cut to 31 characters, fall back to "Sheet"; `export-tables.service.ts:95-102`). It is a copy, not an extraction, so `exportExcelMultipleSheets` stays byte-for-byte unchanged (JR-A-3 / JR-B-1). The block's names already satisfy it; the sanitiser is the safety net against a future caller.
- Writes values **as given**: a `null` cell stays empty. No "Not provided" substitution (that is `exportExcel`'s behaviour, P-3).
- Link columns become hyperlink cells (text = URL), as `exportExcel` does.
- Saves with the exact file name (no timestamp suffix).
- On failure it shows the same "Error generating file" alert as the other methods and resolves (it does not throw). It does **not** `console.error` the error object (`exportExcel` does, `:69`; CRX-NFR-2, J-9).
- Existing methods are untouched (CRX-NFR-4).

## 10. Design Decisions

| ID | Decision | Why / rejected alternative | Req |
|---|---|---|---|
| CRX-DD-1 | Build sheet rows in a **pure file** with no Angular | Testable without TestBed; the block already follows this split (`contribution-requests.format.ts`) | R-2, R-3 |
| CRX-DD-2 | **Add** `exportExcelSheets` instead of reusing `exportExcelMultipleSheets` | That method applies one column set to every sheet, turns null into "Not provided" and adds a timestamp to the name (P-3), which breaks S-2.2, S-3.2 and S-4.1. Rejected: adding optional parameters to it, because its one caller and that caller's spec pin its argument list (P-4); a new method leaves them untouched | R-2..R-4, NFR-4 |
| CRX-DD-3 | Sheet 2 is built from the **raw filtered pending list** plus `versionId`, origin and the block's `loadedAt`, not from `PendingViewItem` | The view item holds display strings ("12 days"); the sheet needs the number. Same helpers as the screen (`resultUrl`, `formatRequestedDate`, `daysWaiting`), so values cannot drift | R-3 |
| CRX-DD-4 | **No totals row** in sheet 1 | Column sums double-count (a request sits under its requester and its approver); the true totals are the KPI tiles, which the Program filter does not narrow | S-2.1 |
| CRX-DD-5 | File name `PRMS_contribution_requests_<phaseYear>_<YYYY-MM-DD>[_filtered].xlsx`, local date | Same family as `PRMS_portfolio_results_…` (`results-detail.rows.ts:229-233`); `_filtered` when the Program selection is non-empty | R-4 |
| CRX-DD-6 | **Revert** the block's "no export" rule (CRP-DD-6) | Reverts delivered behaviour, so it was challenged (§10.1) | R-1 |
| CRX-DD-7 | Resolve `ExportTablesService` **lazily** in the handler (block `Injector`), not by field injection | The page spec and the integration spec mount the real block; several of their TestBeds provide no export-service stub (P-7, P-8). Eager injection would build `OutcomeIndicatorService → ApiService/TypeOneReportService` from partial mocks. Rejected: stubbing it in every page TestBed (wider diff, and every future page spec would have to remember it) | R-1, NFR-4 |
| CRX-DD-8 | Sheet names fixed in copy ("By Program-Accelerator", 22 chars; "Pending requests", 16 chars) plus a sanitiser copied into the new method | exceljs **throws** on `* ? : \ / [ ]`, an empty name, "History", a leading/trailing `'` and a duplicate name; it only **warns and truncates** above 31 chars (P-10). A thrown name fails the whole export | R-2, R-3 |

### 10.1 Reversion challenge — CRX-DD-6 ("what does removing 'no export' break?")

- Tests: `grep -rniE "no export|CRP-DD-6" onecgiar-pr-client/src onecgiar-pr-client/cypress --include=*.ts` → 1 hit, the component's own header comment (`contribution-requests-block.component.ts:34`); no spec or Cypress file asserts the button is absent. Nothing breaks.
- Product: CRP-DD-6 came from "monitoring only". Exporting is still monitoring (read-only); no action on requests is added. The ticket asks for it explicitly.
- Docs: three places state the block has no export or only read-only controls: the component header comment (`contribution-requests-block.component.ts:34`), the template header comment (`contribution-requests-block.component.html:1-5`, J-8) and `portfolio-overview/CLAUDE.md:91`. All three are updated in the same commit, or the next agent will remove the button. Owned by CRX-T-2.

## 11. Premise Ledger

Count: 9 verified, 1 UNVERIFIED (Low: P-9). Rows P-4, P-7 and P-8 corrected after Judgment Day round 1 (J-1, J-7); P-10 settled at source in the re-judgment (JR-A-1 / JR-B-2).
Blast-radius triggers: `live-path` (a user action: press Export), `shared-state` (changes the shared `ExportTablesService`), `consumer` (adds a DOM hook and a service method). All three rows present.

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | The block's single response already carries the per-P/A counts and the pending list with code, title, requester, approver, date | existence | `portfolio-contribution-requests.dto.ts:77-106`; client consumes it in `contribution-requests-block.component.ts:89-105` | b90b283c1 | Server work needed; spec stops being client-only (High) | — |
| P-2 | The table shows `rows()` = filtered by Program then sorted received-Pending desc / code; "All pending" = `pendingForPrograms` (oldest first) | location | `contribution-requests-block.component.ts:74-75`; `contribution-requests.format.ts:11-18`, `40-46` | b90b283c1 | Builders would need their own filter/sort; "matches the screen" at risk (High) | — |
| P-3 | `exportExcel` turns null into "Not provided"; `exportExcelMultipleSheets` uses one `wscols` for all sheets and saves without `exactFileName` | other | `export-tables.service.ts:50`, `109-111`, `115`, `133` | b90b283c1 | CRX-DD-2 not needed; reuse an existing method (Low) | — |
| P-4 | `exportExcelMultipleSheets` has one production caller; it and `formatWorksheet` are pinned by that caller's spec and by the service's own spec | consumer | `grep -rn "exportExcelMultipleSheets\|formatWorksheet" onecgiar-pr-client/src --include=*.ts \| awk -F: '{print $1}' \| sort \| uniq -c` → `results-list-filters.component.ts` 1, `results-list-filters.component.spec.ts` 4, `export-tables.service.spec.ts` 24, `export-tables.service.ts` 9. All must stay green; the new method calls `formatWorksheet` but changes neither it nor `exportExcelMultipleSheets` | b90b283c1 | Changing that method's signature would break more callers (Low, avoided by CRX-DD-2) | — |
| P-5 | The screen's result-code link uses `resultUrl(code, versionId, origin)` from `results-detail.rows` | location | `contribution-requests-block.component.ts:16`, `151` | b90b283c1 | Sheet link could differ from the screen link (Low) | — |
| P-6 | Pressing Export is reachable: `/portfolio-overview` (admin-guarded route) → `PortfolioOverviewComponent` → `<app-portfolio-contribution-requests-block>` mounted under `!data.loading()` → block template header | live-path | `routing-data.ts:156-158`; `portfolio-overview.component.html:371-374`; guard per `portfolio-overview/CLAUDE.md:18` | b90b283c1 | Button unreachable (High) | — |
| P-7 | The block is referenced (selector, class or test ids) by its own folder, the page component (`.ts`, `.html`, `.spec.ts`) and the folder guide; the page spec mounts the real block. The integration spec mounts the real page (so the block too). No Cypress file references it | consumer | `grep -rln "app-portfolio-contribution-requests-block\|PortfolioContributionRequestsBlockComponent\|contributions-\(block\|kpis\|table\|all-toggle\|export\)" onecgiar-pr-client/src onecgiar-pr-client/cypress` → `portfolio-overview/CLAUDE.md`, block `.html/.spec.ts/.ts`, `portfolio-overview.component.html/.spec.ts/.ts`. `portfolio-selection-breakdown.integration.spec.ts` imports and creates the real page (`:14`, `:158`, `:172`) and stubs the export service with `exportExcel` only (`:164`) | b90b283c1 | More suites to update (Low; CRX-DD-7 keeps them independent of the new dependency) | — |
| P-8 | `ExportTablesService` is root-provided and its constructor injects `CustomizedAlertsFeService` and `OutcomeIndicatorService` (which needs `ApiService`, `TypeOneReportService`). Only some page TestBeds stub it | shared-state | `export-tables.service.ts:20-27`; `grep -n "ExportTablesService" portfolio-overview/*.spec.ts` → stubs at `portfolio-overview.component.spec.ts:140,1244,1263` and `portfolio-selection-breakdown.integration.spec.ts:164` only; judges A/B list unstubbed setups near `portfolio-overview.component.spec.ts:459-468, 668, 772, 799`. Siblings sharing the service: every injector of it; no existing method changes (the sanitiser is copied, not extracted), so their behaviour and pinning specs (P-4) are unaffected | b90b283c1 | Page specs fail on DI if the block injected eagerly (High → mitigated by CRX-DD-7) | — |
| P-9 | 1,070 pending requests (ticket screenshot) export within ~2 s | data-env | UNVERIFIED — confirm at source before relying on it | — | Needs chunking or a worker (Low: one sheet of ~1k rows is small for exceljs) | HITL pause after CRX-T-2, owner Santiago (PROD-size phase on TEST or PROD) |
| P-10 | exceljs throws on a worksheet name with `* ? : \ / [ ]`, empty, "History", a leading/trailing `'`, or a duplicate; a name over 31 chars is truncated with a `console.warn`, not refused | data-env | `onecgiar-pr-client/node_modules/exceljs/lib/doc/worksheet.js:145-171` (throws at 146, 150, 156, 160, 170; warn + truncate at 163-167) — the installed version the client bundles | b90b283c1 | Sanitiser unnecessary but harmless (Low) | — |

## 12. Budget (Step 2.4)

| Measure | Expected |
|---|---|
| Tasks | 2 (T-1 builders + service method; T-2 block UI + copy + docs) |
| LOC (incl. tests) | ~300 (prod ~120, tests ~180; +40 after J-1/J-2/J-4) |
| Review rounds | 3 (one per task + one margin) |

Matches the declared depth. Tripwire: stop and escalate if execution passes 4 tasks, ~400 LOC or 5 review rounds.

**Tripwire amendment (2026-12-10, owner Santiago Sanchez, in chat, option 1):** the LOC tripwire fired after CRX-T-1 (448 LOC: prod 131, tests 317). The cause is test volume: the separate real-exceljs spec added at re-judgment JR-2, plus one fixture per falsifier. Production code stayed near plan. The owner accepted the overrun and raised the LOC tripwire to **~700 LOC incl. tests**. The task and review-round tripwires are unchanged (4 / 5).
