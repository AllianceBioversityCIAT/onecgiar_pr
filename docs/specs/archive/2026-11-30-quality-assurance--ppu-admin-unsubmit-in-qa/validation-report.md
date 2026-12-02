# Validation Report — PPU (global admin) edits a result under QA review

## 1. Document Control

| Field | Value |
|---|---|
| Spec | `quality-assurance/ppu-admin-unsubmit-in-qa` |
| Command | `/akili-validate quality-assurance/ppu-admin-unsubmit-in-qa` |
| Date | 2026-11-30 |
| Branch / HEAD | `feat/ppu-admin-unsubmit-in-qa` @ `df08ba79f` (worktree `onecgiar_pr-ppu`) |
| Code range audited | `0a7eeeb69..HEAD` (staging before this spec → HEAD), `onecgiar-pr-server/src` + `onecgiar-pr-client/src` |
| Auditor | T3 Auditor, `opus`, stance from `.agents/reviewer.md`. Implementers were `sonnet` (author ≠ auditor holds) |
| Inputs read | root `CLAUDE.md`/`AGENTS.md` (via reviewer persona), `docs/trd/trd.md` (grep: auth/admin/QA), proposal, requirements, design (r2 + amendments), tasks, execution, test-report, judgment, follow-up-query.sql |
| Skills | `cognitive-doc-design` (this report). `nestjs-expert` / `angular-developer` lenses applied inline to the diff |
| Writes | This file only. No production or test code touched. Nothing committed |

**Counting rule.** Every check row below carries one result. A finding that shows up in two phases (for example the deferred QA step) is counted once, where it first appears. Later rows point back to it.

## 2. Summary

**Verdict: PASS WITH WARNINGS.** No FAIL, no BLOCKED.

| Result | Count |
|---|---|
| PASS | 48 |
| WARN | 11 |
| FAIL | 0 |
| BLOCKED | 0 |

What holds:
- **Fail closed.** The server bypass reaches only a proven active global admin, through one helper (`isActiveGlobalAdmin`) used at all three server lock points.
- **Missing or bad input means locked.** A missing user, a bad id or a throwing lookup is treated as a non-admin on the guard and General Information paths.
- **`in_qa` is never written.** No SQL in the diff sets it.
- **Client follows the server.** The client lock follows the admin flag and a missing flag stays locked. The flag is read after the role refresh (DD-8).

What is open (all WARN):
- **QA end of PAU-T-7 not run.** Step 5 (PPU Done → Quality Assessed in both systems) is deferred to the next round-2 timeline. Step 6 (the follow-up SQL) has not been run.
- **Document drift.** Some figures, status fields and one PAU-T-7 row in the spec documents are out of date.
- **QA wording not fixed.** The proposal § 4 change to QA `docs/qa-context.md` was never carried into the requirements or tasks. The QA doc still says "the program corrects".
- **Folder guide out of date.** One folder guide (`result-sections-sidebar/CLAUDE.md`) describes the QA lock wrongly.

## 3. Task Completion

| Task | tasks.md | Evidence | Result |
|---|---|---|---|
| PAU-T-1 helper | [x] | execution.md: red quoted, falsifiers M1–M3, Reviewer PASS, 12/12 re-run | PASS |
| PAU-T-2 admin unsubmit | [x] | Red on 409 assertion, falsifiers A/B, Reviewer PASS, 251/251 Leader re-run | PASS |
| PAU-T-3 guard + General Information | [x] | Attempt 2 after implicit FAIL (consumer red), fail-closed fix, Reviewer PASS | PASS |
| PAU-T-4 client util + read-only | [x] | Deferred-refresh reds, falsifier 3 failed, Reviewer PASS | PASS |
| PAU-T-5 sidebar + notice | [x] | P-12 settled (panel-menu never rendered). Code before red (deviation recorded), falsifier post-hoc, Reviewer PASS | PASS |
| PAU-T-6 follow-up SQL | [x] | Read-only grep verified, Reviewer PASS | PASS |
| PAU-T-7 end to end | [~] `tasks.md:155` | Steps 1–4 verified (browser + user statements). **Step 5 deferred** (QA timeline data deleted). **Step 6 pending** (needs DB). DoD "six steps recorded" not met | **WARN** (W-1, accepted deferral) |

