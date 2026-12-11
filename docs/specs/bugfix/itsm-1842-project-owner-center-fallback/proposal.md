# Proposal — W3/bilateral projects missing under their Center pill (ITSM-1842)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1842-project-owner-center-fallback` |
| Slug | `itsm-1842-project-owner-center-fallback` — derived from the free-text argument |
| Type | Bug |
| Deliverable | software |
| Stack (detected) | NestJS 11 + TypeORM (`onecgiar-pr-server/package.json`) → `nestjs-expert`; Angular 21 (`onecgiar-pr-client/package.json`) → `angular-developer` (read only, no client change planned) |
| Approval Mode | gated |
| Requirement source | Jira ITSM-1842 (Nicoleta, result 31983). Ticket text not re-read on 2026-12-09 (Chrome extension disconnected); diagnosis from the 2026-12-06 triage + PROD query run by Santiago on 2026-12-09 |
| Ticket | ITSM-1842 |
| Branch | `bugfix/itsm-1842-project-owner-center-fallback` (worktree `D:\PRMS\onecgiar_pr-itsm-1842`, from `origin/staging` d7ed0f2d8) |
| Depends on | none |
| Parallel-safe | yes |
| Date | 2026-12-09 |

## Intent

Every W3/bilateral project in the W1/W2 result form's "Contributing W3/bilateral projects" dropdown must appear under its owner Center's pill, including the projects CLARISA left with `organization_code = NULL`.

## Problem / Current Behavior

- The dropdown's Center pills (P2-3860) group projects by `organization_id` from the payload (`rd-contributors-and-partners.component.ts:1410`). A row with `organization_id == null` counts under no Center and only shows under "All centers" (`project-center-filter.util.ts`, `collectProjectOwnerCenters`).
- The 2026 form loads the list from `GET /api/results-framework-reporting/bilateral-projects/by-program` (`rd-contributors-and-partners.service.ts` `loadBilateralProjectsByProgram` → `results-api.service.ts:1797`). The server merges two queries (`results-framework-reporting.service.ts:1571` `getBilateralProjectsByScienceProgram`):
  - `AoWBilateralRepository.findBilateralProjectsByProgramOfficialCode` — `LEFT JOIN clarisa_institutions ci ON ci.id = cp.organization_code` (`aow-bilateral.repository.ts:1578`).
  - `ClarisaProjectsRepository.findApprovedProjectsByProgramCode` — same join (`clarisa-projects.repository.ts:58`).
- **PROD (2026-12-09, query run by Santiago):** 145 projects of phase 2026 have `organization_code IS NULL`, all with `source_center_acronym = 'CIAT'`. Their `organization_id` / `organization_name` / `organization_acronym` come back NULL, so they do not appear under the CIAT (Alliance) pill. The query did not filter `is_active`.
- Other code paths already resolve these projects through `source_center_acronym` → `W3_CENTER_ACRONYM_TO_CLARISA_CENTER_CODE`: `resolveProjectOwnerCenter` (`api/bilateral/utils/project-owner-center.util.ts`), `BilateralProjectsService.resolveProjectLeadCenter` (`bilateral-projects.service.ts:127`), and the SQL in `result.repository.ts:4314` / `:4537`.

## Proposed Outcome

The three project-list queries return the owner Center's institution (`organization_id`, `organization_name`, `organization_acronym`, `organization_website_link`) for projects with `organization_code` NULL whose `source_center_acronym` is in the alias map, so:

- they are listed under their Center pill (CIAT (Alliance) for the 145 PROD rows);
- the AoW HLO create modal stops showing an empty "Center:" for them (`aow-hlo-create-modal.component.html:416`).

## Scope

- `aow-bilateral.repository.ts` — `findBilateralProjectById` (`:1542`) and `findBilateralProjectsByProgramOfficialCode` (`:1578`).
- `clarisa-projects.repository.ts` — `findApprovedProjectsByProgramCode` (`:58`).
- Regression tests in the existing repository specs (red before, green after).

