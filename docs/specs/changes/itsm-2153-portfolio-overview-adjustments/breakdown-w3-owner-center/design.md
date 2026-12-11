# Design — Selection breakdown by project owner Center (ITSM-2153, child 4)

## 1. Summary

The server adds `ownerCenterCode` to each project of the dimensions map, resolved with the same `buildCenterIndex` + `resolveProjectOwnerCenter` pair the W3 projects block already uses. The client's pure `buildSelectionBreakdown` stops reading `row.lead_center` and buckets each W3 row under the distinct owner Centers of its linked projects, reusing the map and index the "By project" list already needs. Owner entries are non-clickable. Copy changes heading, empty label and note.

## 2. Premise Ledger

| # | Premise | Citation (verified 2026-12-11 at HEAD 00f945f96) | Class |
|---|---|---|---|
| P-1 | The breakdown buckets W3 rows by `row.lead_center`, with clickability from acronym → single code in Center options | `selection-breakdown.aggregate.ts:78-101` | confirmed |
| P-2 | The "By project" list already uses `input.map.projects` and `input.index.projects` (result id → project ids), with states ready/loading/unavailable | `aggregate.ts:103-135` | confirmed |
| P-3 | The dimensions project row is `{id, shortName, fullName}` built from `projectLabelsSql` | service `results-framework-reporting.service.ts:1568-1572`; repo `result.repository.ts:4642-4655`; DTO `portfolio-result-dimensions.dto.ts:6-15` | confirmed |
| P-4 | The projects block resolves the owner with `buildCenterIndex(await _clarisaCenterRepository.find({relations:{clarisa_institution:true}}))` and `resolveProjectOwnerCenter(row, centerIndex)` | service `:1141-1145`, `:1213-1225` | confirmed |
| P-5 | The resolver reads only `organizationCode` and `sourceCenterAcronym`; `clarisa_projects` has columns `organization_code`, `source_center_acronym` | `project-owner-center.util.ts:18-21, 60-80`; entity `clarisa-projects.entity.ts:72, 149`; mapping precedent `clarisa-projects.repository.ts:192-197` | confirmed |
| P-6 | `centers` in the dimensions map is built from `centerLabelsSql` (Centers appearing in `results_center`) plus any code in `centerLinks` | service `:1577-1592` | confirmed |
| P-7 | Owner entries cannot be filter toggles: the Center filter matches lead + contributing Centers | copy `portfolio-overview.copy.ts:256`; parent `proposal.md` R-4 | confirmed |
| P-8 | Client readers of `DimensionProject`: `results-detail.component.ts`, `results-detail.rows.ts`, `selection-breakdown.*`, `portfolio-filters.ts`, `portfolio-overview.service.ts`, `results-api.service.ts`. Adding an optional field breaks none | `grep -rln "PortfolioResultDimensions\b\|DimensionProject\b" onecgiar-pr-client/src` | confirmed (additive) |

## 3. Server (DD-1)

- `result.repository.ts` `projectLabelsSql`: add `cp.organization_code AS organization_code, cp.source_center_acronym AS source_center_acronym`, and both to `GROUP BY`.
- `getPortfolioResultDimensions` service:
  - load `centerIndex` exactly as `:1141-1145` (one `find`, no per-project I/O);
  - per project: `ownerCenterCode = resolveProjectOwnerCenter({organizationCode: row.organization_code == null ? null : Number(row.organization_code), sourceCenterAcronym: row.source_center_acronym ?? null}, centerIndex)?.code ?? null`;
  - for each owner code not already in `centers`, add `{code, acronym: institution.acronym ?? code, name: institution.name ?? code}` from `centerIndex.byCode` (NFR-4).
- DTO: `ownerCenterCode: string | null` on `PortfolioResultDimensionsProjectDto`, `@ApiProperty({nullable: true})`.
- Errors and logging unchanged.

## 4. Client (DD-2, DD-3)

