# Kaizen Entry — bugfix/platform-report-pdf-key-leak

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/platform-report-pdf-key-leak` |
| Date | 2026-12-11 |
| Branch | bugfix/platform-report-pdf-key-leak |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 3 (T-3 closed by user decision with deferred items) | tasks.md |
| Reviewer FAIL rework attempts | 1 (PLAT-T-1 attempt 1) | execution.md |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| PRODUCT_BUGs | 0 (no test-report.md) | — |
| Judgment-day severe findings | round 1 fixes C-1..C-8 applied before execution | judgment.md |
| Validation FAIL / WARN | not run (accepted by the user) | — |
| Tasks closed under `REVIEW_WAIVED` (by flag) | 0 | execution.md |
| Tasks closed under `REVIEW_SKIPPED` (by task) | 0 | execution.md |
| Escaped defects | 0 known; 1 rollout deviation (shipped to PROD before the TEST gate) | execution.md |
| Budget tripwire | fired twice: ~652 LOC against ~260 (tests 451 against ≈180, ≈2.5×); review verdicts 4 against 2 | execution.md |

## Lessons

### KZ-PRK-1 — A staging merge rides any open release PR

- **Root cause:** the rollout plan "merge to `staging` → TEST check → release PR" assumes no `staging → master` PR is open. Release PR #821 was open when the fix merged into `staging` (15:08Z), so its 15:29Z merge took the fix to PROD before the PLAT-T-3 TEST gate and without naming it in the PR title.
- **Evidence:** `execution.md` → "Rollout deviation (2026-12-11)"; `tasks.md` §6 Rollout.
- **Target:** Product.

## Noted, not a lesson

- PLAT-T-1 attempt 1 failed because two assertions checked a stringified (`JSON.stringify`) copy of logger arguments, which hides raw CR/LF, and because P3 only ruled out an exact copy of the remote text. Feeds recurrence for "assert on raw values, not on serialized copies".
- The PROD check found every IPSR PDF failing on a missing DB function (`prdb.reportIPSRPathwaysByCode`), a separate bug. The premise ledger verified the IPSR dispatch path in code but never checked a live IPSR baseline. Feeds recurrence for "verify a live baseline per route the spec claims to fix".
- Node is not on the shell PATH again (`akili doctor`, `npx`). Environment friction only.

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `docs/specs/general-setup/task.md` (Rollout section) |
| Edit | Add: "Before merging into `staging` a change whose tasks still hold a TEST/HITL gate, run `gh pr list --base master --head staging --state open`. If a release PR is open, hold the merge until it lands, or tell its reviewer the change rides along." (KZ-PRK-1) |
| Severity | Medium |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-REH-1` (LOC budgets under-count) |
| Edit | Add source spec `bugfix/platform-report-pdf-key-leak`. Tests were 451 LOC against ≈180 planned (≈2.5×) for 13 cases, because the security gate needed a deep-scan helper, a raw CR/LF walker and three self-tests proving the helpers can fail. Production was ≈201 changed lines against ≈80. Another recurrence; raise severity if apply confirms the count. |
| Severity | Medium |
| Status | pending |

### P3

| Field | Value |
|---|---|
| Kind | factual-sweep |
| Target | `AGENTS.md` (Skill Map) |
| Edit | Same as `bugfix--kp-repo-title-word-limit` P2: replace the uninstalled `nestjs-expert` row with `nestjs-feature` / `nestjs-testing` and the official set. Recurrence: this run had to substitute it twice. |
| Severity | Low |
| Status | pending |
