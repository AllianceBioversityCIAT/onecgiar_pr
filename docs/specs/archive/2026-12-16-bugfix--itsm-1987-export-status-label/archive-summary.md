# Archive Summary — Pending Review label in the Portfolio results export (ITSM-1987)

## 1. Document Control

| Field | Value |
|---|---|
| Original Spec Path | `docs/specs/bugfix/itsm-1987-export-status-label/` |
| Archive Path | `docs/specs/archive/2026-12-16-bugfix--itsm-1987-export-status-label/` |
| Archive Date | 2026-12-16 |
| Branch | `bugfix/itsm-1987-export-status-label` (spec branch; merged to `staging` and `performance-refactor`) |
| Final Status | **Delivered**: validation PASS, WARN 1 closed by the TEST check, WARN 2 carried to the release PR |

## 2. Outcome

A Pending Review (status 5) result now reads **`Pending review`** in the Portfolio overview Results detail table and in the `Status` column of `PRMS_portfolio_results_….xlsx`. It used to read `Submitted`. Buckets, filters, charts and the `Submitted / Pending review` filter label are unchanged. The change is client-only, with no `/api/bilateral/*` payload change.

## 3. Requirements Delivered

| ID | Status |
|---|---|
| EXL-R-1 Pending Review row shows `Pending review` | Delivered (S-1.1, S-1.2, S-1.3) |
| EXL-R-2 Other labels unchanged | Delivered (S-2.1) |
| EXL-R-3 Aggregates unchanged | Delivered (S-3.1). On TEST, 223 + 145 = 368, which matches the `Submitted` card |
| EXL-NFR-1 Client-only | Delivered. The PR note goes in the release PR |
| EXL-NFR-2 Canonical label | Delivered (`resultStatusLabel(5)`) |

## 4. Files Changed

| File | Change |
|---|---|
| `onecgiar-pr-client/…/results-detail/results-detail.rows.ts` | `isPendingReview` and the label rule in `toDetailRows` (+5/−1) |
| `onecgiar-pr-client/…/results-detail/results-detail.rows.spec.ts` | EXL regression block: a 12-row table and a bucket assertion (+29) |
| `onecgiar-pr-client/…/portfolio-overview/CLAUDE.md` | One bullet and the `Verified` stamp |

Commits: `7a250bc79` (spec docs) and `1fcbe0bc1` (fix + guide), plus validation and HITL docs. Merged to `staging` at `434909ca8` → `8c1e70941` and to `performance-refactor` at `cc52fb5ef` → `48ac67e51`.

## 5. Test Evidence

| Evidence | Value |
|---|---|
| Red before the fix | 4 failed: `Expected "Pending review" / Received "Submitted"` |
| Falsifiers F-1/F-2/F-3 | All red against the post-fix code, then reverted |
| Green | 828/828 in `portfolio-overview/`, on the branch and after the merge |
| TEST `.xlsx` (HITL) | `Pending review` 223 · `Submitted` 145 (total 1284); code 10315 reads `Pending review`. PASS |

## 6. Validation Summary

PASS with 0 FAIL. WARN 1 (real `.xlsx`) was closed on TEST on 2026-12-16. WARN 2 (the PR note) is carried to the `staging → master` release PR.

## 7. Accepted Warnings / Follow-Ups

| # | Item | Owner |
|---|---|---|
| 1 | Release PR body: "ITSM-1987: client-only, no `/api/bilateral/*` payload change" | Santiago |
| 2 | OQ-3 / P-10: how `submission_status` labels status 5 in the full metadata export. Not verified; outside this spec, so a separate ticket if needed | Santiago |
| 3 | Reply on ITSM-1987 after the PROD deploy | Santiago |

## 8. Historical Notes

- T-1 took 2 attempts. Attempt 1 dropped a space in an unrelated line (`collator =new`). Prettier could not flag it because the file already failed `prettier --check` at base. The Reviewer caught it. The overrun (3 review rounds against 2) was approved at the T-1 gate.
- The T-2 `skip-eligible` claim was not earned, because a docs task has no executable red. A Reviewer ran (see the kaizen entry).
- Status sort order: `Pending review` now sorts between `Editing` and `Quality Assessed`, which was accepted in proposal R-2.

## 9. Diagrams

None. The spec has no `diagrams/` folder and makes no baseline diagram stale.
