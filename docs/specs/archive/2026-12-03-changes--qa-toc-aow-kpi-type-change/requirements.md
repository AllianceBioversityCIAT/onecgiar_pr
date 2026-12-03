# Requirements — ToC data for QA: AoW, mandatory KPI question, ToC kept on a type change

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `docs/specs/changes/qa-toc-aow-kpi-type-change` |
| Depth | Standard (item 3 also runs in Bug Mode) |
| Type | Change (items 1–2) + Bug (item 3) |
| Approval Mode | `gated` |
| ID prefix | `QTA` |
| Proposal | [`proposal.md`](./proposal.md) (2026-12-01) |
| Owner | Santiago Sánchez (QA business; QA backend owner) |
| Depends on | `quality-assurance/qa-field-catalog` (QAC-R-5, QAC-R-13), `quality-assurance/qa-results-feed` |
| Reverses | `archive/2026-10-31-bugfix--toc-kpi-optional-green-check` (P2-4061, TKG-R-1) |
| Status | approved at the Phase 1 gate (2026-12-01); S-1.3/S-1.3b and S-2.1b amended at Phase 2 |

**Decisions taken at the specify gate (2026-12-01, Santiago):**

| OQ (proposal §12) | Decision |
|---|---|
| Reverse P2-4061? | **Yes.** Already-submitted results with a NULL answer are **not** reopened or backfilled (grandfathered) |
| What a same-level type change keeps | **DD-2 (a):** keep `results_toc_result` (HLO/Outcome + KPI answer); indicators and contribution to target are still erased |
| AoW label | `ACRONYM — Name` |

## 2. Executive Summary

QA reviews a result's ToC against what the program reported. This spec closes three gaps:

1. **QTA-R-1** — each ToC contribution in the QA feed carries its **Area of Work** (id + `ACRONYM — Name`).
2. **QTA-R-2** — "Can this result be mapped to a ToC KPI?" is **mandatory again** for 2026 non-impact results (form, green check, catalog).
3. **QTA-R-3 / R-4** — changing a result's type **at the same level** no longer erases its ToC mapping on P25, and the modal **warns** what ToC data will be erased.

## 3. Glossary

| Term | Meaning |
|---|---|
| AoW | Area of Work — the ToC work package of a ToC result: `toc_results.wp_id` → `toc_work_packages.toc_id` (one row per `year`) |
| ToC mapping | Rows of `results_toc_result` (HLO / Outcome / EOI selected per initiative, plus `planned_result`) |
| KPI question | `results_toc_result.planned_result` — Yes `true`, No `false`, unanswered `NULL` |
| KPI data | `results_toc_result_indicators` + `result_indicators_targets` (indicator chosen and contribution to target) |
| Green check | `validation_contributor_partner_P25` DB function result for Contributors & partners |
| Same-level type change | New `result_level_id` = old `result_level_id` (e.g. Innovation development → Other output) |
| P25 | The 2025–2030 portfolio (`version.obj_portfolio.acronym = 'P25'`) |

## 4. System Context & Scope

### Current behavior (cited)