## 4. File Existence

| design.md § 4 entry | Present in diff | Result |
|---|---|---|
| Server: `qa-review-lock.constant.ts`, `qa-review-lock.guard.ts`, `results.service.ts`, `result.repository.ts`, `submissions.service.ts` + specs | all 5 + 5 specs | PASS |
| Client: util, `current-result.service.ts`, `api.service.ts`, `innovation-package-detail.component.ts`, `section-bottom-bar.component.ts`, `result-sections.service.ts` + `.html`, specs | all present | (same row) |
| Docs: `follow-up-query.sql` | present (71 lines) | (same row) |

Extra files, all justified: `internationalization/result-sections.copy.ts` (PAU-T-5 i18n rule) and `result-sections-sidebar.component.ts` (binds the copy). Two folder `CLAUDE.md` files were edited under the folder-docs rule. `qa-release.unlocks-editing.spec.ts` got a one-line stub (a listed consumer). `qa-release.ppu-admin-path.spec.ts` is new from the Tester. No file outside the declared boundary was touched.

Counted as **1 PASS**.

## 5. Build Integrity

Evidence was reused, not re-run (memory-limited host).

| Check | Evidence | Result |
|---|---|---|
| Server + client build, lint, typecheck, tests at the deployed code (`3ee6b5902`) | TEST deploy pipeline run `46548953447` on `performance-refactor` @ `3ee6b5902`: success (backend lint + tests; frontend lint + typecheck + tests) | PASS |
| Staging CI at `e39a394e4` | `reporting-tool-staging-ci` run `46556969597` success (lint + tests). Security Scan `46556969635` success | PASS |
| Production code unchanged after the deploy | `git diff --numstat 3ee6b5902..HEAD` shows spec files only: server `qa-release.ppu-admin-path.spec.ts` (+251); client `result-sections.service.spec.ts` (+58), `api.service.spec.ts` (+26), `current-result.service.qa-lock.spec.ts` (+15). Targeted re-runs by this auditor: server 3 suites / 91 tests PASS (`ppu-admin-path`, `qa-review-lock.constant`, `qa-review-lock.guard`); client 3 suites / 110 tests PASS (`current-result.service.qa-lock`, `api.service`, `qa-review-lock.util`) and `result-sections` 2 suites / 96 tests PASS | PASS |
| Lint on the `df08ba79f` test-only commit | No CI run covers `df08ba79f`. test-report § 9 records that client lint was not run locally | **WARN** (W-2) |

## 6. Requirement Coverage

The primary evidence is the matrix in test-report § 7, cross-checked against the code diff clause by clause.

