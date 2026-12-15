# Kaizen Entry — bugfix/qa-sp-select-entity-programs

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/qa-sp-select-entity-programs` |
| Date | 2026-12-14 |
| Branch | staging (apply-capable) |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 1 | tasks.md |
| Reviewer FAIL rework attempts | 0 | execution.md |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| Checkpoints / continuations | 0 / 0 | execution.md |
| PRODUCT_BUGs | 0 (no test-report.md; Lite spec) | — |
| Judgment-day severe findings | 2 confirmed (C-1 legacy path, C-2 citation drift), fixed in round 1 | judgment.md |
| Validation FAIL / WARN | 0 / 2 (accepted) | validation-report.md |
| Tasks closed under `REVIEW_WAIVED` (by flag) | 0 | execution.md |
| Tasks closed under `REVIEW_SKIPPED` (by task) | 0 | execution.md |
| Escaped defects | 0 known | — |
| Budget tripwire | Fired: +401/−12 LOC against ~210 (tests ≈343 against ≈170, ≈2×). 1 review round against 1–2 | execution.md |

## Lessons

None new. Both signals match lessons that already exist, so they are recorded as `digest-update` items (P1, P2).

## Noted, not a lesson

- The HITL ran with a stand-in user (Santiago's account given the same program roles), not the reporter's account. That was enough for the code path. P-9, the reporter's real rows, stays a post-deploy check (archive-summary F-1).
- The real-select regression test avoided the "harness default satisfies the gate" trap (`bilateral--review-drawer-readonly-rendering` lesson 1): it set `RolesService.readOnly = true` explicitly and observed red on the old code. This confirms that lesson's mitigation works; it is not a recurrence.
- Node missing from the shell PATH again (as in `bugfix--platform-report-pdf-key-leak`). The root cause was found this time: the machine PATH holds `%NVM_HOME%` / `%NVM_SYMLINK%` as REG_EXPAND_SZ variables created after `Path`, so they are never expanded. Fixed on the host with a user-PATH entry. Environment friction, not a methodology defect.
- The `.agents/` persona drift (leader `primary-instructions`, tester `prove-behavior`) was found at execute and fixed on `staging` (`f4495a681`).

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-REH-1` (LOC budgets under-count) |
| Edit | Add source spec `bugfix/qa-sp-select-entity-programs`. Tests were ≈343 LOC against ≈170 planned (≈2×), for 11 scenario/recompute cases, a real-module describe run in two modes, and the fixtures six falsifiers need to stay non-inert (mixed role ids, string/number ids, duplicate rows). Production was ≈68 against ≈40. Same shape as PRK, ADN and ADS: size test LOC from scenarios × falsifier fixtures. |
| Severity | Medium |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-EVL-1` (trace the live dispatch chain at a branch point) |
| Edit | Add source spec `bugfix/qa-sp-select-entity-programs`. The first design justified a role filter by the `new` route's 403 and did not trace the `qaSpEmbed = 'legacy'` branch (the PROD default), where the token route has no role check. Judgment-day caught it (C-1, both judges). Extend the example list with "environment embed/feature flags". Recurrence; caught before execute this time. |
| Severity | Medium |
| Status | pending |

### P3

| Field | Value |
|---|---|
| Kind | factual-sweep |
| Target | root `CLAUDE.md` / `AGENTS.md` |
| Edit | No root-guide claim was falsified by this spec: client-only, no module, command or stack change. |
| Severity | — |
| Status | n/a |
