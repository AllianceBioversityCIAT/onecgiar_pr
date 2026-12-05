# Requirements: Lead Center in the Results Center Excel exports

> **Answer first:** Both Results Center Excel exports (the summary download and the full-metadata email export, for every phase) get a **Lead Center** column. The column uses the server's existing lead rule (`is_leading_result = 1 OR is_primary = 1`). The full-metadata picker stops offering "Result Lead", a column that always came out empty. Nothing else in either file changes.

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/complete-metadata-export/lead-center` |
| Module | results (Results Center → export) |
| Ticket | ITSM-1739 |
| Type | Change |
| Deliverable | software |
| AI Agent | no |
| Depth | Standard (kept short) |
| Approval Mode | gated |
| Status | draft |
| Owner | Santiago Sanchez |
| Date | 2026-12-03 |
| Source | `proposal.md` (approved 2026-12-03) |
| Parent Spec | `changes/complete-metadata-export` (child 1 of 3) |
| ID prefix | `REL` |

## 2. Executive Summary

| Export | Today | After |
|---|---|---|
| Summary Excel (browser) | `Center(s)` lists every center; no lead | New `Lead Center` column right after `Center(s)` |
| Full metadata, P25 | "Result Lead" is offered but exported blank | `Lead Center` is offered, on by default, and filled |
| Full metadata, P22–P24 (legacy path) | No lead column | `Lead Center` column, filled |

## 3. Glossary

| Term | Meaning |
|---|---|
| Lead Center | The single active `results_center` row of a result with `is_leading_result = 1 OR is_primary = 1`. It is shown as the institution acronym, or the name when the acronym is blank. This is the same rule as the results-list popover (P2-3458) |
| Summary Excel | The "Download" Excel built in the browser from `POST results/get/reporting/list` |
| Full-metadata export | The async export (Excel to S3, link sent by email). P25 rows come from view `result_phase_2025_excel`; earlier phases use the basic report rows |
| Picker | The P25 column-selection drawer in the Results Center |

## 4. System Context & Scope

Current behavior (each claim cited as run at `cdd77d9e5`, on 2026-12-03):

- The summary Excel columns are hard-coded in `buildAndDownloadExcelReport` (`onecgiar-pr-client/.../results-list-filters.component.ts:1179-1209`). `Center(s)` is a `GROUP_CONCAT` of every linked center with no lead marker (`onecgiar-pr-server/src/api/results/result.repository.ts:1176-1185`).
- The picker offers `result_lead` labelled "Result Lead" (`results-list-filters.component.ts:143,187`). `SHOW COLUMNS FROM result_phase_2025_excel` on the DB in the server `.env` returns no `result_lead` column. `pickColumns` writes `''` for any missing column (`reporting-full-metadata-export.service.ts:143-152`), so the exported column is always blank. Whether the PROD view matches: `UNVERIFIED — confirm at source before relying on it`.
- The full export first loads the basic report rows (`_getBasicRows` → `getResultDataForBasicReport`, `reporting-full-metadata-export.service.ts:484-493`). The legacy path exports those rows as they are (`:615-627`). The P25 path replaces them with view rows (`:575-613`).
- The view's `contributing_centers` marks `[Primary]` only from `is_primary` (`SHOW CREATE VIEW`, same DB). On that DB, 161 `source='Result'` and 84 `source='API'` P25 results have only `is_leading_result` set.

**In scope:** the summary Excel, the full-metadata export (P25 and legacy), and the picker option.
**Out of scope:** the rest of "complete metadata" (ITSM-1739 OQ-1; now siblings 2 and 3 of `../family.md`), the `result_phase_2025_excel` view and its `[Primary]` marker, the bilateral center MDS export (it already has Lead center), IPSR and Type-One exports, and `/api/bilateral/*`.

## 5. Stakeholders / Personas

| Persona | What changes |
|---|---|
| Result submitter / Center & P/A staff | Can see which Center leads each downloaded result |
| PMU / portfolio lead | Same, for portfolio checks |
| Requester (N. Trifa, Theresa) | Gets the example fix the ticket asks for |

## 6. Functional Requirements

### REL-R-1: Lead Center in the summary Excel

The summary Excel SHALL include a `Lead Center` column, placed right after `Center(s)`, on every result-type sheet.

#### Scenario REL-S-1.1: Lead set through `is_leading_result`
- GIVEN a result whose only lead flag is `is_leading_result = 1` on center X
- WHEN the user downloads the summary Excel
- THEN that result's `Lead Center` cell shows X's acronym
- AND IT MUST show X's name when X has a blank acronym

#### Scenario REL-S-1.2: Lead set through `is_primary`
- GIVEN a result whose lead flag is `is_primary = 1` on center Y
- WHEN the user downloads the summary Excel
- THEN `Lead Center` shows Y

#### Scenario REL-S-1.3: No lead, or several centers
- GIVEN a result with no lead-flagged active center
- THEN its `Lead Center` cell is empty
- BUT it must NOT show a non-lead contributing center
- AND GIVEN a result with three contributing centers, one of them lead
- THEN the export still holds exactly one row for that result (no row multiplication)

### REL-R-2: Lead Center in the full-metadata export, P25

The P25 full-metadata export SHALL be able to include a `Lead Center` column, filled by the REL-R-1 rule.

#### Scenario REL-S-2.1: Selected column is filled
- GIVEN a P25 result with lead center X
- WHEN the user requests the full-metadata export with `Lead Center` selected
- THEN every sheet holding that result shows X under the header `Lead Center`
- BUT it must NOT take the value from another result or another version of the same result code

#### Scenario REL-S-2.2: Not selected
- GIVEN the user clears `Lead Center` in the picker
- WHEN the export runs
- THEN no `Lead Center` column appears

### REL-R-3: Lead Center in the full-metadata export, earlier phases

The legacy (P22–P24) full-metadata export SHALL include a `Lead Center` column filled by the REL-R-1 rule.

#### Scenario REL-S-3.1
- GIVEN a P24 result with lead center X
- WHEN the user requests the full-metadata export for P24
- THEN its row shows X under `Lead Center`

### REL-R-4: The picker offers Lead Center instead of Result Lead

The picker's "Contributors and partners" group SHALL offer `Lead Center`. It is selected by default, like the other optional columns.

#### Scenario REL-S-4.1
- GIVEN the user opens the P25 picker
- THEN `Lead Center` is listed and checked
- BUT it must NOT list `Result Lead`
- AND IT MUST NOT offer any column that the export cannot fill

## 7. Non-Functional Requirements

| ID | Requirement |
|---|---|
| REL-N-1 | No migration, and no change to `result_phase_2025_excel`. `npm run migration:check:ci` stays clean |
| REL-N-2 | The full-metadata job runs no extra query per result. Lead Center rides on rows the job already loads |
| REL-N-3 | One definition of Lead Center for both exports, the same as P2-3458 |
| REL-N-4 | `/api/bilateral/*` payloads stay unchanged. The PR states this (AGENTS.md §6) |
| REL-N-5 | Coverage gates hold (server 5/20/35/40, client 50/60/60/60) |

### Defect classes and gates

| Defect class | Gate | Automated? |
|---|---|---|
| Wrong lead rule (only one flag read, non-lead picked) | SQL run against the dev DB for one `is_leading_result`-only, one `is_primary`, and one no-lead result (task REL-T-1) | Manual. Jest mocks `query()` and cannot evaluate SQL. It runs at the task's HITL check |
| Row multiplication from the new select | Row count of the basic report before and after on the dev DB, same filters (REL-T-1) | Manual, same reason |
| Lead attached to the wrong P25 row (merge key) | Server Jest: two rows with the same `result_code` and different `results_id` | Yes |
| Column offered but blank | Server Jest: `lead_center` selected → non-empty value. Client Jest: picker list has `lead_center` and no `result_lead` | Yes |
| Summary column missing or out of place | Client Jest on the `wscols` passed to `exportExcelMultipleSheets` | Yes |
| Type or compile error | `npx tsc --noEmit -p tsconfig.json` (server), `npx ng build` (client) | Yes |
| Real Excel file content | Download both files on local or dev and open them | Manual, human check at the validate step |

## 8. Requirement ID Index

| ID | Title | Task (Phase 3) |
|---|---|---|
| REL-R-1 / S-1.1..1.3 | Summary Excel column | REL-T-1, REL-T-3 |
| REL-R-2 / S-2.1..2.2 | P25 full export column | REL-T-2, REL-T-3 |
| REL-R-3 / S-3.1 | Legacy full export column | REL-T-1, REL-T-2 |
| REL-R-4 / S-4.1 | Picker option | REL-T-3 |
| REL-N-1..5 | NFRs | all |
