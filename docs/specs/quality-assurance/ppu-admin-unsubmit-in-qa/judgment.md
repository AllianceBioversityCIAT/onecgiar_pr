# Judgment Day — design.md (round 1)

| Field | Value |
|---|---|
| Target | `design.md` vs `requirements.md`, `proposal.md`, at `58aa2474b` |
| Judges | A and B, blind, read-only, model sonnet (author ≠ auditor) |
| Round | 1 of 2 (one fix round used) |
| State | approved |

## Premise Ledger re-run (both judges)

P-1, P-2 (48 routes / 24 files / 13 specs exact), P-3, P-4, P-5, P-6 reproduce. P-7 refuted in part (see J-3). P-8 not settleable from code.

## Frozen ledger

| ID | Status | Severity | Finding | Judges | Evidence |
|---|---|---|---|---|---|
| J-1 | confirmed | severe | Missed server lock: `ResultsService.createResultGeneralInformation` throws 409 itself when In QA (no guard); General Information save stays closed for the admin → PAU-R-2 unachievable | A-1, B-1 | `results.service.ts:797-806`; routes `results.controller.ts:474, 725`; spec `results.service.qa-lock.spec.ts` |
| J-2 | confirmed | severe | Client lock branches outside the util: `lockedByQa` and `aiReviewDisabled` also lock on `inQA && globalVariablesSE.get.in_qa` → admin stays locked on Submit/Unsubmit/AI review → PAU-R-4 unachievable | A-2, B-2 | `result-sections.service.ts:243, 273-276, 283, 304, 322`; `app.component.ts:205`; `global-variables.service.ts:11` |
| J-3 | contradiction (A severe, B warning) | severe/warning | "Global admin" has several definitions that can disagree: server `isUserAdmin` (first unordered null-scope row), `validationRolePermissions` (lowest role = 1, `u.active`), client `application` (first `role_level_name = 'Application'` row). DD-1/DD-2 "same predicate" is false; P-7 refuted in part | A-4, A-5, B-3 | `RoleByUser.repository.ts:20-63, 195-217`; `role-by-user.service.ts:105, 138-153`; `roles.service.ts:87-90` |
| J-4 | info | warning | DD-8 misstates the race: W1/W2 re-apply exists; the re-apply must read `isAdmin` after the refresh and actively set `readOnly = false` for an admin | A-6, B-5 | `current-result.service.ts:60-75`; `api.service.ts:158-170` |
| J-5 | info | warning | "24 modules" is 24 controller files; `UseGuards` sits inside `LockedWhileInQa`. Conclusion of DD-2 holds | A-9, B-6 | `qa-review-lock.guard.ts:140-155` |
| J-6 | info | suggestion | Budget will trip once J-1/J-2 are added | A-10, B-8 | § 12 |
| J-7 | suspect | warning | QA release/intake while the result sits at `status_id = 1, in_qa = 1` is refused (`not_submitted`); no premise row for that window | A-7 | `qa-intake.repository.ts:150-163` |
| J-8 | suspect | warning | Legacy `panel-menu.component.html` has its own QA locks; probably dead, scope not stated | A-3 | `panel-menu.component.html:49-96` |
| J-9 | suspect | warning | `@UserToken()` falls back to an unverified header when `request.user` is empty | A-8 | `user-token.decorator.ts:9-14` |
| J-10 | suspect | warning | Client admin flag seeded from cached localStorage roles; UI-only mismatch | B-4 | `roles.service.ts:119, 154` |
| J-11 | suspect | warning | No spec listed for multi-result guard targets (`bodyArrayKey`, lookups) | B-7 | `qa-review-lock.guard.ts:92-110` |
| J-12 | suspect | suggestion | P-4 should cite the submit/unsubmit role gate (`validationRolePermissions`) that admits the admin | B-9 | `submissions.service.ts:62-75, 181-196` |
| J-13 | suspect | suggestion | Settle P-8 with a release-step SELECT on `role_by_user` | A-11 | design § 11 |

Authorization leak: none found by either judge (guard fails closed without `request.user`).

Counts: confirmed severe 2 · contradiction 1 · INFO 3 · suspect 7.

## Round-1 correction

User chose "Fix and re-judge" (2026-11-30). design.md r2 fixed J-1, J-2, J-3 (one DD-1 helper: active user, lowest active null-scope role = 1) and addressed J-4, J-5, J-6, J-12, J-13; requirements.md aligned (glossary, § 4, PAU-NFR-1).

## Scoped re-judgment (A and B, blind)

| Finding | Judge A | Judge B |
|---|---|---|
| J-1 | resolved (no other in-service lock found) | resolved |
| J-2 | resolved (only `:243`, `:275` read the global) | resolved |
| J-3 | resolved (DD-1 admits a subset of the role gate: no leak; inactive-only admin → 409) | resolved |
| J-4, J-5, J-6, J-12, J-13 | resolved | resolved |
| Fix-caused | none | 2 suggestions: P-12 still to settle in T5; add a spec for `unsubmitAsAdmin` on both paths |

Counts after re-judgment: severe open 0 · suggestions 2 (carried to tasks) · suspects J-7…J-11 recorded as info.

JUDGMENT: APPROVED ✅
