# Archive Summary — ITSM-1927 Rejection Justification in Center Exports

> **Outcome: delivered and live in PROD.** Center users' **List (CSV)** and **MDS (Excel)** exports now carry **Rejection justification**, **Rejected by** and **Rejected on** for rejected results. Shipped via release PR #825 (merge `f44a20fe4`, 2026-12-16). Validation PASS with 4 accepted WARN.

## 1. Document Control

| Field | Value |
|---|---|
| Spec | `changes/itsm-1927-rejection-rationale-export` |
| Ticket | ITSM-1927 (Nicoleta) |
| Branch | `feature/itsm-1927-rejection-rationale-export` (from `origin/staging` `13ae4b476`) |
| Archive date | 2026-12-16 |
| Archived to | `docs/specs/archive/2026-12-16-changes--itsm-1927-rejection-rationale-export/` |
| Approval mode | gated |

## 2. Original Spec Path

`docs/specs/changes/itsm-1927-rejection-rationale-export/`

## 3. Final Status

| Item | Status |
|---|---|
| Tasks | 3/3 `[x]`, each with a Reviewer PASS |
| Validation | PASS, 4 WARN accepted (`validation-report.md`) |
| `staging` | merged `d94ee91df` |
| PROD | live via release PR #825 (`f44a20fe4`) |
| Ticket | ITSM-1927 replied and Resolved |

## 4. Requirements Delivered

| Requirement | Delivered |
|---|---|
| RRX-R-1 CSV columns | 3 columns appended after the visible columns, independent of the column picker, same escaping |
| RRX-R-2 MDS columns | 3 Summary columns after Status; comment truncated at 32,767 chars |
| RRX-R-3 server record | newest REJECT/REJECTED record, 1:1 join on one history id, `null` otherwise |
| Non-goals kept | table on screen unchanged; no `/api/bilateral/*`, Fetcher or migration change |

## 5. Files Changed Summary

15 code files, +391 / −18 (`git diff --stat 13ae4b476..HEAD`, docs excluded).

| Layer | Files |
|---|---|
| Server | `result.repository.ts` (SQL), `mds-export.service.ts`, `mds-export.types.ts` + 2 specs |
| Client helper | `bilateral-rejection-export.ts` (new) + spec, `bilateral-center-result.interface.ts` |
| Client CSV | `bilateral-results-list.component.ts` + spec, folder `CLAUDE.md` |
| Client MDS | `mds-field-catalog.ts`, `mds-workbook.ts`, `mds-export.types.ts` + spec |

## 6. Test Evidence Summary

| Gate | Result |
|---|---|
| Server | 235/235 tests, eslint 0, tsc 0 |
| Client | 2927/2927 tests, lint 0, build OK |
| TEST (prdb) | EXPLAIN index seek (~2 rows/result, `eq_ref`), 278 = 278 rows on CENTER-02/v36; CSV + MDS row 10210 match the dialog; 6/6 rejected filled, 0 leaks; verified twice |

No `test-report.md` (no `/akili-test` run); coverage came from per-task falsifiers and the validation matrix — accepted.

## 7. Validation Summary

PASS. No FAIL. See `validation-report.md`.

## 8. Accepted Warnings Or Follow-Ups

| ID | Warning | Resolution |
|---|---|---|
| W-1 | S-2.2 "opens without repair" not seen live (no >32,767-char comment on TEST) | Accepted; truncation unit-tested |
| W-2 | S-3.1 two-rejection case not seen live | Accepted; rule copied from Portfolio `rejectionsSql`; optional TEST query in the report |
| W-3 | "only status 7" claim stronger than the EXPLAIN | **Done at archive**: wording softened to "intended to" in `requirements.md` §7 NFR, `design.md` §7 and the SQL comment in `result.repository.ts` |
| W-4 | LOC 391 vs ~170 budget | Accepted at T-1 gate; kaizen `digest-update` to `KZ-REH-1` |
| Advisory | CSV formula injection (CWE-1236), pre-existing for all text cells | Not in scope; candidate follow-up ticket |

## 9. Historical Notes

- T-2 falsifier (d) was amended at execute: `ng build` excludes specs, so it mutates the production interface instead.
- T-3 had one Reviewer FAIL (scenario tags in test names only); fixed on attempt 2.
- The W-3 SQL comment edit is comment-only and rides the next release from `staging`.

## 10. Diagrams

None: the spec has no `diagrams/` folder and made no baseline diagram slot stale.
