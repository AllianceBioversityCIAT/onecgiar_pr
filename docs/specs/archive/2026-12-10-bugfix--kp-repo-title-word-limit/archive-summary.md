# Archive Summary — KP repository title exempt from the 30-word cap (ITSM-2132)

**Outcome:** delivered. A Knowledge Product whose repository title has more than 30 words can now be created from both the Report drawer and the Bilateral drawer. A title the user types still has the 30-word cap.

## Document Control

| Field | Value |
|---|---|
| Original spec path | `docs/specs/bugfix/kp-repo-title-word-limit/` |
| Archive path | `docs/specs/archive/2026-12-10-bugfix--kp-repo-title-word-limit/` |
| Archive date | 2026-12-10 |
| Branch | `feature/itsm-2132-kp-title-word-limit` (from `origin/staging` `53a72a23f`, not pushed) |
| Ticket | ITSM-2132 |
| Final status | **Done.** Validation PASS, with 1 accepted WARN |

## Requirements Delivered

| Requirement | Scenarios | Status |
|---|---|---|
| KTW-R-1: the repository title is not word-capped | KTW-S-1 (Report drawer, including auto-create), KTW-S-2 (Bilateral drawer) | Delivered |
| KTW-R-2: typed titles keep the cap | KTW-S-3 | Delivered |

## Files Changed

| Commit | Scope |
|---|---|
| `da80da493` | KTW-T-2: `bilateral-manual-create-form.component.{ts,html,spec.ts}`, plus the spec documents |
| `cf740629b` | KTW-T-1: `lab-report-form.component.{ts,spec.ts}` |
| `5770ed7c0` | Folder guides for both components, re-stamped |
| `6c3be73f7`, `16d1eb39e` | Execution decisions and the validation report |

Production code is 21 LOC and tests are 150 LOC. There is no server, payload, DTO or DB change.

## Test Evidence

| Suite | Result |
|---|---|
| `lab-report-form` folder | 9 suites / 291 tests, including `impact-mode.spec.ts`. Red before the fix on 3 behavioural assertions |
| `bilateral-manual-create-form` | 47 tests. Red before the fix on 3 behavioural assertions; both falsifier variants observed |
| Lint | `All files pass linting.` |

## Validation Summary

The verdict is PASS. There are no FAIL findings and one WARN (R-1). Both tasks passed review on their first attempt, and the non-author re-run of each task's tests was VERIFIED.

## Accepted Warnings And Follow-Ups

| Item | Status |
|---|---|
| R-1: KTW-S-2's "title-check-failed" clause has no test (the code path is unchanged) | Accepted by the user (who ran `/akili-archive` after the validation question) |
| Budget tripwire (177 LOC against about 60) | Accepted by the user at the closing gate |
| P-12: General information paints long KP titles red (cosmetic) | Follow-up, outside this spec |
| Release: merge to `staging`, then the `staging` → `master` PR. It must state the `/api/bilateral/*` payload is unchanged | Pending |
| Reply on ITSM-2132 after the production deploy, signed | Pending |

## Historical Notes

- P-10, whether the PO accepts the exemption, was settled `user-stated` at the start of `/akili-execute`.
- Both tasks ran in parallel (disjoint files).
- The first draft of T-1 test 2 passed before the fix, so it proved nothing. The Implementer caught it and added a guard that the KP title is actually rendered.
- T-2 test 3 found that the old `else if` chain hid "title already exists" behind "title too long".

## Diagrams

None. The spec has no `diagrams/` folder, and no baseline diagram slot is affected.