| # | Today | Evidence |
|---|---|---|
| C-1 | The QA catalog ToC subfields are `level, toc_result, hlo_statement, kpi, indicator_typology, unit_of_measurement, target, contribution_to_target` — no AoW | `onecgiar-pr-server/src/api/qa-catalog/definitions/sections/contributors-partners.ts:228-380` |
| C-2 | No AoW lookup or join exists in the catalog or feed | `grep -rnE "toc_work_packages\|wp_id\|work_package" src/api/qa-catalog` (excl. `.json`) → 1 hit, unrelated (`pending-catalog.ts:171`) |
| C-3 | The PRMS form shows the AoW acronym above each HLO option | `toc-results.repository.ts:794` (`wp.acronym AS wp_short_name`), client `toc-api.service.ts:24-28` |
| C-4 | `toc.planned_result` is `required: false` in the catalog | `contributors-partners.ts:427` |
| C-5 | The form marks the question required only outside 2026: `[required]="!isAvisaInitiative() && !isCP2026()"` | `rd-contributors-and-partners.component.html:48` |
| C-6 | For phase year ≥ 2026, a NULL answer passes the green check | migration `1792100000000-TKG-TocKpiOptionalGreenCheck.ts:51-52` (`TKG-GATE`) |
| C-7 | On a P25 result, every type change hard-deletes `results_toc_result`; otherwise only a level change does | `delete-recover-data.service.ts` `deleteDataByNewResultType` (`if (isP25Portfolio)` block and `if (new_result_level != old_result_level)` block); introduced by commit `93204b87a` (2026-02-06, no rationale in the message) |
| C-8 | KPI data (`results_toc_result_indicators`, targets, SDG / impact-area targets) is deleted on every type change | same method, first six `fisicalDelete` calls |
| C-9 | When the answer is Yes, the HLO list is filtered to ToC results with an indicator matching the result type, **but already-mapped HLOs are always included** | `toc-results.repository.ts` `_buildPlannedResultTypeIndicatorExistsFilter` (`OR EXISTS … results_toc_result rtr … rtr.results_id = ?`); map in `shared/constants/indicator-type-mapping.constant.ts:3-12` |
| C-10 | The change-type modal warns only for impact results | `change-result-type-modal.component.html:27-29`, `.ts:50-53` |

### In scope

- Server: QA catalog (`aow` subfield, `toc.planned_result` required rule, revision bump, snapshot), a manual SQL script (option B) restoring the pre-TKG green check, `deleteDataByNewResultType`.
- Client: Contributors & partners `[required]` flag; change-type modal warning.
- Specs touched: `qa-field-catalog` (catalog contract), `qa-results-feed` (fixtures).

### Out of scope

- The ToC integration DB and how AoWs are defined.
- The QA app (`onecgiar_qa`): label in `review.mapper.ts` `SUBFIELD_LABELS` and catalog re-sync — tracked there.
- Backfilling ToC data erased by past type changes.
- Re-opening or re-validating results already submitted with a NULL KPI answer.
- Keeping KPI data across a type change (proposal DD-2 b).
- `/api/bilateral/*` payloads (no field, required-ness or enum change there — see §7).

**Scope note (2026-12-02, user decision, recorded at validation):** the P2-4121 Lead Center rule (2026+ results with no active Lead Center are not green, type 9 included) shipped to PROD inside this spec's SQL script. Its requirements live in `bugfix/p2-4121-lead-center-green-check` (LCG-R-1), not here. Because both rules share one function body, the ROLLBACK block removes both.

## 5. Stakeholders / Personas

| Persona | What changes |
|---|---|
| Result submitter (program) | Must answer the KPI question in 2026; keeps the HLO mapping on a same-level type change; sees what the change will erase |
| QA reviewer / TPB / PPU (QA app) | Sees the AoW on each ToC contribution |
| PMU | Fewer 2026 results with no ToC answer |
| QA app (downstream consumer of the catalog/feed) | Receives a new subfield and a new catalog revision |

## 6. Functional Requirements

### QTA-R-1 — Each ToC contribution in the QA feed carries its AoW

The QA catalog SHALL expose an `aow` subfield in every ToC mapping entry (`toc.entries` and `contributors.science_programs.toc_entries`). Its value SHALL identify the work package of the selected ToC result, and its label SHALL read `ACRONYM — Name` from the work-package row of the result's phase year.

#### Scenario S-1.1: HLO contribution with a work package
- GIVEN a 2026 result mapped to a level-1 (HLO) ToC result whose `wp_id` has a `toc_work_packages` row for 2026 with acronym `AOW02` and name `Climate-resilient seeds`
- WHEN QA reads the result's catalog values
- THEN the entry's `aow` value is the work package id
- AND its label is `AOW02 — Climate-resilient seeds`
- AND IT MUST appear in both `toc.entries` and `contributors.science_programs.toc_entries`

#### Scenario S-1.2: Intermediate Outcome contribution
- GIVEN a level-2 (Intermediate Outcome) mapping with a work package
- WHEN QA reads the values
- THEN `aow` is filled exactly as in S-1.1

