# Requirements — Project owner Center fallback in the W3/bilateral project lists (ITSM-1842)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1842-project-owner-center-fallback` |
| Type | Bug |
| Deliverable | software |
| AI Agent | no |
| Depth | Lite · Bug Mode |
| Approval Mode | gated |
| Source | `proposal.md` (approved by Santiago 2026-12-09) · Jira ITSM-1842 |
| Prefix | `POC` |

## 1. Executive Summary

The project lists behind the W1/W2 "Contributing W3/bilateral projects" dropdown, and behind the AoW HLO modal, must return the owner Center of a project whose `organization_code` is NULL, through the same `source_center_acronym` alias map the rest of PRMS uses. Today those projects come back with no Center, so the Center pills hide them (145 projects in PROD, all CIAT, 2026-12-09).

## 2. Glossary

| Term | Meaning |
|---|---|
| Owner Center | The CGIAR Center institution that leads a CLARISA project; payload fields `organization_id`, `organization_name`, `organization_acronym`, `organization_website_link` |
| Alias map | `W3_CENTER_ACRONYM_TO_CLARISA_CENTER_CODE` (`api/bilateral/constants/w3-center-alias.constants.ts`) — W3 acronym → `clarisa_center.code` |
| Unresolved project | `organization_code` NULL and `source_center_acronym` absent or not in the alias map |

## 3. System Context & Scope

- Endpoints: `GET /api/results-framework-reporting/bilateral-projects/by-program` and `GET /api/results-framework-reporting/bilateral-projects?tocResultId` (`results-framework-reporting.controller.ts:567`, `:614`). Not `/api/bilateral/*`.
- Today the owner Center is joined only on `cp.organization_code` (`aow-bilateral.repository.ts:1542`, `:1578`; `clarisa-projects.repository.ts:58`).
- In scope: those three queries and their tests. Out of scope: client, CLARISA sync, `organization_code` value, data backfill, the W1/W2 derived-Center lock (`projectOwnerCenter`, proposal OQ-2).

## 4. Personas

| Persona | Change |
|---|---|
| W1/W2 result submitter | Sees Alliance projects under the CIAT (Alliance) pill |
| AoW HLO creator | Sees the Center of those projects in the modal |

## 5. Functional Requirements

### POC-FR-1 — Owner Center falls back to the source acronym

Each of the three project-list queries SHALL return the owner Center of a project whose `organization_code` is NULL and whose `source_center_acronym` is a key of the alias map, as the `clarisa_institutions` row of the `clarisa_center` with the mapped code.

#### Scenario POC-SC-1 — The failing case (ITSM-1842)

- GIVEN a phase-2026 project with `organization_code` NULL and `source_center_acronym = 'CIAT'`
- WHEN the W1/W2 form loads the program's project list (by-program) or a ToC result's list (`tocResultId`)
- THEN the row carries `organization_id/name/acronym/website_link` of the institution of `clarisa_center` `CENTER-03`
- AND IT MUST keep `organization_code` NULL (raw column, unchanged)
- BUT it must NOT change the response field set, the row count, or the row order

#### Scenario POC-SC-2 — Projects with an organization code are unchanged

- GIVEN a project with a non-NULL `organization_code`
- WHEN any of the three queries returns it
- THEN its `organization_*` fields are those of `clarisa_institutions.id = organization_code`, as today
- BUT it must NOT use the alias map, even when `source_center_acronym` is also set

#### Scenario POC-SC-3 — Unmapped acronym stays unresolved

- GIVEN a project with `organization_code` NULL and a `source_center_acronym` that is NULL or not an alias-map key
- WHEN any of the three queries returns it
- THEN its `organization_*` fields are NULL, as today
- BUT it must NOT guess a Center

### POC-FR-2 — One rule source

The fallback SHALL use the alias map constant, not a copy of its entries, so a new alias reaches the three queries without editing them.

## 6. Non-Functional Requirements

| Dimension | Target |
|---|---|
| Security | Alias values bound as parameters; no string interpolation of data |
| Performance | No extra round-trip; one added join on the small `clarisa_center` table |
| Compatibility | Response shape unchanged; `/api/bilateral/*` untouched |
| DB | Column-to-value comparisons per alias (collation note at `result.repository.ts:4531`) |

## 7. Defect Classes → Gates

| Defect class | Gate |
|---|---|
| Fallback missing / wrong in one of the 3 queries (incl. a dropped `IS NULL` guard or a swapped `COALESCE` order) | Repository unit tests asserting the exact guard and `COALESCE(cp.organization_code, cc_alias.institutionId)` substrings and the bound alias params per query (red on current code) |
| Wrong parameter order (alias params vs. existing `?`) | Unit tests asserting the exact params array per query |
| SQL valid in mocks, invalid in MySQL (syntax, collation, cross-schema name) | **No automated check** (unit tests mock `dataSource.query`). Substitute: run the three queries' SELECT on **TEST** at the HITL pause and check SC-1 (CIAT NULL-code → CIAT (Alliance)), SC-2 (coded row unchanged), SC-3 (unmapped/NULL acronym → NULL) |
| Row duplication from the new join | Same TEST run: row count before = after for each of the 3 queries |
| Type/compile error | `npx tsc --noEmit -p onecgiar-pr-server` (CI build) |

## 8. Requirement ID Index

| ID | Covered by |
|---|---|
| POC-FR-1 / SC-1, SC-2, SC-3 | POC-T-1 |
| POC-FR-2 | POC-T-1 |
