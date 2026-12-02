# Kaizen Entry — bugfix/contribution-decision-authorization

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/contribution-decision-authorization` |
| Date | 2026-12-02 |
| Branch | qa-development-2026-ss (not apply-capable; apply branch is `staging`) |
| Archive Run | 1 |
| Approval Mode | gated (routine continue gates user-approved mid-run, execution.md Document Control) |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 2 | tasks.md |
| Reviewer FAIL rework attempts | 0 (T-1 PASS; T-2 PASS ×2 lens reviewers) | execution.md |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| PRODUCT_BUGs | n/a (no test-report.md) | — |
| Judgment-day severe findings | n/a (not run on this spec) | — |
| Validation FAIL / WARN | 0 / 2 (both accepted) | validation-report.md §11 |
| Budget tripwire | fired twice: T-1 tests 828 vs ~190 LOC; final +1080 vs revised ~1000 | execution.md — T-1 and T-2 budget notes |
| Implementer process deaths | 2 (host exit), recovered at rung 4 | execution.md — T-2 Issues |
| Gate deferred to CI | 1 (full suite; Node 26 local) | execution.md — Deferral record |
| `REVIEW_WAIVED` / `REVIEW_SKIPPED` | 0 / 0 | — |
| Escaped defects | 0 | — |

## Lessons

- **KZ-bugfix--contribution-decision-authorization-1 — The server's full Jest suite cannot run on the developer machine because nothing pins the Node version, so every server spec defers its suite gate to CI.** (Product, Medium)
  - Root cause: the local Node is v26.13.1, and 21+ server suites fail on load (`SlowBuffer`). CI and the runtime image use Node 20.13.1, but the repo has no `.nvmrc` or `engines` pin, and AGENTS.md's agent-lean commands do not name the required Node. T-2 had to stay `[~]` until a CI run, and validation re-hit the same load error.
  - Evidence: execution.md — CDA-T-2 *Deferral record* (probe: `node -v` → v26.13.1, no nvm/.nvmrc); validation-report.md §5 (local 366/367, load-order spec). Previously noted, not as a lesson, in kaizen/changes--portfolio-rejection-reason-export.md ("Node v26 vs the repo's Node 20"). This is the second occurrence.
  - Standardization: → P1

## Noted, not a lesson

- Recurrence (no new lesson): the T-1 LOC budget priced the tests as a few regression cases, while the tasks required every AC on V1 and V2 (74 cases, 828 LOC against ~190). Same root cause as KZ-bugfix--p2-3939-qa-catalog-level-numbers-1. Recorded as P2.
- A tasks.md falsifier premise was wrong: the DTO `rr` is typed `ShareResultRequest`, so passing it compiles. The Leader corrected it at execute; it cost no attempt.
- Two host process exits killed the Implementer and left falsifier mutations in the tree. The rung-4 recovery worked as designed; this is environmental.
- The 403 manual check needed a second non-admin account. User Management cannot demote an existing admin (`update/roles` ignores `role_platform`). This may matter to future auth specs: plan the second account at specify.

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `AGENTS.md` → *AKILI-SPECS constitutional baseline*, agent-lean commands table (plus a new `onecgiar-pr-server/.nvmrc` containing `20.13.1`) |
| Edit | Add under the commands table: "Server tests need Node 20 (CI and runtime image: 20.13.1, see `onecgiar-pr-server/.nvmrc`). On any other major, the full suite fails on load; run the touched folder only and defer the suite gate to CI with a `node -v` probe." |
| Severity | Medium |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-bugfix--p2-3939-qa-catalog-level-numbers-1` |
| Edit | Add `bugfix/contribution-decision-authorization` as a source spec. Recurrence note: the test LOC was priced at ~190 while the matrix (every AC × V1/V2) needed 828; the tripwire fired at T-1. Raise severity one level. |
| Severity | Medium |
| Status | pending |

### P3

| Field | Value |
|---|---|
| Kind | factual-sweep |
| Target | `AGENTS.md` → `## Skill Map` |
| Edit | The row `nestjs-expert` names a skill that is not installed; this spec loaded `nestjs-feature`, `nestjs-auth`, `nestjs-data` and `nestjs-testing` (execution.md — T-2 Skills). Replace the row with those four, or the umbrella `nestjs` skill, keeping the same Applies To and When to load. |
| Severity | Medium |
| Status | pending |
