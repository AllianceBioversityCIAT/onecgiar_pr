# Proposal — ToC data for QA: AoW, mandatory KPI question, ToC kept on a type change

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `docs/specs/changes/qa-toc-aow-kpi-type-change` |
| Slug | `qa-toc-aow-kpi-type-change` |
| Type | Change (items 1–2) + Bug (item 3) |
| Approval Mode | gated (default) |
| Date | 2026-12-01 |
| Requester | Santi Sánchez (QA business; QA backend owner) |
| Escalated from | `onecgiar_qa` → `docs/specs/escalation/round-2-live-result-list` (Document Control, "Out of scope (separate PRMS proposal)") |
| Depends on | `docs/specs/quality-assurance/qa-field-catalog`, `docs/specs/quality-assurance/qa-results-feed` |
| Parallel-safe | Items are independent; each can be its own task or spec |

## 2. Intent

QA assessors review the ToC section of a result against what the program reported. Three gaps in what PRMS stores or sends make that review incomplete or wrong:

1. QA does not see the **Area of Work (AoW)** of each ToC contribution. PRMS shows it on its own form, but it is not in the QA feed.
2. "**Can this result be mapped to a ToC KPI?**" can be left empty in 2026. A result is then submitted with no ToC answer at all.
3. **Changing the result type deletes the whole ToC mapping** (P25), so a result reaches QA without the ToC the program had filled in.

## 3. Problem / Current Behavior

### Item 1 — AoW not sent to QA
- PRMS shows the AoW acronym in bold above each High Level Output / Intermediate Outcome option (`onecgiar-pr-client/.../multiple-wps/components/multiple-wps-content/multiple-wps-content.component.html:37-66`, `optionLabel="extraInformation"`; built in `toc-api.service.ts:18-33` as `<strong>${wp_short_name}</strong>` + title).
- The AoW is not stored on the result. It is derived: `results_toc_result.toc_result_id` → `toc_results.wp_id` → `toc_work_packages.toc_id` (`acronym`, `name`, `wp_official_code`, `year`) — `toc-results.repository.ts:543-571`, `:782-803`.
- The QA catalog's ToC subfields (`api/qa-catalog/definitions/sections/contributors-partners.ts:228-380`, `tocMappingSubfields()`) are Level, Output/Outcome, High Level Output Statement, KPI statement, Indicator typology, Unit of measurement, Target, Contribution. **No AoW.** No AoW lookup or control list exists in `api/qa-catalog/**`.
- Even `TOC_RESULT`'s label strips it on purpose: "The form prefixes the work-package acronym on levels 1 and 2; the canonical label is the title alone" (`values/label-sources.ts:257-271`).

### Item 2 — KPI question optional
- Catalog: `toc.planned_result` is `required: false`, `required_confirmed: true` (`contributors-partners.ts:416-432`).
- Client: `[required]="!isAvisaInitiative() && !isCP2026()"` (`rd-contributors-and-partners.component.html:45-53`) — not required in 2026.
- DB validation: migration `1792100000000-TKG-TocKpiOptionalGreenCheck.ts` — `IF planned_result IS NULL AND phase_year >= 2026 THEN general_validation = TRUE`.
- Today a 2026 result with the question unanswered gets a green Contributors & partners check and can be submitted. **This was a deliberate decision (P2-4061)**: `docs/specs/archive/2026-10-31-bugfix--toc-kpi-optional-green-check/`.

### Item 3 — ToC deleted on a type change
- Flow: change-type modal → `PATCH api/manage-data/change/result/{id}` → `delete-recover-data.service.ts` `changeResultType` (`:405-537`) → `manageChangedResultTypeData` (`:539-591`) → `deleteDataByNewResultType` (`:679-721`).
- Hard deletes: `results_toc_result_indicators`, `result_indicators_targets` (contribution to target), SDG / impact-area targets — always. `results_toc_result` — **always on P25** (`:697-699`, from commit `93204b87a`), otherwise only when the level changes (`:712-720`).
- `migrateDataByNewResultType` (`:604-666`) carries nothing ToC-related.
- The modal warns only about impact results (`change-result-type-modal.component.html:27-28`). The user is not told the ToC will be erased.
- No spec or bugfix covers this.

## 4. Proposed Outcome

1. Each ToC contribution in the QA feed carries its AoW (acronym and name), and the QA app shows it in the ToC card.
2. The KPI question is required for submission again (non-impact types), in the form, the green check and the catalog.
3. A type change keeps the ToC mapping when it is still valid, and the user is warned before anything is erased.

## 5. Scope

