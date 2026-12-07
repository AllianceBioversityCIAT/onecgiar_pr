# Requirements — Bilateral center MDS export (CME)

> **In one line:** from a center's bilateral list, a user downloads an Excel file with **every MDS field** of **every result the list shows**: any status, lead or contributor, and every selected phase. It has a Summary sheet and one sheet per result type. The current CSV of visible columns stays.

## 1. Document Control

| Field | Value |
|---|---|
| Module | `bilateral` · sub-feature `center-mds-export` |
| Spec code | CME |
| Ticket | ITSM-1317 (Nicoleta Trifa, CIP) |
| Owner | Santiago Sanchez |
| Status | done (archived 2026-12-04) |
| Type | Change |
| Deliverable | software |
| AI Agent | no |
| Depth | Standard |
| Approval Mode | gated |
| Source | `proposal.md` (approved by Santi 2026-12-01). OQ-1..3 and the judgment-day decisions (option hidden for non-center users; Annual update included) were answered by Santi 2026-12-01 |
| Amended | 2026-12-01, judgment-day round 1 (`judgment.md` C-1, C-2, C-6, C-8, C-9, S-1) |

## 2. Executive Summary

Center users need all MDS data of their bilateral results outside PRMS, to check and report on it.

Today the list's **Export CSV** builds the file in the browser and holds only the visible table columns:
- `exportCsv()` at `onecgiar-pr-client/src/app/pages/bilateral/pages/bilateral-results-list/bilateral-results-list.component.ts:1432-1452` writes `visibleColumns()` × `filteredResults()`.
- `BILATERAL_COLUMNS` is at `:169-182`.

The rows already cover every status: there is no status condition in the WHERE at `onecgiar-pr-server/src/api/results/result.repository.ts:4417-4430`.

This spec adds an **MDS (Excel)** export for the same rows. The server returns the MDS data, and the browser builds the file.

## 3. Glossary

| Term | Meaning |
|---|---|
| MDS | Minimum Data Standards: the fields each bilateral form section declares to the MDS tracker, the progress ring (`bilateral-mds-tracker.service.ts:54,98`). `docs/context-ai/mds.md` is out of date and is not the source |
| Center list | Page `/bilateral/:acronym`, the center's bilateral results list |
| List scope | The rows the center list shows after its active filters, across **every selected phase**: `filteredResults` (`bilateral-results-list.component.ts:625`), built from one request per selected phase, merged at `:783-803` |
| Common MDS | MDS shared by every type: General info (with Annual update), Contributors (with External partners and ToC), Geography, Evidence |
| Type-specific MDS | MDS of one result type: KP, Innovation Development, Innovation Use, Policy Change or Capacity Sharing |
| Can export | `canManageW3()` on the list (`bilateral-results-list.component.ts:443-448`): an admin, or a user whose centers include this center |

## 4. System Context & Scope

- Rows come from `GET results/bilateral-center-results?centerId&versionId[&scope]` (`results.controller.ts:867`, `results.service.ts:6109-6146`). The list sends one request per selected phase and filters the merged rows on the client (`bilateral-results-list.component.ts:783-803, 625`).
- **Who can call the list:**
  - The request is JWT-authenticated globally (`onecgiar-pr-server/src/app.module.ts:148`).
  - The list endpoint does not check that the user belongs to `centerId` (`results.service.ts:6109-6146` validates only the parameters).
  - The page needs only login: `CheckLoginGuard` (`routing-data.ts:~133`, per both judges).
- The client already depends on `exceljs` and `file-saver` (`onecgiar-pr-client/package.json:56-57`).

### In scope
- Export menu on the center list: **List (CSV)** (unchanged) and **MDS (Excel)** (new, shown only when *Can export*).
- An MDS export endpoint that returns the MDS data of the List scope. The browser builds the `.xlsx`.
- One MDS field catalog (design §8), shared by the Summary sheet and the type sheets.

### Out of scope
- Changes to the list's rows, filters or status logic.
- Results Center full-metadata export, `result_phase_2025_excel`, PDF.
- An MDS completeness % (decision OQ-3).
- Fixing read scoping on the existing list endpoint (a separate bug).
- PPU access: there is no PPU role check in the server or the client (design P-9).

## 5. Stakeholders / Personas

| Persona | What changes |
|---|---|
| Center user (role 9), e.g. CIP | Can download the full MDS of their results |
| Platform admin viewing a center | Same download, for any center |
| Any other logged-in user who opens the list | Does not see **MDS (Excel)**. **List (CSV)** works as today |

User story: **CME-US-1**. As a center user, I want to download every MDS field of my center's bilateral results in one Excel file, so that I can check and report on them outside PRMS.

