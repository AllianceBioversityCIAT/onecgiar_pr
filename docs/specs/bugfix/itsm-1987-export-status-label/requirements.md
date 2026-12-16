# Requirements — Pending Review label in the Portfolio results export (ITSM-1987)

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1987-export-status-label` |
| Type | Bug |
| Deliverable | software |
| AI Agent | no |
| Depth | **Lite** (one client label rule + regression test; root cause confirmed in `proposal.md` §9) |
| Approval Mode | `gated` |
| Source | `proposal.md` (this folder, approved by Santiago 2026-12-16); Jira ITSM-1987 (ticket text from the brief; Jira MCP read refused, attachment not opened) |
| Branch | `bugfix/itsm-1987-export-status-label` from `origin/staging` @ `13ae4b476` |

## 2. Executive Summary

The Portfolio overview's Results detail labels each row with its **status bucket**. Pending Review (5) shares the `submitted` bucket, so it shows as "Submitted" in the table and in the `PRMS_portfolio_results_*.xlsx` export. After the fix, each row shows its own status, and status 5 reads **"Pending review"** (the canonical PRMS label). Buckets, counts and filters stay unchanged.

## 3. Glossary

| Term | Meaning |
|---|---|
| Status bucket (slot) | One of the six aggregate groups (`editing`, `in-qa`, `submitted`, `approved`, `rejected`, `discontinued`) used by the overview's charts, KPIs and Status filter |
| Row status label | The text in the Results detail `Status` column and the Excel `Status` cell |
| Pending Review | `result_status_id = 5`, seeded as `'Pending Review'` (`1768396987422-AddNewResultStatusForBilateralAPI.ts:7`): bilateral result submitted to a P/A, awaiting review |

## 4. System Context & Scope

**Today:** the row label is the bucket label (`results-detail.rows.ts:100, 116, 132`). Bucket `submitted` holds 3 and 5 (`portfolio-status-slot.ts:14`), and its label is `'Submitted'` (`:28`). The same `DetailRow.status` feeds the screen (`results-detail.component.html:117`), the status sort (`rows.ts:156`) and the export (`rows.ts:213`).

**In scope:** the row status label in the Portfolio overview Results detail (screen column, sort value, Excel cell).

**Out of scope:** buckets and everything that aggregates them (Status section, KPI deck, W3 split, Typology, Centers, Status filter options, `?status=` URL values); any server, SQL, RMQ or `/api/bilateral/*` change; other exports (Results Center already prints raw `status_name`, `results-list-filters.component.ts:956`); status 8 Draft (proposal OQ-2).

## 5. Stakeholders / Personas

| Persona | Stake |
|---|---|
| PMU / portfolio lead (admin, Nicoleta) | Shares the export; needs Pending Review distinct from Submitted, the same as the rest of PRMS |

## 6. Functional Requirements

### Requirement EXL-R-1: A Pending Review row shows "Pending review"

The Results detail SHALL label a row whose status is Pending Review as **`Pending review`** (the canonical PRMS label `RESULT_STATUS_LABELS[5]`, `shared/constants/result-status-tokens.ts:74`), in the screen column and in the Excel `Status` cell.

#### Scenario EXL-S-1.1: Pending Review by id (the reported case)

- GIVEN a portfolio row with `status_id = 5` and `status_name = 'Pending Review'`
- WHEN the Results detail rows and the export rows are built
- THEN the row's status label is `Pending review`
- AND the Excel `Status` cell is `Pending review`
- BUT it must NOT read `Submitted`

#### Scenario EXL-S-1.2: Pending Review by name only

- GIVEN a row with `status_name = 'pending review'` (any case or spacing) and no usable `status_id`
- WHEN the row is built
- THEN the label is `Pending review`, the same bucket rule that today already recognizes the name (`portfolio-status-slot.ts:14`)

#### Scenario EXL-S-1.3: Mixed or loose inputs (judgment JD-2, JD-3)

- GIVEN rows with `status_id = '5'` (string), or `status_id = '3'` with `status_name = 'Pending Review'`
- WHEN the rows are built
- THEN both read `Pending review`
- BUT a row whose other fields put it in another group (e.g. `status_id = 5` with `status_name = 'Approved'`) keeps that group's label (`Approved`), the same precedence the overview's grouping uses
- AND IT MUST NOT throw or print `undefined` when `status_id` or `status_name` is missing (falls back to today's label)

### Requirement EXL-R-2: Every other status keeps its current label

The system SHALL keep today's label for every non-Pending-Review row.

#### Scenario EXL-S-2.1: Regression lock for the other statuses

- GIVEN rows with status 1, 2, 3, 4, 6 and 7
- WHEN the rows are built
- THEN the labels are `Editing`, `Quality Assessed`, `Submitted`, `Discontinued`, `Approved`, `Rejected`
- AND IT MUST keep the rejection columns filled only for status 7 (PRE-R-7 unchanged)

### Requirement EXL-R-3: Aggregates are unchanged

Pending Review SHALL keep counting in the `submitted` bucket wherever the overview aggregates.

#### Scenario EXL-S-3.1: Filter and bucket stay merged

- GIVEN a status-5 row
- WHEN the bucket is resolved and the Status filter is `submitted`
- THEN the row's bucket is still `submitted` and the row still matches that filter
- BUT it must NOT add a new bucket, filter option, URL value or chart segment

## 7. Non-Functional Requirements

| ID | Requirement |
|---|---|
| EXL-NFR-1 | Client-only change; no request, payload or schema change. The PR states "no `/api/bilateral/*` payload change" (AGENTS.md §6) |
| EXL-NFR-2 | The label comes from the canonical map `RESULT_STATUS_LABELS` (already used by the Centers block, bilateral header and review drawer), never a new literal and never a copy of `status_name`. Casing follows that map (`Pending review`); the Results Center Excel prints the DB name `Pending Review`, same words |

### Defect classes and gates

| Defect class | Gate |
|---|---|
| Wrong label for status 5 (the bug) | Jest regression test on `toDetailRows` / `toExportRows`: red on `origin/staging`, green after |
| Other labels drift (EXL-R-2) | Same spec, table of statuses 1–7 |
| Bucket or filter changes (EXL-R-3) | Existing `portfolio-status-slot` / `portfolio-filters` specs stay green + an explicit status-5 bucket assertion |
| Type error in the row builder | `npx tsc -p tsconfig.app.json --noEmit` (client) + `npx ng lint --quiet`; CI build |
| Real Excel content | **No automated check of the generated `.xlsx`.** Substitute: HITL check after deploy to TEST (export P25, filter Pending Review rows, read the `Status` cell) |

## 8. Requirement ID Index

| ID | Title | Scenarios |
|---|---|---|
| EXL-R-1 | Pending Review row shows "Pending review" | EXL-S-1.1, EXL-S-1.2, EXL-S-1.3 |
| EXL-R-2 | Other labels unchanged | EXL-S-2.1 |
| EXL-R-3 | Aggregates unchanged | EXL-S-3.1 |
| EXL-NFR-1..2 | Client-only, canonical label | — |
