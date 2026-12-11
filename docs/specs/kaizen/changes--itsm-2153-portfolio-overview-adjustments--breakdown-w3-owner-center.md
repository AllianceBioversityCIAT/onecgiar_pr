# Kaizen Entry — changes/itsm-2153-portfolio-overview-adjustments/breakdown-w3-owner-center

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/itsm-2153-portfolio-overview-adjustments/breakdown-w3-owner-center` |
| Date | 2026-12-11 |
| Branch | feature/itsm-2153-contribution-requests-export (spec branch) |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 2 | tasks.md |
| Reviewer FAIL rework attempts | 1 (T-2: `CLAUDE.md` supersede list) | execution.md |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| PRODUCT_BUGs | 0 (no test-report.md) | — |
| Judgment-day severe findings | 0 (12 info rows folded in as amendments A-1..A-11) | judgment.md |
| Validation FAIL / WARN | 0 / 3 | validation-report.md |
| Tasks closed under `REVIEW_WAIVED` / `REVIEW_SKIPPED` | 0 / 0 | execution.md |
| Escaped defects | 0 | validation-report.md |
| Budget tripwire | fired: ~633 LOC against ~550, mostly rewritten pinned specs | execution.md running totals |

## Lessons

### KZ-BOC-1 — A spec that changes approved behaviour must list what it supersedes and which specs pin it

- **Root cause:**
  - The first design draft changed the Selection breakdown's Center rule but named no superseded scenarios and no consumer specs.
  - Both blind judges independently found the server `toEqual` fixture and the integration, component and aggregate specs that pinned the old PSB scenarios (J-1/B-2, J-2/B-1). Without them the "any other red stops the task" rule would have stalled both tasks.
  - The T-2 FAIL repeated the gap in the docs: `CLAUDE.md` listed the wrong superseded scenarios.
- **Evidence:** `judgment.md` F-1, F-2; `design.md` §7 A-1, A-2; `requirements.md` §9; `execution.md` BOC-T-2 Attempt 1.
- **Target:** Product (requirements template).

## Noted, not a lesson

- The test-LOC overrun is again a recurrence of `KZ-REH-1`; rewriting pinned specs counts as test LOC. See P2.
- The owner-Center label on the Selection breakdown and the projects block now come from the same resolver. The other Centers chart still says "lead Center" by design (out of scope).

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `docs/specs/general-setup/requirements.md` (after the Requirement ID Index) |
| Edit | "## Supersedes — when this spec changes behaviour an archived spec approved, list the superseded scenario IDs and the test files that pin them (found by grepping the old copy, test ids and assertions). Name those specs as Consumers in the task that rewrites them." |
| Severity | Medium |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-REH-1` (LOC budgets under-count tests) |
| Edit | Add source spec `changes/itsm-2153-portfolio-overview-adjustments/breakdown-w3-owner-center`. Planned ~350 LOC, actual ~633. Rewriting 3 pinned spec files cost about +270/−150 on its own. When a spec supersedes pinned scenarios, budget the rewrite of each pinned spec. |
| Severity | Medium |
| Status | pending |
