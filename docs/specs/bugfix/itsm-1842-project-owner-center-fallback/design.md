# Design — Project owner Center fallback in the W3/bilateral project lists (ITSM-1842)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1842-project-owner-center-fallback` |
| Depth | Lite · Bug Mode |
| Requirements | `requirements.md` (Phase 1 approved by Santiago 2026-12-09) |
| Verified at | `d7ed0f2d8` (`origin/staging`) |
| Skills | `nestjs-expert` (Skill Map); Backend route: `nestjs-expert` · test-first (`tdd`) |

## 1. Summary

Add one `LEFT JOIN clarisa_center` that fires only when `organization_code` is NULL and matches `source_center_acronym` against the alias map, then join `clarisa_institutions` on `COALESCE(cp.organization_code, <alias center>.institutionId)`. A small pure helper builds the alias condition and its params from `W3_CENTER_ACRONYM_TO_CLARISA_CENTER_CODE`. The three queries use it. No client, entity, migration or response-shape change.

## 1A. Premise Ledger

Count: 12 verified · 0 UNVERIFIED. Amended after Judgment Day round 1 (`judgment.md` I-1..I-9).
Blast-radius triggers: `live-path` (user action: open the W1/W2 project dropdown), `consumer` (response values of two endpoints change); `shared-state` none apply — read-only SELECTs, no shared state or lifecycle changes.

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | Not fixed on any branch | existence | `git log --all --oneline -i --grep=1842` → 0 lines; `git show origin/{master,staging,performance-refactor}:…/aow-bilateral.repository.ts \| grep -c 'ci.id = cp.organization_code'` → 2 each | d7ed0f2d8 | Spec unnecessary (High) | — |
| P-2 | The 2026 form reaches `findBilateralProjectsByProgramOfficialCode` + `findApprovedProjectsByProgramCode` | live-path | `rd-contributors-and-partners.service.ts:365` (`loadBilateralProjectsByProgram`) → `results-api.service.ts:1796-1797` → `results-framework-reporting.controller.ts:567` (`@Get`), `:583` (service call) → `results-framework-reporting.service.ts:1572-1632` (calls `:1597`, `:1614`) → `aow-bilateral.repository.ts:1578`, `clarisa-projects.repository.ts:58`; pills read `organization_id` at `rd-contributors-and-partners.component.ts:1410` | d7ed0f2d8 | Root cause wrong; diagnosis reopens (High) | — |
| P-3 | The three owner joins use only `organization_code`; the two others in the server already have the alias fallback | location | `grep -rn "= cp.organization_code\|cp.organization_code =" onecgiar-pr-server/src --include=*.ts` (non-spec) → `aow-bilateral.repository.ts:1542`, `:1578`, `clarisa-projects.repository.ts:58`, `result.repository.ts:4330`, `:4567` (last two OR the alias condition) | d7ed0f2d8 | Scope changes (Low) | — |
| P-4 | `clarisa_center` has `code` (PK) and a nullable `institutionId` | data-env | `clarisa-center.entity.ts:16-19` (`code` PrimaryColumn), `:24-28` (`institutionId` int, nullable); used as `clarisa_center cc … cc.institutionId` at `result.repository.ts:4320-4323` | d7ed0f2d8 | Join columns change (Low) | — |
| P-5 | One project matches ≤ 1 `clarisa_center` row → no duplicates | data-env | A project has one `source_center_acronym`; the 10 keys of `W3_CENTER_ACRONYM_TO_CLARISA_CENTER_CODE` (`w3-center-alias.constants.ts:77-92`) are distinct (also case-insensitively) and map to distinct codes; `code` is PK (P-4) | d7ed0f2d8 | DISTINCT/grouping needed (High) | — |
| P-6 | PROD has 145 phase-2026 projects with `organization_code` NULL, all `CIAT` | data-env | PROD query run by Santiago 2026-12-09 (`SELECT source_center_acronym, COUNT(*) … WHERE organization_code IS NULL AND phase = 2026 GROUP BY 1` → one group, `CIAT 145`). The comment at `bilateral-projects.service.ts:85-87` (146 NULL / 145 CIAT) is another environment/time; PROD has no SC-3 row today | d7ed0f2d8 | Impact size only (Low) | — |
| P-7 | Readers of the changed values | consumer | `grep -rn "findBilateralProjectsByProgramOfficialCode\|findBilateralProjectById\|findApprovedProjectsByProgramCode" onecgiar-pr-server/src onecgiar-pr-client/src` → service `results-framework-reporting.service.ts:1556/1597/1614` (dedup by `project_id` at `:1620-1632` keeps the first row; both sources now agree on the owner); client callers (`grep -rn "GET_W3BilateralProjectsByProgram\|GET_W3BilateralProjects(" onecgiar-pr-client/src --include=*.ts`) → `rd-contributors-and-partners.service.ts:312/365`, `lab-report-form.component.ts:1045`, `entity-aow.service.ts:340`, `lab-report-form.tabs.cy.ts:189` (stub); specs `aow-bilateral.repository.spec.ts:369/395/2325-2326`, `clarisa-projects.repository.spec.ts:44-73`, `results-framework-reporting.service.spec.ts:4852-4924` (mocked, values untouched). `grep -rn "organization_id\|organization_name\|organization_acronym\|organization_website_link" onecgiar-pr-client/src --include=*.ts --include=*.html` (non-spec) → `rd-contributors-and-partners.component.ts:1377-1378` (comment), `:1410/1440/1473`, `aow-hlo-create-modal.component.html:416`, plus unrelated IPSR expert fields `step-n1-experts.component.html:29`, `Ipsr-step-1-body.model.ts:86`; no reader treats `null` as meaningful | d7ed0f2d8 | A reader breaks (High) | — |
| P-8 | Existing tests pin the exact params arrays, so adding bound alias params changes them | consumer | `aow-bilateral.repository.spec.ts:371-374` (`[1, 'PHASE-1']`), `:400-403` (`['SP01', 'PHASE-1']`); `clarisa-projects.repository.spec.ts:56` (`['SP09', ['Confirmed'], 2026]`) | d7ed0f2d8 | Those three tests update with the new order (Low) | — |
| P-9 | No `?` placeholder precedes the institutions join in the three SQL texts (SELECT, comments, earlier joins), so alias params go first | data-env | Read `aow-bilateral.repository.ts:1525-1545`, `:1558-1582`, `clarisa-projects.repository.ts:44-65`: the first `?` is in `WHERE` in all three | d7ed0f2d8 | Params misaligned (High); exact-params tests guard it | — |
| P-10 | Under the column collation, SQL `=` may match case variants (`ciat`) that the TS resolver's exact key lookup would not | other | `project-owner-center.util.ts:72` (JS key lookup) vs. the same SQL pattern already shipped at `result.repository.ts:4314`, `:4537` | d7ed0f2d8 | None; intentional parity with the SQL precedent (Low) | — |
| P-11 | `clarisa_center` rows are not filtered by `is_active`; a NULL `institutionId` leaves the owner NULL (SC-3 behaviour) | data-env | `clarisa-center.entity.ts:24-28` (nullable), `:37` (`is_active`); siblings `result.repository.ts:4320-4323`, `:4546` and `buildCenterIndex` (`project-owner-center.util.ts`) also ignore `is_active` | d7ed0f2d8 | Add a filter (Low) | — |
| P-12 | The W1/W2 derived-Center lock (`projectOwnerCenter`) reads `owner_center_institution_id`, which none of the three queries selects, so the lock is unchanged by this fix (not a regression) | other | `rd-contributors-and-partners.service.ts:881-893`; SELECT lists `aow-bilateral.repository.ts:1527-1537`, `:1563-1573`, `clarisa-projects.repository.ts:44-55` | d7ed0f2d8 | Scope would grow (Low); follow-up OQ-2, stated in the PR | — |