| Requirement | Clause | Evidence | Result |
|---|---|---|---|
| PAU-R-1 | THEN `status_id = 1`, 200 | `submissions.service.ts:219,283` → `_unsubmitResultRow` (`:324`) → `unsubmitAsAdmin`. Spec "admin + In QA: 200…". Browser 8591 (3a) | PASS |
| PAU-R-1 | AND one `submission` row with U, status 1, justification | Row write after the UPDATE is unchanged (DD-5). Spec asserts the row | PASS |
| PAU-R-1 | AND IT MUST leave `in_qa = 1` | `result.repository.ts` `unsubmitAsAdmin` SET is `status = 0, status_id = 1` only. Exact-SQL spec. Falsifier B (`in_qa = 0` in SET → red). Browser: admin notice persists after reload (UI evidence; SQL SELECT not recorded) | PASS |
| PAU-R-1 | BUT not without justification (400) | Justification check precedes `_unsubmitResultRow`. Spec "admin without a justification: 400 before any UPDATE" | PASS |
| PAU-R-1 | Non-admin → 409 exact text, R unchanged, no row | Non-admin → `unsubmitUnlessUnderQaReview` (byte-pinned) → 0 rows → existing 409. Spec ×3 roles. User-confirmed on prtest (step 4) | PASS |
| PAU-R-1 | IPSR path, same outcome | `submissions.service.ts:283` uses the same helper. Spec IPSR `describe.each` | PASS |
| PAU-R-2 | Admin saves a section | Guard `isGlobalAdmin` (`qa-review-lock.guard.ts:120`), runs only when locked. General Information `isGlobalAdminForQaLock` (`results.service.ts:778`). Specs + browser: 5 sections saved | PASS |
| PAU-R-2 | Non-admin save → 409 exact text | Guard throws `ConflictException(RESULT_UNDER_QA_REVIEW_EDIT_MESSAGE)`. Service throws the same constant. Specs | PASS |
| PAU-R-2 | BUT not route-dependent | One shared guard. Re-counted at HEAD: 48 `@LockedWhileInQa` routes, 24 files, 13 `overrideGuard` specs. General Information has its own check with the same helper. Its only callers are the two controller routes (`results.controller.ts:474,725`) | PASS |
| PAU-R-3 | Submit → `status_id = 3`, `in_qa = 1`, row | Server submit untouched (P-4). `ppu-admin-path.spec` lifecycle (Reporting + IPSR). Browser (3d) | PASS |
| PAU-R-3 | AND later `qaed` → `status_id = 2`, `in_qa = 0` | Service-level integration PASS (`ppu-admin-path.spec`, real CAS SQL against an in-memory row). Cross-system run deferred (PAU-T-7 step 5) | **WARN** (W-11, requirement-side twin of W-1, closed by the same remediation) |
| PAU-R-4 | Admin: form editable | `current-result.service.ts` / `api.service.ts` pass `isAdmin`; re-apply after refresh. Deferred-race specs | PASS |
| PAU-R-4 | Admin: *Unsubmit* enabled when Submitted | `lockedByQa` returns false for admin. Sidebar spec. Browser (3a) | PASS |
| PAU-R-4 | Admin: *Submit* enabled when Editing and sections complete | Spec "admin + Editing with sections incomplete: Submit stays disabled". Browser (3d) | PASS |
| PAU-R-4 | Admin notice, exact text | `result-sections.copy.ts` matches requirements character for character | PASS |
| PAU-R-4 | BUT admin must NOT see the non-admin text | `showInQaNotice` = `lockedByQa` = false for admin. Sidebar spec asserts absence | PASS |
| PAU-R-4 | Member view unchanged | `it.each` ×6 (status 1/2/3 × global flag on/off) + member spec | PASS |
| PAU-R-5 | Read-only query: In QA, open version, Editing, user + date of last unsubmit | `follow-up-query.sql`: one SELECT, no DML/DDL. Filters `in_qa = 1`, `v.status = 1`, `status_id = 1`, latest active `submission` row with `status_id = 1`. Returns user and `created_date` | PASS |
| PAU-R-5 | Scenario: R listed; resubmitted R NOT listed | Not run against a DB (PAU-T-7 step 6) | **WARN** (W-3) |
| PAU-NFR-1 | One server definition used at every lock site | `isActiveGlobalAdmin` called by the guard, the General Information check and `_unsubmitResultRow`. `isUserAdmin` not reused | PASS |
| PAU-NFR-2 | No migration; `in_qa` never written | No migration in the diff. No `in_qa` in any SET (grep over the diff) | PASS |
| PAU-NFR-3 | System processes unchanged | Guard only on user routes. `createResultGeneralInformation` has no non-controller caller. JwtMiddleware covers `api/*` (excludes only bilateral / platform-report / qa intake) | PASS |
| PAU-NFR-4 | `submission` row on every unsubmit and submit | Unchanged write paths. Specs + `ppu-admin-path.spec` | PASS |

Phase subtotal: 21 PASS, 2 WARN (W-11 PAU-R-3 cross-system clause, W-3 PAU-R-5 scenario).

## 7. Linting & Code Quality

### 7.1 Gating checks

