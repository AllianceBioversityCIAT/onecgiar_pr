# Kaizen Entry — bugfix/itsm-1987-export-status-label

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1987-export-status-label` |
| Date | 2026-12-16 |
| Branch | bugfix/itsm-1987-export-status-label (Branch Context: `spec`, record only) |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 2 | tasks.md |
| Reviewer FAIL rework attempts | 1 (T-1, unrelated whitespace edit) | execution.md — T-1 attempt 1 |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| PRODUCT_BUGs | 0 (no test-report, Lite bug spec) | — |
| Judgment-day severe findings | JD-1..9 applied before execute | judgment.md |
| Validation FAIL / WARN | 0 / 2 (WARN 1 closed by the TEST HITL) | validation-report.md |
| Budget | Review rounds 3 against 2; approved at the T-1 gate | execution.md — T-1 Budget |
| Tasks closed under `REVIEW_WAIVED` (by flag) | 0 | execution.md |
| Tasks closed under `REVIEW_SKIPPED` (by task) | 0 (T-2 claimed `skip-eligible`; the claim was not earned, so a Reviewer ran) | execution.md — T-2 |
| Escaped defects (§3) | 0 | validation-report.md, HITL |

## Lessons

- **KZ-bugfix--itsm-1987-export-status-label-1 — Docs-only tasks are marked `skip-eligible`, although Review intensity can never be earned without an executed red.** (Product + Methodology, Low)
  - Root cause: Review intensity condition 1 (`/akili-execute` Step 2.3) needs the task's Falsifier executed red against the post-change code. A documentation task's `Red run` is `n/a` by construction, so a `skip-eligible` claim on it is structurally unearnable. `/akili-specify` still writes the claim, and every run pays a "claim not earned" report at the gate.
  - Evidence: tasks.md T-2 (`Review: skip-eligible`, `Red run: n/a`); execution.md T-2 "Review intensity: … not earned". The same pattern was noted, but never made a lesson, in `bilateral--ai-draft-spotlight.md`, `bilateral--toc-indicator-target-contribution.md`, `changes--bilateral-partners-mds.md`, `changes--portfolio-graphs-clarity.md` and `bugfix--inc-168459-portfolio-overview-data.md`. That makes this the sixth recurrence, so it crosses the lesson bar.
  - Standardization: → P1 (local template), P2 (upstream)

## Noted, not a lesson

- T-1 attempt 1 changed an unrelated line (`const collator =new …`) while inserting a helper above it. Lint passed, and `prettier --check` could not flag it because `results-detail.rows.ts` already failed Prettier at base `13ae4b476`, where pre-existing long lines live. The Reviewer was the only gate that caught it. It cost one review round. It feeds the "Leader/worker edits touch unrelated lines" recurrence noted in `changes--itsm-2153-portfolio-overview-adjustments--w1w2-contributing-projects-detail.md`.
- The OQ-3 (`submission_status` in the full metadata export) HITL was left unrun. The export is an async email job, and the item is outside the spec's scope. This is a follow-up, not a defect.

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `docs/specs/general-setup/task.md` |
| Edit | Under the `Review` field guidance, add: "A task whose `Red run` is `n/a` (documentation, prose, HITL-only) is never `skip-eligible`. Mark it `checklist`, because Review intensity condition 1 needs an executed red." |
| Severity | Low |
| Status | applied (2026-12-16) |

### P2

| Field | Value |
|---|---|
| Kind | upstream |
| Target | methodology |
| Edit | `/akili-specify` (tasks phase) should not emit `Review: skip-eligible` for a task whose `Red run` is `n/a`. Review intensity (`/akili-execute` Step 2.3) condition 1 makes such a claim unearnable, so it only adds a "claim not earned" report at every continue gate. Seen in 6 PRMS specs. |
| Severity | Low |
| Status | pending |
