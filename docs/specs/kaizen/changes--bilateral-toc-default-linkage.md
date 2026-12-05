# Kaizen Entry — changes/bilateral-toc-default-linkage

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/bilateral-toc-default-linkage` |
| Date | 2026-12-04 |
| Branch | qa-development-2026-ss (spec branch; apply-capable branch is `staging`) |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 1 | tasks.md |
| Reviewer FAIL rework attempts | 0 | execution.md — BIL-TDL-T-1 |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| PRODUCT_BUGs | 0 (no test-report.md, Lite spec) | — |
| Judgment-day severe findings | 0 | design.md |
| Validation FAIL / WARN | 0 / 3 | validation-report.md §11 |
| Tasks closed under `REVIEW_WAIVED` (by flag) | 0 | execution.md |
| Tasks closed under `REVIEW_SKIPPED` (by task) | 0 | execution.md |
| Escaped defects (§3) | 0 | validation-report.md |
| Budget | 1/1 tasks, ~3 + 58 LOC (~5 + ~50), 1/1 rounds | execution.md |

## Lessons

No new lessons. The only repeat root cause is already recorded (see P1).

## Noted, not a lesson

- The HITL step in `tasks.md` said a PATCH fires on open, but the bilateral auto-save only stages (`schedulePayload()`) until Save draft or Next. It was caught and corrected at the HITL check (execution.md, HITL manual check). This is a first occurrence in this spec. If another bilateral spec gets the on-load-save timing wrong, it becomes a lesson: "bilateral auto-save stages; PATCH happens on Save draft/Next".
- The read-only manual check could not run because no read-only result with an empty ToC choice exists in TEST (validation-report.md W-3). Friction only.

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-bilateral--replicated-innovations-2026-pa--center-overview-w3-scope-1` (scoped client lint has no working documented command) |
| Edit | Recurrence +1 (`changes/bilateral-toc-default-linkage`, BIL-TDL-T-1): `tasks.md` again prescribed `npx eslint <file> --quiet`, which fails in the client (no `eslint.config.*`). The Implementer substituted the whole-project `npx ng lint --quiet`. Add this spec as a source. |
| Severity | Low |
| Status | pending |
