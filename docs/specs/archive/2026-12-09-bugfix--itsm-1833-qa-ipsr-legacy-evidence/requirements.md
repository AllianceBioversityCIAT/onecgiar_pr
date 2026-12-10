# Requirements — QA export: IPSR step 3 legacy evidence fallback (ITSM-1833)

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1833-qa-ipsr-legacy-evidence` |
| Type | Bug (Bug Mode) |
| Deliverable | software |
| AI Agent | no |
| Depth | Lite |
| Approval Mode | gated |
| Ticket | ITSM-1833 (December batch, IPSR step 3 evidence) |
| Source | `proposal.md` (approved by Santiago 2026-12-09) |
| Owning specs | `quality-assurance/qa-results-feed` (QRF), `quality-assurance/qa-field-catalog` (QAC) |
| ID prefix | `LEV` |
| Status | approved — 2026-12-09 (Santiago, "Continue"); amended 2026-12-09 after judgment round 1 (JD-3, JD-4, JD-5, JD-11) |

## 2. Executive Summary

`POST /api/qa/results/details` SHALL export the same IPSR step 3 evidence the Reporting form shows. When an element (core or complementary) has no active evidence rows for a level but has a legacy link in its own row, the export returns exactly one Link item built from that legacy link. Lists that already have items, and elements with neither source, stay exactly as they are today. The public payload shape does not change.

## 3. Glossary

| Term | Meaning |
|---|---|
| Element | A `result_by_innovation_package` row of the package: role 1 = core, role 2 = complementary |
| Level | `readiness` or `use` |
| New rows | Active `result_ip_step_three_evidence` rows of that element and level that reach an active `evidence` of type 7 (the current binding) |
| Legacy link / details | `readinees_evidence_link` + `readiness_details_of_evidence` (readiness) or `use_evidence_link` + `use_details_of_evidence` (use) on the element row |
| Evidence list | `ipsr_step_3.core.readiness_evidences`, `ipsr_step_3.core.use_evidences`, and the subfields `readiness_evidences` / `use_evidences` of each `ipsr_step_3.complementary_components` item |
| Legacy item | `{ evidence_source: 0, link: <legacy link, trimmed>, is_public_file: null, file_name: null, file_url: null, gender_related: false, climate_related: false, nutrition_related: false, environmental_biodiversity_related: false, poverty_related: false, innovation_use_related: false, description: <stored legacy details unchanged, or null when null/empty/whitespace-only> }` |

## 4. System Context & Scope

Current behavior:
- The four evidence lists read only the new rows (`definitions/sections/ipsr-step-3.ts:389-404`, `:436-451`, `:756-768`, `:792-804`, path steps `evidenceSteps`, `:175-191`).
- The legacy columns are PENDING_CATALOG and never read by the feed (`definitions/pending-catalog.ts:189-192`).
- The form shows the legacy link as the first item when the list is empty (`api/ipsr/innovation-pathway/innovation-pathway-step-three.service.ts:1072-1091`, tags false, `is_sharepoint: false`, `description = details ?? null`).
- PROD, 2026-12-09: all elements of 28859, 28866, 28886 and 28904 have 0 active new rows and hold their links in the legacy columns. **Verified 2026-12-09** on PROD at the LEV-T-3 HITL (`lev-t3-query.sql` Q1; all 8 CSV packages, see `execution.md` LEV-T-3). Was user-stated.
- The contract doc says those lists are empty for such packages (`onecgiar-pr-server/docs/qa-catalog.en.md:242`, last sentence).

In scope: `onecgiar-pr-server/src/api/qa-catalog/**` (feed reader + tests), `onecgiar-pr-server/docs/qa-catalog.en.md` (IPSR note + change log row).
Out of scope: stored data (no backfill), the form, `/api/bilateral/*`, the IPSR validation function, catalog definitions (keys, types, rules), the QA app, re-pulling the 4 packages already loaded in QA.

## 5. Stakeholders / Personas

| Persona | Need |
|---|---|
| QA adviser (via the QA app) | See the evidence the submitter reported, so no false "missing evidence" |
| QA app team | Same payload shape; no change on their side |
| PRMS PMU (Mariagiulia) | February batch exports match the CSV of expected evidence |

## 6. Functional Requirements

### Requirement LEV-R-1: Legacy link used when the list is empty

For each element and each level separately, the details feed SHALL return one legacy item when the element has no new rows for that level and its legacy link is non-blank.

#### Scenario: Legacy only (the ITSM-1833 case)
- GIVEN a package whose core element has 0 new rows for `use` and `use_evidence_link = ' https://…sharepoint…/<personal OneDrive path>/… '`, `use_details_of_evidence = 'p. 4'`
- WHEN `POST /api/qa/results/details` returns that result
- THEN `ipsr_step_3.core.use_evidences` has exactly 1 item
- AND that item is the legacy item with `link` = the trimmed URL and `description = 'p. 4'`
- AND IT MUST set `evidence_source` to `0` and every tag to `false`, `is_public_file` / `file_name` / `file_url` to `null`

#### Scenario: Blank details
- GIVEN the same case with `use_details_of_evidence` null, empty or whitespace-only
- THEN the item's `description` is `null`
- AND a non-blank details value is exported unchanged (not trimmed), as the form stores it

#### Scenario: Complementary elements, each matched to its own row
- GIVEN a package with nine complementary elements (rbip 2509–2517 for 28866; its core row is rbip 2448 — corrected 2026-12-09 from "#2..#9, rbip 2450" by the PROD query), each with 0 new rows and its own legacy links
- WHEN the details are returned
- THEN each `complementary_components` item carries in `readiness_evidences` / `use_evidences` the legacy link of ITS OWN row
- BUT it must NOT carry the link of another element, or of the core

#### Scenario: Core element is the form's core row
- GIVEN a package (the form loads ONE active core row)
- THEN the core fallback uses the legacy columns of that one row only (lowest PK among active core rows)
- AND the rule applies per list: a core list that already has items is never touched

### Requirement LEV-R-2: Existing evidence wins, never duplicated

#### Scenario: New rows present
- GIVEN an element with ≥ 1 new row for a level AND a legacy link for that level (the dual-written first evidence)
- WHEN the details are returned
- THEN that list is identical, item for item, to the output before this change
- BUT it must NOT contain the legacy link as an extra item

#### Scenario: Neither source
- GIVEN an element with 0 new rows and a null or whitespace-only legacy link for a level
- THEN that list is `[]`

#### Scenario: Levels independent
- GIVEN an element with new rows for `readiness` and only a legacy link for `use`
- THEN `readiness_evidences` is unchanged AND `use_evidences` holds the 1 legacy item
- AND the reverse case (legacy readiness, new-row use) behaves symmetrically

### Requirement LEV-R-3: Contract unchanged

#### Scenario: Shape and version
- GIVEN the catalog and the details response before and after the change
- THEN keys, item subfields, types, `GET /api/qa/catalog` and `catalog_version` are unchanged (catalog snapshot test green, no hash change)
- AND the only possible label difference is the existing `evidence_sources` pair `0 → Link` for results that now carry a legacy item
- BUT it must NOT apply to results that are not innovation packages (a mixed IPSR / non-IPSR batch leaves the non-IPSR results' values unchanged), nor read anything when no evidence list is requested (`field_keys` without them, or no IPSR result in the batch)

#### Scenario: Read failure
- GIVEN the legacy read fails
- THEN the request answers the existing generic 500 (`The QA results could not be read`) and the log carries no SQL, ids or values

### Requirement LEV-R-4: Documented

The contract doc SHALL state the fallback in the IPSR step 3 note and add a change-log row that says the version is not bumped and why.

## 7. Non-Functional Requirements

| ID | Requirement |
|---|---|
| LEV-NFR-1 | Query shape (QRF NFR): at most **one** extra statement per details request, independent of the number of results or elements |
| LEV-NFR-2 | Read only: no write, no migration (`npm run migration:check:ci` clean) |
| LEV-NFR-3 | Security: parameterized statement over the batch's own ids; nothing new is logged |

### Defect classes and their gates

| Defect class | Gate |
|---|---|
| Legacy item missing / wrong fields | Unit tests LEV-T-2 (cases a, d, e) |
| Duplicate (legacy added next to new rows) | Unit test case (b), deep-equal to the pre-change output |
| Wrong pairing (link of another element) | Unit test with ≥ 2 complementary elements with distinct links + 28866 fixture |
| Shape / version drift | `qa-catalog.snapshot.spec.ts` + shape tests unchanged |
| Extra statements | Statement-count assertion in the details test (1 vs 50 results) |
| Type errors the runner misses | `npx tsc --noEmit -p tsconfig.json` (server build) |
| Real data differs from fixture | Read-only TEST/PROD query of 28866 (+ the multiple-core-row check) at the HITL pause + CSV cross-check in the validation report. The fixture is not a substitute for this class; if no environment is reachable the class stays open and blocks a validation PASS |

## 8. Requirement ID Index

| ID | Title |
|---|---|
| LEV-R-1 | Legacy link used when the list is empty |
| LEV-R-2 | Existing evidence wins, never duplicated |
| LEV-R-3 | Contract unchanged |
| LEV-R-4 | Documented |
| LEV-NFR-1..3 | Query shape, read only, security |
