# Archive Summary — Projects behind the W3/Bilateral KPIs (ITSM-2153, child 2)

## 1. Document Control

| Field | Value |
|---|---|
| Original spec path | `changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail` |
| Archive path | `archive/2026-12-11-changes--itsm-2153-portfolio-overview-adjustments--w1w2-contributing-projects-detail` |
| Archive date | 2026-12-11 |
| Branch | `feature/itsm-2153-contribution-requests-export` (a spec branch: shared-file edits are recorded as pending items) |
| Parent | `family.md` row 2 → `done` |

## 2. Final Status

**Delivered and validated: PASS WITH WARNINGS.** The code is on `qa-development-2026-ss` (b1a38f9da) and `performance-refactor` (b016e9442), and was verified on prtest. It is not yet on `staging`/`master`.

## 3. Requirements Delivered

| Requirement | Delivered |
|---|---|
| WCP-R-1 | "Contributing to W1/W2" ignores Discontinued W1/W2 results, in the KPI, the per-P/A and per-Center counts and the list |
| WCP-R-2 | The three KPI cards open as project lists: same N, 50 rows plus Show all, loading, error and empty states, `aria-expanded` |
| WCP-R-3 | Lists are portfolio-wide, with the caption when filters are active; no stale rows across phases |
| WCP-R-4 | Excel export per list. For W1/W2 there is one row per (project, result), and the result code cell is a hyperlink |
| NFR-1..7 | Admin guard, copy file, no logging, lazy fetch, bilateral unchanged, coverage kept, 417 ms for 991 projects |

## 4. Files Changed

| Commit | Content |
|---|---|
| `87d1b5b65` | Spec |
| `88b941169` (T-1) | Repository rule and 2 reads; service list and shared mapped helper; `GET portfolio/bilateral-projects/list`; new list DTO |
| `65619c33c` (T-2) | API method, list types, pure `projects.list.ts` builders, and an exceljs hyperlink spec |
| `00f945f96` (T-3) | `projects-block.component.{ts,html,spec.ts}`, copy, folder `CLAUDE.md` |

Total: 19 code files, +1,687/−28.

## 5. Test Evidence

- At HEAD: server 4 suites / 264 tests, client 7 suites / 497 tests, all green.
- CI run 48789958892 is green.
- HITL on prtest 2026-12-11: same N for 991, 136 and 14; keyboard works; the W1/W2 xlsx was read in-page.
- The 3 files the owner uploaded were cross-checked: 991, 136 and 20/14 rows, with Yes counts equal to the KPIs.
- No `test-report.md`; its absence is accepted.

## 6. Validation Summary

`validation-report.md`: 0 FAIL, 5 WARN, archive-ready.

## 7. Accepted Warnings and Follow-ups

| # | Item | Next step |
|---|---|---|
| W-1 | 390 px not checked | Phone-width pass |
| W-2 | No toggle `aria-label` (better for accessibility; documented) | None |
| W-3 | Export hidden for an empty list | None (matches child 1) |
| W-4 | ~1,714 LOC against the ~1,500 tripwire | Accepted by the owner |
| W-5 | Staging → master PR, PROD deploy, confirm the new PROD W1/W2 value against the old 35 | Release 2026-12-12 |

## 8. Historical Notes

- The owner settled R-1 (exclude Discontinued) and OQ-4 (all three KPIs) on 2026-12-10, in place of the reporter.
- Judgment Day: JR-1, a severe finding, was caused by the Leader's own `sed` edit corrupting `design.md`. It was repaired and re-judged.
- During the HITL, 3 xlsx files downloaded to the owner's machine. See kaizen `KZ-CRX-1`.

## 9. Diagrams

None.
