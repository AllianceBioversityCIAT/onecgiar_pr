# Archive Summary — Stale "tagged" notifications after an untag (ITSM-1529 C)

## 1. Document Control

| Field | Value |
|---|---|
| Original Spec Path | `docs/specs/bugfix/itsm-1529-stale-tag-notifications/` |
| Archive Path | `docs/specs/archive/2026-12-02-bugfix--itsm-1529-stale-tag-notifications/` |
| Archive Date | 2026-12-02 (local). PRTest timestamps in `execution.md` are UTC, hence some "2026-12-03" dates |
| Branch | `qa-development-2026-ss` (spec branch; the apply-capable branch is `staging`) |
| Kaizen entry | `docs/specs/kaizen/bugfix--itsm-1529-stale-tag-notifications.md` |

## 2. Final Status

**DONE. Validation: PASS with warnings** (0 FAIL; 6 WARN: 3 fixed, 2 accepted, 1 open until CI is confirmed).

A user no longer sees, or counts, a "your Center / your project was tagged" notification once that Center or project is untagged from the result. Re-tagging brings the same notification back. Old notifications were matched to their link once, by a data migration.

## 3. Requirements Delivered

| Requirement | Delivered |
|---|---|
| STN-R-1 Untagged Center hides its notification (including a hard-deleted link) | ✅ |
| STN-R-2 Untagged project hides its notification | ✅ |
| STN-R-3 Re-tag shows the same row again, no new row | ✅ |
| STN-R-4 Every reader agrees (list, pop-up, recent activity, counters) | ✅ |
| STN-R-5 New tagged notifications are bound to their link at creation | ✅ |
| STN-R-6 Existing rows matched once, unique matches only | ✅ (reporter's own result 31436 not reproducible on PRTest; covered on a PROD clone) |
| STN-R-7 Nothing else changes | ✅ |
| STN-R-8 A hidden row does not block a new link's notification | ✅ (narrows BCT AC32 for project rows on a rejected-result resubmission; user decision) |

## 4. Files Changed Summary

| Commit | Scope |
|---|---|
| `404ecb6c6` | T-1 + T-2: regression seams; `notifications.results_center_id` / `result_by_project_id` (entity + migration A `1793900000000`); emit-time link binding; dedup through the visibility predicate |
| `26da3bc4b` | T-3: predicate at the six read sites (`notification.service.ts`), shared helper `tagged-link-visibility.ts` |
| `b96e4b1f3` | T-4: `utils/tagged-link-matcher.ts` + spec; migration B `1794000000000` (result-scoped backfill) |
| `fba388295`, `3e37ac243` | T-5 evidence, validation report, ledger fixes |

About 1830 LOC in total (≈300 production, ≈370 migrations, the rest specs). There is no client change and no response-shape change.

## 5. Test Evidence Summary

| Layer | Result |
|---|---|
| Unit (notification module + bilateral pin) | 566 passed, 6 `it.todo` |
| Mutation | T-3 falsifiers; T-4 five mutations observed red |
| Local MySQL 8 | Reader behaviour check (T-3); migration gate: up, second up (no-op), down, re-up, injected failure (T-4) |
| PRTest (T-5) | Migrations applied; backfill 1523 + 240 bound, 4 ambiguous; AC-12 on result 8940; untag/re-tag; P1→P2; KP hard delete; `EXPLAIN ANALYZE` 1.14 ms on the index |
| Owed to CI | Full server suite + coverage on Node 20, `migration:check:ci`, SonarCloud |

## 6. Validation Summary

`validation-report.md`: 0 FAIL, 6 WARN.
- WARN-4..6 (coverage row, premise ledger, stale boxes) were fixed in the documents.
- WARN-2 (31436 not on PRTest) and WARN-3 (deploy log not captured) are accepted.
- WARN-1 (CI not observed) stays open.

## 7. Accepted Warnings and Follow-Ups

| Item | Owner / where |
|---|---|
| Confirm CI is green on Node 20 before the `staging` → `master` PR | User |
| Merge to `staging` (no PR); the release PR `staging` → `master` lists ITSM-1529 C | User / release |
| Tell PRMS Support when it is released (close ITSM-1529 with the reporter) | User |
| Remove the temporary SP01 role the owner gave themselves on PRTest | User |
| Cross-reference note in `notifications/bilateral-contributor-tagging` (BCT-R-9, AC32) | Kaizen pending item (apply on `staging`) |
| Unique key on `results_center` / `results_by_projects` (P-5) | Follow-up, out of scope |
| Rollback note: run migration B `down` together with A `down` | Advisory, recorded in validation §7 |

## 8. Historical Notes

- **Key decision:** the link columns have **no FK**. The KP type change hard-deletes `results_center` rows; with `ON DELETE SET NULL`, those notifications would have become visible again. Proven on PRTest (T-5 #5).
- **Spec tension at execute:** the design claimed AC32 held. It does not for project rows on a rejected-result resubmission (new link ids). The user accepted and the spec was amended (STN-R-8 new scenario).
- **Gate correction:** `migration:check` only counts pending migration files. Entity-vs-schema drift was checked with TypeORM `schema:log` instead.
- **Concurrency:** two Leader sessions executed this spec in the same checkout. The second one rebased and pushed T-1..T-3, and T-4/T-5 were finished by one session.
- **Budget:** raised by the user at the T-4 tripwire, from ~1100 to ~1900 LOC and from 6 to 8 review rounds. Both were used up; the overrun was test specs.
- **Test data on PRTest:** result 9165 (the owner's test result) was converted to a Knowledge Product for the JD-1 check.

## 9. Diagrams

The spec has no `diagrams/` folder and no baseline diagram slot.