- **Item 1:** a new `aow` subfield in `tocMappingSubfields()` (it then appears in both `toc.entries` and `contributors.science_programs.toc_entries`), its value and label source, catalog revision bump, snapshot, specs, feed fixtures.
- **Item 2:** catalog `required` for `toc.planned_result` (non-impact types), client `[required]`, a migration that removes the TKG null gate while keeping the IRS type-9 body, flip spec S-2.1.
- **Item 3:** `deleteDataByNewResultType` stops deleting `results_toc_result` on P25 when the level does not change; decide what happens to indicators/targets (see § 12); add a warning in the change-type modal.

## 6. Non-Goals

- Changing the ToC integration database or how AoWs are defined.
- Changing anything in the QA app beyond reading the new subfield (that is a one-line label in `onecgiar_qa` `client/src/app/pages/workspace/review/review.mapper.ts` `SUBFIELD_LABELS`, plus a catalog re-sync — tracked on the QA side).
- Backfilling ToC data already deleted by past type changes.

## 7. Affected Users, Systems, And Specs

- Program users (PRMS form: KPI question, change-type modal).
- QA assessors, TPB, PPU (QA app reads the AoW).
- `onecgiar-pr-server` `api/qa-catalog/**`, `api/delete-recover-data/**`, migrations; `onecgiar-pr-client` contributors & partners, change-type modal.
- Specs: `quality-assurance/qa-field-catalog`, `quality-assurance/qa-results-feed`, archived bugfix `toc-kpi-optional-green-check` (item 2 reverses it).

## 8. Visual Reference

QA ToC card today (QA review page, "Contribution 1 · High Level Output"): Level · Output/Outcome · High Level Output Statement · KPI statement · Indicator typology · Unit of measurement. The AoW would appear as a row, e.g. after Level: "Area of Work — AOW02: <name>".

## 9. Requirement Delta Preview

### ADDED Requirements
- **R-AOW:** WHEN PRMS sends a result's ToC contributions to QA, each level-1 or level-2 contribution SHALL carry its AoW (acronym and name) from `toc_work_packages` for the result's phase year; a level-3 (EOI) contribution or one with no work package SHALL send null.
- **R-TYPE-WARN:** WHEN a user changes a result's type, the modal SHALL say which ToC data will be erased before confirming.

### MODIFIED Requirements
- **R-KPI (reverses P2-4061):** "Can this result be mapped to a ToC KPI?" SHALL be answered to submit a 2026 non-impact result.
- **R-TYPE-KEEP:** WHEN a P25 result changes type without changing level, PRMS SHALL keep its `results_toc_result` rows.

### REMOVED Requirements
- The 2026 rule "an unanswered KPI question passes the green check" (migration `1792100000000`).

## 10. Approach Options

### DD-1 — How to send the AoW
- **(a)** `kind: 'lookup'` text subfield. Needs two hops (`toc_results.wp_id` → `toc_work_packages`); lookups resolve one hop today, so a new composite source is needed.
- **(b)** `single_select` with a new `control_list` (`toc_work_packages`) and a label source in `TOC_LABEL_ONLY_SOURCES` (the `toc_results_melias` pattern), label `acronym — name`. `toc_work_packages` is year-scoped (`wp.year`).
- Recommendation: **(b)** — it reuses the label pipeline and gives QA a stable id plus a label.

### DD-2 — What a type change keeps
- **(a)** Keep only `results_toc_result` when the level is unchanged (restore pre-`93204b87a` behaviour for P25); still delete indicators/targets.
- **(b)** Also keep indicators/targets when the ToC result and indicator are still valid for the new type.
- Recommendation: **(a)** plus the warning; (b) needs a rule for which indicators are valid per type (open question).

## 11. Recommended Approach

Three small tasks, any order: item 1 (DD-1 b), item 2 (after a business confirmation, because it reverses P2-4061), item 3 (DD-2 a + warning). Each bumps the catalog revision only if it changes the catalog (items 1 and 2).

## 12. Risks, Dependencies, And Open Questions

- **Item 2 reverses a deliberate decision (P2-4061).** Who asked for it to be optional, and why? Confirm with the PRMS product owner before building. Results already submitted with a null answer: grandfather them or not?
- **Item 3:** why did commit `93204b87a` delete `results_toc_result` on every P25 type change? There may be a reason (a ToC level valid for one type and not the other). Confirm before changing.
- Item 3: which indicators stay valid across types (DD-2 b)?
- Item 1: AoW for a contribution whose `toc_results.wp_id` is null or whose work package has no row for the phase year → null.
- QA must re-sync the catalog after the bump; QA reads unknown subfields with its raw key until the label is added on the QA side.

## 13. Success Criteria

- A QA review of a result with an HLO contribution shows its AoW.
- A 2026 non-impact result with the KPI question unanswered cannot be submitted.
- Changing a P25 result's type at the same level keeps its ToC mapping; the modal warns about what will be erased.
- Catalog snapshot and revision tests green.

## 14. Next Step

Review with the PRMS team and product owner (open questions in § 12), then `/akili-specify changes/qa-toc-aow-kpi-type-change` in `onecgiar_pr`.
