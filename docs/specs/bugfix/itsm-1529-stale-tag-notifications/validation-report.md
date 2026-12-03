# Validation Report — Stale "tagged" notifications after an untag (ITSM-1529 C)

## 1. Document Control

| Field | Value |
|---|---|
| Spec | `docs/specs/bugfix/itsm-1529-stale-tag-notifications` |
| Validated | 2026-12-03, branch `qa-development-2026-ss` at `fba388295` |
| Auditor | `/akili-validate`, Opus (T3). The Implementers ran on Sonnet, so the auditor is not the author |
| Inputs | proposal, requirements, design, tasks, execution (T-1..T-5), judgment; source under `onecgiar-pr-server/src/api/notification` and the two STN migrations |
| No `test-report.md` | `/akili-test` was not run. Coverage was verified directly from the specs and `execution.md` |

## 2. Summary

**Verdict: PASS with warnings. Ready to archive once the warnings are accepted.**

> **Update 2026-12-03 (after the report):** WARN-4, WARN-5 and WARN-6 were fixed in the spec documents at the user's request (see §11). WARN-2 and WARN-3 are accepted limitations. WARN-1 is still open until the CI run is confirmed.

| Result | Count |
|---|---|
| PASS | Tasks 5/5; requirements R-1..R-8; tsc; eslint; module tests; PRTest checks 1–6 |
| WARN | 6 (see §11). None is a defect in the shipped behaviour |
| FAIL | 0 |
| BLOCKED | 0 |

The fix works end to end on PRTest:
- stale tags are hidden;
- re-tagging brings back the same row;
- a project swap creates exactly one new row;
- a hard-deleted link keeps its rows hidden;
- the counter equals the list (88 = 88);
- the count query runs in 1.14 ms on an index.

## 3. Task Completion

| Task | Status | Evidence in `execution.md` | Result |
|---|---|---|---|
| STN-T-1 regression seams | `[x]` | Red run quoted; Reviewer PASS | PASS |
| STN-T-2 columns, emit binding, dedup | `[x]` | Red 10 failed → green; two lens Reviewers PASS; spec tension resolved by the user (AC32) | PASS |
| STN-T-3 predicate at every reader | `[x]` | Six P-13 sites; local MySQL behaviour check; P-23 settled on a real DB | PASS. Its full-suite DoD item is `[~]`, owed to CI (WARN-1) |
| STN-T-4 matcher + migration B | `[x]` | 5 mutations observed red; up, second up, down, re-up and injected-failure gate; center_id follow-up | PASS |
| STN-T-5 PRTest (HITL) | `[x]` | Observation table, checks 0a–6; P-19 confirmed | PASS, with recorded deviations (WARN-2, WARN-3) |

## 4. File Existence

| Expected (design / tasks) | Present | Result |
|---|---|---|
| `notification/entities/notification.entity.ts`: two nullable indexed columns, no relation | yes | PASS |
| `notification/tagged-link-visibility.ts` (find form + QueryBuilder form) | yes | PASS |
| `notification/notification.service.ts`: predicate at history `:929`, pending/count `:354`, pop-up `:1107`, base query `:672`, global-feed `MAX()` `:710` | yes (5 call sites cover the 6 P-13 reads; pending `find` and `count` share `buildPendingWheres`) | PASS |
| `notification/services/result-tagged-notification.service.ts`: `resolveTaggedLink` `:420`, dedup predicate `:487` | yes | PASS |
| `notification/utils/tagged-link-matcher.ts` + spec | yes | PASS |
| `migrations/1793900000000-STN-NotificationTaggedLinkColumns.ts` (A) | yes, applied on PRTest | PASS |
| `migrations/1794000000000-STN-BackfillTaggedNotificationLinks.ts` (B) | yes, applied on PRTest | PASS |
| No client change (NFR backwards compatibility) | none in this spec's commits | PASS |

## 5. Build Integrity

| Check | Command | Result |
|---|---|---|
| Type-check | `npx tsc --noEmit -p tsconfig.json` | PASS (exit 0) |
| Lint (changed files) | `npx eslint src/api/notification <both STN migrations> src/api/bilateral/bilateral.service.spec.ts --quiet` | PASS (exit 0; the eslint config ignores migrations) |
| Module tests (local Node v26.13.1) | `npx jest src/api/notification src/api/bilateral/bilateral.service.spec.ts` | 566 passed, 6 todo. 1 suite failed: `notification.module.spec.ts` with `TypeError ... reading 'prototype'`, the known Node 26 `@nestjs/jwt` import failure (0 tests), not caused by this spec |
| Full suite + coverage on Node 20, `migration:check:ci`, SonarCloud | CI | **Not verified here.** `gh` is not installed, so the CI run could not be read (WARN-1) |

## 6. Requirement Coverage

Checked at scenario and clause level against `tasks.md` §5 and the evidence.