#### Scenario S-1.3: No AoW available
- GIVEN a mapping with no ToC result selected, or whose ToC result has `wp_id` NULL (EOI results are expected to have none — premise P-3 in `design.md`)
- WHEN QA reads the values
- THEN the `aow` value is `null`

#### Scenario S-1.3b: Work package without a row for the phase year
- GIVEN a ToC result whose `wp_id` has `toc_work_packages` rows only for other years
- WHEN QA reads the values
- THEN the `aow` value is still the `wp_id`, and its label is `null`
- BUT it must NOT fall back to another year's work-package name, and must NOT fail the whole entry

#### Scenario S-1.4: Catalog contract
- GIVEN the catalog definition for 2026
- WHEN it is built
- THEN the revision is bumped by one from the current value and the committed snapshot matches
- AND IT MUST NOT change the value or label of any existing subfield (additive change)

### QTA-R-2 — The KPI question is mandatory again for 2026 non-impact results (reverses TKG-R-1)

For a non-impact result (type ≠ 9) of phase year 2026 or later, "Can this result be mapped to a ToC KPI?" SHALL have to be answered for Contributors & partners to be complete, in the green check, in the form and in the QA catalog. Yes / No rules and type 9 stay as they are today.

#### Scenario S-2.1: Unanswered blocks the green check (regression case: result 953 shape)
- GIVEN a 2026 non-impact result with `planned_result` NULL, no ToC rows, and every other Contributors & partners rule satisfied
- WHEN the green check is computed
- THEN the section is NOT complete
- AND the result cannot be submitted

#### Scenario S-2.1b: Unanswered blocks even with a complete ToC row
- GIVEN a 2026 non-impact result with `planned_result` NULL but a complete ToC row (HLO, indicator, contribution to target)
- WHEN the green check is computed
- THEN the section is NOT complete
- BUT it must NOT pass just because the ToC rows themselves are complete (judgment JD-4)

#### Scenario S-2.2: Yes / No unchanged
- GIVEN a 2026 result that answered Yes with a complete ToC row, or No with a valid narrative
- WHEN the green check is computed
- THEN the result is the same as today (complete)
- BUT a Yes with an incomplete row, or a No without a valid narrative, is still NOT complete

#### Scenario S-2.3: Impact results unaffected
- GIVEN a type-9 (Impact contribution) result
- WHEN the green check is computed or the form renders
- THEN the ToC block is bypassed and the question is not shown, as today
- AND the catalog MUST NOT mark `toc.planned_result` required for type 9

#### Scenario S-2.4: Form shows the question as required
- GIVEN a 2026 non-impact result of a non-AVISA initiative
- WHEN Contributors & partners renders
- THEN the KPI question is marked required
- BUT for an AVISA initiative it stays read-only and not required, as today

#### Scenario S-2.5: Already-submitted results are grandfathered
- GIVEN a 2026 result already Submitted with `planned_result` NULL
- WHEN the change is deployed
- THEN its status is unchanged
- AND IT MUST NOT be reopened, re-validated in bulk or backfilled by this spec

### QTA-R-3 — A same-level type change keeps the ToC mapping (Bug Mode)

WHEN a result changes type without changing level, PRMS SHALL keep its `results_toc_result` rows (HLO/Outcome selection and KPI answer) for every portfolio, P25 included. KPI data SHALL still be erased.

#### Scenario S-3.1: Reproduction — P25, same level (red before the fix)
- GIVEN a P25 result of type Innovation development (output level) with one `results_toc_result` row (HLO selected, `planned_result = true`) and one indicator with a contribution to target
- WHEN its type is changed to Other output (same level)
- THEN its `results_toc_result` row still exists with the same `toc_result_id` and `planned_result`
- AND its `results_toc_result_indicators` and `result_indicators_targets` rows are erased
- BUT it must NOT delete `results_toc_result` (today it does — C-7)

#### Scenario S-3.2: Level change still erases the mapping
- GIVEN any result whose type change also changes the level
- WHEN the change is applied
- THEN `results_toc_result` and the other level-bound data are erased, as today

