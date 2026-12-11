# Kaizen Entry — changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail` |
| Date | 2026-12-11 |
| Branch | feature/itsm-2153-contribution-requests-export (spec branch) |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 3 | tasks.md |
| Reviewer FAIL rework attempts | 2 (T-2: the S-4.1 hyperlink cell; T-3: the falsifier 3 gate) | execution.md |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| PRODUCT_BUGs | 0 (no test-report.md) | — |
| Judgment-day severe findings | 1 (JR-1, caused by the Leader's fix; repaired) | judgment.md |
| Validation FAIL / WARN | 0 / 5 | validation-report.md |
| Tasks closed under `REVIEW_WAIVED` / `REVIEW_SKIPPED` | 0 / 0 | execution.md |
| Escaped defects | 0 | validation-report.md |
| Budget tripwire | fired twice: ~1,100 raised to ~1,500, then ~1,714 accepted | execution.md, tasks.md Scope |

## Lessons

### KZ-WCP-1 — A guard's falsifier must be red under the mutation that removes the guard

- **Root cause:**
  - T-3 falsifier 3 ("no stale rows on phase change") used deferred responses, as the spec required. Its assertions were still satisfied by the panel closing alone.
  - Removing the `'cancel'` emit, the version guard, or the idle reset each left it green.
  - The task text named the defect to catch, not the mutation that must turn the test red. So the Implementer wrote a test that observes the outcome, not the guard.
- **Evidence:** `execution.md` WCP-T-3 Attempt 1 (Reviewer FAIL, mutation traces) and Attempt 2 (M1–M3 reds).
- **Recurrence:** the same family as child 1's DD-7 test that passes with eager or lazy injection (`KZ-CRX` entry, "Noted"), and `bugfix/kp-repo-title-word-limit`'s DOM-absence test that passed before the fix.
- **Target:** Product, in the task template.

### KZ-WCP-2 — Spec edits with `|` or `\` must not go through sed in this shell

- **Root cause:**
  - The Bash tool strips backslashes, and GNU sed BRE reads `\|` as alternation.
  - A Leader `sed` meant to escape table pipes rewrote unrelated lines of `design.md`, and a later awk reorder dropped ledger row P-10.
  - The damage surfaced only as a severe Judgment Day finding (JR-1).
- **Evidence:** `judgment.md` JR-1; the session record 2026-12-10 (the fix used a node script built with `String.fromCharCode(92)`).
- **Target:** Product (environment); the edit goes in the local guide or the Leader persona.

## Noted, not a lesson

- The T-2 FAIL (hyperlink on a separate column, not the code cell) is a requirement-reading slip that the Reviewer caught on the first pass. The gate worked.
- The P-10 premise ("~1,000 projects, ≤ 2 s") was UNVERIFIED in the spec and was settled at the HITL: 991 projects in 417 ms. The premise process worked.

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `docs/specs/general-setup/task.md` (Verification → Falsifier guidance) |
| Edit | "For a guard (cache reset, stale-response guard, early return), the falsifier names the mutation that removes the guard and must be observed red under it. A test whose assertions another mechanism already satisfies (e.g. the panel closing) is not a falsifier for the guard." |
| Severity | Medium |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `.agents/leader.md` (append) or `CLAUDE.local.md` |
| Edit | "Leader edits to spec documents that contain `\|`, `\` or regex characters use the Edit tool or a node script, never sed. In this shell the Bash tool strips backslashes and GNU sed BRE treats `\|` as alternation." |
| Severity | Low |
| Status | pending |

### P3

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-REH-1` (LOC budgets under-count tests) |
| Edit | Add source spec `changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail`. Planned ~850 LOC, actual ~1,714. The two rework rounds added test LOC, mainly the mutation-proof deferred tests. Budget test LOC per falsifier, plus one deferred-response harness. |
| Severity | Medium |
| Status | pending |