## Non-Goals

- No client change. The pills already work once `organization_id` is populated.
- No change to `organization_code`: it stays NULL in the payload (raw column), only the resolved `organization_*` fields get filled.
- No CLARISA sync fix (the root acronym mismatch lives in CLARISA, documented in `bilateral-projects.service.ts:80-95`).
- No `/api/bilateral/*` change: these endpoints are `/api/results-framework-reporting/*`, so the W3/Bilateral three-layer rule (AGENTS.md §6) does not apply. Say so in the PR.
- No data backfill.

## Affected Users, Systems, And Specs

| Who / what | Effect |
|---|---|
| W1/W2 result submitters (SP06 and any program with CIAT projects) | Can find Alliance projects under the Center pill |
| AoW HLO create modal (result framework reporting) | Shows the Center for those projects |
| Related specs | P2-3860 (pills), `bugfix/w3-projects-by-program` (merged CLARISA source), `notifications/bilateral-contributor-tagging` (resolver) |

## Visual Reference

- Source: None
- Notes: backend-only fix; the existing pill UI is unchanged.

## Bug Diagnosis

### Observed Symptom

Nicoleta (ITSM-1842, result 31983): in the SP06 W1/W2 result, Alliance W3/bilateral projects are missing from the "Contributing W3/bilateral projects" dropdown when a Center pill is selected.

### Reproduction Steps

1. PROD, W1/W2 result of SP06, phase 2026 → Contributors & Partners.
2. Open "Contributing W3/bilateral projects"; press the CIAT (Alliance) pill.
3. Expected: every CIAT-owned project. Actual: projects with `organization_code` NULL are missing; they only appear under "All centers".

### Root Cause (confirmed)

The three queries resolve the owner institution only through `cp.organization_code` (citations above). CLARISA's W3 sync leaves `organization_code` NULL for the Alliance-descended centres and keeps the acronym in `source_center_acronym` (documented at `bilateral-projects.service.ts:80-95`). These queries never got the fallback the other paths have. PROD count: 145 rows, all `CIAT` (2026-12-09).

### Blast Radius

| Check | Recorded as | Result |
|---|---|---|
| **Already fixed?** | `git log --all --oneline -i --grep=1842` → no output; `git log --all --oneline -- …/aow-bilateral.repository.ts` → last 5 commits are unrelated (KPI/portfolio); `git show origin/{master,staging,performance-refactor}:…/aow-bilateral.repository.ts \| grep -c 'ci.id = cp.organization_code'` → 2 on each (run 2026-12-09) | Not fixed anywhere |
| **Live path?** | `loadBilateralProjectsByProgram` → `GET_W3BilateralProjectsByProgram` (`results-api.service.ts:1797`) → controller `bilateral-projects/by-program` (`results-framework-reporting.controller.ts:567`) → `getBilateralProjectsByScienceProgram` (`results-framework-reporting.service.ts:1571`) → `findBilateralProjectsByProgramOfficialCode` + `findApprovedProjectsByProgramCode` → component `projectOwnerCenters()` reads `organization_id` (`:1410`) | On the path; cause confirmed |
| **Siblings on the same state** | `grep "= cp.organization_code\|cp.organization_code ="` (server, non-spec): `aow-bilateral.repository.ts:1542` (`findBilateralProjectById`, same join, no fallback) · `:1578` (no fallback) · `clarisa-projects.repository.ts:58` (no fallback) · `result.repository.ts:4330`, `:4567` (already OR the alias condition) | 3 to fix, 2 already correct |
| **Downstream consumers** | `GET_W3BilateralProjects` (`?tocResultId`, pre-2026 form + `aow-hlo-create-modal.component.html:416` "Center:" label) · `GET_W3BilateralProjectsByProgram` (2026 form pills) · specs `aow-bilateral.repository.spec.ts:369/395/2325`, `results-framework-reporting.service.spec.ts:4852-4924`. The W3/Bilateral form pills (P2-3859, `pages/bilateral/.../section-contributors.component.ts:798`) use `owner_center_institution_id` from `/clarisa/projects`, which already runs `resolveProjectOwnerCenter` → **not affected** | All benefit; no consumer reads `organization_id == null` as meaningful |