| Check | Finding | Result |
|---|---|---|
| Authorization boundary | A non-admin reaches neither `unsubmitAsAdmin` nor the guard bypass. DD-1 admits a subset of the existing role gate (`rbu.active` added), so the bypass grants no new access. The SQL binds the user id. `user.id` comes from the JwtMiddleware-verified `request.user` on every affected route; the `@UserToken` unverified-header fallback (J-9) does not apply because none of these routes is excluded | PASS |
| Error handling, fail closed | Guard and General Information: no user, id ≤ 0, non-numeric id, or a throwing lookup → non-admin → 409 (tested). Unsubmit: a throwing lookup stops before any UPDATE and goes to the existing catch, so nothing is written | PASS |
| Secrets in logs (`.cursorrules`, QAS-10) | The two new `warn` lines log fixed text plus `error.message`. No token, header, request or user id | PASS |
| Scope / boundaries | No change outside the design § 4 boundary. No QA repo code change. No migration | PASS |

### 7.2 ADVISORY (4R, not gating, not counted)

New in this audit:
- **Reliability/Resilience — `submissions.service.ts:324`.** `_unsubmitResultRow` does not wrap `isActiveGlobalAdmin` the way the guard and General Information do. A failing lookup returns the generic handler error (500-style) instead of the 409 a non-admin gets elsewhere. It is still safe (no write), but the behavior differs from the other two sites.
- **Readability — three near-copies.** The fail-closed check exists three times: `qa-review-lock.guard.ts:120`, `results.service.ts:778`, and inline in `submissions.service.ts:324`. Moving one `isActiveGlobalAdminOrFalse` wrapper next to `isActiveGlobalAdmin` would stop them drifting apart. This extends the PAU-T-3 advisory.

Carried forward from execution.md, still unresolved:

| Origin | Lens | Item |
|---|---|---|
| PAU-T-4 | Readability | `api.service.ts:151` calls `isResultLockedByQaReview(response)` with no flag on purpose (it asks "is this package a QA candidate?"). It needs a one-line comment so nobody "fixes" it |
| PAU-T-1 | Reliability | No test pins `role: null` → false |
| PAU-T-1 | Risk | Coverage config excludes `*.constant.ts`, so the authorization helper does not show in coverage or Sonar |
| PAU-T-5 | Readability | `showAdminQaNotice` (`result-sections.service.ts:328`) repeats the `lockedByQa` predicate |
| PAU-T-5 | Reliability | The admin notice also shows for an In-QA result in Editing or Quality Assessed. Pinned by a test (test-report § 9). Product decision |
| PAU-T-6 | Reliability | Results reset to Editing without a `submission` row are not listed by the follow-up SQL |
| PAU-T-2 | Risk | The admin path has no QA or version predicate. A wrong role lookup would write silently |
| PAU-T-3 | Risk / Reliability | A lookup failure shows an admin the 409, which can hide a DB outage, so monitor the warn line. The guard spec never asserts the warn call |

## 8. Design Conformance

