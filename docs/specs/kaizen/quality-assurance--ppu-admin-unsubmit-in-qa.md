# Kaizen Entry — quality-assurance/ppu-admin-unsubmit-in-qa

## Document Control

| Field | Value |
|---|---|
| Spec Path | `quality-assurance/ppu-admin-unsubmit-in-qa` |
| Date | 2026-11-30 |
| Branch | `feat/ppu-admin-unsubmit-in-qa` (Branch Context: **spec**; the apply-capable branch is `staging`) |
| Archive Run | 1 |
| Approval Mode | gated (the user asked to run to the end without per-task pauses; HALT, tripwires and tensions still stopped) |
| Archive | `docs/specs/archive/2026-11-30-quality-assurance--ppu-admin-unsubmit-in-qa/` |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 7 (6 PASS, PAU-T-7 partial `[~]`) | tasks.md |
| Reviewer FAIL rework attempts | 0 explicit; 1 implicit FAIL (PAU-T-3 attempt 1, found by the Leader evidence re-run; attempt 2 PASS) | execution.md — PAU-T-3 |
| HALTs / FATAL_FAILs | 0 / 0 | execution.md |
| Pivots | 0 | execution.md |
| Spec tensions | 1 (closed-phase admin rule vs a tasks.md test bullet; spec corrected, DD-8) | execution.md — PAU-T-4, Budget tripwire |
| PRODUCT_BUGs | 0 | test-report.md |
| Judgment-day severe findings | 3 (J-1, J-2, J-3; fixed in round 1 and re-judged) | judgment.md |
| Validation FAIL / WARN | 0 / 11 (5 document warnings fixed, 6 accepted follow-ups) | validation-report.md |
| Tasks closed under `REVIEW_WAIVED` (by flag) | 0 | execution.md |
| Tasks closed under `REVIEW_SKIPPED` (by task) | 0 | execution.md |
| Escaped defects (§3) | 0 | test-report.md / validation-report.md |
| Budget | 2 tripwires, both accepted: LOC ~480 vs +698 (re-baselined ~1,200), then +1,289 (re-baselined ~1,400); `/akili-test` added ~350 test LOC, final about +1,639 | execution.md — Budget tripwire (x2) |
| Runtime events | wrapper spawn failure x2 (`akili-implementer` not found; fallback sub-prompt), host memory kill x1 (rerun with `--maxWorkers=2`) | execution.md — PAU-T-4, PAU-T-1, PAU-T-2 |

## Lessons

- **KZ-quality-assurance--ppu-admin-unsubmit-in-qa-1 — Two tasks ran in parallel in one server package, and an Implementer's verification set did not contain the consumer spec that its change broke; only the Leader's re-run saw the red.** (Product, Medium)
  - Root cause: PAU-T-3 changed the General Information admin check. `qa-release.unlocks-editing.spec.ts` builds a service double without `_dataSource`, so the new helper threw and the catch returned `status: undefined`. PAU-T-3's Implementer ran its own specs and the 13 `overrideGuard` consumers, but not this one. PAU-T-2 saw the same red but could not own it. The dispatch brief gave each task its own command, with no combined command over both tasks plus the consumers of the changed symbols. The Leader re-run found the MISMATCH, which consumed an attempt (about 186k tokens of rework).
  - Evidence: execution.md — PAU-T-3 attempt 1 (`Tests: 1 failed, 244 passed, 245 total`, `Expected: 409 / Received: undefined`); PAU-T-2 attempt 1, "Consumer ... red at :126".
  - Standardization: → P1. The same family of root cause is already recorded for another spec (see P2).

## Noted, not a lesson