## 2. Architecture Overview

`results-framework-reporting.service` → repositories (unchanged call signatures) → SQL now resolves the owner institution in two steps: `organization_code`, then the alias center. Pure helper in `api/bilateral/utils/` next to `project-owner-center.util.ts` (same home as the TS resolver; already imported from `clarisa/` and `api/results/`, P-7).

## 3. Data Model / Migrations

None.

## 4. API Surface

Same endpoints, same fields. Values change only for POC-SC-1 rows (`organization_*` filled; `organization_code` stays NULL). Bilateral impact: none (`/api/results-framework-reporting/*`); the PR says so (AGENTS.md §6).

## 5. Server Rules

| Step | Rule | Req |
|---|---|---|
| 1 | Helper returns the condition text — one `(<project>.source_center_acronym = ? AND <center>.code = ?)` per alias entry, joined by `OR`, `FALSE` when the map is empty — and the flat params `[acronym, code, …]` in map order | POC-FR-2 |
| 2 | Each query adds `LEFT JOIN <schema>clarisa_center cc_alias ON cp.organization_code IS NULL AND (<condition>)` before the institutions join | POC-SC-1, SC-2 |
| 3 | Institutions join becomes `ci.id = COALESCE(cp.organization_code, cc_alias.institutionId)` | POC-SC-1..3 |
| 4 | Selected columns, `ORDER BY`, `WHERE` unchanged | POC-SC-1 BUT |
| 5 | Params: alias params first (the join precedes the `WHERE` placeholders in text order), then the existing ones | NFR Security |
| 6 | `findBilateralProjectsByProgramOfficialCode` qualifies `clarisa_center` with `${env.DB_NAME}.` like its other reporting tables; the other two stay unqualified like their existing joins | proposal R-2 |

