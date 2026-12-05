# Archive Summary — Portfolio overview: breakdown of the selected W3/Bilateral results (PSB)

**Outcome:** delivered and in production (on `master`). Validation PASS with 4 WARN. The PRTest/PROD browser check and the reply to Nicoleta are still owed.

## 1. Document Control

| Field | Value |
|---|---|
| Ticket | INC-169538 (Freshservice, Nicoleta Trifa, 2026-11-26) |
| Original Spec Path | `docs/specs/changes/portfolio-selection-breakdown/` |
| Archive Date | 2026-12-04 |
| Archived on branch | `qa-development-2026-ss` |
| Final Status | done |

## 2. Requirements Delivered

| ID | Status |
|---|---|
| PSB-R-1 Origin is a global filter | Delivered |
| PSB-R-2 Centers block writes the page selection (incl. OD-1 → W3/Bilateral) | Delivered |
| PSB-R-3 "Submitted / Pending review" + `status=3,5` link | Delivered |
| PSB-R-4 Breakdown of the selection | Delivered (the 160 px cap is not measured, W-1) |
| PSB-R-5 Nothing else moves | Delivered |

## 3. Files Changed

Client only, about 2,000 LOC in 3 commits: `4162b5e46` (T-1, T-2), `938062578` (T-3, T-4, T-5) and `02cdd58df` (T-6, T-7 + integration suite). Main areas:
- `portfolio-overview/` service and filters
- `filter-bar`, `detail-filters`, `centers-block`, `results-detail`
- the new `selection-breakdown/`
- `results-list.component.ts`
- `portfolio-overview.copy.ts`
- `PO/CLAUDE.md`

## 4. Test Evidence

| Kind | Result |
|---|---|
| Author TDD | Falsifier mutations red, then green, per task |
| Integration | 19/19 |
| Re-run 2026-12-04 | 29 suites, 871/871; lint clean |

## 5. Validation Summary

PASS 12 · WARN 4 · FAIL 0. See `validation-report.md`.

## 6. Accepted Warnings / Follow-Ups

| Item | Owner |
|---|---|
| W-1 browser check on PROD: Nicoleta's path at 1280/390 px, empty card ≤ 160 px, focus ring, `status=3,5` link, P-12 | Santiago |
| W-4 INC-169538 reply: what changed, PSB-A-1/A-2, PSB-OQ-1 | Santiago |
| Design §13: contributing P/As in the breakdown; two-lead-Center rows | Only if asked |
| `akili doctor --agents --fix` | `staging` |

## 7. Historical Notes

- OD-1 (Judgment Day): a Centers-block press also selects Funding = W3/Bilateral, so the page counts match the tile.
- Whole-client Jest was killed repeatedly by host memory; the merged PRs relied on CI.

## 8. Diagrams

None.