- Closed-phase tension: tasks.md PAU-T-4 asserted "admin on a closed phase stays read-only", contradicting the existing `readOnly = !isAdmin` rule that an existing test pins. The Implementer found it, not the specify review. First occurrence of a test bullet written without checking the existing rule; watch for a second.
- PAU-T-5 wrote code before the red run (Implementer deviation, recorded; the falsifier ran post-hoc and the Reviewer traced it). Not repeated elsewhere in this spec.
- Wrapper spawn failure x2: the `akili-*` agents were not registered because the session started in the parent folder. Environment, not method; the fallback sub-prompt rung worked.
- The admin lookup in `submissions.service.ts` is not wrapped fail-closed like the guard and the service (validation advisory). The PAU-T-2 Implementer call count (112, over the 60 bound) was inflated by jest running slowly in parallel.
- Test-phase overrun: `/akili-test` added ~350 LOC after the tripwire was re-baselined; folded into the KZ-REH-1 recurrence (P3).

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `.agents/leader.md` (append-only, `/akili-execute` dispatch rules) |
| Edit | When tasks run in parallel in one package, brief each Implementer with one combined verification command: every parallel task's own specs plus the consumer specs of every symbol any of them changes. A task's own-pattern run is not the evidence; the Leader re-run uses the same combined command. |
| Severity | Medium |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-bilateral--replicated-innovations-2026-pa--project-and-pa-assignment-1` |
| Edit | Add source spec `quality-assurance/ppu-admin-unsubmit-in-qa` and note the recurrence: a consumer spec outside the Implementer's verification set turned red, found only by the Leader re-run (PAU-T-3 attempt 1, one implicit FAIL). New twist: parallel tasks in one package. Raise severity Low → Medium. |
| Severity | Medium |
| Status | pending |

### P3

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-REH-1` (LOC budgets under-count) |
| Edit | Add source spec `quality-assurance/ppu-admin-unsubmit-in-qa`. Budget ~480 LOC vs +1,289 at execute and about +1,639 after `/akili-test`; two tripwires fired and were re-baselined (~1,200, ~1,400). Tests dominate (both unsubmit paths, guard targets, the deferred role-refresh race, the fail-closed rework). Same shape as earlier recurrences: size test LOC from scenario count x harness setup. Keep severity as recorded. |
| Severity | Medium |
| Status | pending |

### P4

| Field | Value |
|---|---|
| Kind | guide-sync |
| Target | `onecgiar-pr-server/src/CLAUDE.md` (shared constants / QA lock note) and `docs/trd/trd.md` (QA review lock) |
| Edit | Add 1-2 lines: `isActiveGlobalAdmin(executor, userId)` in `shared/constants/qa-review-lock.constant.ts` is the only "global admin" definition for the QA lock (active user, lowest active null-scope role = 1). The guard, the General Information save and `_unsubmitResultRow` use it; a global admin bypasses the QA lock while `in_qa` is never written. Do not reuse `isUserAdmin` for it. (Validation W-10.) |
| Severity | Low |
| Status | pending |

### P5

| Field | Value |
|---|---|
| Kind | guide-sync |
| Target | `onecgiar_qa` repository, `docs/qa-context.md:16` (outside this repo; apply there) |
| Edit | Change "the program corrects" to say that, while a result is In QA, the PPU corrects it in Reporting (a global admin unsubmits, edits and re-submits; `in_qa` stays 1). Recommend the round-2 sync runs after step 2 closes so every re-submitted result is in the step-3 snapshot. (Validation W-8.) |
| Severity | Low |
| Status | pending |

### P6

| Field | Value |
|---|---|
| Kind | guide-sync |
| Target | `.agents/` personas (via `akili doctor --agents --fix`, run on `staging`) |
| Edit | Run `akili doctor --agents --fix`: the leader persona `primary-instructions` is OUTDATED (matched 2.36.0); implementer and reviewer are CURRENT. Not fixed on the spec branch (shared-file discipline). |
| Severity | Low |
| Status | pending |

### P7

| Field | Value |
|---|---|
| Kind | factual-sweep |
| Target | root `CLAUDE.md` / `AGENTS.md` |
| Edit | Sweep result: no claim in the root guides, the server or client guides, or `docs/trd/trd.md` names the QA lock, `in_qa`, unsubmit or `isUserAdmin`, so this spec invalidates none. No edit proposed. Recommend `codegraph sync` / re-index on `staging` after the merge (`.codegraph/` is not in the worktree). |
| Severity | Low |
| Status | pending |