## 6. Functional Requirements

### CME-R-1 — Export menu
The center list SHALL replace the **Export CSV** button with an **Export** menu. It offers **List (CSV)** to every user, and **MDS (Excel)** only when *Can export*.

#### Scenario: List CSV unchanged
- GIVEN the center list with some columns hidden
- WHEN the user picks **List (CSV)**
- THEN the downloaded CSV has the same header, rows and file name as today's Export CSV
- BUT it must NOT call any new endpoint

### CME-R-2 — Rows equal the list scope
The MDS export SHALL contain exactly the results of the List scope: lead and contributor results, every status, every selected phase, with the list's active filters applied.

#### Scenario: Every status
- GIVEN CIP's list shows 120 results, including some in Editing, Submitted and Quality Assessed
- WHEN the user picks **MDS (Excel)**
- THEN the Summary sheet has 120 data rows, one per result, with the same result codes as the list
- AND results in Editing are included

#### Scenario: Several phases
- GIVEN the user selected two phases and the list shows 80 + 40 results
- WHEN the user picks **MDS (Excel)**
- THEN the Summary sheet has 120 rows, and the Phase column shows each result's phase
- BUT it must NOT drop the results of any selected phase

#### Scenario: Filters respected
- GIVEN the user filtered the list to Result type = Policy change (15 rows)
- WHEN the user picks **MDS (Excel)**
- THEN the Summary sheet has 15 rows and only the Policy change type sheet has data rows
- BUT it must NOT include results hidden by the filter

### CME-R-3 — Summary sheet (common MDS)
The file SHALL have a **Summary** sheet with one row per result. Its columns follow the order of the design §8 catalog:
1. Identity: code, title, phase, result type, status, role (lead/contributor), origin.
2. Every common MDS field the bilateral form declares, in section order:
   - General info, with Annual update
   - Contributors, with External partners and ToC
   - Geography
   - Evidence
3. Contributing centers, as context (they are not MDS).

A field the form declares only under a condition (for example Lead project, Regions, ToC level, or the Annual update reasons) is **always a column**, left blank when it does not apply.

#### Scenario: Multi-value fields
- GIVEN a result with 3 countries and 2 evidence links
- WHEN it is exported
- THEN the countries cell holds the 3 country names separated by `; `, and the evidence cell holds the 2 links separated by `; `
- AND IT MUST keep one row per result (never one row per country or link)

### CME-R-4 — One sheet per result type
The file SHALL have one sheet per result type that has at least one exported result. Each row has the result's code, title and phase, followed by that type's MDS columns from the design §8 catalog:
- KP: the handle (as an identifier) and the MELIA questions
- Innovation Development: typology (nature), readiness level, short title
- Innovation Use: actors, other quantitative measures, investment by W3/bilateral projects, current use update
- Policy Change: policy type, stage, implementing organizations
- Capacity Sharing: people trained (female, male, non-binary, unknown), delivery method, length of training

Types with no type-specific MDS (for example Other outcome/output) appear only on Summary.

#### Scenario: No empty type sheets
- GIVEN the List scope holds only Policy change and Innovation development results
- WHEN the file is built
- THEN it has exactly 3 sheets: Summary, Policy change, Innovation development
- BUT it must NOT create a sheet for a type with zero rows

### CME-R-5 — Blank, not invented
A field with no value SHALL export as an empty cell.

#### Scenario: Missing value
- GIVEN a result in Editing with no Lead Contact Person
- WHEN it is exported
- THEN the Lead Contact Person cell is empty
- BUT it must NOT show placeholders such as `null`, `undefined` or `N/A` for a missing value
- AND IT MUST keep a real `0` as `0` (for example 0 people trained)

### CME-R-6 — Center authorization
The MDS export SHALL be served only to platform admins and to users whose role-9 (Center User) center is the requested center. The menu option SHALL be hidden for everyone else.

#### Scenario: Option hidden
- GIVEN a logged-in user who is neither an admin nor a center user of this center opens the list
- THEN the Export menu shows only **List (CSV)**

#### Scenario: Other center (forced request)
- GIVEN a role-9 user of center A
- WHEN they call the MDS export for center B directly
- THEN the server answers 403 and returns no data

#### Scenario: Result outside the center
- GIVEN a role-9 user of CIP
- WHEN the request includes a result id that is not in CIP's row set for the requested phases
- THEN that result is not exported
- AND IT MUST NOT leak any field of a result outside the center's row set

### CME-R-7 — File name, feedback and limits
The file SHALL be named `bilateral-mds-<CENTER>-<PHASE>-<YYYY-MM-DD>.xlsx`. `<PHASE>` is the phase name when one phase is selected, and `multi-phase` when several are.

