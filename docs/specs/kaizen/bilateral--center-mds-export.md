# Kaizen Entry — bilateral/center-mds-export

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bilateral/center-mds-export` |
| Date | 2026-12-04 |
| Branch | qa-development-2026-ss (spec branch; apply-capable branch is `staging`) |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 5 | tasks.md |
| Reviewer FAIL rework attempts | 3 (T-1 KP role 8; T-3 environment; T-4 0-row reason) | execution.md |
| HALTs / FATAL_FAILs | 0 (T-2: 2 host deaths, rung 4) | execution.md — CME-T-2 |
| Pivots | 0 | execution.md |
| PRODUCT_BUGs | 0 (no test-report.md) | — |
| Judgment-day severe findings | round 1 amendments C-1, C-2, C-6, C-8, C-9, S-1 | judgment.md |
| Validation FAIL / WARN | 0 / 4 | validation-report.md §11 |
| Tasks closed under `REVIEW_WAIVED` / `REVIEW_SKIPPED` | 0 / 0 | execution.md |
| Escaped defects (§3) | 0 counted (no `REVIEW_SKIPPED` task). Gate-only defects at HITL: F-1, F-3 | execution.md — CME-T-5 |
| Budget | LOC ~2,700 vs ~900 original (3×; raised to ~2,600) · review rounds 13 / 10 | execution.md — Budget tripwire |

## Lessons

- **KZ-bilateral--center-mds-export-1 — A Reviewer-FAIL fix on a value mapping rewrote the test expectation from the new code, so the mapping was wrong a second time.** (Product, Medium)
  - Root cause: the T-1 FAIL said KP external partners are role 8. Attempt 2 added role 8 for every type, and its fixture expected `'Partner A; Partner B'` (both roles mixed) instead of the per-type rule the form writes. Suites and Reviewer passed, and TEST caught it as F-3. The corrected expectation was derived from the reading being fixed, not from the writer path per result type.
  - Evidence: execution.md — CME-T-1 attempt 1 (Reviewer FAIL, `bilateral-center.service.ts:2060-2066, 2100`); CME-T-5 F-3 ("The T-1 attempt-2 case was corrected from `'Partner A; Partner B'`…").
  - Standardization: → P3

## Noted, not a lesson

- T-3 attempt 1 failed because GitHub Desktop switched the main checkout's branch mid-run. The AGENTS.md concurrency convention (one session per checkout) already covers it.
- CI flakiness: the real `exceljs` in a spec and a Jest worker heap OOM on the list spec (~776 MB). Fixed; watch the list spec's growth.
- Chrome automation: synthetic keydown only, and repeat automatic downloads are held by the browser. Same tool limits as noted in `bugfix--cdk-overlay-root-zoom` and `changes--portfolio-overview-revamp--filtered-detail-export`.

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-changes--bilateral-review-center-strip-and-phase-1` (fixtures must use the real wire values) |
| Edit | Add source `bilateral/center-mds-export` (CME-T-5 F-1): the list rows' `id` arrives as a string. The client sent `resultIds: ["12245", …]`, and the DTO's `@IsInt` answered 400 on TEST although every suite and the T-2/T-4 Reviewers passed (fixtures used numbers). Recurrence +1; keep High. |
| Severity | High |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-REH-1` (LOC budgets under-count) |
| Edit | Add source `bilateral/center-mds-export`: ~900 LOC estimated against ~2,700 actual (3×). The tripwire fired at T-1 (~1,700 after 2 of 5 tasks); the user raised it to ~2,600 / 10 rounds; final 13 / 10 rounds from post-merge HITL and CI fixes. |
| Severity | Low |
| Status | pending |

### P3

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `.agents/reviewer.md` (append) |
| Edit | When a rework fixes a value mapping (role, type, status code), check that the corrected test expectation cites the form's writer path for each result type. Reject an expectation that only mirrors the new SQL. |
| Severity | Medium |
| Status | pending |

### P4

| Field | Value |
|---|---|
| Kind | guide-sync |
| Target | `docs/context-ai/mds.md` |
| Edit | Add at the top: "Stale. The source of truth for bilateral MDS fields is each form section's declaration to `bilateral-mds-tracker.service.ts`. The exported field list is `onecgiar-pr-client/.../bilateral-results-list/mds-export/mds-field-catalog.ts` (spec `bilateral/center-mds-export`)." (tasks.md §6 follow-up) |
| Severity | Low |
| Status | pending |
