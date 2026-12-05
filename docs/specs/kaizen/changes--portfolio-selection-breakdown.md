# Kaizen Entry — changes/portfolio-selection-breakdown

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/portfolio-selection-breakdown` |
| Date | 2026-12-04 |
| Branch | qa-development-2026-ss (spec branch; apply-capable branch is `staging`) |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 7 | tasks.md |
| Reviewer FAIL rework attempts | 0 | execution.md |
| HALTs / FATAL_FAILs | 0 | execution.md §3 |
| Pivots | 0 | execution.md §3 |
| PRODUCT_BUGs | 0 | test-report.md §2 |
| Judgment-day severe findings | OD-1 + 4 scenario amendments (round 1) | judgment.md, requirements Document Control |
| Validation FAIL / WARN | 0 / 4 | validation-report.md §11 |
| Tasks closed under `REVIEW_WAIVED` / `REVIEW_SKIPPED` | 0 / 0 | execution.md |
| Escaped defects | 0 | validation-report.md |
| Budget | ~2,000 / ~1,250 LOC (+60%), 7/9 rounds; T-5 implementer 85 calls (over its 60-call bound) | execution.md T-3, T-5, T-7 |

## Lessons

No new lessons. The LOC overrun came mainly from rewriting existing specs in T-3 (+459/−228 against ≈310) and from copy and specs in T-7. That is the root cause already recorded as `KZ-bugfix--p2-3939-qa-catalog-level-numbers-1` (test LOC under-priced in the budget). It is recorded as a recurrence (P1).

## Noted, not a lesson

- Whole-client Jest was killed repeatedly for low host memory (execution.md §3; also in `notifications--inbox-paginated-load`, `changes--bilateral-partners-mds`). This is already covered by the throttling rules, and CI is the backstop.
- The tasks.md §6 rollout checkboxes (PRs, CI, HITL, ticket reply) stayed unticked although the code reached master. The HITL browser check was never recorded (validation W-1).

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-bugfix--p2-3939-qa-catalog-level-numbers-1` |
| Edit | Add source `changes/portfolio-selection-breakdown` (execution.md T-3 "+459/−228 against an L estimate of ≈310; spec rewrites dominate", budget final ~2,000 / ~1,250). Rewriting existing specs for a component that becomes controlled was not priced in design §12A. Recurrence noted; severity stays Medium. |
| Severity | Medium |
| Status | pending |
