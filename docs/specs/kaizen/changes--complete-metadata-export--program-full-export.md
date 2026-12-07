# Kaizen Entry — changes/complete-metadata-export/program-full-export

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/complete-metadata-export/program-full-export` |
| Date | 2026-12-03 |
| Branch | qa-development-2026-ss (spec branch; apply-capable branch is `staging`) |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 4. PFE-T-4 was added at validate with user approval | tasks.md, execution.md |
| Reviewer FAIL rework attempts | 2: PFE-T-3 ×1 (setup-only reds) and PFE-T-4 ×1 (RMQ poison message) | execution.md — PFE-T-3 / PFE-T-4 attempt 1 |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| Validation FAIL / WARN | First pass 1 / 5 (F-1: the other P25 version leaked into the Excel). Re-validation 0 / 5, all accepted | validation-report.md §11 |
| Budget tripwire | Fired after T-1/T-2: ~523 against ~330, and the user accepted. Final total ~1,190 LOC (code ~360, tests and fixtures ~830). Review rounds 8 against 5 | execution.md — Budget tripwire, Summary |
| Tasks closed under `REVIEW_WAIVED` | 0 | execution.md |
| Tasks closed under `REVIEW_SKIPPED` | 0 | execution.md |
| Escaped defects (§3) | 0 by definition, because no task carried `REVIEW_SKIPPED`. Note: F-1 escaped every task Reviewer and was caught at validate | validation-report.md |
| Environment | The full client Jest hung twice while running in parallel with the full server Jest; run alone it took about 5 minutes | execution.md — PFE-T-2 |

## Lessons

- **KZ-changes--complete-metadata-export--program-full-export-1 — For a new UI control, every test fails at the same lookup helper before the change, so a "red before the change" field cannot prove that each case catches its own defect.** (Product + Methodology, Medium)
  - **Root cause:** PFE-T-3's Red run field said "cases 2–7 must be observed red on their assertion before the change". The menu did not exist yet, so all 15 new tests went red only at `byTestId`'s `expect(el).not.toBeNull()`, which is a setup red. The task named only three falsifiers (A–C), so cases 3 (loading), 5 (toasts), 6 (the all-P25 half) and 7 (`aria-expanded`, Escape focus) had no behavioural red until a Reviewer FAIL forced six extra mutation runs.
  - **Evidence:**
    - tasks.md, PFE-T-3 *Red run* and *Falsifier*.
    - execution.md, PFE-T-3 attempt 1 (Reviewer FAIL, issue 1) and attempt 2 (mutations (a)–(f)).
  - **Standardization:** → P1 (local), P2 (upstream).

## Noted, not a lesson

- **F-1 is a recurrence, recorded as P3, not a new lesson.**
  - The premises traced the requested ids to the basic rows but not to the final sink: `getP25ExcelRowsByResultCodes` reads the view by `result_code`.
  - The sibling `lead-center` design had already deferred exactly this as G-2, and this spec's S-2.1 BUT clause made it a requirement.
  - Same root cause as `KZ-changes--portfolio-overview-revamp--filtered-detail-export-1` ("trace a premise to the final sink"). Related to the pending `bilateral--resubmit-followups` item "for every deferred gap, state whether another requirement makes it more frequent".
- **Test LOC estimate, again (third recurrence), recorded as P4.**
  - Tests and fixtures came to about 830 lines against about 105 estimated.
  - The `lead-center` entry already queued a P4 on the same lesson; the two merge at apply.
- **PFE-T-4 attempt 1 was a brief-contract slip, not a missing rule.**
  - Its brief listed `onecgiar-pr-server/src/CLAUDE.md`, but not the nearer `onecgiar-pr-server/src/api/results/CLAUDE.md`, whose §6 (RMQ error buckets) the Reviewer then cited.
  - Clause (b) of the execute brief contract ("walk the target's folder up to the root") already requires that guide. Below the lesson bar, but it feeds the recurrence check.
- **Parallel full Jest runs (second occurrence after `lead-center`).**
  - A server suite and a client suite running together hung the client run.
  - Run full suites one at a time. Near the lesson bar now.

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `docs/specs/general-setup/task.md` |
| Edit | In the *Red run* field guidance, add: "When the task creates a new UI control, every test fails at the element lookup before the change. That setup red is not evidence, so name one falsifier (a mutation of the shipped code) per case whose behavioural assertion the Red run must prove." |
| Severity | Medium |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | upstream |
| Target | methodology |
| Edit | `/akili-specify` task template and the reviewer persona's *Red run* rule: for a task that introduces a new UI control or component, a "red before the change" is a setup red, because the control is absent, and it proves nothing per case. Require a per-case falsifier (a mutation of the shipped code) for every case the Red run names. Source: KZ-changes--complete-metadata-export--program-full-export-1. |
| Severity | Medium |
| Status | pending |

### P3

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | KZ-changes--portfolio-overview-revamp--filtered-detail-export-1 |
| Edit | Add `changes/complete-metadata-export/program-full-export` as a source. Recurrence: the S-2.1 promise ("the Excel has exactly those results") was traced from the client ids to the basic rows, but not to the final sink. `getP25ExcelRowsByResultCodes` reads the view by `result_code`, so 138 dual-version codes leaked the other phase. The sibling spec had already deferred this as G-2. It was caught only at validate (F-1), and it cost an extra task plus a Reviewer FAIL. Keep the severity at High. |
| Severity | High |
| Status | pending |

### P4

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | KZ-results--program-full-names-labels-2 |
| Edit | Add `changes/complete-metadata-export/program-full-export` as a source (third recurrence, after `lead-center`). Tests and fixtures came to about 830 lines against about 105 estimated. The drivers were 9 invalid-input cases and the enqueue paths (T-1), a 154-line golden fixture (T-2), 15 DOM tests plus mutation coverage (T-3), and the F-1 cases (T-4). Code (~360) ran about 1.5× its estimate. Raise the severity to Medium, because the tripwire fired and stopped the run. |
| Severity | Medium |
| Status | pending |

### P5

| Field | Value |
|---|---|
| Kind | guide-sync |
| Target | `docs/specs/archive/2026-12-03-changes--complete-metadata-export--lead-center/design.md` (REL-DD-2, and §5 "a view row whose `results_id` is not in the map gets `''`") |
| Edit | Append to REL-DD-2: "Superseded in part by `program-full-export` PFE-T-4 (2026-12-03): view rows whose `results_id` is not among the basic rows are now dropped before the empty check (`reporting-full-metadata-export.service.ts` `_fillRowsForP25`), not written with `''`." |
| Severity | Low |
| Status | pending |