| Requirement / clause | Owner | Evidence | Result |
|---|---|---|---|
| R-1 Center untag hides; `BUT` the row is not deleted | T-1, T-3, T-5 #3 | Local DB check; PRTest 9165: 8 rows HIDDEN, still stored | PASS |
| R-1 link physically deleted; `BUT` does not become visible again | T-3, T-5 #5 | PRTest 9165 → KP: 15 rows HIDDEN with `link_row_exists = 0` | PASS |
| R-1 still linked → as today | T-3, T-5 #3 | Bound rows visible while the link is active | PASS |
| R-2 mass untag; `AND IT MUST` hold for direct **and** Pending Review rows | T-1, T-3, T-4 | BCT emit uses its loaded ids (T-2); backfill binds both shapes (240 project rows on PRTest) | PASS |
| R-2 only the named project removed; `BUT` no other name shown | T-3 | Local DB: E hidden, D shown, nothing else appears | PASS |
| R-3 re-tag shows it again with its read state; `BUT` no new notification | T-2, T-3, T-5 #3/#4 | PRTest: the same 8 Center rows and the same 8 P1 rows come back, newest timestamp unchanged | PASS |
| R-4 every reader agrees; `BUT` no hidden row counted | T-1, T-3, T-5 #6 | Six sites; PRTest counter 88 = list | PASS |
| R-5 new rows bound for every emitter (`AND IT MUST`: partners, IPSR, framework, Pending Review) | T-2 | Service-level cases per emitter path; PRTest rows bound at emit time (rc 16176, rbp 3174/3175) | PASS. Advisory: not asserted in each caller's own suite |
| R-6 unambiguous → bound | T-4 | Matcher spec + migration gate; PRTest 1523 + 240 bound | PASS |
| R-6 ambiguous/unknown → unbound and visible; `BUT` no guess; `AND IT MUST NOT` change text, read or dates | T-4, T-5 #1b | Row checksum identical across runs; PRTest result 12664 left unbound as ambiguous | PASS |
| R-6 the reporter's case (31436) | T-5 #2 | Result 31436 is **not in PRTest**. Covered by the T-4 gate on a clone of PROD result 34792 and by PRTest result 8940 (genuinely inactive link) | WARN-2 |
| R-7 nothing else changes | T-2, T-3 | Spec pins only add keys; non-tagged row in the local check; 7 other emit callers unchanged | PASS |
| R-8 real tag after a hidden one → one new row; `AND IT MUST` be the only visible one; never two for the same link | T-2, T-5 #4 | PRTest P1 → P2: 8 new rows naming P2; duplicate query → 0 rows | PASS |
| R-8 same link reactivated → no new row; `BUT` never two visible for the same link | T-2, T-5 #4 | rbp 3174 reused; no new row | PASS |
| R-8 visible row still blocks | T-2 | Unit cases | PASS |
| R-8 rejected bilateral result resubmitted (added at execute) | T-2 (execution.md line 62) | Unit cases in T-2. **This scenario has no row in `tasks.md` §5** | WARN-4 (traceability only) |
| NFR performance | T-5 #6 | `EXPLAIN ANALYZE`: index lookup on `IDX_notifications_target_read_created`, PK single-row lookups, 1.14 ms | PASS |
| NFR data safety (idempotent, working `down`) | T-4 | Second up: `Innodb_rows_updated` 0; down nulls tagged rows only | PASS |
| NFR observability (counts only) | T-2, T-4 | Log lines carry `{type, matched, none, ambiguous}` only | PASS |
| NFR security (narrows, never widens) | design §7 | The predicate only removes rows | PASS |

AI Agent: not set, so there is no eval gate.

## 7. Linting & Code Quality

Linting is clean (§5). The 4R findings below are **advisory**: they are not spec violations. Most come from `execution.md`.

| Lens | Finding | Status |
|---|---|---|
| Reliability | Running B `down` alone and then B `up` leaves the emit-bound duplicate pairs `ambiguous`. `down` is meant to run with A `down` | Open. Belongs in any rollback note |
| Reliability | The matcher's label-without-last-group fallback could bind `X (Y)` to a linked `X` after a CLARISA rename. The ambiguity guard usually catches it | Open, low |
| Reliability | center_id case/whitespace exactness in migration B | **Fixed** (T-4 follow-up) |
| Resilience | If `rollbackTransaction()` throws inside `catch`, it hides the original error (migration B) | Open, low |
| Readability | The two `resolveTaggedLink` branches are duplicated; truthy id checks | Open, low |
| Readability | The find-form test reaches `getSql` on the `Raw` operator without a comment | Open, low |
| Risk | Each reject/resubmit cycle leaves one more hidden project row per owner-center user (bounded) | Accepted by the user (AC32 decision) |
| Behaviour note | The emitter never receives their own tag notification. This is a pre-existing filter, not this spec's | Info |

## 8. Design Conformance

