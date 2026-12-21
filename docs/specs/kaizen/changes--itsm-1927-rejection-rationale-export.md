# Kaizen Entry — changes/itsm-1927-rejection-rationale-export

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/itsm-1927-rejection-rationale-export` |
| Date | 2026-12-16 |
| Branch | feature/itsm-1927-rejection-rationale-export |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 3 | tasks.md |
| Reviewer FAIL rework attempts | 1 (T-3: scenario tags missing from test names) | execution.md — T-3 |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| PRODUCT_BUGs | 0 | no test-report.md |
| Judgment-day severe findings | 0 blocking (JD findings folded into design before execute) | judgment.md |
| Validation FAIL / WARN | 0 / 4 | validation-report.md |
| REVIEW_WAIVED / REVIEW_SKIPPED | 0 / 0 | execution.md |
| Escaped defects | 0 | TEST HITL ×2, PROD |
| Budget | ~391 LOC vs ~170 (2.3×; ~140 production, tests ≈ 1.8× production); 4 review rounds as budgeted | validation-report.md W-4 |

## Lessons

- No new lesson. The budget overrun is a recurrence of `KZ-REH-1` (recorded as a digest-update below).

## Noted, not a lesson

- T-2 falsifier (d) could not work as written: `ng build` excludes `*.spec.ts`, so a falsifier that mutates a spec never breaks the build. Amended at execute to mutate the production interface. One occurrence; promote if it recurs.
- Performance NFR claimed more than an `EXPLAIN` can prove (W-3: "sub-select only runs for status 7"). Softened at archive. One occurrence.
- T-3 Reviewer FAIL was scenario-tag naming only (no behaviour change); persona already requires tags.

## Pending Items

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-REH-1` (LOC budgets under-count) |
| Edit | Add source `changes/itsm-1927-rejection-rationale-export`: ~170 LOC estimated vs ~391 actual (2.3×) for a small SQL + two-export change; tests ≈ 1.8× production (SQL-shape tests + Blob/workbook capture specs). Estimate tests at ≥ 1.5× production when a task asserts on generated SQL or captured file output. |
| Severity | Low |
| Status | pending |

Constitution sync (Step 3): no `## Constitution Impact` notes, no new module; the folder `CLAUDE.md` was updated in-task (T-2/T-3 deliverable). Factual-claims sweep of root `CLAUDE.md`/`AGENTS.md`: no claim falsified by this spec. No TRD/ADR change. No guide-sync, factual-sweep or trd-adr items.

**Branch Context:** current branch `feature/itsm-1927-rejection-rationale-export` (spec branch); apply-capable branch is `staging` (Integration Branch pin). Pending items await the apply phase on `staging`.