Related, out of scope: `RdContributorsAndPartnersService.projectOwnerCenter` (`rd-contributors-and-partners.service.ts:881`) reads `owner_center_institution_id`, which the by-program rows do not carry. Whether the W1/W2 form's derived-Center lock works for any project is `UNVERIFIED — confirm at source before relying on it` (owner: `/akili-specify`, which decides whether to note it as a follow-up).

Data integrity / security: read-only queries; no writes, no auth change. The alias map is the same trusted map the other paths use (an unmapped acronym stays NULL, no guessing).

### Fix Strategy

Smallest safe correction: in each of the three queries, resolve the institution through the alias map when `organization_code` is NULL. This is logic (SQL), so the route is `/akili-specify` Lite in Bug Mode with a regression test.

## Approach Options

| Option | How | Pros | Cons |
|---|---|---|---|
| **A. SQL fallback (recommended)** | Add `LEFT JOIN clarisa_center cc_alias ON cp.organization_code IS NULL AND (<(cp.source_center_acronym = ? AND cc_alias.code = ?) OR …>)` built from `W3_CENTER_ACRONYM_TO_CLARISA_CENTER_CODE`, then `LEFT JOIN clarisa_institutions ci ON ci.id = COALESCE(cp.organization_code, cc_alias.institutionId)` | Same pattern as `result.repository.ts:4537` (column-to-value, avoids the collation trap noted there); zero extra queries; payload shape unchanged | Rule lives in SQL as well as in the TS resolver (already true today) |
| B. Service post-processing | Select `source_center_acronym`, then fill `organization_*` in the service with `resolveProjectOwnerCenter` + an institution lookup | One rule (the TS resolver) | Extra queries, new internal column to strip, two call sites in the service plus the HLO path |
| C. Client fallback | Pills read `source_center_acronym` | — | Needs the field in the payload, duplicates the alias map in the client; rejected |

## Recommended Approach

Option A. It's the smallest change, matches an existing in-repo pattern, adds no round-trips and leaves the response shape untouched. Share the alias-condition builder between the three queries (one small helper next to the alias constants) instead of copying it three times.

## Risks, Dependencies, And Open Questions

| # | Item |
|---|---|
| R-1 | Collation: compare columns to bound values per alias (as `result.repository.ts:4531` warns), never `CONCAT` |
| R-2 | `findBilateralProjectsByProgramOfficialCode` joins across `${env.DB_TOC}` and `${env.DB_NAME}`; the new `clarisa_center` join must be schema-qualified there |
| R-3 | Duplicate rows: the alias join must match at most one `clarisa_center` per project (the map is acronym → one code), so no DISTINCT change |
| OQ-1 | Does Nicoleta's ticket add anything new since 2026-12-06? Re-read when Chrome is back |
| OQ-2 | Follow-up for `projectOwnerCenter` (by-program rows lack `owner_center_institution_id`)? Decide in specify |

## Success Criteria

- A project row with `organization_code` NULL and `source_center_acronym = 'CIAT'` comes back with the CIAT (Alliance) institution's `organization_id/name/acronym` from all three queries (regression test red → green).
- A row with a real `organization_code` is unchanged; a row with an unmapped acronym stays NULL.
- PROD (after deploy): result 31983, CIAT (Alliance) pill lists the previously missing projects.

## Next Step

```text
/akili-specify bugfix/itsm-1842-project-owner-center-fallback
```

Bug Mode, Lite depth: a mandatory regression test.