#### Scenario S-3.3: Kept HLO with no matching KPI for the new type
- GIVEN a kept HLO that has no indicator matching the new type
- WHEN the user opens Contributors & partners
- THEN the HLO is still shown as selected (C-9) and the user must pick a KPI again
- AND the green check stays NOT complete until a valid indicator and contribution are given

### QTA-R-4 — The change-type modal warns what ToC data will be erased

WHEN a user selects a new type in the change-type modal, the modal SHALL state, before the user confirms, which ToC data the change erases:

| Selection | Warning content |
|---|---|
| Same level | KPI indicators and contribution to target will be erased; the HLO/Outcome mapping is kept |
| Different level | The whole ToC mapping (HLO/Outcome, KPI answer, indicators, targets) will be erased |
| No new type selected yet | No ToC warning |
| Current type re-selected (option disabled today) | No ToC warning |

#### Scenario S-4.1: Same-level selection
- GIVEN the modal is open for an output-level result
- WHEN the user selects another output type
- THEN the same-level warning is visible before **Change** is pressed

#### Scenario S-4.2: Level-changing selection
- GIVEN the same modal
- WHEN the user selects an outcome type
- THEN the different-level warning is visible
- AND the existing impact warning still shows for impact results (C-10)
- BUT it must NOT block or delay the change itself

## 7. Non-Functional Requirements

| Dimension | Requirement |
|---|---|
| Backwards compatibility | QTA-R-1 is additive to the catalog; no subfield is removed or renamed. `/api/bilateral/*` is untouched: no field, required-ness or enum change (AGENTS.md §6 rule — the PR states this) |
| Manual SQL script (option B) | The green-check script (`sql/qta-green-check.sql`) is reversible: its commented ROLLBACK block restores the deployed PROD body exactly (incl. INC-169231); VERIFY shows `has_qta=1, has_inc=1, has_p2=1, has_tkg=0` after APPLY. No migration, so `migration:check:ci` does not cover it |
| Performance | The AoW adds at most one lookup per ToC entry against an indexed ToC table; the QA feed page time must not grow by more than 10 % on the existing feed tests' fixtures (measured only if a feed timing harness exists — otherwise accepted risk) |
| Security | No new endpoint; no secrets in logs (`.cursorrules`) |
| i18n / copy | Modal warning strings live with the existing warning constants in the component (same pattern as `impactTypeChangeWarning`) |

### Defect classes and gates

| Defect class | Gate |
|---|---|
| Wrong / missing AoW value or label (wrong join, wrong year) | Catalog value/label unit tests on fixtures with two work-package years (`qa-catalog` Jest) |
| Catalog contract drift (revision, snapshot) | `qa-catalog.snapshot.spec.ts` + shape/controller/service revision pins |
| Green check still passes NULL / Yes-No regressions | ~~Migration source spec~~ superseded by option B (manual SQL script, no migration spec). Evidence is runtime only: the TEST-copy comparison (`qta_test_cp2`) and VERIFY after APPLY, at the HITL pause (S-2.1, S-2.2) |
| ToC row still deleted / KPI data not deleted | `delete-recover-data` service unit test (repository mocks), red before the fix |
| Wrong warning per selection | Client Jest on the modal component |
| Type-check stricter than Jest (`ts-jest` isolated) | `npx tsc --noEmit -p tsconfig.json` (server) / `npx ng build` (client) on tasks touching typed contracts |

## 8. Requirement ID Index

| ID | Title | Item |
|---|---|---|
| QTA-R-1 | AoW in the QA feed (S-1.1 … S-1.4) | 1 |
| QTA-R-2 | KPI question mandatory again (S-2.1 … S-2.5) | 2 |
| QTA-R-3 | Same-level type change keeps the ToC mapping (S-3.1 … S-3.3) | 3 |
| QTA-R-4 | Change-type modal ToC warning (S-4.1, S-4.2) | 3 |

Cross-references: `docs/prd.md` AC-6 (Evidence and ToC alignment at submit), AC-2 (submission workflow); `docs/trd/trd.md` delete-recover-data module and QA catalog; `docs/ux-ui/design.md` result-detail Contributors & partners and change-type modal.
