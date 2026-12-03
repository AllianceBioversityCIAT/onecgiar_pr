# Requirements — Lead Center required by the Contributors & partners green check (`bugfix/p2-4121-lead-center-green-check`)

## 1. Document Control

| Field | Value |
|---|---|
| Depth / mode | Lite · Bug Mode |
| Ticket | P2-4121 (reported by María Camila Giraldo, 2026-11-19) |
| Proposal | None. Root cause confirmed in session 2026-11-23 against the live functions of TEST and PROD (see §4) |
| Approval Mode | `gated` |
| ID prefix | `LCG` |
| Status | **LCG-R-1 applied on PROD 2026-12-02** inside `changes/qa-toc-aow-kpi-type-change` QTA-T-2 (`sql/qta-green-check.apply-prod.sql`, user decision; VERIFY `has_p2 = 1`, `SHOW CREATE FUNCTION` identical to the APPLY body). No migration: the team applies function changes by hand (option B), so LCG-NFR-1/2/3 and LCG-T-1 are superseded. LCG-NFR-4/5 are superseded too: INC-169231 replaced the type-5 clause with "0 counts as an answer, any type". **Open: LCG-R-2** (QA catalog `contributors.lead_center` `required_confirmed: true`, revision bump). History: applied by hand on TEST 2026-11-23; verified 10150 → 0, 10169 → 1, UI agrees |

## 2. Executive Summary

For 2026+ results, the Contributors & partners green check must fail while the result has no Lead Center. Today it passes, so a result with no Lead Center shows the green check and can be submitted, while the form's bottom bar reports "1 pending required field".

## 3. Glossary

| Term | Meaning |
|---|---|
| Lead Center | The active `results_center` row of the result with `is_leading_result = 1`. Written by the form's "Lead center" select |
| Green check | Server completeness flag of the section, computed live by DB function `validation_contributor_partner_P25` through procedure `validate_sections_mapped_batch` (`validation_maps`: `contributor-partners` → `contributor_partner`) |
| Phase year | `version.phase_year` of the result's `version_id` |
| PROD body | The live body of the function in PROD on 2026-11-23: the repo's newest body (migration `1792100000000-TKG`) plus one hand-applied clause for type 5 (`OR (result_type_id = 5 AND rit.contributing_indicator = 0)`), present in no migration and not in TEST. Kept in [`prod-body.sql`](./prod-body.sql) |

## 4. System Context & Scope

**Root cause (verified 2026-11-23):**

- The form requires Lead Center always (`rd-contributors-and-partners.component.html:273-276`, `[required]="true"`), so the bottom bar counts it.
- The function never reads `results_center`. The live bodies in TEST and PROD (pasted by Santiago, `SHOW CREATE FUNCTION`) and the newest migration (`1792100000000-TKG-TocKpiOptionalGreenCheck.ts:16-183`) have no leading-center count. Migration `1762866499786-updatepartnersContributors.ts:158` had one (`center_count_leading <= 0 AND lead_by_partner = 0`); it was later removed from the DB by hand and `1792000000000-IRS` copied the body without it.
- The first `RETURN CASE` branch is `WHEN no_applicable_partner = TRUE THEN TRUE`, so a result that marked "no applicable partner" passes without any other partner-side check.

**Reproduction (PRTest, result code 10150, `result.id` 12618):** type 2, phase 2026, `no_applicable_partner = 1`, 4 active centers, 0 leading, green check = 1, status 3 (Submitted).

**PROD impact (read-only query, 2026-11-23):** results with no leading center that are green today — 2026: 198 (197 Editing, 1 Submitted: result 31223 / id 34579); 2025: 641 (622 Quality Assessed). Bilateral `source = 'API'` rows: 0 green in either year.

- **In scope:** the leading-center rule in `validation_contributor_partner_P25`; aligning TEST with PROD's type-5 clause; the QA catalog entry `contributors.lead_center`.
- **Out of scope:**
  - The client form, the procedure, `validation_maps`, NestJS services.
  - `/api/bilateral/*`: no payload, field, or MDS change.
  - The type-5 clause's own logic (see LCG-NFR-4).
  - Results with phase year 2025 or earlier.
  - Data fixes for the results that lose the green check.

## 5. Stakeholders

Result submitters (they must pick a Lead Center before Submit). QA / PMU (they read completeness and the QA catalog). María Camila (QA, re-tests on PRTest).

## 6. Functional Requirements

### LCG-R-1 — A 2026+ result without Lead Center is not complete

For a result whose phase year is 2026 or later, the green check SHALL be false while the result has no active `results_center` row with `is_leading_result = 1`. Every other rule of the function is evaluated as today.

