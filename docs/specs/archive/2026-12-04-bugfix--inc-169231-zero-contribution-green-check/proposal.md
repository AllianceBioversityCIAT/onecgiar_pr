# Proposal — Zero is a valid "Contribution to indicator target"

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/inc-169231-zero-contribution-green-check` |
| Slug | `inc-169231-zero-contribution-green-check` — derived from the ticket (the argument held only two screenshots) |
| Type | Bug |
| Deliverable | software |
| Approval Mode | gated |
| Ticket | Freshservice INC-169231 "Achieved annual target value" (Nicoleta Trifa, 2026-11-24), example result 31443 |
| Requirement source | Ticket text + Teams message from Nicoleta (2026-11-24): "for every result category; even a KP could have a target of 0 if the user wants to show that it 'contributed' to something else but that it should not be accounted into the target calculation" |
| Depends on | none |
| Parallel-safe | yes |
| Date | 2026-11-24 |

## Intent

A user must be able to answer **0** in *Contribution to indicator target* and still get the Contributors & Partners green check. Zero means "this result relates to the KPI but adds nothing to its target". This holds for every result type, Knowledge Products included.

## Problem / Current Behavior

- The form already accepts 0. The input has `min="0"`, and negative values are clamped to 0 (`multiple-wps-content.component.ts:118-121`). The card counts 0 as filled because it checks `!== null/undefined/''` (`multiple-wps-content.component.html:142-145`). This matches the screenshot: the card is green with the static `REQUIRED` tag. Client-side completeness uses the same `!== null/undefined/''` test (`multiple-wps.component.ts:283-285`).
- The server stores 0 as 0. `toContributingIndicator` keeps 0 on purpose (`results-toc-results.repository.ts:2737-2749`, "0 is a real answer … P2-3089").
- **The green check rejects it.** The DB function `validation_contributor_partner_P25` treats a ToC tab with an indicator as valid only when `COALESCE(MAX(rit.contributing_indicator > 0), 0) = 1` (`migrations/1792100000000-TKG-TocKpiOptionalGreenCheck.ts:75`, the current definition). With 0 the tab is invalid, so the section stays red and the result cannot be submitted.
- **PROD drift (verified 2026-11-24, `SHOW CREATE FUNCTION` on PROD, pasted by the user):** the live body is not the TKG migration body. It carries a hand-applied clause that no migration has: `… AND COALESCE(MAX(rit.contributing_indicator > 0), 0) = 1 OR (result_type_id = 5 AND rit.contributing_indicator = 0)`. So 0 is already accepted, but **only for CapDev (type 5)**. The `OR` has no parentheses, so for a type-5 tab with 0 it also skips the narrative, `toc_result_id` and indicator-count conditions. It also reads `rit.contributing_indicator` without aggregating it under `GROUP BY`. Consequence: the new migration's base body must be the PROD body, and its `down` must restore it as well. Otherwise a deploy silently drops the CapDev exemption.
- **Result 31443 (verified 2026-11-24, PROD read-only query by `result_code`, pasted by the user):** `id = 34799`, phase year 2026, `result_type_id = 7` (Innovation development), status 1 (Editing), `planned_result = 1`, `is_not_aplicable = 0`, `contributing_indicator = 0`, `validation_contributor_partner_P25(34799) = 0`. That is a type other than 5, with a Yes answer and a stored 0, so the type-5 exemption does not apply and the `> 0` clause fails.

## Proposed Outcome

A ToC tab that has an indicator and a contribution of **0** passes the green check, for all result types. Totals do not change: every progress figure sums `contributing_indicator`, so a 0 adds nothing to "Achieved" (`aow-bilateral.repository.ts:989-994`). That is the "not accounted into the target calculation" Nicoleta asks for.

## Scope

- New migration that redefines `validation_contributor_partner_P25` **from the PROD body**. The contribution clause `MAX(rit.contributing_indicator > 0) = 1 OR (result_type_id = 5 AND …)` becomes `MAX(rit.contributing_indicator IS NOT NULL) = 1`. That one clause covers every type, CapDev included, so the unparenthesised type-5 `OR` is no longer needed and goes away. Negative values cannot exist because the server clamps them.
- `down` restores the PROD body (including the type-5 clause), not the TKG body, so the rollback matches what is really live.
- Regression spec on the migration body, plus the before/after SQL check against real PROD/TEST rows.

## Non-Goals

- Hiding 0-contribution results from the "results reported" lists or counts on the KPI rows. Nicoleta asked only that they stay out of the *target calculation*, and the sum already does that. See Q-2.
- Any client change. The form already behaves correctly.
- The bilateral push default (`target_contribution ?? 1`, `bilateral.service.ts:2043`). It is unchanged and has no `/api/bilateral/*` contract impact.

## Affected Users, Systems, And Specs

| Item | Impact |
|---|---|
| Submitters (all result types, 2026) | Can submit with a 0 contribution |
| `validation_contributor_partner_P25` (DB) | Redefined |
| Related specs | `bugfix/toc-kpi-optional-green-check` (TKG, the base body), `results/impact-results-reporting/server-foundation` (IRS), P2-3608 (clamp), P2-3089 (0 is a real answer), P2-2932 (KP 0/1 consistency hint, which already accepts 0) |
| Bilateral contract | None. The payload is unchanged, so the W3 form ↔ API ↔ Fetcher rule does not apply; the PR will say so |

## Visual Reference

- Source: None. This is a backend-only fix; the ticket screenshot shows the current form.

## Bug Diagnosis

### Observed Symptom
In result 31443, the user enters 0 in *Contribution to indicator target*. The field card looks complete, but the Contributors & Partners section does not get its green check, so the result cannot move forward.

### Reproduction Steps
1. Use a 2026 result of any type with a ToC tab, an outcome/output and a KPI indicator selected.
2. Enter `0` in *Contribution to indicator target* and save.
3. Expected: the section shows the green check. Actual: it stays incomplete. `SELECT validation_contributor_partner_P25(31443);` returns 0.

### Root Cause (confirmed in code)
In `validation_contributor_partner_P25`, the per-tab validity requires `MAX(rit.contributing_indicator > 0) = 1` (`TKG…:75`, carried over unchanged from `IRS…:72` and the pre-IRS body `IRS…:234`). The function reads "answered" as "positive", but the client and the server save path both treat 0 as a real answer.

### Blast Radius

| Check | Recorded as | Result |
|---|---|---|
| **Already fixed?** | `git log --all --oneline -i --grep="169231"` returned no hits. `git log --all -S "contributing_indicator > 0" -- onecgiar-pr-server/src` returned only 9022e24ea (IRS) and 7227e8d4c (TKG), both of which *carry* the clause | Not fixed |
| **Live path?** | Section green check, then `validation_contributor_partner_P25(34799)`, then the `planned_result` branch (`ELSE`, i.e. Yes, confirmed `planned_result = 1`), then the per-tab `MAX(rit.contributing_indicator > 0)`, which is 0 for a stored 0. The type-5 `OR` does not apply because the type is 7 | **On the path, confirmed with PROD data** |
| **Siblings on the same state** | Client completeness (`multiple-wps.component.ts:283`), the field card (`…content.component.html:142`), the bilateral form (`section-toc.component.ts:638`, `!= null`), the lab-report form (`lab-report-form.component.ts:1310`, `== null`/`''`), the bilateral QA mapper (`contributors-and-partners.mapper.ts:218`) | All already accept 0. The DB function is the only odd one out |
| **Downstream consumers** | Progress sums (`aow-bilateral.repository.ts:989-994`, `1128`), which include 0 rows through `IS NOT NULL` but add nothing. Specs: the TKG/IRS migration regression specs, which assert the body by marker | Totals unchanged. Rows with 0 still appear as contributing results (Q-2). The existing migration specs must keep passing |

- Data integrity: the change is one-directional. Some red checks turn green; none turn red. Nothing is written.

### Fix Strategy
The smallest safe fix is one clause in a new migration that redefines the function. Route: `/akili-specify` (Lite) in **Bug Mode**. The regression spec must fail against the current body (the `> 0` clause is present) and pass on the new one. Add a TEST DB check: `validation_contributor_partner_P25(<result with 0>)` goes from 0 to 1.

## Approach Options

| # | Option | Trade-off |
|---|---|---|
| A | Replace `> 0` with `IS NOT NULL` for all phase years **(recommended)** | One clause, as Nicoleta asked ("every result category"). 2025 results with 0 also turn green, which is harmless because the change only loosens the check |
| B | Same change, gated to `phase_year >= 2026` (the TKG-GATE pattern) | Freezes 2025 behaviour (TKG-NFR-2 precedent) but adds a branch to a function that is already branchy |
| C | Leave the DB as is and block 0 in the client | Contradicts the ticket and P2-3089 |

## Recommended Approach

**Option A.** A 0 cannot inflate any figure, so the stricter 2025 gate buys nothing. If you want 2025 frozen as TKG did, switching to B costs one line.

## Risks, Dependencies, And Open Questions

- **Q-1: closed 2026-11-24.** The live body and the data for 31443 (id 34799) are both confirmed; see Problem. Residual risk: the function can also return 0 later, in the partners/institutions block. If 34799 is still red after the fix, look there, not at the ToC clause. The first query (by `results_id`, which returned 0 rows) is kept for the record:
  `SHOW CREATE FUNCTION validation_contributor_partner_P25;` and
  `SELECT rtr.planned_result, rit.contributing_indicator, validation_contributor_partner_P25(31443) FROM results_toc_result rtr JOIN results_toc_result_indicators rtri ON rtri.results_toc_results_id = rtr.result_toc_result_id AND rtri.is_active = 1 LEFT JOIN result_indicators_targets rit ON rit.result_toc_result_indicator_id = rtri.result_toc_result_indicator_id AND rit.is_active = 1 WHERE rtr.results_id = 31443 AND rtr.is_active = 1;`
- **Q-2 (Nicoleta).** Should a result with contribution 0 still appear in the KPI row's "results reported" list and counts, or only be excluded from the sum? This proposal assumes it stays listed.
- Risk: a migration redefining a DB function goes to PROD through `migration:run`. Per memory, DB steps are handed to the user. Per KZ practice, check the change against another type's real rows before applying.

## Success Criteria

- `validation_contributor_partner_P25` returns 1 for a 2026 result whose only ToC tab has an indicator and contribution 0. It still returns 0 when the contribution is NULL.
- Result 31443 shows the Contributors & Partners green check in PROD after the deploy.
- KPI "Achieved" totals before and after the deploy are identical.

## Next Step

```text
/akili-specify bugfix/inc-169231-zero-contribution-green-check   (Bug Mode, Lite)
```