| Item | Finding | Result |
|---|---|---|
| DD-1 one helper | `qa-review-lock.constant.ts:45`: user active, active null-scope rows, lowest role = 1, bound param. Documented as THE ONLY definition | PASS |
| DD-2 `DataSource`, no constructor change | Guard adds a `Logger` field only. Service uses the existing `_dataSource` | PASS |
| DD-3 lock first, admin only when locked | Guard and General Information follow it; "not locked → admin query not run" is tested. **Unsubmit order differs:** the admin SELECT runs before every unsubmit. This follows the PAU-T-2 task text ("after the role gate and justification check, if admin → …") and is recorded in execution.md. DD-3 is written for saves. Accepted | PASS |
| DD-4 two repository methods | `unsubmitAsAdmin` added. `unsubmitUnlessUnderQaReview` byte-pinned | PASS |
| DD-5 submission row unchanged | Verified | PASS |
| DD-6 system processes untouched | Verified (§ 6 NFR-3) | PASS |
| DD-7 / 7b util flag + global-branch skip | Util returns false only for `isAdmin === true`. `lockedByQa` and `aiReviewDisabled` skip both branches for admin | PASS |
| DD-8 + 2026-11-30 closed-phase amendment | Both re-applies read `isAdmin` inside `.then` after the refresh. An admin gets `readOnly = false`, then the phase/discontinued/AVISA rules run. The closed phase keeps `readOnly = !isAdmin`. Amendment applied consistently in `design.md` § 8 and `tasks.md` PAU-T-4 Tests | PASS |
| DD-9 admin notice | Same classes as the existing notices (`text-[12px]`, `var(--pr-text-secondary)`) | PASS |
| DD-10 saved SQL | Present, read-only | PASS |
| Proposal R3 (closed-version rule) | Not closed explicitly in design. Checked by reading the SQL: the old predicate `NOT (in_qa = 1 AND v.status = 1)` already lets a closed-version result through, so `unsubmitAsAdmin` without `v.status` behaves the same on closed versions. The closed-version rule is unchanged | PASS |
| Figures: "48 routes / 24 files / 13 specs" | Re-counted at HEAD: 48 / 24 / 13 | PASS |
| Figures: test totals | test-report 503 = 235 + 268. Server "4 new tests" = 2 (`describe.each`) + 2 | PASS |
| Figures: LOC / budget | Three drifts. (a) execution.md:72 says `follow-up-query.sql` is "80 lines"; it is 71 since its only commit `a8beaded0`. So execution.md:284 and design.md:129 "+1,298" should read +1,289 (`git diff --numstat 0a7eeeb69..3ee6b5902` = 1,218 code + tests, + 71). (b) After `/akili-test` the total is **+1,639 / −90**, above the second re-baseline (~1,400). The overrun is test-only (+350) and not recorded anywhere | **WARN** (W-4) |
| Figures: client new-test count | `test-report.md:20` says "10" new client tests. The diff gives 3 + `it.each` ×6 (result-sections, 87 → 96 confirmed by re-run) + 1 + 1 = **11** | **WARN** (W-5) |
| execution.md PAU-T-7 step 6 row | `execution.md:312` says "8591 should now be listed: Editing…". The same file (`:314`) and test-report record 8591 as SUBMITTED after step 3d, so the query must **not** list it now. The row predates the resubmit and is now wrong | **WARN** (W-6) |
| Spec status fields | `tasks.md:8` Status `not-started`, `requirements.md:13` Status `draft` (approved per `tasks.md` pre-flight), `tasks.md:16` P-8 unchecked though settled (execution.md:309), DoD checkboxes unchecked on T-1…T-6 | **WARN** (W-7) |
| Proposal § 4 scope item: fix QA `docs/qa-context.md:16` | Not carried into requirements or tasks, and not addressed. In `onecgiar_qa`, branch `docs/ppu-reporting-unlock` (`6d54554`) `docs/qa-context.md:16` still reads "The program corrects the data in the Reporting Tool". The PRMS-only requirements (§ 4 Out of scope: "Any QA Platform change") neither record its deferral nor pick it up | **WARN** (W-8) |
| Proposal success criterion 1 (8591 path, no SQL, both systems Quality Assessed) | PRMS half met with no SQL (8591 already `in_qa = 1`). QA `qaed` step deferred | see W-1 (not re-counted) |
| Proposal success criterion 2 (non-admin regression) | Unit tests + user confirmation | see § 6 (not re-counted) |
| Proposal success criterion 3 (follow-up list) | Not run | see W-3 (not re-counted) |

Phase subtotal: 13 PASS, 5 WARN.

**Design Review note.** The visible UI change is one notice. It reuses the classes of the existing sidebar notices (`m-0 text-[12px] font-normal text-[var(--pr-text-secondary)]`), adds no new token and no layout change. The change is not UI-heavy, so the `impeccable` design pass and the design detector were not run. No design-token FAIL.

## 9. Test Evidence Summary

| Layer | Evidence | Status |
|---|---|---|
| Author TDD (execute) | Reds quoted per task. Falsifiers executed for T-1, T-2, T-3, T-4, T-5 (T-5 post-hoc, recorded deviation) | Accepted |
| Tester (`/akili-test`, opus) | Server 7 suites / 235. Client 8 suites / 268. Every new test shown red first | PASS |
| Auditor targeted re-run (this report) | Server 3 / 91, client 3 / 110 + 2 / 96, `--maxWorkers=1` | PASS |
| CI | Runs `46548953447`, `46556969597`, `46556969635` | PASS (test-only `df08ba79f` not in CI, W-2) |
| Manual E2E (PAU-T-7, prtest) | Steps 1–4 PASS (browser + user statements). Step 5 deferred, step 6 pending | W-1, W-3 |
| Presence-only evidence check | "`in_qa` kept" in the browser rests on the admin notice still showing, which needs `inQA` true, so it is behavioral UI evidence. A SQL SELECT confirmation is still "pending" in execution.md. The unit and integration evidence (exact SQL + lifecycle) is behavioral | Accepted |

