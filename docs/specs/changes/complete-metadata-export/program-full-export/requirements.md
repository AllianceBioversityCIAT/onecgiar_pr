# Requirements: Full-metadata export from the Science Program results page

> **Answer first:** On the SP results page, **Export** becomes a menu.
> - **List (CSV)** stays exactly as today.
> - **Full metadata (Excel)** queues the existing full-metadata job for **exactly the rows the user sees**: the program's results after all nine page filters, W1/W2 and W3/Bilateral both included. The file arrives by email.
>
> The job learns one new optional filter, a list of result ids, so the screen and the file cannot drift.

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/complete-metadata-export/program-full-export` |
| Parent Spec | `changes/complete-metadata-export` (child 2 of 3) |
| Ticket | ITSM-1739 |
| Type | Change |
| Deliverable | software |
| AI Agent | no |
| Depth | Standard |
| Approval Mode | gated |
| Status | draft |
| Owner | Santiago Sanchez |
| Date | 2026-12-03 |
| Source | `proposal.md`, approved 2026-12-03. The owner answered OQ-1 (email is fine) and OQ-2 (include W3) |
| ID prefix | `PFE` |
| Change vs proposal | Proposal §5 said "map page filters to the DTO; server: no change expected". Discovery showed that the page filters on display strings and has three dimensions with no DTO equivalent: Area of Work, New/Previously reported, Created by. So the client sends the filtered **result ids**, and the server gains an optional `resultIds` filter. This resolves proposal risk R-3, which said page filters would be dropped |

## 2. Executive Summary

| Item | Today | After |
|---|---|---|
| SP toolbar button | **Export CSV** (visible columns, filtered rows) | **Export ▾** → **List (CSV)** / **Full metadata (Excel)** |
| Rows in the Excel | n/a | Exactly the rows of `filteredRows()` at click time |
| Columns in the Excel | n/a | Every full-metadata column, Lead Center included (sibling 1) |
| Delivery | Instant CSV download | Instant CSV, unchanged / Excel by email with an S3 link (existing job) |

## 3. Glossary

| Term | Meaning |
|---|---|
| SP results page | `programme-results` under Results Framework Reporting: one Science Program's results list |
| Filtered rows | The rows the page shows after its nine filter dimensions (`ProgrammeResultsFilterService.state`) |
| Full-metadata job | `POST get/reporting/full-metadata-export/jobs` → `ReportingFullMetadataExportService`. It writes the Excel to S3 and emails a link |
| P25 / earlier phases | `phase_year` in the P25 set vs any other. The job refuses a mix |

## 4. System Context & Scope

Current behavior (cited as run at `cdd77d9e5`, 2026-12-03):
- **The CSV:** `exportCsv()` writes `visibleColumns()` × `filteredRows()` in the browser (`programme-results.component.ts:1716-1733`).
- **The columns:** `PGR_COLUMNS` has 12 entries, and Center is optional, so it is off by default (`:117-132`).
- **The rows:** `GET_AllResultsWithUseRole(userId, { submitter_id })` returns the program's **primary-submitter** results, up to `PROGRAMME_RESULTS_PAGE_LIMIT = 2000` (`services/programme-results.service.ts:243,460-464`). `isPartial` is set when the total exceeds the loaded rows (`:485-486`).
- **The filters:** the page holds nine signals, matched on display values: search, section/AoW, phase, status, category, origin, center, created by, replication (`services/programme-results-filter.service.ts:328-369`).
- **The job's filter DTO** has phases, inits, result types, status, portfolios, funding source, lead centers, search and my-activity. It has **no** AoW, replication, created-by or result-id filter (`onecgiar-pr-server/src/api/results/dto/basic-report-filters.dto.ts:80-165`).
- **No role guard on the job endpoint**, only the authenticated user token (`results.controller.ts:636-660`). Whether a global guard limits it further is `UNVERIFIED — confirm at source before relying on it`.
- **The job refuses mixing P25 and earlier phases** (`reporting-full-metadata-export.service.ts:556-573`).
- **The client already has the job call:** `POST_reportingFullMetadataExportJob` (`results-api.service.ts:952-956`).

**In scope:** the SP page toolbar menu, the full-export trigger with result ids, the server `resultIds` filter, and the mixed-phase and empty guards.
**Out of scope:** adding fields (sibling 3), contributor-only results (the page does not list them), and changes to the Results Center or the bilateral exports.

## 5. Stakeholders / Personas

| Persona | What changes |
|---|---|
| P/A lead, coordinator, MEL staff | One click from their own page gets the full file for what they filtered |
| PMU | Same, per program |

## 6. Functional Requirements

### PFE-R-1: Export menu with the CSV unchanged

The SP results toolbar SHALL show **Export** as a menu with two items, **List (CSV)** and **Full metadata (Excel)**.

#### Scenario PFE-S-1.1: CSV stays the same
- GIVEN any filters and visible columns
- WHEN the user picks **List (CSV)**
- THEN the downloaded CSV is identical to what `Export CSV` produced before, for the same rows and columns
- BUT it must NOT call the server

#### Scenario PFE-S-1.2: Keyboard and screen reader
- GIVEN the menu trigger has focus
- WHEN the user presses Enter or Space, then the arrow keys and Escape
- THEN the menu opens, moves between items, and closes with focus back on the trigger
- AND IT MUST expose the menu role and the expanded state

### PFE-R-2: Full metadata for exactly the visible rows

Picking **Full metadata (Excel)** SHALL queue the full-metadata job for the result ids of the current filtered rows, and nothing else.

#### Scenario PFE-S-2.1: Filters are honoured, including those the job lacks
- GIVEN the user filtered by Area of Work `AOW01`, status Submitted, and "Previously reported"
- WHEN the user picks **Full metadata (Excel)**
- THEN the request carries exactly the ids of the rows on screen
- AND the emailed Excel has exactly those results, one row per result per sheet
- BUT it must NOT include program results hidden by any filter

#### Scenario PFE-S-2.2: W3/Bilateral included
- GIVEN the filtered rows include W3/Bilateral results the program submitted
- THEN they are in the Excel too

#### Scenario PFE-S-2.3: Confirmation
- WHEN the job is queued
- THEN a toast says the file will be emailed
- AND the item shows a busy state until the request answers
- AND IT MUST NOT queue a second job on a double click

#### Scenario PFE-S-2.4: Queue failure
- GIVEN the request fails
- THEN an error toast is shown and the item becomes usable again

### PFE-R-3: Guards before queueing

The item SHALL be disabled, with its reason visible as a tooltip and to screen readers, when the job would fail or mislead.

| Case | Reason shown |
|---|---|
| No filtered rows | "No results to export" |
| Filtered rows mix P25 and earlier phases | "Filter by phase: P25 and earlier phases can't be exported together" |
| Rows still loading | (disabled, no reason, same as the CSV) |

#### Scenario PFE-S-3.1: Mixed phases
- GIVEN the filtered rows include 2025 and 2024 results
- THEN **Full metadata (Excel)** is disabled with the mixed-phase reason
- BUT **List (CSV)** stays enabled

#### Scenario PFE-S-3.2: Partial load
- GIVEN the program has more results than the page loaded (`isPartial`)
- WHEN the user picks **Full metadata (Excel)**
- THEN the request carries the loaded filtered rows only
- AND the toast says that only the loaded results were exported

### PFE-R-4: Server filter `resultIds`

The basic report and the full-metadata job SHALL accept an optional `resultIds` list and restrict rows to those result ids, combined with AND with every other filter.

#### Scenario PFE-S-4.1: Restricts rows
- GIVEN `resultIds = [a, b]` and no other filter
- THEN only results a and b are returned
- AND IT MUST still apply the existing active/version rules (an inactive id returns nothing)

#### Scenario PFE-S-4.2: Validation
- GIVEN `resultIds` holds a non-integer, or more than 5,000 entries
- THEN the request fails with 400
- BUT an absent or empty `resultIds` MUST behave exactly as today

## 7. Non-Functional Requirements

| ID | Requirement |
|---|---|
| PFE-N-1 | No migration. `/api/bilateral/*` unchanged (state it in the PR) |
| PFE-N-2 | `resultIds` is bound as query parameters, never interpolated |
| PFE-N-3 | The menu uses existing tokens and the bilateral Export menu pattern, with no new colors. WCAG AA contrast and keyboard behavior as PFE-S-1.2 |
| PFE-N-4 | Coverage gates hold (server 5/20/35/40, client 50/60/60/60) |

### Defect classes and gates

| Defect class | Gate | Automated? |
|---|---|---|
| Wrong row set (filters lost, ids not sent, W3 dropped) | Client Jest on the request body built from `filteredRows()`; server Jest on `resultIds` normalization + SQL fragment; one dev run comparing the Excel row count with the page count | Jest yes; row-count parity manual (the job is async + email) |
| SQL injection / unbound ids, bad input | Server Jest asserts placeholders + params; normalizer validation test (400 on bad ids, checked at enqueue too) | Yes |
| CSV regression | Existing `exportCsv` specs (`programme-results.component.spec.ts:1453-1467,2128,2212`) stay green, unchanged | Yes |
| Double-queue, guard states | Client Jest | Yes |
| Menu keyboard/ARIA | Client Jest on roles and keys; manual keyboard pass at validate | Partly. Real focus order is a human check |
| Visual fit of the menu in the toolbar | Human check at validate (T6 optional) | No |
| Compile | `npx tsc --noEmit -p tsconfig.json` (server), `npx ng build` (client) | Yes |

## 8. Requirement ID Index

| ID | Title |
|---|---|
| PFE-R-1 / S-1.1, S-1.2 | Export menu, CSV unchanged |
| PFE-R-2 / S-2.1..2.4 | Full metadata for the visible rows |
| PFE-R-3 / S-3.1, S-3.2 | Guards |
| PFE-R-4 / S-4.1, S-4.2 | Server `resultIds` filter |
| PFE-N-1..4 | NFRs |
