# Requirements — Contribution requests export (ITSM-2153, child 1)

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export` |
| Parent | `changes/itsm-2153-portfolio-overview-adjustments` (`family.md` row 1) · intent in the parent `proposal.md` (P1) |
| Module | result-framework-reporting → `portfolio-overview` (client only) |
| Ticket | ITSM-2153 |
| Type | Change |
| Deliverable | software |
| AI Agent | no |
| Depth | Standard (compact) |
| Approval Mode | gated |
| Status | draft |
| ID prefix | `CRX` |

## 2. Executive Summary

Admins can see the "Contribution requests by Program/Accelerator" block but cannot take its figures away. This spec adds one **Export to Excel** button to that block. It downloads a file with two sheets: the per-P/A table and the pending requests. Both match what the block shows. No server change: the block's existing response already carries both data sets.

## 3. Glossary

| Term | Meaning |
|---|---|
| P/A | Program or Accelerator (CLARISA initiative of the 2025-2030 portfolio) |
| Received | Requests where this P/A is the approving side (it must answer) |
| Sent | Requests this P/A made as requester |
| Pending request | A share request with status 1 (not answered yet) |
| Program filter | The page's global Program selection; this block narrows its rows and its pending list by it, client-side |

## 4. System Context & Scope

**Today**
- The block loads `GET api/results-framework-reporting/portfolio/contribution-requests?versionId=` once per version (`contribution-requests-block.component.ts:89-111`). The response holds `totals`, `byProgram` (sent/received × pending/accepted/declined) and `pending` (requestId, resultCode, title, requesterCode, approvingCode, requestedDate) (`portfolio-contribution-requests.dto.ts:77-106`).
- The table shows `rows()` = `byProgram` narrowed by the Program filter, sorted by received Pending desc, then code (`contribution-requests.format.ts:11-18`). The "All pending" list shows `allPending()` = pending narrowed by the Program filter, oldest first (`contribution-requests.format.ts:40-46`).
- The block has no export. Its header comment says "no export (CRP-DD-6)" (`contribution-requests-block.component.ts:34`), and so does the folder guide (`portfolio-overview/CLAUDE.md:91`).

**In scope**
- One Export button in the block, and the two-sheet file it writes.

**Out of scope**
- Server or payload changes. Reminders or actions on requests. The accepted and declined requests as a list: the response carries only pending ones as rows. Other blocks.

## 5. Stakeholders / Personas

| Persona | What changes |
|---|---|
| PMU / portfolio lead and platform admin (route has `CheckAdminGuard`) | Can download the block's figures and pending list to follow up outside PRMS |
| ITSM-2153 reporter | Gets the "easily exportable" ask answered |

## 6. Functional Requirements

### CRX-R-1 — Export button

The block SHALL show one **Export to Excel** control while it holds data.

#### Scenario CRX-S-1.1: Data loaded
- GIVEN the block finished loading and the phase has at least one request
- WHEN the admin looks at the block header
- THEN an "Export to Excel" button is visible and enabled
- BUT it must NOT be the screen's brand (primary) button; it uses the outline style, like the Results detail export
- AND IT MUST have a visible focus ring and be reachable by keyboard

#### Scenario CRX-S-1.2: No data to export
- GIVEN the block is loading, OR shows its error state, OR shows "No contribution requests in this phase"
- WHEN the admin looks at the block
- THEN there is no Export button
- BUT it must NOT write a file

#### Scenario CRX-S-1.3: Export in progress
- GIVEN the admin pressed Export
- WHEN the file is being built
- THEN the button shows "Exporting…", is disabled, and has `aria-busy="true"`
- AND IT MUST return to "Export to Excel" when the build ends, also when it fails
- BUT a second press (or a press arriving while the first export runs) must NOT write a second file

Accepted risk (J-10): disabling the focused button can move keyboard focus to the page in some browsers. The Results detail export behaves the same; parity is kept on purpose.

### CRX-R-2 — Sheet 1: Requests by Program/Accelerator

The file SHALL contain a first sheet with one row per P/A row the table shows, in the table's order.

#### Scenario CRX-S-2.1: Same rows as the screen
- GIVEN the table lists N P/A rows (after the Program filter)
- WHEN the admin exports
- THEN sheet 1 has a header row and N data rows, in the screen order
- AND the sheet is named "By Program-Accelerator"
- AND each row holds, in this order: P/A code, P/A short name (always written, also when it equals the code), Received Pending, Received Accepted, Received Declined, Sent Pending, Sent Accepted, Sent Declined
- AND IT MUST write the counts as numbers (not text), equal cell by cell to the screen
- BUT it must NOT add a totals row: a request appears under both its requester and its approver, so a column sum is not the portfolio total

#### Scenario CRX-S-2.2: P/A with zero requests
- GIVEN a P/A row shows 0 in every column
- WHEN the admin exports
- THEN its row is in the file with zeros
- BUT it must NOT show "Not provided" or a blank in place of a 0

### CRX-R-3 — Sheet 2: Pending requests

The file SHALL contain a second sheet with every pending request the "All pending" list holds, in its order (oldest first).

#### Scenario CRX-S-3.1: Same list as "All pending"
- GIVEN "All pending (N)" shows N
- WHEN the admin exports (the list does not need to be open)
- THEN sheet 2, named "Pending requests", has a header row and N data rows
- AND each row holds, in this order: Result code, Title, Requested by (P/A code), Requested to (P/A code), Requested date (`YYYY-MM-DD`), Days waiting (number), Link
- AND IT MUST make the Link cell a working hyperlink to the same result URL the screen's result-code link opens (same phase)
- AND Days waiting is the same number the screen shows: it is counted up to the moment the block loaded, not the moment of export. The request date is the UTC calendar day, as on screen

#### Scenario CRX-S-3.2: Missing values
- GIVEN a pending request has no requester code, no approving code, or no readable date
- WHEN the admin exports
- THEN those cells read "None" for a missing code and "No date" for a missing date, as on screen, and Days waiting is empty
- BUT it must NOT write "Not provided" or `null`

#### Scenario CRX-S-3.3: No pending requests
- GIVEN the phase has requests but none pending
- WHEN the admin exports
- THEN sheet 2 still exists with its header row and no data rows

### CRX-R-4 — Program filter and file name

The export SHALL follow the Program filter the block honours, and the file name SHALL say so.

#### Scenario CRX-S-4.1: No Program filter
- GIVEN no Program is selected
- WHEN the admin exports
- THEN the file is named `PRMS_contribution_requests_<phaseYear>_<YYYY-MM-DD>.xlsx`

#### Scenario CRX-S-4.2: Program filter active
- GIVEN SP01 and SP06 are selected in the Program filter
- WHEN the admin exports
- THEN sheet 1 holds only the SP01 and SP06 rows, and sheet 2 only requests where SP01 or SP06 is the requester or the approver
- AND the file name ends in `_filtered.xlsx`
- BUT it must NOT refetch data (the block never refetches on a filter change)

#### Scenario CRX-S-4.3: Filters this block ignores
- GIVEN a Funding, Center or Status filter is active (dimensions this block does not honour)
- WHEN the admin exports
- THEN the file is the same as with that filter off

#### Scenario CRX-S-4.4: Program filter leaves no table rows
- GIVEN the phase has requests, and the Program filter leaves the table showing "No Program/Accelerator matches the filter"
- WHEN the admin exports
- THEN the export is allowed: sheet 1 has only its header row, and sheet 2 holds whatever pending requests the same filter keeps (possibly none)
- BUT it must NOT hide or disable the button for this case (the block is not empty)

## 7. Non-Functional Requirements

| ID | Requirement |
|---|---|
| CRX-NFR-1 | All new user-facing strings live in `portfolio-overview.copy.ts` (no hard-coded English in the template) |
| CRX-NFR-2 | The export never logs request data, tokens, URLs or the raw error object to the console (`.cursorrules`) |
| CRX-NFR-3 | 1,070 pending rows (PROD-size, ticket screenshot) export without freezing the page for more than about 2 s on a normal laptop. UNVERIFIED — confirm at source: measured at the HITL check |
| CRX-NFR-4 | Existing callers of the shared export service behave as before (no change to their file name, sheets or columns) |
| CRX-NFR-5 | Client test coverage thresholds (50/60/60/60) are not lowered |

## 8. Defect classes and their gates

| Defect class | Gate | Automated? |
|---|---|---|
| Wrong / missing / reordered cells vs the screen | Jest on the pure row builders (fixture with a filter that drops rows, a filter that leaves zero table rows, a P/A with all zeros, a pending item with null codes and null date) | yes |
| Counts written as text, or "Not provided" for 0/null | Jest asserting cell value types on the builders, plus a new service spec that writes and reads back a real workbook | yes |
| Shared service regression (other callers) | Existing `export-tables.service.spec.ts` + Consumer Sweep of the service's methods | yes |
| Button shown in loading/error/empty, stuck in "Exporting…" after a failure, or a double press writing two files | Component Jest (status states, rejected export promise, two calls while the first is pending) | yes |
| Invalid sheet name makes the whole export fail | New service spec file without the module-wide exceljs mock, asserting the written sheet names and that a `/` name is sanitised | yes |
| Page/integration specs breaking because the block now needs the export service | Run `portfolio-overview.component.spec.ts` and `portfolio-selection-breakdown.integration.spec.ts` | yes |
| Template not compiling (Jest does not type-check templates) | `npm run build` (client) | yes |
| File opens with broken hyperlink or wrong sheet look in real Excel | Manual open of the downloaded file at the HITL pause | no: human check |
| Export slow on PROD-size data (CRX-NFR-3) | Manual timing with the 1,070-row phase at the HITL pause | no: human check |

## 9. Requirement ID Index

| ID | Title | Scenarios |
|---|---|---|
| CRX-R-1 | Export button | S-1.1, S-1.2, S-1.3 |
| CRX-R-2 | Sheet 1: by P/A | S-2.1, S-2.2 |
| CRX-R-3 | Sheet 2: pending | S-3.1, S-3.2, S-3.3 |
| CRX-R-4 | Program filter + file name | S-4.1, S-4.2, S-4.3, S-4.4 |
| CRX-NFR-1..5 | Copy, no logging, speed, shared-service safety, coverage | — |

Assumption carried from the parent proposal OQ-1: the reporter wants both sheets. If she answers "table only", sheet 2 is dropped and CRX-R-3 is removed.