#### S-1.1 — Reproduction case (PRTest 10150)
- GIVEN a 2026 result with `no_applicable_partner = 1`, active contributing centers, none of them leading, and every other rule satisfied
- WHEN the green check is computed
- THEN the section is NOT complete
- BUT the "no applicable partner" answer must NOT bypass the Lead Center rule

#### S-1.2 — Lead Center picked
- GIVEN the same result after a Lead Center is selected and saved (one active row with `is_leading_result = 1`)
- WHEN the green check is computed
- THEN the section is complete

#### S-1.3 — Led by an external partner
- GIVEN a 2026 result with `is_lead_by_partner = 1`, a valid lead partner, and no Lead Center
- WHEN the green check is computed
- THEN the section is NOT complete
- AND IT MUST stay so regardless of the partner answers (Lead Center is required independently of the lead-partner toggle, as the form does)

#### S-1.4 — 2025 and earlier unchanged
- GIVEN a result with phase year 2025 and no Lead Center
- WHEN the green check is computed
- THEN it is evaluated exactly as today (the Lead Center rule does not apply)

#### S-1.5 — Inactive or non-leading rows do not count
- GIVEN a 2026 result whose only `is_leading_result = 1` row is inactive (`is_active = 0`), or whose active rows only carry `is_primary = 1`
- WHEN the green check is computed
- THEN the section is NOT complete

### LCG-R-2 — The QA catalog states the same rule

The QA catalog entry `contributors.lead_center` SHALL keep `required: true` and set `required_confirmed: true`, citing the function. The 2026 catalog revision SHALL increase by one.

#### S-2.1
- GIVEN the 2026 QA catalog
- WHEN `contributors.lead_center` is read
- THEN `required` and `required_confirmed` are true
- AND no other field of the catalog changes

## 7. Non-Functional Requirements

> **Superseded 2026-12-02:** LCG-NFR-1 … NFR-5 and the migration-based gates below describe a plan that was not used. The rule shipped as a manual SQL script (see Status). Any future change to the function starts from `docs/specs/archive/2026-12-03-changes--qa-toc-aow-kpi-type-change/sql/qta-green-check.apply-prod.sql`, not from the repo migrations.

| ID | Requirement |
|---|---|
| LCG-NFR-1 | Ships as a new migration. Its `down` restores the PROD body. No existing migration is edited |
| LCG-NFR-2 | Outside the new Lead Center lines, the `up` body equals the PROD body after whitespace normalisation, so PROD keeps the type-5 clause |
| LCG-NFR-3 | `npm run migration:check` passes; the existing TKG regression spec stays green |
| LCG-NFR-4 | The type-5 clause is carried as `OR (result_type_id = 5 AND MAX(rit.contributing_indicator) = 0)`. PROD's verbatim form reads `rit.contributing_indicator` outside an aggregate under `GROUP BY`; created from a session with `ONLY_FULL_GROUP_BY` it raised SQL Error 1055 for every result on TEST (2026-11-23). The aggregate is equal for one indicator per ToC row and deterministic otherwise |
| LCG-NFR-5 | TEST gains the type-5 clause (behaviour change for Capacity Sharing on TEST only). The PR states it |

### Defect classes and their gates

| Defect class | Caught by |
|---|---|
| Lead Center rule missing, or placed after the `no_applicable_partner` shortcut (the bug itself) | Regression spec over the newest migration defining the function (SQL text), LCG-T-1 |
| Year gate missing or wrong (2025 results flip) | Same spec: the rule is conditioned on `phase_year >= 2026` |
| PROD's type-5 clause lost, or other branches altered | Same spec: the body minus the new lines equals the PROD body, and the PROD body equals the TKG body plus only the type-5 clause |
| `down` does not restore the PROD body | Same spec: `down()` issues the PROD body |
| TKG spec breaks because it reads "the newest migration" | TKG spec run in LCG-T-1 verification |
| SQL that does not compile in MySQL, or wrong column | **No automated gate** (Jest cannot run MySQL). Substitute: Jenkins runs the migration on PRTest + LCG-T-3 |
| Behaviour on real rows (S-1.1 to S-1.5) | **No automated gate.** Substitute: LCG-T-3 on PRTest, read-only queries + the UI |
| Catalog drift | QA catalog specs and snapshot, LCG-T-2 |

## 8. Requirement ID Index

| ID | Task |
|---|---|
| LCG-R-1 (S-1.1 to S-1.5), LCG-NFR-1/2/4 | LCG-T-1 (static), LCG-T-3 (behaviour) |
| LCG-R-2 (S-2.1) | LCG-T-2 |
| LCG-NFR-3 | LCG-T-1 |
| LCG-NFR-5 | LCG-T-1 (PR note), LCG-T-3 |
