# Execution: PPU (global admin) edits a result under QA review

## Document Control

| Field | Value |
|---|---|
| Spec | `quality-assurance/ppu-admin-unsubmit-in-qa` |
| Branch | `feat/ppu-admin-unsubmit-in-qa`, from `origin/staging` (`0a7eeeb69`) + the two spec commits cherry-picked (`8ffa08bd3`, `7ce8bee28`) |
| Worktree | `D:\Desarrollo Empresa\onecgiar_pr-ppu`. The main checkout (`qa-development-2026-ss`, uncommitted portfolio-overview work) is not touched (tasks.md § 1, user choice 2026-11-30) |
| Approval Mode | `gated` in the proposal. On 2026-11-30 the user asked to continue to the end of the spec without per-task pauses. Routine gates auto-pass. HALT, Pivot, budget tripwire, `FATAL_FAIL` and spec tensions still stop |
| Leader | Claude Code session, Opus 5.5 (T1) |
| Implementer / Reviewer | Fallback sub-prompts seeded with `.agents/implementer.md` / `.agents/reviewer.md`, on `sonnet` (T2) and `opus` (T3). The `.claude/agents/akili-*` wrappers were not registered in this session, which started in the parent folder |
| Persona drift | `akili doctor --agents`: leader `primary-instructions` OUTDATED (matched 2.36.0). Implementer and reviewer CURRENT. Not fixed on the spec branch (shared-file discipline); pending for `staging` |
| Commits | One per passed task on the spec branch (user choice, 2026-11-30). No pushes |

## Task Execution History

### PAU-T-4 — Client lock util and form read-only follow the admin flag

| Field | Value |
|---|---|
| Final status | PASS |
| Date | 2026-11-30 |
| Attempts | 1 |
| Skills / effort | `angular-developer`, `tdd` (task list) · effort `high` (async role-refresh race). Wave 1, in parallel with PAU-T-1 (disjoint packages) |
| Requirements covered | PAU-R-4 (form part), DD-7, DD-8, design § 10 reversion challenge (c) |

**Attempt 1**

- runtime events: spawn failure ×1 (agent type `akili-implementer` not found) → rung 1 (immediate retry via fallback sub-prompt with the persona file, same T2 model)
- files changed: `onecgiar-pr-client/src/app/shared/utils/qa-review-lock.util.ts` + `.spec.ts`; `shared/services/current-result.service.ts` + `current-result.service.qa-lock.spec.ts`; `shared/services/api/api.service.ts` + `.spec.ts`; `pages/results/pages/result-detail/components/section-bottom-bar/section-bottom-bar.component.ts` + `.spec.ts`; `pages/ipsr/pages/innovation-package-detail/innovation-package-detail.component.ts` + `.spec.ts`; `pages/results/pages/result-detail/CLAUDE.md` (folder-doc bullet + `Verified:` stamp, required by `onecgiar-pr-client/CLAUDE.md` § 10)
- Red (Implementer): util (stub ignoring the flag) `isResultLockedByQaReview(inQa, true)` → `Expected: false / Received: true`; `current-result.service.qa-lock.spec` 3 reds `Expected: false / Received: true`; `api.service.spec` 2 reds (admin, deferred refresh); `section-bottom-bar` admin `canSave` `Expected: true / Received: false`; `innovation-package-detail` admin `unsubmitLockedByQa` `Expected: false / Received: true`
- Falsifier (both re-applies read `isAdmin` before awaiting the refresh): `Tests: 3 failed, 93 passed`, all `Expected: false / Received: true`; mutation restored
- Implementer verification: `npx jest src/app/shared/utils/qa-review-lock.util.spec.ts src/app/shared/services section-bottom-bar innovation-package-detail result-sections --no-coverage` → `Test Suites: 107 passed, 107 total`, `Tests: 2019 passed, 2019 total`; `npm run build` → success, 0 errors
- Evidence re-run (Leader inline, non-author): same jest command → `Test Suites: 107 passed, 107 total` / `Tests: 2019 passed, 2019 total` → **VERIFIED**
- Reviewer (opus): **PASS**. "The diff meets DD-7, DD-8, Reversion challenge (c) and the PAU-R-4 form part. A missing argument still returns locked, so it fails closed. Both post-refresh re-applies read `isAdmin` inside the `.then` that runs after the role refresh. The service tests settle the role refresh later through a promise, so they do exercise the race. `result-sections.service.ts` and the sidebar are untouched." No path lifts the lock for a non-admin. The `result-detail/CLAUDE.md` edit is in scope under the folder-docs rule