- Interface `DimensionProject` gains `ownerCenterCode?: string | null` (optional, so test fixtures elsewhere still type-check).
- `buildSelectionBreakdown` Center section:
  - state = the same `projects.state` computation (DD-2: one map, one state). When not `ready`, `centers` is `[]` and the template shows loading / unavailable (S-1.5).
  - `ownerByProject = Map(projectId → ownerCenterCode)`; `labelByCode` from `map.centers` (acronym, else code).
  - per W3 row: `owners = Set(ids.map(owner).filter(Boolean))`; empty → `noOwner++`; else `bump` once per owner (S-1.2, S-1.3).
  - entries sorted by label, `value: null, clickable: false` (BOC-R-2); "No owner Center" empty entry last.
  - `SelectionBreakdown.centers` becomes `{state, entries}` like `projects`; the component's `lists()` reads `v.centers.entries`.
  - `centerOptions` input stays (no page wiring change) but is no longer read by the aggregate.
- Template: the loading/unavailable branch covers `centers` too, test ids `breakdown-centers-loading` / `breakdown-centers-unavailable`.
- Copy (`breakdown`): `centersHeading: 'By project owner Center'`, `noLeadCenter` → rename key to `noOwnerCenter: 'No owner Center'`, `note` per BOC-R-3. `NO_LEAD_CENTER_LABEL` constant renamed `NO_OWNER_CENTER_LABEL`.

## 5. Tasks budget

| | Estimate |
|---|---|
| Tasks | 2 (server, client) |
| LOC incl. tests | ~350 |
| Review rounds | 2 (tripwire 4) |

## 6. Risks

| Risk | Handling |
|---|---|
| Existing breakdown specs pin "By lead Center" and clickable Center entries | Those cases are rewritten to the new rule in the client task, named in its Consumers; any other red stops the task |
| Owner of the same project differs from the projects block | Same resolver and same index load; server test asserts the alias fallback |
| A real W3 result often has no project → big "No owner Center" bucket | Expected and honest; noted in the ticket reply |

## 7. Judgment Day amendments (binding; they refine §3–§6)

| # | From | Amendment |
|---|---|---|
| A-1 | J-1, B-2 | Server Consumer: `results-framework-reporting.service.spec.ts` dimensions `describe` (`:2641`, `:2653-2656` `toEqual` on `projects`) is updated: raw rows gain `organization_code` / `source_center_acronym`, expected projects gain `ownerCenterCode`, and the describe sets `mockClarisaCenterRepository.find` in its own `beforeEach`. NFR-1 reads "build green; named specs updated" |
| A-2 | J-2, B-1 | Client Consumers, rewritten to the new rule and named in the task: `portfolio-selection-breakdown.integration.spec.ts` (`:252-258, 430-461, 465-472, 487, 503-529`), `selection-breakdown.component.spec.ts` (`:72-82, 147`), `selection-breakdown.aggregate.spec.ts` (Center cases `:75-158`). Superseded PSB scenarios are listed in requirements §9. P-8 is widened accordingly: every other reader stays unchanged and green |
| A-3 | J-3, B-3 | Template: a non-empty, non-clickable entry uses heading ink (`--pr-text-heading`, label `font-semibold`), still a `div` with `data-testid="breakdown-row"`; muted ink stays for `isEmpty` only. Applies to all three lists, so the "No …" buckets stay visually distinct |
| A-4 | J-4, B-10 | Center buckets are keyed by code; sort by label then code; when two entries share a label, the label becomes `acronym (code)`. One client test case |
| A-5 | J-5, B-7 | Docs in the client task: the folder `portfolio-overview/CLAUDE.md` Selection breakdown section (re-stamp `Verified:`), the aggregate header comment (`:1-5`, `:33-34`), and `label()` in the component (`:81`) for the `noOwnerCenter` key |
| A-6 | J-6, B-5 | Owner label lookup: `centerIndex.byCode.get(code)?.clarisa_institution?.acronym ?? code` (same for `name`), mirroring child 2 at `service.ts:1366-1367`. Fixture with an alias code missing from the index |
| A-7 | B-6 | `centerIndex` is loaded after `resolveReportingVersion` and its 404 guard, as child 2 does (`:1293-1309`), so the 404 test makes no extra query |
| A-8 | J-7, B-8 | DTO: `@ApiProperty({ nullable: true, type: String, description })`; the `centers` description adds "plus every project owner Center" |
| A-9 | J-8, B-10 | `SelectionBreakdownInput.centerOptions` is removed from the aggregate input; the component input stays (page wiring unchanged) with a comment |
| A-10 | B-4 | HITL check reworded in requirements §7: same owner per project, not same totals |
| A-11 | J-9, B-9 | P-3 citation re-pinned to `:1568-1572` |