## 7. Security / 8. Performance / 9. Observability

Bound params only. One join on the small `clarisa_center` table (≥ 17 codes). No new logs.

## 10. Testing Plan

Repository unit tests (mocked `dataSource.query`): per query, assert the exact substrings `cp.organization_code IS NULL AND (` (guard) and `COALESCE(cp.organization_code, cc_alias.institutionId)` (order), and the exact params array; helper unit test for condition/params and the empty-map case. TEST DB check at the HITL pause, for each of the 3 queries: SC-1 (CIAT NULL-code row → CIAT (Alliance)), SC-2 (row with `organization_code` set → its own institution), SC-3 (list `clarisa_center` for CENTER-02/03; a NULL-code row with an unmapped/NULL acronym → NULL), row count before = after. Implementer note: never put `?` in SQL comments inside these templates (P-9).

## 12. Design Decisions

| ID | Decision | Rejected | Why |
|---|---|---|---|
| POC-DD-1 | SQL fallback with `COALESCE` institution join | Service post-processing with `resolveProjectOwnerCenter`; client fallback | Zero round-trips, shape unchanged, pattern already in `result.repository.ts:4310-4334` |
| POC-DD-2 | Shared pure helper for the alias condition | Copy the inline builder a third/fourth/fifth time | POC-FR-2; one place to change |
| POC-DD-3 | Leave `result.repository.ts` inline builders as they are | Refactor them onto the helper | Bugfix scope; follow-up only |

Reversion challenge (Step 2.3): n/a — nothing shipped is removed or inverted; the `organization_code` path is kept and only extended.

## 13. Budget & Follow-ups

| Expected tasks | Expected LOC | Expected review rounds |
|---|---|---|
| 1 | ~40 prod + ~90 test | 1–2 |

Follow-ups (not in this spec): move `result.repository.ts:4310`/`:4529` onto the helper; proposal OQ-2 (`projectOwnerCenter` lacks `owner_center_institution_id` on by-program rows).