**Implementer Not Done / Assumptions (verbatim gist)**

- "Closed-phase admin conflicts with the brief. The brief says an admin on a closed phase stays read-only. Existing code and an existing test ('`is_phase_open` 0 and user is admin → `readOnly` false') make an admin editable on a closed phase, so I left that rule alone. The QA lock only applies when `is_phase_open == 1`."
- The IPSR post-refresh re-apply stays gated on the package being a QA-lock candidate, as before.
- `src/environments/environment.ts` and `environment.prod.ts` are gitignored and were missing in the worktree. They were copied from the main checkout so jest and the build could run. They stay untracked and are not committed.

None of these names a blocker or owes work. No continuation was needed.

**Spec tension (pending a user decision at the next stop):** the tasks.md test bullet "admin on a closed phase → stays read-only" contradicts the existing closed-phase rule (`readOnly = !isAdmin`), and DD-8 defers to the existing rule. Reviewer's proposed amendment:
- tasks.md PAU-T-4 Tests: "non-admin on a closed phase → stays read-only; admin on a closed phase is unchanged (editable, existing rule)".
- DD-8 parenthetical: "(discontinued, AVISA; closed phase keeps its existing admin rule)".

**ADVISORY (4R, recorded only)**

- Readability: in `api.service.ts` the re-apply gate calls `isResultLockedByQaReview(response)` with no flag on purpose ("this package is a QA candidate"). A one-line comment would stop a future "fix" from adding the flag.
- Reliability: `applyIpsrReadOnlyLock` reads `response.status_id` instead of `dataControlSE.currentResult.status_id`. It is the same object, so behaviour is unchanged.
- Risk: the client flag is UI only (P-7 / DD-8). A cached "admin" can open the form before the refresh only if the cached flag was already true. The server decides.

**spawns:** implementer ~68 calls, 184,733 tokens, ended partial (Not Done / Assumptions, no owed item); reviewer 11 calls, 122,535 tokens, ended complete

**Running totals vs budget (design § 12):** tasks 1/7 (tripwire 9) · LOC +345 / −74 (tripwire ~650) · review rounds 1 (tripwire 11)

### PAU-T-6 — Follow-up query for unsubmitted results In QA

| Field | Value |
|---|---|
| Final status | PASS |
| Date | 2026-11-30 |
| Attempts | 1 |
| Skills / effort | none (task list) · effort `medium`. Wave 2, in parallel with PAU-T-1 and PAU-T-5 (disjoint files) |
| Requirements covered | PAU-R-5 (incl. "a resubmitted result is NOT listed"), DD-10 |

**Attempt 1**

- files changed: `docs/specs/quality-assurance/ppu-admin-unsubmit-in-qa/follow-up-query.sql` (new, 71 lines)
- Implementer verification: inspection, one SELECT, no INSERT/UPDATE/DELETE/DDL. Tables and columns are cited against the TypeORM entities (`result.entity.ts`, `version.entity.ts`, `submission.entity.ts`, `user.entity.ts`) and the unsubmit write (`submissions.service.ts:229-234, 294-299`). Falsifier reasoned, not run (no DB): `status_id = 3` selects resubmitted results and drops the unsubmitted one
- Evidence re-run (Leader inline, non-author): `grep -v '^\s*--' follow-up-query.sql | grep -iE 'insert|update|delete|drop|alter|create|truncate|replace'` returned no hits → **VERIFIED**
- Reviewer (opus): **PASS**. "A single read-only SELECT that does what PAU-R-5 and DD-10 ask for." Table and column names were checked against the entities. `v.status = 1` matches the lock's open-version test. "Latest row = MAX(id), status_id 1" matches how submit and unsubmit write rows. A resubmitted result is not listed. IPSR unsubmits are listed (same `submission` row keyed on the package's `result.id`)
- Review intensity: not skip-eligible (no executed falsifier), so a full review ran

**Implementer assumptions:** "latest submission row" means `MAX(submission.id)` among active rows, and that row must have `status_id = 1`.

**ADVISORY (4R, recorded only)**

- Reliability: the latest-row-is-1 test is stricter than "Editing with the last unsubmit". A result reset to Editing without a `submission` row is not listed. That happens if the unsubmit's save fails after its UPDATE (no transaction), or if some path bypasses `submissions.service`. Optional companion check for PAU-T-7: LEFT JOIN and list In-QA Editing results with no unsubmit row.
- Readability: on qatest the query returns rows only after PAU-T-2 is deployed.