While the file is being built, the option shows a busy state. If the build fails, the user sees an error toast and the list stays usable.

#### Scenario: Server error
- GIVEN the endpoint fails
- WHEN the user picks **MDS (Excel)**
- THEN an error message is shown and no file is downloaded
- BUT it must NOT leave the option stuck in the busy state

#### Scenario: Empty scope
- GIVEN the list's filters leave 0 rows
- THEN **MDS (Excel)** is disabled, with a tooltip saying there are no results to export

#### Scenario: Too many results
- GIVEN the List scope has more than 5,000 results
- THEN **MDS (Excel)** is disabled, with a tooltip asking the user to narrow the filters
- BUT it must NOT send the request

## 7. Non-Functional Requirements

| Dimension | Target |
|---|---|
| Performance | 500 results build and download in ≤ 15 s on TEST (maximum 5,000 per export). Data is read with a bounded number of set-based queries that does not grow with the number of results (no N+1) |
| Security | JWT (global) plus the center check of CME-R-6. No tokens or PII in logs, per `.cursorrules` |
| Validation | The body is validated by a per-route `ValidationPipe`, because there is no global one |
| Backwards compatibility | `bilateral-center-results` and `/api/bilateral/*` are unchanged, so `bilateral-result-summaries.en.md` is untouched |
| Accessibility | The Export menu is keyboard-operable with a visible focus, using the page's existing menu pattern |
| Sonar | No new duplication above the gate (lesson from BPM's post-PR fix `dfa8180`) |

## 8. Defect classes → gate

| Defect class | Gate |
|---|---|
| Wrong row set (a missing status, an ignored filter, a dropped phase, outside-center rows) | Server unit test on row scoping (several versions; an id outside the center) + client unit test that the request carries the List-scope ids and every selected version |
| Missing or misplaced MDS column | Client unit test on `mds-workbook` that compares each sheet's headers with the design §8 catalog + server unit test that every row carries every catalog key |
| Wrong value (join error, multi-value flattening) | Server unit test on row assembly with fixtures for each type + **manual check**: for 1 result per type on TEST, compare the cells with the result's detail page. No automated check sees real-data joins, so this manual check is the substitute, done at the HITL pause |
| SQL that fails on real tables (wrong column, wrong filter) | Manual run on TEST in CME-T-5. Unit tests mock the repository, so this is an accepted gap until T-5 |
| Authorization hole | Server unit test: an other-center user gets 403; an admin gets 200 |
| Option shown to the wrong user | Client unit test: MDS is hidden when `canManageW3()` is false |
| Compile-only (typed DTO, exceljs types) | `npm run build` (server and client) |
| CSV regression | Client unit test that **List (CSV)** output is unchanged |
| Performance | Manual timing on TEST with CIP's real list, 3 runs. If the runs vary by more than 30 %, report the spread rather than a single number |

## 9. Dependencies & Assumptions

- Upstream:
  - the `results` module
  - the bilateral section tables (geography, partners, evidence, the five type tables)
  - the ToC database (`DB_TOC`) for ToC names
  - role-by-user
- Downstream: none. It is a new endpoint and a new file.

## 10. Open Questions — resolved

| ID | Question | Decision (Santi, 2026-12-01) |
|---|---|---|
| CME-OQ-1 | One sheet, or one per type? | Summary sheet + one sheet per type |
| CME-OQ-2 | Which results? | Same as the list: lead and contributor, active filters, every selected phase |
| CME-OQ-3 | MDS completeness %? | No, data only |
| CME-OQ-5 | What do users without export rights see? | The MDS option is hidden |
| CME-OQ-6 | Include the Annual update fields? | Yes, on Summary |
| CME-OQ-4 | Does the Results Center workaround work for Nicoleta's role? | Open. It does not block the spec |

## 11. Requirement ID Index

| ID | Title |
|---|---|
| CME-R-1 | Export menu (CSV unchanged) |
| CME-R-2 | Rows equal the list scope |
| CME-R-3 | Summary sheet (common MDS) |
| CME-R-4 | One sheet per result type |
| CME-R-5 | Blank, not invented |
| CME-R-6 | Center authorization |
| CME-R-7 | File name, feedback and limits |

Cross-references: `docs/prd.md` (bilateral reporting, AC-3 Authorization, AC-4 Bilateral stability) · `docs/ux-ui/design.md` (center bilateral list) · `docs/trd/trd.md` (results module) · `onecgiar-pr-server/docs/bilateral-result-summaries.en.md` (not changed).
