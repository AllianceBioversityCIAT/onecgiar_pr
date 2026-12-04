# Requirements — Zero contribution passes the Contributors & Partners green check

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/inc-169231-zero-contribution-green-check` |
| Prefix | `ZCG` |
| Type | Bug (Bug Mode) |
| Deliverable | software |
| Depth | Lite |
| Approval Mode | gated |
| Source | `proposal.md` (approved by the user 2026-11-24), INC-169231, Teams message from Nicoleta Trifa 2026-11-24 |
| Date | 2026-11-24 |

## 1. Summary

A 2026 result whose ToC tab has a KPI indicator and a *Contribution to indicator target* of **0** must pass the Contributors & Partners green check, whatever its result type. Today only CapDev (type 5) passes, through a clause someone hand-applied in PROD. Every other type fails. Example: result code 31443 (`id` 34799, type 7).

## 2. Context (current behavior)

| Claim | Evidence |
|---|---|
| The form accepts and saves 0, and shows it as filled | `multiple-wps-content.component.html:142-145`, `multiple-wps.component.ts:283-285`, `results-toc-results.repository.ts:2737-2749` |
| The live PROD function accepts 0 only for type 5 | PROD `SHOW CREATE FUNCTION`, pasted by the user 2026-11-24. It differs from the TKG migration body only in this clause (`diff -w`, see design P-1) |
| 31443 is red because of that clause | PROD read-only query 2026-11-24: `id 34799`, 2026, type 7, `planned_result = 1`, contribution `0`, function `0` |
| Progress totals add a 0 as nothing | `aow-bilateral.repository.ts:989-994` (SUM) |

## 3. Scope

- In: the per-tab contribution clause of `validation_contributor_partner_P25`, delivered as a new migration plus its regression spec.
- Out: client changes. Hiding 0-contribution results from the "results reported" lists (Q-2, Nicoleta). The bilateral push default. Every other branch of the function.

## 4. Functional Requirements

### ZCG-R-1: Zero is an answer

The green check SHALL treat a ToC tab with an indicator as answered when its contribution has a value, **0 included**, for every result type.

#### Scenario: the INC-169231 case
- GIVEN a 2026 result of type 7 with `planned_result = 1`, a ToC result, a valid narrative, one active indicator and `contributing_indicator = 0`
- WHEN `validation_contributor_partner_P25` evaluates it
- THEN the ToC block passes (it no longer returns FALSE there)
- AND IT MUST behave the same way for every result type, type 5 included
- BUT it must NOT accept a tab whose contribution is NULL (no target row, or a NULL value)

### ZCG-R-2: Nothing else in the function changes

The new body SHALL equal the live PROD body except for the contribution clause.

#### Scenario: body parity and rollback
- GIVEN the new migration
- WHEN its `up()` and `down()` run
- THEN `up()` differs from the TKG body only in the contribution clause
- AND `down()` recreates the PROD body (the TKG body plus the type-5 clause)
- BUT it must NOT change the narrative, `toc_result_id`, indicator-count, `planned_result`/phase gates, type-9 bypass or partner logic

### ZCG-R-3: No result loses its green check unexpectedly

Applying the migration SHALL only turn checks from red to green. Any green-to-red transition is either explained or blocks the rollout.

#### Scenario: before/after on real data
- GIVEN a snapshot of `validation_contributor_partner_P25(id)` for every active 2026 result on TEST, taken before the migration
- WHEN the migration runs and the snapshot is taken again
- THEN every changed row went from 0 to 1
- AND IT MUST list any 1→0 row (the expected candidates are type-5 tabs that relied on the unparenthesised `OR`), with its cause, before PROD

## 5. Non-Functional Requirements

| ID | Requirement |
|---|---|
| ZCG-NFR-1 | Rollback (`down`) restores exactly what is live in PROD today |
| ZCG-NFR-2 | The existing TKG regression spec keeps guarding the TKG migration (it must not start reading the new file) |

## 6. Defect classes → gates

| Defect class | Gate |
|---|---|
| Wrong clause text / body drift | Jest regression spec on the migration text (ZCG-T-1) |
| MySQL rejects the body, or real rows evaluate differently than expected | No automated check. Substitute: TEST before/after snapshot run by the user (ZCG-T-2) |
| Green → red regressions | ZCG-T-2 snapshot diff |
| Compile error in the migration or the spec | `npx tsc --noEmit -p tsconfig.json` (server) in ZCG-T-1 |

## 7. Open Questions

| ID | Question | Owner | Blocks? |
|---|---|---|---|
| Q-2 | Should a 0-contribution result still be listed in the KPI "results reported" counts? | Nicoleta | No |

## 8. Requirement ID Index

ZCG-R-1 → T-1, T-2 · ZCG-R-2 → T-1 · ZCG-R-3 → T-2 · ZCG-NFR-1 → T-1 · ZCG-NFR-2 → T-1