**spawns:** implementer 13 calls, 103,417 tokens, ended complete; reviewer not reported by host, ended complete

**Running totals vs budget:** tasks 2/7 (tripwire 9) · LOC +416 / −74 (tripwire ~650) · review rounds 2 (tripwire 11)

### PAU-T-1 — One "active global admin" helper (server)

| Field | Value |
|---|---|
| Final status | PASS |
| Date | 2026-11-30 |
| Attempts | 1 |
| Skills / effort | `nestjs-expert`, `tdd` (task list) · effort `high` (authorization predicate). Wave 1, in parallel with PAU-T-4 |
| Requirements covered | PAU-NFR-1, DD-1 (enables PAU-R-1, PAU-R-2) |

**Attempt 1**

- runtime events: spawn failure ×1 (agent type `akili-implementer` not found) → rung 1 (fallback sub-prompt, same T2 model)
- decisions made: the brief narrowed the test design. The predicate may run in TypeScript over rows fetched with bound params, so the falsifier is observable with a stub executor. The Implementer chose that
- files changed: `onecgiar-pr-server/src/shared/constants/qa-review-lock.constant.ts` (adds `QueryExecutor` and `isActiveGlobalAdmin(executor, userId): Promise<boolean>`, doc comment "THE ONLY definition"), `qa-review-lock.constant.spec.ts` (new, 12 cases)
- Red (Implementer, stub returning false): `Tests: 4 failed, 8 passed, 12 total`. (a) `Expected: true / Received: false`; (e) same; (g) `Expected number of calls: 1 / Received number of calls: 0`; string/boolean case `Expected: true / Received: false`
- Falsifier mutations (temporary, restored, verified with `cmp`):
  - M1, drop `rbu_active > 0` → (b) and "inactive role-1 + active role-2" fail (2 failed)
  - M2, drop the null-scope check → (c) ×3 and "role 1 only on a scoped row" fail (4 failed)
  - M3, drop user-active → (d) fails (1 failed)
- Implementer verification: `Tests: 12 passed, 12 total`; `npm run build` exit 0; `npx eslint "src/shared/**/*.ts" --quiet` exit 0
- Evidence re-run (Leader inline, non-author): `npx jest --testPathPattern "qa-review-lock.constant" --coverage=false` → `Tests: 12 passed, 12 total` → **VERIFIED**
- Reviewer (opus): **PASS**, no issues. The helper matches DD-1 term by term. INNER vs LEFT JOIN gives the same answer. NULL scope columns and NULL role both fail closed, as in the reference. The SQL binds the user id, and the helper only adds the `rbu.active` filter on top of the `validationRolePermissions` admin branch, so it leaks no authorization

**Implementer assumptions / issues:**
- The tasks.md red command `npx jest src/shared --testPathPattern qa-review-lock` matches the whole `src/shared` suite: the positional pattern is OR'd with the flag. The Implementer used `npx jest --testPathPattern "qa-review-lock.constant" --coverage=false`.
- A missing or null `userId` yields no rows and returns false. The DD-3 fail-closed check on `request.user` stays with PAU-T-2 and PAU-T-3.

**ADVISORY (4R, recorded only)**

- Reliability: no test pins `role: null` → false (it depends on `Number(null) === 0`).
- Risk: the server coverage config excludes `*.constant.ts`, so this authorization helper never shows in coverage or Sonar gates. The placement follows design § 4.
- Readability: `rows ?? []` would throw on a non-array result. TypeORM always returns an array for SELECT.

**spawns:** implementer 52 calls, 173,699 tokens, ended complete; reviewer not reported by host, ended complete

**Running totals vs budget:** tasks 3/7 (tripwire 9) · LOC +596 / −74 (345 T-4 + 71 T-6 + 180 T-1, code + tests) (tripwire ~650) · review rounds 3 (tripwire 11)

### PAU-T-5 — Sidebar buttons, AI review and admin notice

| Field | Value |
|---|---|
| Final status | PASS |
| Date | 2026-11-30 |
| Attempts | 1 |
| Skills / effort | `angular-developer` (task list) · effort `medium` |
| Requirements covered | PAU-R-4 (admin view, "BUT not the non-admin text", member view), DD-7b, DD-9; P-12 settled |

**Attempt 1**