## 10. Agent Guide / Constitution Impact

execution.md has no Constitution Impact section, and none was expected (no new module, route, migration or contract).

| Item | Finding | Result |
|---|---|---|
| Folder guide `result-sections-sidebar/CLAUDE.md:72-76` | Says "the QA rule exists only in the client; the server never checks `inQA`" (false since QIN-R-6, and more so now) and "the lock needs both flags" (false since P2-3912). No mention of the admin exception. PAU-T-5 refreshed only the `Verified:` stamp; its advisory already flagged this | **WARN** (W-9) |
| New exported helper `isActiveGlobalAdmin` (the only definition of "active global admin" for the QA lock) | No pointer in `docs/trd/trd.md` (§ Security / admin roles) or a server folder guide. The next change to admin semantics may re-derive the predicate. Add the pointer at `/akili-archive` | **WARN** (W-10) |
| `result-detail/CLAUDE.md` bullet (PAU-T-4) | Accurate | (no count) |
| Leader persona drift (`primary-instructions` OUTDATED) | Recorded in execution.md, deferred to `staging` | (no count; outside spec scope) |

Phase subtotal: 2 WARN.

## 11. Remediation

None of these block. All are documentation or follow-up.

| # | Closes | Action | Owner |
|---|---|---|---|
| 1 | W-1 | Run PAU-T-7 step 5 on the next round-2 timeline: PPU last Done → Reporting `status_id = 2, in_qa = 0`. Record a SELECT | Santi |
| 2 | W-3 | Run `follow-up-query.sql` read-only on TEST: an unsubmitted In-QA result is listed, a resubmitted one is not. Record a SELECT of 8591's `in_qa` alongside it | Santi |
| 3 | W-6 | Reword `execution.md:312`: 8591 is SUBMITTED now and must NOT be listed. Listing is checked on the next unsubmit | Leader |
| 4 | W-4 | Fix `execution.md:72` (71 lines), `:284` and `design.md:129` (+1,289). Record the final +1,639 / −90 after `/akili-test` against the ~1,400 tripwire | Leader |
| 5 | W-5 | `test-report.md:20`: 11 new client tests | Leader |
| 6 | W-7 | Set `tasks.md:8` and `requirements.md:13` to their real states. Tick P-8 (`tasks.md:16`) and the DoD boxes of T-1…T-6 | Leader |
| 7 | W-8 | Either fix `onecgiar_qa` `docs/qa-context.md:16` on `docs/ppu-reporting-unlock` (the PPU applies the change in Reporting), or record it as an explicit deferral in requirements § 4 | Santi / QA repo |
| 8 | W-9 | Update `result-sections-sidebar/CLAUDE.md:72-76`: the server enforces the lock (QIN-R-6, guard); a global admin is exempt (DD-7b); the two-flag rule is out of date | Leader at archive |
| 9 | W-10 | Add a pointer to `isActiveGlobalAdmin` in the TRD security section or a server guide | Leader at archive |
| 10 | W-2 | Let the PR CI (lint + tests) run on `df08ba79f` before merge | PR |

Remediation count: **10** (W-1…W-10. W-11 below needs no action).

**W-11 (counted in § 6).** The PAU-R-3 cross-system clause is the same gap as W-1, and remediation 1 closes both.

## 12. Archive Readiness Recommendation

**Yes, with accepted warnings.**

- The code is complete, conformant and fails closed.
- Every requirement clause has behavioral evidence at unit or service level.
- CI and the TEST deploy are green.

Before or at `/akili-archive`:
1. Record the PAU-T-7 step 5 deferral as an accepted follow-up (remediation 1). Run step 6 if DB access allows; it is cheap.
2. Apply the document fixes 3–6 and the guide notes 8–9. Archive is the natural moment for both.
3. Decide W-8: fix the QA doc, or record it as deferred.
