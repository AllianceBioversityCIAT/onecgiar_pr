# Proposal: Full-metadata export from the Science Program results page (ITSM-1739, child 2)

> **Answer first:** The **Export CSV** on a Science Program's results page (`/…/programme-results`) writes only the table's visible columns: 12 at most, with Center hidden by default. Turn it into an **Export** menu with two options:
> - **List (CSV):** unchanged.
> - **Full metadata (Excel):** queues the existing Results Center full-metadata job, filtered to this program and to the page's active filters. The file arrives by email, like the Results Center one.
>
> No new export engine is built. Its coverage grows to 85–90 % in sibling 3.

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/complete-metadata-export/program-full-export` |
| Parent Spec | `changes/complete-metadata-export` (child 2 of 3, see `../family.md`) |
| Slug | `program-full-export`, chosen with the family split (owner: "El de los SP's … (a) este export CSV", screenshot of the SP results toolbar) |
| Ticket | ITSM-1739 |
| Type | Change |
| Deliverable | software |
| Stack (detected) | Angular (`onecgiar-pr-client/package.json`) → angular-developer, spartan, tailwind-design-system · NestJS (`onecgiar-pr-server/package.json`) → nestjs-expert |
| Approval Mode | gated |
| Owner | Santiago Sanchez |
| Date | 2026-12-03 |
| Depends on | `changes/complete-metadata-export/lead-center` |
| Parallel-safe | no. The family runs serially over the same export service |
| Related | `bilateral/center-mds-export` (ITSM-1317: the same "List vs MDS" menu pattern on the center list) |

## 2. Intent

P/A staff want to download **everything** about their program's results from the page they already work on, not only the visible table columns. They also want it without leaving for the Results Center and re-creating the same filters there.

## 3. Problem / Current Behavior

- `exportCsv()` builds a CSV in the browser from `visibleColumns()` × `filteredRows()` (`programme-results.component.ts:1716-1733`). It never calls the server.
- Columns come from `PGR_COLUMNS` (`:117-132`), 12 in all: Code, Result, Category, Area of Work, Status, Phase, Created by, Created, Funding source, Center, Updated. **Center** (the lead center, `cellText` `:1683-1684`) is `optional: true`, so it is off by default.
- Rows: `GET_AllResultsWithUseRole(userId, { submitter_id: initiativeId })` (`programme-results.service.ts:460-464`), which means results whose **primary submitter** is the program.
- The full-metadata job reads the same scope. `BasicReportFiltersDto.inits` (`basic-report-filters.dto.ts:99-106`) filters on `ci_main`, the `initiative_role_id = 1` submitter (`result.repository.ts:967-980`, join `:1310-1314`). So passing the program as `inits` gives the same row set as the page, before page filters.
- The job refuses mixing P25 with earlier phases (`reporting-full-metadata-export.service.ts:556-573`). Which phases the SP page loads at once is `UNVERIFIED — confirm at source before relying on it`.
- Who may queue a full export: the Results Center blocks it with `fullMetadataExportBlockedReason` and refuses IPSR (`results-list-filters.component.ts:1101-1120`). Whether a P/A-only user may call the export endpoint is `UNVERIFIED — confirm at source before relying on it`.

## 4. Proposed Outcome

On the SP results page, **Export** opens a menu:

| Item | Does |
|---|---|
| **List (CSV)** | Today's CSV, unchanged |
| **Full metadata (Excel)** | Queues the full-metadata job with `inits = [this program]` plus the page's active filters that the job understands: phase, result type, status, funding source, lead center, search. The page shows a toast "We'll email you the file", and the file arrives by email with an S3 link, the same as the Results Center |

All optional columns are included by default. The P25 column picker is not opened from this page.

## 5. Scope

- Client: an Export menu on `programme-results` that reuses the menu pattern of the bilateral list (ITSM-1317), a mapper from page filters to `BasicReportFiltersDto`, the call to the existing full-export endpoint, and the busy, blocked and success states.
- A guard when the page's filters mix P25 and earlier phases. The item is disabled and explains why, matching the job's own rule.
- Server: **no change expected**. If the endpoint refuses P/A-only users, add the smallest permission fix (see Risks).

## 6. Non-Goals

- Adding fields. That is sibling 3 (`field-coverage`).
- A synchronous or in-browser full export.
- Exporting results where the program is only a **contributor**. The page does not list them either.
- Changing the Results Center or the bilateral center exports.

## 7. Affected Users, Systems, And Specs

| Area | What |
|---|---|
| Users | P/A leads, coordinators, MEL staff; PMU |
| Client | `pages/result-framework-reporting/pages/programme-results/` (component, filter service) |
| Server | `results.controller.ts` full-export endpoint and the job, both read-only unless a permission fix is needed |
| Specs | sibling 1 (Lead Center column rides along), sibling 3 (coverage), `bilateral/center-mds-export` (menu pattern) |

## 8. Visual Reference

- Source: None. The pattern is the existing bilateral list Export menu (List CSV / MDS Excel, ITSM-1317), already shipped.
- Location: `onecgiar-pr-client/src/app/pages/bilateral/pages/bilateral-results-list/bilateral-results-list.component.html:335` (menu)
- Notes: the toolbar screenshot the owner sent (Columns + Export CSV) is the current state; the button becomes the menu trigger.

## 9. Requirement Delta Preview

### ADDED Requirements
- The SP results page offers **Full metadata (Excel)**, scoped to the program and the page filters, and delivered by the existing job.
- The item is disabled, with a reason, when the filters mix P25 and earlier phases, or when the user may not export.

### MODIFIED Requirements
- **Export CSV** becomes **Export ▾** with **List (CSV)**. The CSV content stays unchanged.

### REMOVED Requirements
- None.

## 10. Approach Options

| Option | What | Pros | Cons |
|---|---|---|---|
| **A. Reuse the full-metadata job (recommended)** | The client maps page filters to `BasicReportFiltersDto` with `inits = program` | No new engine; one coverage effort (sibling 3) serves the Results Center and the SP page; Lead Center already included | Async (email), not instant |
| B. Build the file in the browser from a new "program metadata" endpoint | New endpoint + client workbook, as ITSM-1317 did for centers | Instant download | A second engine whose fields drift from the Results Center one; doubles sibling 3 |
| C. Link to the Results Center with the program pre-filtered | Navigation only | Smallest change | The user leaves the page; it does not meet "from the SP page" |

## 11. Recommended Approach

**Option A.** It is the smallest path that meets the owner's ask. It keeps a single source of truth for the field set, so sibling 3's coverage work benefits both entry points.

## 12. Risks, Dependencies, And Open Questions

| ID | Item |
|---|---|
| R-1 | The page loads several phases at once and the job refuses mixing them. Mitigation: default to the page's selected phase; disable with a reason when mixed |
| R-2 | P/A-only users may lack permission on the export endpoint. Settle in `/akili-specify` (premise row). The fix, if needed, is a role check on the existing endpoint |
| R-3 | Page filters with no job equivalent (e.g. Area of Work, "New / Previously reported") get dropped. The file then holds more rows than the screen; the toast says which filters were not applied |
| OQ-1 | ~~Is email delivery acceptable for P/As?~~ **Answered 2026-12-03 by the owner: email is fine.** Option A stands |
| OQ-2 | ~~Include W3/Bilateral results the program submitted?~~ **Answered 2026-12-03 by the owner: yes, include W3** |

## 13. Success Criteria

- From an SP page, a user gets an Excel by email holding exactly the page's program rows (same count as the list for the same filters), with all full-metadata columns, Lead Center included.
- List (CSV) output is byte-identical to today's for the same columns and rows.
- Mixed-phase or unauthorised states never queue a job that fails later; they explain themselves up front.

## 14. Next Step

```text
/akili-specify changes/complete-metadata-export/program-full-export
```