- P-12 settled. `grep -rIl "app-panel-menu" --include=*.html --include=*.ts` under `onecgiar-pr-client/src` finds only the selector definition in `panel-menu.component.ts`. `PanelMenuComponent` is only declared in `result-detail.module.ts` and imported in `result-detail.component.spec.ts`. It is never rendered, so the legacy locks are dead code and the scope does not change
- files changed: `onecgiar-pr-client/src/app/pages/results/pages/result-detail/components/result-sections-sidebar/result-sections.service.ts` + `.spec.ts`, `result-sections-sidebar.component.ts` / `.html` / `.spec.ts`, `result-sections-sidebar/CLAUDE.md` (`Verified:` stamp); new `src/app/internationalization/result-sections.copy.ts`
- Red: no red run before the code was written (Implementer deviation, the code came first). The falsifier ran against the post-change code: with the admin guard in `lockedByQa` removed, `Tests: 2 failed, 61 passed, 63 total`. "admin: Unsubmit enabled, admin notice shown, non-admin notice absent" `Expected: false Received: true`; "admin + Editing: Submit and AI review are not blocked by QA" `Expected: false Received: true`. Restored
- Implementer verification: `npx jest result-sections --no-coverage` → `Tests: 87 passed, 87 total`; `npm run build` exit 0
- Evidence re-run (Leader inline, non-author): same jest → `Test Suites: 2 passed, 2 total` / `Tests: 87 passed, 87 total` → **VERIFIED**
- Reviewer (opus): **PASS**. The Reviewer traced the falsifiers itself. Leaving the global `in_qa` branch in place, or calling the util without the flag, each turns an admin test red, because every admin case runs with the global `in_qa` on. `aiReviewDisabled` stays locked for non-admins. The notice text matches requirements.md character for character. The non-admin notice is hidden for an admin, and non-admins fail closed. The i18n and folder-docs rules are met

**ADVISORY (4R, recorded only)**

- Readability: two lines in `result-sections-sidebar/CLAUDE.md` are stale. The Trampas line "El lock de QA necesita las dos banderas…" has been wrong since P2-3912 and now also omits the admin exception. The Contrato line on `RolesService.isAdmin` could mention the QA escape (DD-7b).
- Readability: `showAdminQaNotice` repeats the `lockedByQa` predicate. A shared private getter would stop the two drifting apart.
- Reliability: the admin notice also shows for an In QA result in Editing or Quality Assessed, where "you can unsubmit" does not apply. PAU-R-4 sets no status condition, so this is not a violation.
- Risk: the client path only affects the UI. Authorization comes from the server tasks (PAU-T-2, PAU-T-3).

**spawns:** implementer 28 calls, 138,518 tokens, ended complete; reviewer not reported by host, ended complete

**Running totals vs budget:** tasks 4/7 (tripwire 9) · LOC **+698** / −78 (tripwire ~650, **exceeded**) · review rounds 4 (tripwire 11)

## Budget tripwire: after PAU-T-4, PAU-T-6, PAU-T-1, PAU-T-5

| Measure | Budget (design § 12) | Tripwire | Actual after 4 of 7 tasks |
|---|---|---|---|
| Tasks | 7 | 9 | 4 done, 3 pending (PAU-T-2, PAU-T-3, PAU-T-7) |
| LOC (code + tests) | ~480 | ~650 | **+698 / −78** (T-4 345, T-1 180, T-5 102, T-6 71) |
| Review rounds | 8 | 11 | 4 |

Cause: the tests run larger than estimated. PAU-T-4 alone is +345 lines, of which about 2/3 are specs for the deferred role-refresh race, as DD-8 and the disqualifier require. PAU-T-1 has 120 spec lines for the 12 predicate cases. Every task passed on its first attempt, so rework is not the cause.

Projection: PAU-T-2 and PAU-T-3 (both size M, server, with specs on both unsubmit paths and the guard) likely add 300–450 lines, for a final total of about 1,000–1,150. PAU-T-7 is manual.

