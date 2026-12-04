# Proposal — Bilateral center MDS export (ITSM-1317)

> **Answer first:** The "Export CSV" button on the center's bilateral list (`/bilateral/CIP`) only writes the columns the table shows. It does not export the result's Minimum Data Standards (MDS). Its rows already include every status. Two moves: (1) **this week**, point the requester to the Results Center full-metadata export (W3/Bilaterals + Lead center), which needs no code; (2) **build** a server-side "MDS export" for the center list. It covers every status, lead and contributor results, and one column group per MDS section.

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bilateral/center-mds-export` |
| Slug | `center-mds-export` (derived from the ticket image, since the argument was a screenshot, not a slug) |
| Ticket | ITSM-1317 "MDS export for bilaterals" (Nicoleta Trifa, via email, "ASAP this week") |
| Type | Change: the export works as built, but it was never built for MDS |
| Deliverable | software |
| Stack (detected) | Angular (`onecgiar-pr-client/package.json`) → angular-developer · NestJS (`onecgiar-pr-server/package.json`) → nestjs, nestjs-feature |
| Approval Mode | gated |
| Owner | Santiago Sanchez |
| Date | 2026-12-01 |
| Depends on | none |
| Parallel-safe | yes. It touches only the bilateral list toolbar and a new read endpoint, and needs no migration |
| Related | `archive/2026-11-23-changes--bilateral-pdf-mds-only` (INC-168048, same requester: the PDF shows MDS only), `archive/2026-11-23-changes--bilateral-partners-mds` |

## 2. Intent

Center users (for example, CIP) need to download **all MDS data** for **all** their bilateral results (any status) in one file. They use it to check, report on and fix their portfolio outside PRMS.

## 3. Problem / Current Behavior

- The purple **Export CSV** on `/bilateral/:acronym` runs `exportCsv()` (`onecgiar-pr-client/src/app/pages/bilateral/pages/bilateral-results-list/bilateral-results-list.component.ts:1432-1452`). It builds the CSV in the browser from `visibleColumns()` and `filteredResults()` and makes no server call.
- The file can hold at most the 11 list columns (`BILATERAL_COLUMNS`, same file `:169-182`): Code, Origin, Funding source, Title, Project name, Description, Result type, Role, Status, Created by and Created. That matches the roughly 8 columns in her screenshot, with some hidden.
- The rows come from `GET results/bilateral-center-results`. Its SQL does **not** filter by status (`onecgiar-pr-server/src/api/results/result.repository.ts:4417-4430`: version, source, active, center link). So "regardless of status" already holds for rows. **The gap is the columns.**
- The closest full export is the Results Center **full-metadata export**. It is an async Excel file sent by email. The server is `results.controller.ts:632-657`, and P25 data comes from view `result_phase_2025_excel` (`result.repository.ts:1380-1400`). It filters by `source='API'` (W3/Bilaterals) and **lead** center (`result.repository.ts:983-995`), so results where CIP is only a contributor are left out. Whether the view holds every MDS field (lead contact, lead project, external partners, evidence links) is `UNVERIFIED — confirm at source before relying on it` (the view's DDL is not in the repo). Whether center-only users (role 9) can open the Results Center is `UNVERIFIED — confirm at source before relying on it`.
- MDS is not one shared list today. Each bilateral section adds its own fields on the client (`onecgiar-pr-client/src/app/pages/bilateral/services/bilateral-mds-tracker.service.ts:54,98`). The server enforces MDS through DTO validators (`create-bilateral.dto.ts`, per `docs/context-ai/mds.md`).

## 4. Proposed Outcome

From the center's bilateral list, a user picks **Export → MDS (Excel)** and gets a file with:

- **Rows:** every bilateral result of the center for the selected phase, in any status, where the center is lead or contributor. It is the same row set as the list, and the list's active filters apply.
- **Columns:** the list's identity columns, followed by every MDS field grouped by section: General info → Contributors (lead center, lead project, ToC) → Geography → Partners → Evidence → Type-specific.

The quick CSV of visible columns stays, labelled **List (CSV)**.

## 5. Scope

- A new read endpoint returns MDS rows for `bilateral-center-results` with the same scope and filters. It builds an `.xlsx` file, or returns JSON that the client turns into a file with the existing `exportTables` helper.
- A single MDS field catalog, with each field's label, section, result types and source column. It reuses the field list from `docs/context-ai/mds.md` and the BPM (PDF MDS-only) spec.
- Multi-value fields (countries, partners, evidence links, contributing centers) are flattened into one cell, separated by `; `.
- Type-specific fields: KP, Innovation Development, Innovation Use, Policy Change, Capacity Sharing and Other outcome/output.
- Toolbar change: Export becomes **List (CSV)** and **MDS (Excel)**.
- Same read permission as the list today.

## 6. Non-Goals

- Changing which results the list shows, or its status logic.
- Changing the Results Center full-metadata export or the `result_phase_2025_excel` view.
- Exporting non-MDS fields, IPSR, or W1/W2-only data.
- Scheduled or emailed exports.
- Fixing read scoping on `bilateral-center-results`. See Risks.

## 7. Affected Users, Systems, And Specs

| Area | Impact |
|---|---|
| Center users (role 9), PPU/admin viewing a center | New download option |
| `pages/bilateral/pages/bilateral-results-list` (client) | Toolbar Export menu, new API call |
| `bilateral-api.service.ts` (client) | New method `GET_bilateralCenterMdsExport` |
| `results.controller.ts` / `results.service.ts` / `result.repository.ts` (server) | New endpoint and query, reusing the list's WHERE |
| `onecgiar-pr-server/docs/bilateral-result-summaries.en.md` | Only if `/api/bilateral/*` changes. It does not (UI endpoint) |
| Specs | Reuses the BPM field selection. MDS field catalog per section |

## 8. Visual Reference

- Source: None (a toolbar dropdown with two options, using existing PRMS button and menu styles)
- Location: the requester's screenshots in ITSM-1317 (`image001.png`: list with Export circled; `image002.png`: the CSV she got)
- Notes: the only UI change is the Export menu. The file layout is defined in `/akili-specify`.

## 9. Requirement Delta Preview

### ADDED
- A center user can download an MDS Excel file of all bilateral results in the current list scope (all statuses, lead and contributor).
- The file has one column per MDS field, grouped by section, and type-specific fields are blank when they do not apply.
- The file name includes the center, the phase and the date, for example `bilateral-mds-CIP-P25-2026-12-01.xlsx`.

### MODIFIED
- The **Export CSV** button becomes an **Export** menu: *List (CSV)* keeps today's behavior, and *MDS (Excel)* is new.

### REMOVED
- None.

## 10. Approach Options

| Option | What | Pros | Cons |
|---|---|---|---|
| **A. New server MDS export on the bilateral list** | Endpoint reuses the `bilateral-center-results` WHERE and adds MDS joins; Excel built from a field catalog | Exact row set (all statuses, lead and contributor); exactly MDS; matches what users see in the list; one place to keep MDS | Several joins (geography, partners, evidence, 5 type tables); about 3–5 days |
| B. Add center scope to the full-metadata job | Pass `centerId` (lead and contributor) to the Results Center job and link it from the bilateral list | Reuses the job, the S3 upload and the email | Not MDS-shaped (much wider, columns from the view); async email; view DDL outside the repo; role-9 access unknown; touches an export many teams use |
| C. Workaround only | Reply with steps: Results Center → Funding source "W3/Bilaterals" + Lead center "CIP" → full-metadata export | Zero code, can answer this week | Lead-only; not MDS-shaped; depends on her access to Results Center |

## 11. Recommended Approach

**C now, A as the fix.** Send the workaround (after checking with her role that it works and which columns it covers) so she has data this week. Then build **A**, the smallest safe path: it adds a read endpoint and a menu option, and leaves the other exports alone. The MDS field catalog it introduces can later back the PDF and the progress ring, so MDS stops being defined in three places.

## 12. Risks, Dependencies, And Open Questions

- **Read scoping (security):** `bilateral-center-results` takes `centerId` from the query string and does not check that the user belongs to that center (`results.service.ts:6109-6146`). `UNVERIFIED — confirm at source before relying on it` whether a guard elsewhere covers it. A bulk MDS export makes this worse (more data per call). Proposal: the new endpoint checks role 9 `center_id` (or admin/PPU) on the server. Decide in specify whether the list endpoint gets the same fix in a separate bug.
- **MDS drift:** the client tracker and the server DTO can disagree. The catalog must cite `docs/context-ai/mds.md` and the DTO, and partners are MDS again for non-KP results (bilateral-partners-mds).
- **Large files:** CIP may have hundreds of results. Plan one query per section with `IN (ids)` to avoid N+1 queries. Async generation is not needed unless the row count is above about 2k (to measure).
- **Open (business, Santi or Nicoleta):**
  1. One sheet for all types (blank type-specific columns), or one sheet per result type?
  2. Should contributor results be included, or only lead? (The list includes both.)
  3. Should the file show an "MDS complete yes/no" column per section (the progress ring)?
  4. Does the workaround work for her role today?
- KZ lessons: none in Active Lessons apply (to check in specify).

## 13. Success Criteria

- From `/bilateral/CIP`, *MDS (Excel)* downloads a file with **every** result in the list, whatever its status (count equals the list total).
- Every MDS field in the catalog appears as a column, and values match the result's detail page for a sample of at least one result per type.
- A user from another center cannot download CIP's MDS file (403).
- *List (CSV)* output is unchanged.

## 14. Next Step

```text
/akili-specify bilateral/center-mds-export
```

Standard (Lite) depth: one endpoint, one field catalog, one toolbar menu.