| Design element | Conformance |
|---|---|
| DD-1: two typed indexed columns, **no FK** | Matches; PRTest `SHOW CREATE TABLE` shows no FK on either column. The design's purpose for it was proven by T-5 #5 |
| DD-2: one predicate at every site | Matches |
| DD-3: emitters resolve the active link, lowest id on duplicates | Matches; bound at emit on PRTest |
| DD-4: dedup ignores hidden rows | Matches; the P2 rows were emitted while the P1 rows were hidden |
| DD-5: result-scoped backfill, unique match only | Matches |
| DD-6: predicate inside the global feed's `MAX()` | Matches (`:710`) |
| Drift: AC32 narrowed for project rows | Documented: requirements STN-R-8 new scenario, design reversion challenge, user decision |

**Cross-document figure check:**

| Figure | Finding |
|---|---|
| Budget ~1900 LOC, 8 review rounds | Consistent across `design.md:20` and `execution.md` (≈1830 used, 8/8 rounds) |
| Premise P-23 | Still says `UNVERIFIED` in the design ledger (`design.md:39`), but `execution.md:124` settled it on MySQL at T-3. **Stale ledger** (WARN-5) |
| Premise P-19 | Same: still `UNVERIFIED` at `design.md:55`, but confirmed at T-5 on PRTest data (244 project rows: 240 bound, 4 ambiguous, 0 none) and on PROD for P3 (13/13). **Stale ledger** (WARN-5) |
| `tasks.md:265` "ITSM-1529 D → `/akili-quick`" | Unchecked, but D shipped (`1ff4b1a72`). **Stale checkbox** (WARN-6) |
| `tasks.md:26` "one migration task at a time" | Unchecked, but it held: T-2 and T-4 ran serially. **Stale checkbox** (WARN-6) |

## 9. Test Evidence Summary

| Layer | Evidence |
|---|---|
| Regression (red first) | T-1 seams red on the pre-change code; T-2 red 10 failed / 57 passed |
| Unit | Notification module: 566 passed, 6 `it.todo` (matcher shapes without a real sample) |
| Mutation | T-3 falsifiers; T-4 five mutations observed red and reverted |
| Data | Local MySQL 8: behaviour check (T-3); migration gate with a PROD-cloned result 34792 (T-4) |
| Manual (PRTest) | T-5: migrations, backfill state, AC-12 on 8940, untag/re-tag, P1→P2, KP hard delete, EXPLAIN |
| Owed | Full server suite + coverage on Node 20 (CI) |

## 10. Agent Guide / Constitution Impact

No `## Constitution Impact` notes in `execution.md`. The spec adds no module, boundary or public surface, so there is nothing to sync. Already-recorded pending items for `staging` (`tasks.md` §7): the BCT-R-9 / AC32 cross-reference note in `notifications/bilateral-contributor-tagging`, and the P-5 unique-key follow-up. These are for `/akili-archive`.

## 11. Remediation

| ID | Severity | Finding | Remediation |
|---|---|---|---|
| WARN-1 | Medium | The full suite + coverage on Node 20, `migration:check:ci` and SonarCloud were not observed (no `gh`; local Node 26) | Confirm the CI run on the branch is green before the `staging` → `master` PR. Then flip T-3's `[~]` and the §6 "CI green" box |
| WARN-2 | Low | AC-12 was not run on the reporter's own result (31436 is not in PRTest) | Accept: covered by the PROD-clone gate (T-4) and PRTest 8940. Optional: after the PROD release, have Support confirm with the reporter |
| WARN-3 | Low | Migration B's deploy log (counts, per-result timing) was not captured on PRTest | Accept: the post-run table state is the evidence. Optional: capture the log lines on the PROD deploy |
| WARN-4 | Low | The STN-R-8 "rejected resubmission" scenario has no row in `tasks.md` §5 | Add one row: owner T-2. **Fixed:** row added to `tasks.md` §5 |
| WARN-5 | Low | Premise ledger shows P-19 and P-23 as `UNVERIFIED` although both were settled | Update both rows in `design.md` (correction closure: grep `P-19`, `P-23` across the folder). **Fixed:** P-19, P-20 and P-23 rows, the premise count (now 26 · 26 · 0) and the §12 open-gaps rows. The other hits (judgment.md history, tasks.md Falsifier text, execution.md entries) record what was true at the time and stay as written |
| WARN-6 | Low | `tasks.md:26` and `:265` are stale unchecked boxes | Check both, with a short note. **Fixed** |

WARN-4..6 are documentation fixes; no code change is needed.

## 12. Archive Readiness Recommendation

**Ready for `/akili-archive` once WARN-1 is accepted or confirmed.** All tasks are `[x]`, there is no FAIL, and every requirement and clause has evidence. WARN-2 and WARN-3 are accepted limitations. WARN-4..6 are a few lines of documentation that can be fixed before archiving.

```text
/akili-archive bugfix/itsm-1529-stale-tag-notifications
```