Status: **stopped for the user** (budget tripwire; the user's "continue to the end" covers routine gates only). PAU-T-2 and PAU-T-3 have not started.

**User decision (2026-11-30):** "Seguir con T-2 y T-3". The LOC overrun is accepted and the tripwire re-baselined to ~1,200 (`design.md` § 12, `tasks.md` § 1).

**User decision on the PAU-T-4 spec tension (2026-11-30):** "Corregir la spec". Execute-time spec edits (they record the existing rule; no approved requirement changes meaning):
- `tasks.md` PAU-T-4 Tests: "non-admin on a closed phase → stays read-only; admin on a closed phase is unchanged (editable, existing rule)".
- `design.md` § 8 DD-8: the parenthetical now reads "discontinued, AVISA; the closed phase keeps its existing admin rule".
- Carried to the next Reviewer brief as a named conformance check.

### PAU-T-2 — Admin unsubmit while In QA, `in_qa` kept (server)

| Field | Value |
|---|---|
| Final status | PASS |
| Date | 2026-11-30 |
| Attempts | 1 |
| Skills / effort | `nestjs-expert`, `tdd` (task list) · effort `high` (authorization + write path). Run in parallel with PAU-T-3 in the same package; both were told not to run `npm run build` (shared `dist/`). The Leader built once after both landed |
| Requirements covered | PAU-R-1 (W1/W2, non-admin, IPSR, "not without justification", "MUST leave `in_qa = 1`"), PAU-NFR-2, PAU-NFR-4, DD-4, DD-5 |

**Attempt 1**

- files changed: `onecgiar-pr-server/src/api/results/result.repository.ts` (`unsubmitAsAdmin`: `UPDATE result r SET r.status = 0, r.status_id = 1 WHERE r.id = ?`) + `result.repository.spec.ts`; `api/results/submissions/submissions.service.ts` (private `_unsubmitResultRow`: `isActiveGlobalAdmin(this._roleByUserRepository, userId)`, then `unsubmitAsAdmin` or `unsubmitUnlessUnderQaReview`, used by both paths after the role gate and the justification check) + `submissions.service.spec.ts`; one `_roleByUserRepository.query` stub line in `api/qa-catalog/qa-release.unlocks-editing.spec.ts` (a listed consumer)
- Red (after `unsubmitAsAdmin` existed, before routing): admin + In QA on both paths and the IPSR detail case → `Expected: 200 / Received: 409` (3 failed, 19 passed)
- Falsifiers:
  - A, admin routed to the guarded method → `Tests: 3 failed, 19 passed`, `Expected: 200 / Received: 409`
  - B, `, r.in_qa = 0` added to the SET → the exact-SQL assertion fails
  - Both restored (verified with `cmp`)
- Implementer verification: `submissions.service.spec.ts` 22 tests PASS, ip-emails PASS, `result.repository.spec.ts` PASS, `tsc --noEmit` exit 0, eslint exit 0. Consumer `qa-release.unlocks-editing.spec.ts` red at :126 (PAU-T-3's General Information change; resolved by PAU-T-3 attempt 2)
- Evidence re-run (Leader inline, non-author), after PAU-T-3 attempt 2:
  - the combined command below → `Test Suites: 8 passed, 8 total` / `Tests: 251 passed, 251 total`
  - `npm run build` → exit 0
  - eslint on the 9 touched server files → exit 0
  - **VERIFIED**

  The first re-run, before PAU-T-3 attempt 2, gave 244 passed / 1 failed (the PAU-T-3 consumer red). A second re-run was killed by the host for low memory (runtime event, rerun with `--maxWorkers=2` on the user's OK). Combined command: `npx jest src/api/qa-catalog/qa-release.unlocks-editing.spec.ts src/api/results/submissions src/api/results/result.repository.spec.ts src/shared/guards/qa-review-lock.guard.spec.ts src/api/results/results.service.qa-lock.spec.ts src/shared/constants --coverage=false --silent --maxWorkers=2`
- Reviewer (opus): **PASS**, no issues
  - A non-admin cannot reach `unsubmitAsAdmin`: it sits behind the role gate, the justification check, and `isActiveGlobalAdmin(...) === true`.
  - A lookup that throws stops before any UPDATE, and the existing catch returns an error, so nothing is unsubmitted.
  - `in_qa` is never written, and `unsubmitUnlessUnderQaReview` is pinned byte for byte. The justification check runs before any UPDATE, and the `submission` row is unchanged on both paths.
  - DD-3's "admin check only when locked" is written for saves. The task text sets the unsubmit order, and the implementation follows it.

**Decisions / issues:**
- The helper's executor is `_roleByUserRepository`, which keeps the admin SELECT apart from the fake UPDATE database in the existing specs.
- The admin SELECT runs before every unsubmit, in or out of QA, as the task text orders. That is one indexed SELECT on a rare manual action.
- `submissions/CLAUDE.md` was not edited; its content is about emails.

**ADVISORY (4R, recorded only)**
- Risk/Resilience: the admin path has no QA or version predicate, so a wrong role lookup would write silently. A cheaper order would be the guarded UPDATE first, then the admin check only on 0 rows, but that changes the task's order and would need a spec note.
- Reliability: `getResultById` is dereferenced before its `!result` check in both methods (existing code).

**spawns:** implementer 112 calls, 206,343 tokens, ended partial (Not Done: consumer red owned by PAU-T-3; jest under parallel load was slow, which inflated the call count past the 60 bound); reviewer 6 calls, 107,723 tokens, ended complete

### PAU-T-3 — Admin saves sections while In QA: guard + General Information (server)

| Field | Value |
|---|---|
| Final status | PASS (attempt 2) |
| Date | 2026-11-30 |
| Attempts | 2 |
| Skills / effort | attempt 1: `nestjs-expert`, `tdd` · `high`. Attempt 2: `nestjs-expert`, `systematic-debugging` (Leader deviation: the rework was a root-cause hunt, not test-first work) · `xhigh` (bumped one level after the FAIL) |
| Requirements covered | PAU-R-2 (main, non-admin, "not dependent on the route"), PAU-NFR-3, DD-2, DD-3, DD-6 |

**Attempt 1**

- files changed: `onecgiar-pr-server/src/shared/guards/qa-review-lock.guard.ts` + spec; `api/results/results.service.ts` + `results.service.qa-lock.spec.ts`
- Red (before the code): service admin case `Expected: not "This result is under QA review…"`; guard admin `Received promise rejected instead of resolved`; guard non-admin `Expected length: 1 / Received length: 0`; guard `bodyArrayKey` admin rejected
- Falsifiers:
  - admin check moved before the lock query → 5 reds (`Expected length: 0 / Received length: 1`, …)
  - return true when `request.user` is missing → `Received promise resolved instead of rejected`
- Implementer verification: own specs 89/89; the 13 `overrideGuard` consumer specs 144/144; tsc and eslint green. It did not run consumer `qa-release.unlocks-editing.spec.ts`
- Evidence re-run (Leader, non-author): **MISMATCH**, an implicit FAIL that consumed an attempt:

```
● QA release (not_qaed) unlocks editing and unsubmit › locks while In QA, and the not_qaed release clears in_qa so editing and unsubmit work again
  Expected: 409
  Received: undefined
Test Suites: 1 failed, 7 passed, 8 total
Tests:       1 failed, 244 passed, 245 total
```

**Attempt 2** (fresh Implementer, the full FAIL output verbatim, Attempt History)

- Root cause, two parts:
  - The consumer spec's service double lacked `_dataSource`, so the helper threw a TypeError, the catch turned it into `status: undefined`.
  - A real production gap: any throw in the admin lookup escaped the 409 (a 500 through the service catch, a raw 500 from the guard). It never got past the lock and wrote nothing.
- Fix:
  - The guard (`isGlobalAdmin()`) and the service (`isGlobalAdminForQaLock()`) now treat a bad user id or a throwing lookup as non-admin. They log a warning and answer 409.
  - The guard gains a `Logger` field (not a constructor parameter).
  - The consumer spec gains a `_dataSource` double for a non-admin; its assertions are untouched.
  - New tests: lookup-throws in both the guard and the service, plus no user / no id / id 0 / non-numeric id in the service.
- Red of the new tests on the pre-fix code:
  - service `Expected: 409 / Received: undefined`
  - guard `Expected: ConflictException / Received: [Error: ER_LOCK_DEADLOCK…]`
- Implementer verification: the combined command → `Tests: 251 passed, 251 total`. The 13 consumers pass (the KP controller spec timed out once under parallel load and passes 18/18 alone). tsc and eslint exit 0.
- Evidence re-run (Leader, non-author): same as PAU-T-2 above. 251/251, build exit 0, lint exit 0 → **VERIFIED**
- Reviewer (opus): **PASS**, no issues
  - Every path fails closed: missing user or id, id 0, non-numeric id, or a throwing lookup is non-admin and gets 409. No path returns true for a non-admin.
  - Lock check first in both the guard and the service (DD-3), and the admin query does not run when the result is unlocked (tested). No constructor change (DD-2).
  - The warning logs a fixed text plus `error.message`: no token, request, headers or user id (`.cursorrules`).
  - Nothing contradicts the amended DD-8 (client only).

**Issues (pre-existing, not caused by this spec):** `create-result-from-framework.provenance.spec.ts` fails at load in `node_modules/buffer-equal-constant-time` on Node v26.13.1 (`SlowBuffer` undefined).

**ADVISORY (4R, recorded only)**
- Readability: the guard's `isGlobalAdmin` and the service's `isGlobalAdminForQaLock` are near duplicates. A shared fail-closed wrapper next to `isActiveGlobalAdmin` would stop them drifting.
- Risk: a lookup failure now shows an admin the QA-locked 409, which can hide a DB outage. Watch the logged warning in monitoring.
- Reliability: the guard spec silences `Logger.prototype.warn` but never asserts it was called.

**spawns:** attempt 1 implementer 84 calls, 186,125 tokens, ended complete (the Leader re-run then found the MISMATCH); attempt 2 implementer 66 calls, 197,141 tokens, ended complete; reviewer 5 calls, 79,243 tokens, ended complete

## Budget tripwire (second): after PAU-T-2 and PAU-T-3

| Measure | Re-baselined tripwire | Actual |
|---|---|---|
| Tasks | 9 | 6 of 7 done; PAU-T-7 is manual |
| LOC (code + tests) | ~1,200 | **+1,289** (T-4 345, T-3 346, T-2 245, T-1 180, T-5 102, T-6 71) |
| Review rounds | 11 | 6 Reviewer verdicts + 1 implicit FAIL = 7 |

Cause: the server tests (both unsubmit paths, guard targets) and the PAU-T-3 rework's fail-closed tests. The user stopped on this tripwire and chose "Aceptar y cerrar T-2/T-3" (2026-11-30). The LOC tripwire is re-baselined to ~1,400 (`design.md` § 12). The closing work is verification and review only; no new code was added after the stop.

## Deployment to TEST (2026-11-30, user request)

- The user asked to deploy the changes to the testing environment. TEST deploys only from `performance-refactor` (`.github/workflows/reporting-tool-dev-cicd.yml`).
- The spec branch was rebased onto `origin/performance-refactor`, which already carried the two spec commits; the tree was identical before and after. `performance-refactor` was then fast-forwarded from `44266c9c3` to `3ee6b5902`. No merge commit, no migration.
- Pipeline run `46548953447` (https://github.com/AllianceBioversityCIAT/onecgiar_pr/actions/runs/46548953447): **success**. Every job passed: backend checks (lint, tests), frontend checks (lint, typecheck, tests), publish images, and the Jenkins hand-over `prms-reporting-tool-dev-cd`.
- Next: PAU-T-7 on qatest (manual, HITL).

## PAU-T-7 — End-to-end check on prtest (in progress, 2026-11-30)

Run by the Leader through Claude in Chrome on https://prtest.ciat.cgiar.org, signed in as the user's account (Santiago Sanchez, user id 575). The user approved the data changes on 8591 in chat. GIF: `pau-t7-admin-unsubmit-edit-8591.gif` (browser downloads folder).

| Step | Observed | Verdict |
|---|---|---|
| Deploy landed | The sidebar of 8591 shows the PAU-T-5 admin notice "Under QA review. As admin you can unsubmit to apply the PPU changes; submit again when done." That text exists only in this change | ✅ |
| (2) 8591 In QA | Status SUBMITTED, and the page shows the admin QA notice (rendered only when the result is In QA) | ✅ (already `in_qa = 1` on prtest; no SQL needed) |
| (3a) Admin unsubmit while In QA | *Unsubmit result* enabled. Justification "PAU-T-7 validation: PPU applies changes" → "Success. The result has been unsubmitted." → status EDITING | ✅ PAU-R-1 (server PAU-T-2 + client PAU-T-4/T-5) |
| (3a') `in_qa` kept | After the unsubmit and after a reload, the admin QA notice is still shown, so the result is still In QA | ✅ (UI evidence; SQL confirmation pending) |
| (3b) Admin edits a section while In QA | Title changed to "bilat check [PAU-T-7]" + Save draft; after a full reload the header reads "bilat check [PAU-T-7]" | ✅ PAU-R-2 (General Information path, server PAU-T-3) |
| (3c) Admin fills the sections while In QA | On the user's request, filled the 5 sections with test data and saved each one ("Section saved successfully"): General information (description, lead contact, 5 impact tags = Not Targeted), Contributors & partners (contribution 1, CIMMYT, partners not applicable, No/No), Geographic location (Global), CapSharing (1/1/0/0, short-term, virtual, No). Result: 5 of 5 complete | ✅ PAU-R-2 (guarded save routes, server PAU-T-3) |
| (3d) Admin submits again | *Submit result* enabled for the admin while In QA. Comment "PAU-T-7 validation: PPU resubmits after changes" gave "Success. The result has been submitted." After a reload: status SUBMITTED, *Unsubmit result* enabled, admin QA notice still shown (still In QA) | ✅ PAU-R-3 (in_qa kept; SQL confirmation pending) |
| (1) P-8 Nicoleta | Confirmed by the user (2026-11-30): "Si Nicoleta es Admin" | ✅ P-8 settled (user-stated) |
| (4) Member refused | Confirmed by the user (2026-11-30): "Si sigue bloqueado el unsubmit" for a non-admin | ✅ PAU-R-1 non-admin scenario |
| (5) PPU Done → Quality Assessed | Not possible now. The user deleted the QA data for this timeline, so a new timeline starts; there is no PPU case on 8591 to mark Done | ⏸ deferred to the next round-2 run on the new timeline |
| (6) Follow-up query | Not run (needs DB). After the resubmit 8591 is Submitted, so the query should NOT list it (its latest `submission` row is the submit) | ⏸ |

Current data state on prtest: 8591 is SUBMITTED (`status_id = 3`), still In QA per the UI, titled "bilat check [PAU-T-7]", with all 5 sections filled with test data. `submission` rows by user 575: one unsubmit, then one submit. It is ready for the PPU's last Done in QA (step 5). GIFs: `pau-t7-admin-unsubmit-edit-8591.gif`, `pau-t7-admin-resubmit-8591.gif`.

## Decisions after PAU-T-7 browser run (user, 2026-11-30)

- **QA snapshot refresh stays out of scope.** QA keeps a write-once snapshot per round, and a round-2 membership is never reloaded. The snapshot is taken by the QA load/sync after the program re-submits at step 2, together with `changed_fields`. A change made in Reporting during steps 3–4 is therefore not visible to QA. If that is ever needed, it is new development in `onecgiar_qa` (an admin "refresh snapshot" action), not part of this spec.
- **Process rule instead of option C:** while a result is In QA, only a global admin can unsubmit, edit or submit it (this spec). Admins apply PPU changes only at step 5. Restricting the bypass to Pending PPU (proposal option C) is not needed; risk R1 stays accepted.
- **Recommendation for QA:** run the round-2 sync after step 2 closes, so every re-submitted result is included in the step-3 snapshot.
- **8591 on prtest is test data.** It was edited at step 3 on purpose for PAU-T-7 (title "bilat check [PAU-T-7]", all sections filled with test values) and re-submitted. QA still shows its step-3 snapshot.

## Validation remediation (2026-11-30, user: "corrige todo lo de documentos y archiva")

`validation-report.md`: PASS with warnings (48 PASS · 11 WARN · 0 FAIL). Document fixes applied:

| Warning | Fix |
|---|---|
| W-4 | `follow-up-query.sql` is 71 lines, not 80. The running totals are corrected (+416, +596, +698), the second tripwire reads +1,289, and the `design.md` re-baseline note matches. After `/akili-test` (+350 test LOC) the total is about +1,639, over the ~1,400 tripwire. That growth is tests only, added after execute, and is recorded here; it is not a stop |
| W-5 | `test-report.md`: 11 new client tests, not 10 |
| W-6 | Step (6) note: after the resubmit, 8591 is NOT listed by the follow-up query |
| W-7 | `tasks.md` status set to complete for code; P-8 checked; the DoD boxes of T-1…T-6 checked; `requirements.md` status set to approved |
| W-9 | `result-sections-sidebar/CLAUDE.md`: the QA-lock notes are rewritten (the server also blocks via `unsubmitUnlessUnderQaReview` / `isActiveGlobalAdmin`; the admin exception, DD-7b) and the `Verified:` stamp is updated |

Accepted as follow-ups, handled at archive: W-1 / W-11 (PPU Done → Quality Assessed on the new QA timeline), W-2 (CI on the test-only commits runs on the next `staging` push), W-3 (run `follow-up-query.sql` read-only on TEST), W-8 (QA repo `docs/qa-context.md:16`, the PPU corrects in Reporting), W-10 (a TRD / server-guide note for `isActiveGlobalAdmin`, applied on `staging`).
