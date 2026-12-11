# Requirements — Projects behind the W3/Bilateral KPIs (ITSM-2153, child 2)

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail` |
| Parent | `changes/itsm-2153-portfolio-overview-adjustments` (`family.md` row 2) · intent in the parent `proposal.md` (P3, R-1, R-2, OQ-4) |
| Module | result-framework-reporting → `portfolio-overview` / `projects-block` (client) · `results-framework-reporting` + `clarisa-projects` (server) |
| Ticket | ITSM-2153 |
| Type | Change |
| Deliverable | software |
| AI Agent | no |
| Depth | Standard |
| Approval Mode | gated |
| Status | draft |
| ID prefix | `WCP` |
| Owner defaults | R-1 and OQ-4 were settled by the owner on 2026-12-10 in place of the reporter (`family.md` §4). They are stated in the ticket reply and change if she disagrees |

## 2. Executive Summary

The reporter sees "Contributing to W1/W2 = 35" on the W3/Bilateral projects block and asks where the details are. Today only the counts exist. This spec lets an admin open each of the block's three KPIs ("Mapped projects", "With W3/Bilateral results", "Contributing to W1/W2") as a list of the projects behind it, and export that list to Excel. For "Contributing to W1/W2", each project also shows the W1/W2 results that link it. It also fixes one rule: a Discontinued W1/W2 result no longer makes a project "contributing", so the KPI and its list agree with the "With W3/Bilateral results" rule.

## 3. Glossary

| Term | Meaning |
|---|---|
| Mapped project | A W3/Bilateral project of the phase year with an approved allocation to at least one P/A |
| With W3/Bilateral results | A mapped project linked to at least one active, non-Discontinued W3/Bilateral (API) result of the phase version |
| Contributing to W1/W2 | A mapped project linked to at least one active, **non-Discontinued** W1/W2 (`Result` source) result of the phase version (rule changed by this spec, WCP-R-1) |
| Owner Center | The Center that owns the project, resolved the same way the block's "By Center" tab resolves it |
| KPI list | The list of projects behind one KPI |

## 4. System Context & Scope

**Today**
- The block loads `GET api/results-framework-reporting/portfolio/bilateral-projects?versionId=` once per version (`results-framework-reporting.controller.ts:352-388`, client `projects-block.component.ts:119`). The response carries counts only: totals, per-P/A and per-Center rows (`portfolio-bilateral-projects.dto.ts:66-107`). The per-project facts stay on the server (`results-framework-reporting.service.ts:1126-1130`).
- "Contributing to W1/W2" counts projects linked through `results_by_projects` to an active `source = 'Result'` result of the version, **with no status condition** (`clarisa-projects.repository.ts:115-124`). "With W3/Bilateral results" excludes Discontinued (`status_id <> 4`, `:104-114`). So the 35 can include projects linked only by Discontinued W1/W2 results.
- The KPI totals are portfolio-wide. The Program/Center/Funding filters narrow only the table, and the block says so in a caption (`projects-block.component.ts:85-86`, `html:68-69`).
- The block has no drill-down and no export (`projects-block.component.html`, whole file).

**In scope**
- One list per KPI, opened from that KPI, and an Excel export of it.
- For "Contributing to W1/W2": the linking W1/W2 results per project.
- The Discontinued rule for "Contributing to W1/W2" (KPI, per-P/A and per-Center counts, and the list).

**Out of scope**
- `/api/bilateral/*` payloads (unchanged). Editing projects or results. Lists for the per-P/A or per-Center table cells. Other blocks.

## 5. Stakeholders / Personas

| Persona | What changes |
|---|---|
| PMU / portfolio lead and platform admin (`CheckAdminGuard`) | Can see and export which projects make up each W3 KPI, and which W1/W2 results make a project "contributing" |
| ITSM-2153 reporter | Gets the "where are the details" ask answered |

## 6. Functional Requirements

### WCP-R-1 — "Contributing to W1/W2" ignores Discontinued results

The system SHALL count a project as contributing to W1/W2 only through active W1/W2 results of the phase version whose status is not Discontinued.

#### Scenario WCP-S-1.1: Project linked only by a Discontinued W1/W2 result
- GIVEN a mapped project whose only W1/W2 link of the version is a result with status Discontinued
- WHEN the admin opens the W3/Bilateral projects block
- THEN the project is not counted in "Contributing to W1/W2", nor in any P/A or Center row's W1/W2 count
- AND it is not in the "Contributing to W1/W2" list

#### Scenario WCP-S-1.2: Project linked by a Discontinued and a live W1/W2 result
- GIVEN a mapped project linked to one Discontinued and one Editing W1/W2 result
- WHEN the admin opens the block
- THEN the project counts as contributing
- AND its list row shows only the Editing result
- BUT it must NOT show the Discontinued result

### WCP-R-2 — Open a KPI as a list

Each of the three KPIs SHALL open the list of the projects behind it.

#### Scenario WCP-S-2.1: Open "Contributing to W1/W2"
- GIVEN the block shows "Contributing to W1/W2 = N"
- WHEN the admin activates that KPI (click, Enter or Space)
- THEN a list opens under the KPIs, its heading shows N, and it holds exactly N projects (the first 50 shown at once, the rest reached through "Show all", S-2.6)
- AND each row shows the project code, the project name, the owner Center (or "Unassigned"), the mapped P/As, and the W1/W2 results that link it: result code (link to the result), title, lead P/A (or "None") and status (or "No status")
- AND a project counted as contributing whose results cannot be read still appears, with "No live W1/W2 results"
- AND IT MUST be the same N as the KPI: the list and the KPI come from the same rule and the same phase version

#### Scenario WCP-S-2.2: Open "Mapped projects" or "With W3/Bilateral results"
- GIVEN the block shows "Mapped projects = M" and "With W3/Bilateral results = B"
- WHEN the admin opens either KPI
- THEN the list holds M or B projects respectively, with project code, name, owner Center and mapped P/As
- AND the list says, per project, whether it has W3/Bilateral results and whether it contributes to W1/W2

#### Scenario WCP-S-2.3: Only one list at a time, and closing it
- GIVEN one KPI list is open
- WHEN the admin opens another KPI
- THEN the open list switches to that KPI
- AND activating the open KPI again closes the list
- AND IT MUST expose the open state to assistive technology (`aria-expanded` on the KPI control)

#### Scenario WCP-S-2.4: List states
- GIVEN the admin opens a KPI list
- WHEN the projects are loading, the load fails, or the KPI is 0
- THEN the list shows a loading line, an error line with Retry, or "No projects for this figure" respectively
- BUT it must NOT show stale rows from another phase or another KPI

#### Scenario WCP-S-2.5: KPI value 0
- GIVEN a KPI shows 0
- WHEN the admin looks at it
- THEN it can still be opened and shows the empty state from S-2.4
- BUT it must NOT open a list with rows

#### Scenario WCP-S-2.6: Long list
- GIVEN an open list with more than 50 projects
- WHEN the admin looks at it
- THEN the first 50 projects show, with a "Show all (N)" button
- AND activating it shows all N
- BUT the export must NOT depend on it: the file always holds every project

### WCP-R-3 — List scope matches the KPI

The KPI list SHALL hold the same projects the KPI counts, whatever the page filters are.

#### Scenario WCP-S-3.1: Page filters active
- GIVEN a Program, Center or Funding filter is active, and the block shows the "totals are for the whole portfolio" caption
- WHEN the admin opens a KPI list
- THEN the list is portfolio-wide, like the KPI
- AND the list repeats the whole-portfolio caption

#### Scenario WCP-S-3.2: Phase change
- GIVEN a list is open for phase A
- WHEN the admin switches to phase B
- THEN the list closes, or reloads for phase B
- BUT it must NOT show phase A rows under phase B

### WCP-R-4 — Export a KPI list

Each open KPI list SHALL offer an "Export to Excel" control with the same look and behaviour as the contribution requests export (CRX-R-1).

#### Scenario WCP-S-4.1: Export "Contributing to W1/W2"
- GIVEN the "Contributing to W1/W2" list is open with N projects
- WHEN the admin exports
- THEN the file has one row per (project, linking W1/W2 result) pair, so a project with 2 results has 2 rows, and every row repeats the project columns
- AND the project count in the file is N
- AND the result code cell is a hyperlink to the same result URL the screen opens

#### Scenario WCP-S-4.2: Export "Mapped" or "With W3/Bilateral results"
- GIVEN one of these lists is open
- WHEN the admin exports
- THEN the file has one row per project, with code, name, owner Center, mapped P/As (one cell, codes separated by ", "), "Has W3/Bilateral results" (Yes/No) and "Contributes to W1/W2" (Yes/No)

#### Scenario WCP-S-4.3: File name and busy state
- GIVEN any KPI list is open
- WHEN the admin exports
- THEN the file is named `PRMS_w3_projects_<kpi-slug>_<phaseYear>_<YYYY-MM-DD>.xlsx`, where kpi-slug is `mapped`, `with_w3_results` or `contributing_w1w2`
- AND the control shows "Exporting…", is disabled, has `aria-busy="true"`, and returns to normal when the build ends, also on failure
- BUT a second press while one export runs must NOT write a second file

## 7. Non-Functional Requirements

| ID | Requirement |
|---|---|
| WCP-NFR-1 | Admin only: the list data is served under the same guard as `portfolio/bilateral-projects` (ADMIN, APPLICATION roles) |
| WCP-NFR-2 | All new strings live in `portfolio-overview.copy.ts` |
| WCP-NFR-3 | No logging of project, result or error data (`.cursorrules`) |
| WCP-NFR-4 | The block's first paint does not wait for the list data, and the existing request stays one call per version |
| WCP-NFR-5 | `/api/bilateral/*` is unchanged (AGENTS.md §6) |
| WCP-NFR-6 | Coverage thresholds are not lowered (server 5/20/35/40, client 50/60/60/60) |
| WCP-NFR-7 | The mapped list (an unverified ~1,000 projects for 2026 PROD, back-computed from "35 = 3.5% of mapped") opens and exports without freezing the page for more than about 2 s. UNVERIFIED — confirm at source before relying on it: settled at the HITL check |

## 8. Defect classes and their gates

| Defect class | Gate | Automated? |
|---|---|---|
| List count differs from its KPI | Server Jest: one fixture computes both from the same rows; a client spec asserts list length = KPI | yes |
| Discontinued result still counted or shown | Server Jest on the repository SQL and the mapping, with a Discontinued-only fixture | yes |
| Wrong rows on phase change, stale rows from another KPI | Client Jest with deferred responses | yes |
| Endpoint reachable by a non-admin | Server controller spec asserting the roles and guard metadata | yes |
| Existing response shape changed for other readers | Existing service, controller, repository and client specs stay green, plus the consumer sweep | yes |
| Long list cap wrong (more or fewer than 50 shown, "Show all" missing, or the export capped at 50) (S-2.6) | Client Jest with a 51-project fixture | yes |
| Export cells wrong (types, multi-result rows, hyperlinks) | Jest on pure builders, plus the real-exceljs service spec from CRX | yes |
| Template not compiling | `npm run build` (client) · `npm run build` (server) | yes |
| KPI not operable by keyboard, layout broken at 390 px | HITL check | no: human check |
| Slow on PROD-size phase (WCP-NFR-7) | HITL timing on prtest | no: human check |

## 9. Requirement ID Index

| ID | Title | Scenarios |
|---|---|---|
| WCP-R-1 | Discontinued rule | S-1.1, S-1.2 |
| WCP-R-2 | Open a KPI as a list | S-2.1 – S-2.6 |
| WCP-R-3 | List scope matches the KPI | S-3.1, S-3.2 |
| WCP-R-4 | Export a KPI list | S-4.1 – S-4.3 |
| WCP-NFR-1..7 | Admin guard, copy, no logging, first paint, bilateral unchanged, coverage, speed | — |
