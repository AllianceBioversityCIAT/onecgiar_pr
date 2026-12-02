# Kaizen Entry — changes/toc-sp-removal-confirm

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/toc-sp-removal-confirm` |
| Date | 2026-11-30 |
| Branch | qa-development-2026-ss |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 7 (6 planned + TRC-T-7 from the Pivot) | tasks.md |
| Reviewer FAIL rework attempts | 1 (TRC-T-6 evidence review attempt 1, 2 issues; T-1..T-5 and T-7 PASS on attempt 1) | execution.md — TRC-T-6 Evidence review, attempt 1 |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 1 (TRC-T-6: design P-10 false; added TRC-T-7) | execution.md — ## Pivot Record: TRC-T-6 |
| PRODUCT_BUGs | n/a (no test-report.md); one live defect found by the browser check | execution.md — TRC-T-6 steps 13/14 |
| Judgment-day severe findings | 3 confirmed severe (JD-1, N-1, R-1/R2-1); ended ESCALATED | judgment.md |
| Validation FAIL / WARN | n/a (no validation-report.md; accepted by user 2026-11-30) | — |
| Budget tripwire | fired twice (test LOC after wave 1; production LOC after T-2); limits raised then dropped; review rounds 9 vs 6 | execution.md — Running totals |
| Tasks closed under `REVIEW_WAIVED` / `REVIEW_SKIPPED` | 0 / 0 (a skip claim for T-6 was not earned) | execution.md — TRC-T-6 Closing record |
| Escaped defects (§3) | 0 | — |

## Lessons

- **KZ-changes--toc-sp-removal-confirm-1 — A premise about Angular runtime behavior (NgModel plus `cdkVirtualFor` view recycling) survived two Judgment Day rounds because judges only read code, and was falsified only in the browser at the last task.** (Product, High)
  - Root cause: Premise Ledger rows P-3 and P-10 asserted framework runtime behavior. Each fix was re-reviewed by reading `node_modules` and component code, so a plausible but wrong mechanism (clone rebuild, then a native `checked` write alone) kept passing review. No row required an executable probe, so the defect reached HITL and forced a Pivot plus an extra task.
  - Evidence: judgment.md — Scoped re-judgment 2 (R-1/R2-1 severe, ESCALATED); execution.md — ## Pivot Record: TRC-T-6 and TRC-T-6 steps 13/14.
  - Standardization: → P1

- **KZ-changes--toc-sp-removal-confirm-2 — A manual-check closing line ("every step passes") was written before mapping each work-order clause to an observed step, drawing a Reviewer FAIL.** (Product, Medium)
  - Root cause: TRC-T-6 attempt 1 closed on the steps the Leader had run, not on the task's clause list. The SP chip "Yes" path and the SP save + reload were never observed, yet the summary claimed all steps passed.
  - Evidence: execution.md — TRC-T-6 Evidence review, attempt 1: Reviewer FAIL (issues 1-2); the clause-to-step table was added only in Attempt 2.
  - Standardization: → P2

## Noted, not a lesson

- Recurrence (no new lesson): the TRC-T-4 zoneless test asserted `option.selected`, not DOM `input.checked`, although design §8 forbade it, and the Reviewer PASSed it (execution.md — TRC-T-6 "Why the gates missed it"). Same root cause as KZ-bugfix--stale-bundle-refresh-prompt-1 (state assertion instead of DOM) and the class in bugfix--bilateral-external-partners-not-saving and bugfix--reporting-table-actions-clipped. Recorded as P3.
- Budget: test code ran well over estimate (411 LOC against about 270 after 2 of 6 tasks). The tripwire fired correctly and the user accepted it. Same test-code under-estimate as bilateral--ai-draft-spotlight (about 3x).
- The Windows `npx` defect in `run-ct-batched.js` made the full CT gate unrunnable. It was probed and ruled out as a product failure (execution.md — Full `npm run test:ct`).

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `docs/specs/general-setup/design.md` |
| Edit | In the Premise Ledger guidance add: "A premise about framework runtime behavior (change detection, form-control sync, virtual-scroll recycling) must cite an executable probe (a failing test or a measured DOM value), not only a source read; mark it `unverified` until one exists." |
| Severity | High |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `docs/specs/general-setup/task.md` |
| Edit | For manual/HITL tasks add: "Before the run, list each clause of the task description as a row (clause, step, observed result). The closing line may say 'all pass' only when no row is empty. Unrun clauses go under Not Done with their residual risk." |
| Severity | Medium |
| Status | pending |

### P3

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-bugfix--stale-bundle-refresh-prompt-1` |
| Edit | Add `changes/toc-sp-removal-confirm` as a source spec. Recurrence note: a zoneless test asserted the option flag instead of DOM `input.checked` and a Reviewer passed it. Severity stays High. |
| Severity | High |
| Status | pending |

### P4

| Field | Value |
|---|---|
| Kind | upstream |
| Target | `methodology` |
| Edit | Judgment Day: when a re-judgment round re-reviews a fix for a framework-runtime premise, require the judge to name the executable probe that would falsify it. Two read-only rounds on such a premise should escalate to "probe first", not straight to the user. |
| Severity | Medium |
| Status | pending |

### P5

| Field | Value |
|---|---|
| Kind | factual-sweep |
| Target | root `CLAUDE.md` / `AGENTS.md` |
| Edit | None needed. Both files were swept and make no claim about the ToC SP/Center removal guard or P2-3249. Recorded for completeness. |
| Severity | Low |
| Status | pending |

### P6

| Field | Value |
|---|---|
| Kind | guide-sync |
| Target | `.agents/leader.md` (and wrappers) |
| Edit | Run `akili doctor --agents --fix` on `staging`: `leader.md` `primary-instructions` reported OUTDATED (execution.md — Pre-flight). |
| Severity | Low |
| Status | pending |
