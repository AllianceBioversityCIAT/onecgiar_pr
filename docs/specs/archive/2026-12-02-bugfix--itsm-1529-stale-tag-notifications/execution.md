# Execution — Stale "tagged" notifications after an untag

## Document Control

| Field | Value |
|---|---|
| Spec path | `bugfix/itsm-1529-stale-tag-notifications` |
| Approval Mode | `gated` (proposal Document Control) |
| Branch | `qa-development-2026-ss` (user decision 2026-12-02: "trabajala en esta misma rama mia local"). Supersedes the tasks.md pre-flight item "a new `bugfix/itsm-1529-stale-tag-notifications` from `qa-development-2026-ss`" |
| Leader | Claude Code, `opus` (T1) |
| Implementer / Reviewer | `.claude/agents/akili-implementer.md` (`sonnet`, T2) / `.claude/agents/akili-reviewer.md` (`opus`, T3). author ≠ auditor holds |
| Budget (design §1) | 5 tasks · ~1100 LOC · 6 review rounds |
| Started | 2026-12-02 |

## Pre-flight (2026-12-02)

- **In-flight spec conflict check:** `grep -rl "notification.service\|result-tagged-notification" docs/specs --include=tasks.md`, excluding `archive/` → this spec, plus `notifications/bilateral-contributor-tagging` (status `in-progress`, only `BCT-T-7` `[~]` left). BCT-T-7 is docs (`bilateral-result-summaries.en.md`) and manual gates only, and does not edit the notification module. No conflict.
- **Migration serialization:** T-2 and T-4 carry migrations; they run one at a time (T-3 and T-4 are serialized).
- **Persona drift (`akili doctor --agents`, akili-specs v2.47.0):** implementer and reviewer are current. Leader `primary-instructions` and tester `prove-behavior` are OUTDATED; tester `context-alignment` is CUSTOM-EDITED. The `AGENTS.md:270` Skill Map row `nestjs-expert` is RETIRED (replace it with `nestjs-feature` plus the official set). `.agents/` and `AGENTS.md` are shared files, so these are **pending for `staging`** (`akili doctor --agents --fix` there) and are not edited on this branch.
- **Kaizen:** `docs/specs/kaizen-log.md` does not exist, so there are no Active Lessons to carry.
- **Local Node:** v26.13.1. T-3's full-suite gate runs on Node 20 or in CI (see `bugfix/contribution-decision-authorization` execution.md).

## Task Execution History

### STN-T-1 — Regression tests at every read site and at the dedup — PASS

- **Date:** 2026-12-02 · **Final status:** PASS (attempt 1 of 3) · **Effort:** high (Leader choice: seam tests whose red must come from the right assertion)
- **Skills:** `tdd`, `nestjs-testing` (as listed in the task; no deviation)
- **Requirements covered:** STN-R-1, R-2, R-4, R-8 (seam level); AC-1, 3, 6, 13 (seam level)
- **Attempt 1**
  - Files changed: `onecgiar-pr-server/src/api/notification/notification.service.spec.ts` (+174, 6 cases), `onecgiar-pr-server/src/api/notification/services/result-tagged-notification.service.spec.ts` (+23, 1 case plus `import { FindOperator } from 'typeorm'`). No production file.
  - Baseline (Falsifier): `grep -rc "results_center_id\|result_by_project_id" src/api/notification/` → 0 in all 17 files, before any edit.
  - Red run, `npx jest src/api/notification --silent=false -t "STN"` (in each case the presence assertion runs first and passes):
    | Site | Presence assertion (passes) | Red, verbatim |
    |---|---|---|
    | 1 history `find` | `history` `toHaveLength(1)` | `Expected path: "results_center_id"` / `Received path: []` |
    | 2 pending `find` | `toHaveLength(1)` | `Expected path: "results_center_id"` / `Received path: []` |
    | 3 `countPendingUpdates` | result-scoped `count` `toHaveLength(1)` | `Expected path: "results_center_id"` / `Received path: []` |
    | 4 pop-up `find` | `toHaveLength(1)` | `Expected path: "results_center_id"` / `Received path: []` |
    | 5 recent activity base query | `baseQb.where`, `baseQb.getMany` called | `Expected substring: "results_center_id"` / `Received string: "notification.notification_level = :levelId AND result.is_active = :resultActive AND notification.target_user = :userId"` |
    | 6 global feed `MAX()` subquery | `maxQb.select('MAX(notification.notification_id)', 'notification_id')`, `maxQb.getRawMany`, `baseQb.getMany` called | `Expected substring: "results_center_id"` / `Received string: "notification.notification_level = :levelId AND notification.result_id IS NOT NULL"` (captured from the `MAX()` builder, DD-6/JD-8) |
    | Dedup `getAlreadyNotifiedUserIds` | `notificationRepo.find` `toHaveBeenCalledTimes(1)` | `Expected path: "results_center_id"` / `Received path: []` |
  - Summary run: `npx jest src/api/notification --silent --reporters=summary` → `Tests: 7 failed, 194 passed, 201 total` (the 7 are the STN cases; every existing test green; no `toEqual` pin edited). `Test Suites: 3 failed, 1 passed, 4 total`.
  - eslint `--quiet` on both spec files: clean.
  - Evidence re-run (Leader inline, non-author): **VERIFIED**. Same summary counts and the same 7 red lines. `npx jest src/api/notification/notification.module.spec.ts` alone → `TypeError: Cannot read properties of undefined (reading 'prototype')` at the `@nestjs/jwt` import (via `jwa` → `buffer-equal-constant-time`), `Tests: 0 total`: a Node v26 import failure, independent of this diff.
  - Reviewer (`opus`): **PASS**. Each case hits the P-13 site (checked against `notification.service.ts`); presence assertion before the red one; site 6 reads only the `MAX()` builder; no pin or production change; compiles today; a one-column or relation-filter predicate cannot turn a case green.
- **Presence-assertion limit (DoD):** these cases prove the predicate is wired into each query, not that the SQL hides rows, because TypeORM is mocked. The behaviour proof is STN-T-3's local DB check and Falsifier 3, and STN-T-5 on PRTest.
- **Not Done / Assumptions (Implementer, verbatim summary):** no owed items and no blocker. The cases use column names and `FindOperator` type `'raw'` only. Site 3 selects the result-scoped `count` by its `not` type operator. Site 6 runs through `getRecentResultActivity` with `InitiativeByUser` → `[]`. The dedup case calls the private method via `(service as any)`. Sites 5 and 6 read SQL from `where`/`andWhere` only, which matches design §2 ("the same two conditions as `andWhere` clauses").
- **ADVISORY (Reviewer, never gating):**
  - RELIABILITY: `makeBuilder` has no `setParameter(s)`/`orWhere`/`leftJoin`/`subQuery`/`getQuery`, and site 6 expects exactly two `createQueryBuilder` calls in order. If T-3 builds the EXISTS through another builder or `Brackets`, sites 5/6 fail with a TypeError instead of on the assertion. T-3 should keep plain `andWhere(sql, params)` strings (design §2) or extend the mock in the same commit. **Carried into the STN-T-3 brief.**
  - RISK: these cases check only the operator type and column names, not the "exists AND is_active" logic. That is covered by T-3 Falsifier 3 and the local DB check. **Carried into the STN-T-3 brief.**
  - READABILITY: the dedup case reaches a private method through `(service as any)`.
- **Decisions:** the Reviewer got the 222-line diff as a scratchpad file path rather than inline (within the 300-line inline band). This was a Leader economy choice and does not change what was reviewed.
- **Issues:** the working tree also holds changes from another session (`onecgiar-pr-client/.../bilateral-results-list.component.spec.ts`, untracked `bilateral-results-list.mds-export.spec.ts`). They were not touched and are not in this commit.
- **spawns:** implementer 17 calls, 120041 tokens, ended complete; reviewer 14 calls, 73117 tokens, ended complete
- **Running totals vs budget:** tasks 1/5 · LOC 197/~1100 · review rounds 1/6. Within budget.

### STN-T-2 — Link columns, emit-time binding and the dedup predicate — PASS

- **Date:** 2026-12-02 · **Final status:** PASS (attempt 1 of 3) · **Effort:** xhigh (Leader choice: migration-bearing and changes a dedup another spec relies on; `max` is barred on T2)
- **Skills:** `nestjs-feature`, `nestjs-data`, `nestjs-testing` (as listed; no deviation)
- **Requirements covered:** STN-R-3 (no new row on reactivation, asserted), STN-R-5, STN-R-8 (all scenarios, plus the new rejected-resubmission scenario); AC-7, 13, 14
- **Environment:** the `.env` DB is a remote server of unknown environment and was **not** touched. The user installed WSL so Docker could run, and the migration gate ran on a disposable `mysql:8.0` container (`prms-stn-mysql`, `127.0.0.1:3317`, schema `prdb`; the password lives only in a scratchpad file).
- **Attempt 1**
  - Files changed: `src/api/notification/services/result-tagged-notification.service.ts` (+81/-1), `…/result-tagged-notification.service.spec.ts` (+323), `src/api/notification/notification.service.spec.ts` (+73), `src/api/notification/entities/notification.entity.ts` (+23), `src/api/notification/notification.service.ts` (+20), `src/api/bilateral/bilateral.service.spec.ts` (+5, a minimal arity update to one `emitResultNotification` pin, inside the task's Consumers list); new `src/api/notification/tagged-link-visibility.ts` (find and QueryBuilder forms; the QueryBuilder form is unused until T-3) and `src/migrations/1793900000000-STN-NotificationTaggedLinkColumns.ts`.
  - **P-8 (settled):**
    - `bilateral.service.ts:5576`, `:5964`, `:6083`: look up without an `is_active` filter and reactivate. No insert.
    - `bilateral-center.service.ts:586` inserts for a brand-new result. `:2356` looks up and inserts only when nothing is found.
    - `results-knowledge-products.service.ts:1778` loads only active rows, so it can insert for a pair that only has an inactive row (rare).
    - **`bilateral.service.ts:4288` (`saveResultProject`) plain-inserts.** On a rejected-result resubmission, `bilateral-resubmission.service.ts:1008` first deactivates every `results_by_projects` row, so each pair gets a new id once per resubmission. This is not a delete and re-insert on every save, so the Pivot stop did not fire. The consequence is a spec tension; see Decisions.
  - **BCT post-commit (settled):** every `notifyBilateralContributorsOnSubmission` path runs after the commit (ingest `bilateral.service.ts:~764`, resubmission `bilateral-resubmission.service.ts:580`, centre form `bilateral-center.service.ts:2607`) and reads through plain repositories. The doc comment at `result-tagged-notification.service.ts:170-171` holds.
  - Red run (`predicted — greenfield artifact`, observed): the new cases against the pre-change source gave 10 failed / 57 passed. For example: `binds a direct Center tag…: Expected: {"resultsCenterId": 501} Received: undefined`; `a hidden row naming an inactive link does not block…: Expected: [21] Received: undefined`; `re-activating the same link creates no new row (AC-14, STN-R-3): Expected: 0 Received: 1`; the T-1 dedup case `Expected path: "results_center_id" Received path: []`.
  - Mutations (each applied, observed red, reverted; files byte-identical afterwards):
    1. Drop `taggedLink` from the emit call → 8 failed. Example: `binds a direct project tag…: Expected: {"resultByProjectId": 601} Received: undefined`, and likewise for BCT project 603, BCT Center 503, and the unbound case `{"resultByProjectId": null}`.
    2. Drop the dedup predicate → 4 failed: the T-1 dedup case, `a hidden row naming an inactive link does not block…` (`Expected: [21]`), `a hidden Center row does not block…` (`Expected: [11]`), and `re-activating the same link…` (`Expected: 0 Received: 1`). The `find` mock honours the `Raw` keys (Disqualifier met).
    3. `ids[0]` instead of the lowest id → 1 failed: `binds the lowest id and logs a count when several active links match (STN-P-5)` (`- "resultsCenterId": 4`; fixture `[{id: 9}, {id: 4}]`).
  - tsc falsifier: `result-tagged-notification.service.ts(402,9): error TS2345: Argument of type 'TaggedLinkReference' is not assignable to parameter of type 'number'.` Reverted; tsc clean.
  - Evidence re-run (Leader inline, non-author): **VERIFIED**. The 12 consumer suites by path gave `Tests: 6 failed, 1032 passed, 1038 total`. The 6 failures are exactly the T-1 reader cases for sites 1–6 (expected red until T-3). `npx tsc --noEmit` clean; eslint `--quiet` clean on the changed files.
  - **Migration gate (Leader, disposable MySQL):**
    - A full replay of all 509 migrations from scratch is not possible in this repo. First `Unknown database 'prdb'` (hardcoded schema); then, with the schema renamed, `Table 'result_toc_sdg_targets' already exists` (`CreateTableImpactAndSdg1690508892727`).
    - So the schema was built from the entities (`dataSource.synchronize()`, which stopped at an unrelated legacy FK, `center_code` vs `code`, after creating 211 tables including `notifications`, `results_center` and `results_by_projects`).
    - Migration A down → up → down → up → up: after each up, `int NULL` × 2, `IDX_notifications_results_center` / `IDX_notifications_result_by_project`, and 0 FKs. The second up is a no-op; down leaves no columns and no indexes.
    - `schema:log` → `total_diff_statements 315 | on_notifications 0` (the 315 are drift from the interrupted sync on other tables).
    - Falsifier: rename the entity `@Index` → `DROP INDEX IDX_notifications_results_center ON notifications` plus `CREATE INDEX IDX_notifications_results_center_RENAMED`. Entity restored byte-identical (`cmp`).
    - Script: scratchpad `stn-gate/gate.ts` (not committed).
  - Reviewers (parallel lens mode, migration-bearing), both `opus`:
    - **Spec + reliability + readability: PASS.** Emit argument spread like `review_history_id`; the 7 other callers are unchanged; lowest id via `Math.min`; count-only logs; the dedup uses two `Raw` keys; the predicate SQL matches design §2; `honouringFind` really filters; the bilateral pin change is a minimal arity update; no reader site is wired.
    - **Data/migration + risk: PASS.** Guards are parameterized and filter on `DATABASE()`; `down` order is right; no FK; the entity has no relation; the predicate is injection-safe; logs carry counts only. It raised a **SPEC TENSION** (below).
- **Decisions:**
  - **Spec tension → user decision (2026-12-02, at the STN-T-2 gate): "Accept and amend the spec".** The design's reversion challenge said "Holds: AC32", which is false for project rows on a rejected-result resubmission. The second Reviewer confirmed it at source: `bilateral-resubmission.service.ts:1008` deactivates, `bilateral.service.ts:5066` → `:4288` inserts, `:580` announces. STN-R-8 still holds (one visible row per link). Execute-time spec edits (Correction Closure sweep: grep `AC32`, `migration:check`, `P-8`, `P-26` across the spec folder; the diff of each amended document was read):
    - `requirements.md` STN-R-8: a new scenario, "Rejected bilateral result resubmitted with the same projects".
    - `design.md`: the reversion challenge "Holds" bullet corrected; P-8 and P-26 rows settled; premise count 26 · 23 · 3; §3 and §12 rows updated.
    - `tasks.md`: §7 pending item extended with the AC32 cross-reference for `staging`.
  - **Execute-time spec edit, P-26 mechanism:** `npm run migration:check` only counts migration files absent from the `migrations` table (`scripts/check-pending-migrations.ts`); it never diffs entities against the schema, so the task's falsifier could not work. Replaced by TypeORM `schema:log` in `design.md` (P-26, §3) and `tasks.md` (T-2 Migration gate and DoD; T-4 Migration gate and DoD). `migration:check:ci` stays as the CI pending-migration gate.
  - The Implementer was briefed with a hard no-DB limit, because the `.env` DB is a remote server of unknown environment. The Leader ran the migration gate once Docker was up.
  - Process slip: the Leader flipped `tasks.md` before writing this entry, noticed it, reverted the flip, wrote this entry, then flipped again. No commit happened in between.
- **ADVISORY (never gating):**
  - Falsifier 1's "one case per emitter" is covered through the service methods that partners save, IPSR and framework call (direct Center and direct project), plus BCT project and BCT Center. It is not covered in each caller's own suite.
  - A BCT row with no id binds `null` without the miss warning the direct flows log. Real rows always have a PK.
  - P-23 (`find` with `relations` plus a root-alias `Raw` key) is still proven only with mocks. **Carry it to T-3:** run one real `find` and `count` against the disposable MySQL.
  - Under the accepted behaviour, each reject/resubmit cycle leaves one more hidden row per owner-center user (bounded). T-5 should mention it.
  - Migration A has only been run on an entity-built schema. T-5 must confirm `migration:run` applies on PRTest's real history.
  - Readability: the two `resolveTaggedLink` branches are duplicated. The emit code uses truthy checks, so an id of 0 would be dropped (auto-increment never produces 0).
- **spawns:** implementer 66 calls, 224232 tokens, ended complete; reviewer (spec lens) 7 calls, 88999 tokens, ended complete; reviewer (data lens) 21 calls, 103611 tokens, ended complete
- **Running totals vs budget:** tasks 2/5 · LOC ~744 (197 + ~547 code and specs; spec-doc edits not counted)/~1100 · review rounds 3/6 (T-2 used two parallel lens verdicts). Within budget, but LOC is at about 68% after 2 of 4 code tasks. It is tracked at every finalize.

### STN-T-3 — The visibility predicate on all six read sites — PASS

- **Date:** 2026-12-02 · **Final status:** PASS (attempt 1 of 3) · **Effort:** high
- **Skills:** `nestjs-data`, `nestjs-feature`, `nestjs-testing` (as listed; no deviation)
- **Requirements covered:** STN-R-1, R-2 (including the named-project-only scenario), R-3, R-4, R-7; AC-1..6, 11. P-23 settled.
- **Attempt 1**
  - Files changed: `onecgiar-pr-server/src/api/notification/notification.service.ts` (+21/-1: import; `...taggedLinkVisibilityFindWhere()` at the history `find` inside `applyKeysetCursor`, at `buildPendingWheres().resultScoped` (which feeds the pending `find` and `countPendingUpdates`) and at the pop-up `find`; two plain `andWhere` strings from `taggedLinkVisibilityConditions('notification')` at `buildResultNotificationBaseQuery` (defensive) and inside the global feed's `MAX()` subquery before `groupBy`, per DD-6), `…/notification.service.spec.ts` (+39/-0: one `toEqual` pin gains only `results_center_id`/`result_by_project_id: expect.any(FindOperator)`; a new `predicate SQL text` describe with 2 cases). The P-24 reads (`findOne` at emit, `updateReadStatus`, `updateAllReadStatus`) stay unfiltered. The helper is unchanged.
  - Green run: `npx jest src/api/notification --silent --reporters=summary --forceExit` → `Tests: 217 passed, 217 total` (all 7 T-1 cases green). `Test Suites: 1 failed, 3 passed`: the failure is `notification.module.spec.ts`, which fails at import under Node v26 (`@nestjs/jwt`, 0 tests).
  - Mutations (each applied, observed red, reverted):
    1. Predicate removed from `buildPendingWheres` → `Tests: 3 failed, 119 passed, 122 total` (`T6: scope=pending without limit keeps the legacy shape…`, `site 2 pending find…`, `site 3 countPendingUpdates…`).
    2. Predicate only on the base query, not in `MAX()` → `Tests: 1 failed` (`site 6 global feed MAX() subquery references both link columns (STN-R-4, DD-6)`).
    3. `EXISTS` removed from the center predicate ("NULL OR active") → `Tests: 2 failed` (`predicate SQL text › QueryBuilder form…`, `predicate SQL text › find form…`).
  - **Behaviour check (disposable MySQL 8, real `NotificationService` with real repositories; only the socket and share-request services stubbed; scratchpad `stn-gate/behaviour.ts`):**
    - Seed for user 1, result 1. Center links 11 (active) and 12 (inactive); project links 21 (project 100, active) and 22 (project 101, inactive). Rows: A bound to 11; B bound to 12 (read); C bound to deleted id 13; D bound to 21; E bound to 22; F bound to deleted id 23; G unbound tagged; H non-tagged; I newest, read, bound to deleted id 13.
    - Leader re-run, verbatim: `[before] updates.status=200 pending(4)=A_center_active,D_proj_active,G_unbound_tagged,H_non_tagged` · `[before] viewed(0)=(none)` · `[before] attention-counts.status=200 unreadUpdates=4 (list unread length=4)` · `[before] pop-up.status=200 (4)=A_center_active,D_proj_active,G_unbound_tagged,H_non_tagged` · `[before] recent-activity.status=200 (1) ids=42` (H; the newer row bound to a deleted link does not mask it) · `[before] paged pending(4)=…same 4`.
    - `[after reactivate 12 and 22] pending(5)=A_center_active,D_proj_active,E_proj_inactive,G_unbound_tagged,H_non_tagged` · `viewed(1)=B_center_inactive_READ` (read state kept, STN-R-3) · `unreadUpdates=5 (list unread length=5)` · `pop-up (5)` · `paged pending(5)`.
    - **R-2 named-project-only:** on the same result and user, E (project 101, inactive) is hidden while D (project 100, active) is shown, and no other row appears. This covers the tasks.md §5 row directly (the Reviewer advisory asked to confirm this).
    - **P-23 settled:** a `find` and a `count` with `relations` plus root-alias `Raw` keys, and the paged keyset `find`, all execute on MySQL and filter.
    - Behaviour-check seed note: the Implementer nulled `users.last_pop_up_viewed` (it defaults to now, which would have emptied the pop-up). This is a seed artifact, not a code issue.
  - Evidence re-run (Leader inline, non-author): **VERIFIED**. Same `217 passed`; tsc and eslint (`src/api/notification --quiet`) clean; the behaviour script re-run gives the lines quoted above.
  - **Full server suite (DoD):** `npx jest --silent --reporters=summary --forceExit` on local Node v26.13.1 → `Test Suites: 23 failed, 399 passed, 422 total` · `Tests: 2 failed, 7832 passed, 7834 total`.
    - 21 suites fail to run with `TypeError: Cannot read properties of undefined (reading 'prototype')` at `import { JwtModule } from '@nestjs/jwt'` (via `buffer-equal-constant-time`): the known Node v26 incompatibility, 0 tests in those suites.
    - Of the 2 failed tests, `primary-program-request.load-order` fails with the same TypeError. `qa-catalog snapshot integrity (real catalog) › committed snapshot is current` is a catalog content-hash mismatch; this spec touches no `qa-catalog` file.
    - **Owed to CI on Node 20:** the 21 import-failing suites and the coverage gate. Running Node 20 locally via `npx node@20` was denied by the session's permission classifier and was not worked around. The suite must be green in CI before promotion.
  - Reviewers (parallel lens mode), both `opus`; the session restarted mid-review and both were resumed by message (runtime event, Reviewer ladder rung 3; no attempt consumed):
    - **Spec + reliability + readability: PASS.** Every P-13 site walked with line numbers; P-24 untouched; the pin only gains keys; mutation 3 traces to SQL-text assertions; the behaviour check closes T-1's presence gap.
    - **Baseline + performance + risk: PASS.** `(col IS NULL OR EXISTS …)` passes non-tagged and unbound rows; the EXISTS probes a PK; no forced scan of `notifications`; the keyset spread keeps the `Raw` keys; payload shape unchanged.
- **ADVISORY (never gating):**
  - Recent activity: a result whose only visible row was hidden disappears from recent activity (consistent with STN-R-1). T-5 should expect it.
  - The fixed subquery aliases `stn_rc` / `stn_rbp` would shadow each other if the predicate were ever applied twice in one query (low likelihood).
  - The find-form test reaches `getSql` on the `Raw` operator; a short comment would help.
  - **EXPLAIN targets for STN-T-5 (carry them):**
    1. `attention-counts` COUNT: the outer `notifications` access uses `(target_user, read, created_date)`, not ALL; two `DEPENDENT SUBQUERY` rows on `results_center` / `results_by_projects` with `eq_ref`/`const`, key `PRIMARY`, rows=1.
    2. The pending `find` and the history `find` with a cursor: same index, no fallback to a full scan or index_merge.
    3. The global-feed `MAX()`: the same access on `notifications` as before, plus only the two eq_ref subqueries.
    4. The pop-up `find` with `last_pop_up_viewed`.
    5. `EXPLAIN ANALYZE` for a bound-heavy user (the IFPRI reporter).
- **spawns:** implementer 69 calls, 191513 tokens, ended complete; reviewer (spec lens) not reported by host (resumed after restart: 0 further calls, 68624 tokens), ended complete; reviewer (perf lens) not reported by host (resumed: 0 further calls, 60114 tokens), ended complete
- **runtime events:** session restart ×2 → reviewers resumed by message (rung 3); full suite relaunched as a detached process after two interrupted runs
- **Running totals vs budget:** tasks 3/5 · LOC ~804/~1100 · review rounds 5/6. Within budget. T-4 (`Review: full`) needs at least 1 round, which brings the total to 6 of 6. **Any T-4 rework or a second lens verdict there would trip the review-round budget**, and that would be a stop for the user.

### STN-T-4 — Text matcher and backfill (migration B) — in progress

- **Resumed:** 2026-12-02, after T-1..T-3 were rebased and pushed to `origin/qa-development-2026-ss` (head `26da3bc4b`; the rebase changed the T-1..T-3 commit hashes quoted above).
- **Unattributed partial work found at start:** `onecgiar-pr-server/src/api/notification/utils/tagged-link-matcher.ts` (157 lines) and `tagged-link-matcher.spec.ts` (305 lines, 29 cases), untracked and written 2026-12-02 16:52–16:56, with no entry here. This is most likely an Implementer from an earlier session that was cut off. Migration B does not exist. **User decision (2026-12-02):** keep the draft. A fresh Implementer audits it against the spec and continues (runtime ladder rung 4: a fresh worker continues from the partial diff). The Reviewer audits the whole diff.
- **P-20 / P-19 access:** the Leader has no access to the PRTest DB. **User decision:** the Leader writes read-only SQL, the user runs it on PRTest and pastes the results without credentials. The Implementer starts on the matcher in the meantime.
- **Local DB:** Docker Desktop was off at the pre-check. The user will start it for the migration B gate.
- **Budget change (user-approved 2026-12-02):** review rounds raised from **6 to 8**. T-4 is migration-bearing and data-derived, so it gets parallel lens Reviewers (2 rounds), plus 1 round of margin for a rework. Tasks (5) and LOC (~1100) are unchanged.
- **P-20 (PRTest, read-only, run by the user on 2026-12-02):** `Result Bilateral Project Tagged` 503 rows / 29 results; `Result Center Tagged` 7,303 rows / 427 results. Top results by rows: 34792 (111), 35148 (110), 34488 (99), 35209 (85), 35250 (83). Per-result batches stay small, so a single migration with per-result commits is viable. **P-20 settled.**
- **P-19 (PRTest sample, 40 newest project rows; P3 shape only):**
  - `S-YOR30 (ICRISAT)`: the result links `S-YOR30`, so short_name equals the code.
  - `C-A511 (CIAT (Alliance))`: the result links `C-A511`, so short_name equals the code. **The owner group can be nested.** The matcher must strip the last *balanced* top-level group. This was relayed to the Implementer.
  - `D-200385 (ICARDA)` (results 35222 and 35223): no link row with that code on the result, in any state, so the backfill outcome is `none` (unbound, visible). Open question O-1 below.
  - Result 31436 (the reporter's): **0 project-tagged rows**. Its one link (rbp 1553, project 43, active) has short_name `A-AG10156 AICCRA PROJECT`, which holds more than a bare code. Open question O-2 below.
  - P-19 is confirmed for P3 on 2 of 2 matchable codes. P1, P2, P4, P5 and P6 have no sample yet.
- **O-1 (open):** project-tagged rows whose code matches no link row of the result in any state. If link rows are ever physically deleted (as `results_center` rows are by the KP reset), such stale tags stay visible after migration B (STN-R-6 "unknown → visible"). Pending a PRTest check of the deletion path and the shape distribution.
- **O-2 (open):** AC-12 names result 31436 and project tags, but PRTest holds no project-tagged rows for it. Pending a check of the other notification types on 31436.
- **Correction (2026-12-02):** the P-20 and P-19 queries above ran on **PROD** (`PRPROD` / `prdb`, read-only, by the user), not on PRTest. The numbers and samples are PROD data. T-5 still verifies on PRTest.
  - The reporter's "31436" is a **`result_code`**, and its internal `results.id` is **34792** (version 8, status 1). The Leader's first O-2 query filtered `notifications.result_id = 31436`, which is the internal id of another result (result_code 28080, version 6). That bullet above is void.
  - On `result_code` 31436 (id 34792): `Result Bilateral Project Tagged` has 98 rows, 98 distinct users and 11 distinct texts; `Result Center Tagged` has 13 rows, 13 users and 1 text. That is 111 in total, the largest in PROD, which matches the proposal's 111.
  - The design and tasks text that says "result 31436" means `result_code` 31436. T-5 step 2 must look it up by `result_code`.
- **O-2 closed (PROD, read-only, user, 2026-12-02): the reporter's case is matchable.**
  - Result id 34792 (result_code 31436) has **138** `results_by_projects` rows, **all `is_active = 0`**, with no repeated `short_name`. This fits the "tag many, then untag" pattern of STN-R-2.
  - The 98 project-tagged rows carry 11 distinct texts, all in the P3 shape `<code> (<owner>)`, and none of them is read. Each code maps to exactly **one** link row, and `short_name` equals the code:
    - `T-PJ-003357` → rbp 3419
    - `S-YIT24` → 3538
    - `R-A-2019-188` → 3450
    - `P-1520-GOO0` → 3521
    - `N-341007` → 3504 (63 rows, the IFPRI ones)
    - `M-C0042` → 3489
    - `L-AGR003` → 3477
    - `F-AG10499` → 3533
    - `D-200287` → 3520
    - `B-A1585` (owner `Bioversity (Alliance)`, nested) → 3458
    - `A-AG10173` → 3409
  - **Expected outcome:** migration B binds all 98 rows, and the T-3 predicate hides them, because every link is inactive. This is AC-12 at the data level.
  - The 13 center-tagged rows read the bare `IITA` (C3). The only center link is `results_center` 55789, `CENTER-11`, active, so those rows are expected to bind and stay visible. That is correct: IITA is still tagged.
  - The data is in the user's CSV export, copied to the session scratchpad. The fixtures were relayed to the Implementer.
- **P-19 status:** confirmed for P3 on 13 of 13 matchable codes in PROD (11 on 34792, plus `S-YOR30` and `C-A511`). P1, P2, P4, P5 and P6 have no sample yet; the shape-distribution query is pending. T-5 remains the final gate on PRTest.
- **O-1 still open:** `D-200385 (ICARDA)` on results 35222 and 35223 has no link row in any state. The code base has no hard-delete of `results_by_projects` (grep), so the tag probably came through another path. Those rows will stay `none` (visible).

#### STN-T-4 — closing record — PASS

- **Date:** 2026-12-02 · **Final status:** PASS (attempt 1 of 3) · **Effort:** xhigh (derived data that the readers trust)
- **Skills:** `tdd`, `nestjs-data`, `nestjs-testing` (as listed; no deviation)
- **Requirements covered:** STN-R-6, NFR data safety and observability; AC-8, 9, 10.
  - STN-R-6: unambiguous → bound; ambiguous or unknown → unbound and visible; text, read state and dates untouched.
  - NFR data safety: idempotent, never binds an ambiguous row, `down` touches tagged rows only. NFR observability: counts only.
  - AC-12 at the data level, through the result 34792 fixture.

##### Attempt 1

A fresh Implementer continued the unattributed draft (runtime ladder rung 4).

- **Files changed** (all new and untracked):
  - `onecgiar-pr-server/src/api/notification/utils/tagged-link-matcher.ts` (199 lines)
  - `.../tagged-link-matcher.spec.ts` (550 lines; 57 tests plus 6 `it.todo`)
  - `onecgiar-pr-server/src/migrations/1794000000000-STN-BackfillTaggedNotificationLinks.ts` (268 lines)
- **Migration B draft:** a draft of migration B also existed, although the Leader's `ls` had not shown it at the start. The Implementer audited and revised it:
  - uses the Nest `Logger`, and the log carries counts only;
  - resolves centers from an in-memory `clarisa_center` index, to avoid a collation mismatch;
  - logs the counts in `finally`.
- **Matcher fix found by the PROD data:** the draft's last-group regex `[^()]+` returned `none` for `C-A511 (CIAT (Alliance))`. It now strips the last balanced top-level group.
- **Red run** (`predicted — greenfield artifact`): the true greenfield red could not be observed, because the user decided to keep the draft. The new cases, run against the draft matcher, gave `Tests: 3 failed, 6 todo, 39 passed`. All three failures are nested-owner cases and fail on behavioural assertions (`+ "outcome": "none"`).

**Falsifier.** Each mutation was applied, observed red, and restored byte-identical.

| # | Mutation | Result |
|---|---|---|
| 1 | `includes` | 2 failed: `never matches a substring…`, `collision: N-1 never matches N-12` |
| 2 | Strip the first group | 6 failed, including `a project name containing parentheses: only the LAST group is the owner`, `B-A1585`, `C-A511`. The non-balanced regex variant: 4 failed |
| 3 | Resolve against all results | 4 failed: `binds against its own result…`, `a label that only exists in another result is none` |
| 4 | First candidate on ambiguity | 4 failed: `two Centers sharing an acronym are ambiguous…`, `duplicate short_name…` |
| 5 | Both-NULL guard removed | pre-bound rows changed (`id=1009 expect=pre got rc=12`); the second up logged `matched: 119/26`. The row checksum alone cannot catch this, because MySQL skips writing a row whose value is unchanged |
| extra | Prefix match | 2 failed |

**Migration gate.** Local MySQL 8, with `up()` inside an outer transaction that simulates `transaction: 'all'`. The seed is 166 rows over 11 results, including a clone of result 34792 with its 138 inactive links and its 11 real texts.

| Step | Outcome |
|---|---|
| S1 up | Rows bound as annotated. The checksum of `text`, `read`, `read_date` and `created_date` is identical. Log: `{"type":"Result Center Tagged","matched":118,"none":4,"ambiguous":3} {"type":"Result Bilateral Project Tagged","matched":25,"none":4,"ambiguous":1}` |
| S2 second up | Checksum identical, `Innodb_rows_updated` 0, matched 0 |
| S3 down | Nulls tagged rows only |
| S4 re-up | Same bindings as S1 |
| S5 failure injected | Earlier results stayed committed; the re-run converged |

- Timing: the longest per-result transaction took 121 ms (111 rows), and the whole run took 258 ms.
- `schema:log`: `on_notifications 0`. Its 324 total diff statements are drift that already existed on other tables.

**Implementer verification:**

- `npx jest src/api/notification --silent --reporters=summary --forceExit` → `Tests: 6 todo, 274 passed, 280 total`. The one failing suite is `notification.module.spec.ts`, the known Node v26 import failure, with 0 tests.
- tsc 0; eslint 0 (the eslint config ignores migrations); prettier clean.

**Evidence re-run** (Leader inline, non-author): **VERIFIED**. Same `Tests: 6 todo, 274 passed, 280 total`; tsc=0, eslint=0.

**Reviewers** (parallel lens mode, both `opus`):

- **Spec, reliability and readability: PASS.**
  - Every P-17 shape is handled.
  - Comparison is exact; only the last balanced group is stripped.
  - Matching is result-scoped, over link rows of any state; an ambiguous result never binds.
  - The both-NULL guard sits in three places; the log carries counts only; `down` is tagged-only; the freeze notice is present.
  - The `down` behaviour is **not a spec tension**: design §3 and tasks.md prescribe exactly this.
- **Baseline, data safety, performance and risk: PASS.**
  - The outer transaction (`transaction: 'all'` by default; `orm.config.ts` sets no mode) runs only SELECTs, and the worker's DML is lock-compatible with it.
  - `release()` is called in `finally`.
  - The UPDATE is a primary-key update of one link column behind the guard, and `created_date` has no `ON UPDATE` in the repo DDL.
  - Estimated runtime on Jenkins at PROD scale: tens of seconds.

##### Not Done / Assumptions

Carried verbatim in substance. None of this is Implementer work still owed.

- **P-19 for P1, P2, P4, P5, P6 and the `project <id>` fallback:** these shapes have invented-text cases plus 6 `it.todo` only. This is the Disqualifier's allowed path: P-19 stays open, and **STN-T-5 is its only gate** for those shapes.
- **Fixture assumptions:**
  - some PROD-sample fixtures use placeholder link ids;
  - the `IITA` acronym is assumed for link 55789;
  - the prefix decoy `N-3410070` is synthetic.
- **Duplicate link rows:** two link rows for one center or project → `ambiguous`, even when one of them is inactive (DD-5, P-5).
- **`migration:check`:** not run locally, because the `.env` DB is unknown. **Owed to CI** (`migration:check:ci`). The class name and ordering were checked offline.
- **`down`:** also nulls the bindings made at emit time. The next up re-derives them by text.

##### ADVISORY

Never gating. Recorded here, not as new tasks.

- **Reliability:** running B `down` alone and then B `up` again leaves the rows the emit code bound to the lowest id (DD-3) as `ambiguous`. `down` is meant to run together with A `down` (design §10). Mention this in any rollback note.
- **Reliability:** `projectCandidates` also tries the label without its last group in P1 and P2. After a CLARISA rename, `X (Y)` could bind to a linked `X`. This is rare, and the ambiguity guard usually catches it.
- **Reliability (decide before master, because the matcher freezes):** `centers.get(String(r.center_id))` is case- and whitespace-exact. A `center_id` that differs only in case or trailing spaces loses its acronym and name and falls to `none` (visible). That direction is safe, but it lowers the matched count.
- **Readability:**
  - The header should say why the P-18 parsers were rewritten rather than imported: the freeze.
  - `byTypeId.get(...)` should get a guard or a non-null assertion.
- **Resilience:**
  - If `rollbackTransaction()` throws inside `catch`, it hides the original error.
  - The header should state that no row-writing migration on `notifications` may run before B in the same run.
- **Owed at STN-T-5:**
  - Time migration B on PRTest. The result-34792 transaction must stay under 1 s (the Disqualifier).
  - Run `migration:run` on PRTest's real migration history.
  - Run `SHOW CREATE TABLE notifications` on PRTest to confirm `created_date` has no drifted `ON UPDATE`.
  - Look up the reporter's "31436" by `result_code`; its internal id is 34792.

##### Spawns

- Implementer: 85 calls, 270254 tokens, ended complete.
- Reviewer, spec lens: 11 calls, 69491 tokens, ended complete.
- Reviewer, data lens: 23 calls, 81684 tokens, ended complete.

##### Running totals vs budget

- Tasks: 4/5.
- Review rounds: 7/8, within the raised budget.
- **LOC: ≈1821 against ~1100. BUDGET TRIPWIRE.**
  - T-1..T-3 ≈804, plus T-4 1017: matcher 199, migration 268, spec 550.
  - The overrun is mostly in test specs. The design estimated ≈650 LOC of specs in total; T-4's spec alone is 550, and T-1..T-3 added ≈400 more.
  - The run stops here for the user (Step 2.4 Budget Tripwire). The tripwire is never logged `auto-approved`.

- **Tripwire decision (user, 2026-12-02):** LOC budget raised from ~1100 to **~1900** (the overrun is test-spec coverage, not new scope). **center_id normalization advisory adopted before the freeze:** the user asked for the one-line trim and upper-case fix of both keys of the `clarisa_center` index lookup in migration B now. It runs as a small follow-up under STN-T-4, with one Reviewer (round 8 of 8). **Commit and push** of T-4 to `origin/qa-development-2026-ss` were approved once the follow-up passes.

#### STN-T-4 follow-up — center_id normalization (user-approved advisory) — PASS

- **Date:** 2026-12-02 · **Effort:** high · **Skills:** `nestjs-data`
- **Files changed:** `onecgiar-pr-server/src/migrations/1794000000000-STN-BackfillTaggedNotificationLinks.ts`
  - Added the `centerKey` helper (`String(code).trim().toUpperCase()`). The `clarisa_center` index key and the `results_center.center_id` lookup both go through it.
  - Added one JSDoc sentence about it.
  - `byTypeId.get(...)!` (advisory-grade).
  - The matcher, the other SQL, the logging and `down` are untouched.
- **Falsifier:** a gate seed row `results_center [111, 11, '  c5 ', 1, 1]` against `clarisa_center` code `C5` (acronym GMM).
  - **Before the edit:** `mismatch id=1166 result=11 expect=111 got rc=null rp=null`, and the log showed Center `matched 118, none 5`.
  - **After the edit:** `RESULT: ALL PASS`, logged `{"type":"Result Center Tagged","matched":119,"none":4,"ambiguous":3} {"type":"Result Bilateral Project Tagged","matched":25,"none":4,"ambiguous":1}`.
  - The gate seed is now 167 rows over 12 results.
- **Evidence re-run (Leader inline, non-author): VERIFIED.**
  - The gate re-run gave `RESULT: ALL PASS`, with the same logged counts and S2 `delta=0`.
  - tsc 0; matcher jest `6 todo, 57 passed`.
- **Reviewer (opus, lens checklist): PASS.**
  - The scope is confined to what was asked.
  - A key collision is not possible in practice, because `clarisa_center.code` is the PK (`varchar(15)`) under a `_ci` collation. The live column collation was not checked; this rests on the entity definition.
  - The `!` is lint-clean and safe.
- **Assumption:** a null `center_id` still becomes the key `'NULL'`, as before. It matches nothing.
- **spawns:**
  - implementer: 23 calls, 106626 tokens, ended complete
  - reviewer: not reported by host, ended complete
- **Running totals vs budget:** tasks 4/5 · LOC ≈1830 of ~1900 · review rounds 8/8. The budget is exhausted for review rounds, and T-5 is HITL with no Reviewer.

### STN-T-5 — PRTest verification (HITL) — PASS

- **Date:** 2026-12-02 · deployed to PRTest (owner-confirmed). SQL run by the owner on PRTest (`prdb` via the PRTEST connection), read-only; UI checked by the Leader in the owner's PRTest session (Chrome).

| # | Check | Observation | Verdict |
|---|---|---|---|
| 0a | Migrations applied on PRTest's real history | `migrations`: `STNNotificationTaggedLinkColumns1793900000000`, `STNBackfillTaggedNotificationLinks1794000000000` | PASS |
| 0b | `SHOW CREATE TABLE notifications` | `created_date timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)`, no `ON UPDATE`; `results_center_id int`, `result_by_project_id int`; `IDX_notifications_results_center`, `IDX_notifications_result_by_project`; no FK on either column; `IDX_notifications_target_read_created (target_user, read, created_date, notification_id)` present | PASS |
| 1 | Backfill outcome per type (post-run table state; the deploy log counts not captured yet) | Result Center Tagged: bound 1523, unbound 0. Result Bilateral Project Tagged: bound 240, unbound 4 | PASS (deploy-log counts not captured; post-run table state used instead) |
| 1b | The 4 unbound project rows | ids 52577–52580, result 12664, created 2026-12-01 16:18 (before the deploy), text `... bilateral project D-200442 from your center (ICARDA)`. Result 12664 has D-200442 twice in `results_by_projects` (rbp 3169 inactive, rbp 3172 active; same pattern for D-200211 and D-200358), the duplicate-link shape STN-R-8 describes (whether the result was actually rejected and resubmitted was not checked). Matcher → `ambiguous` → left unbound and visible, as STN-R-6 requires; visible is also the correct outcome, since D-200442 is active. P-19 for shape P3 (`<code> from your center (<owner>)`) confirmed again on PRTest data | PASS |
| 2 | Reporter's result (`result_code` 31436) | Not present in PRTest (`SELECT … FROM result WHERE result_code = 31436` → 0 rows). AC-12 for the ticket's result rests on the T-4 local gate (clone of PROD result 34792) plus check 2b | LIMITATION |
| 2b | AC-12 on a PRTest result with a link that became inactive | Result id 11408 (code 8940, Reporting 2026, SP01): 9 users each hold 1 tagged row bound to an inactive link. User 575 (owner): row 44303, `Result Center Tagged`, `read = 1`, created 2026-08-28, state HIDDEN by the predicate. UI, Notifications → Received → All (180 items, includes read ones; header unread 88), phase Reporting 2026: search `8940` → "You have no notifications related with the search"; the full chronological list goes from result 8562 (Aug 31) to 8902 (Aug 25) with no 8940 entry on Aug 28 | PASS |
| 3 | Untag / re-tag a Center (result 9165, SP01 W1/W2, owner's test result; Leader drove the UI after the owner granted themselves an SP01 role) | (a) Tag CIP (CENTER-06): new link rc 16176; 8 `Result Center Tagged` rows created 2026-12-03 02:44:43, **all bound to 16176 at emit time** (STN-DD-3); the emitter (575) is not a recipient (pre-existing `userId !== emitter` filter). (b) Replace CIP with AfricaRice (CENTER-01, old inactive link rc 15282): rc 16176 → 0, rc 15282 → 1; the 8 CIP rows → HIDDEN, the 5 old AfricaRice rows (2026-09-15) → visible again, no new row (newest unchanged). (c) Re-tag CIP, drop AfricaRice: rc 16176 → 1, rc 15282 → 0; the **same 8** CIP rows visible again (newest still 02:44:43, no duplicate), the 5 AfricaRice rows HIDDEN. Read state is untouched by the predicate (it never writes) | PASS |
| 4 | P1 → P2 of the same Center; re-activate P1 (result 9165, CIP projects) | (a) Tag P1 = P-1016-GOI0: rbp 3174, 8 `Result Bilateral Project Tagged` rows, text `P-1016-GOI0 (CIP)`, bound to 3174. (b) Swap to P2 = P-1503-GCDT in one save: rbp 3174 → 0, new rbp 3175; the 8 P1 rows → HIDDEN; **8 new rows naming P2**, bound to 3175, visible (AC-13; the per-type dedup let them through because the P1 rows are no longer visible). (c) Re-activate P1 alongside P2: rbp 3174 → 1 (same link reused); P1 rows visible again (newest still 02:56:16, no new row), P2 rows visible. Duplicate check (same user + same link, >1 row) → 0 rows | PASS |
| 5 | KP hard-delete path (JD-1), result 9165 | Owner approved destroying the test result's type data. `Change result type` Innovation development → Knowledge product (CGSpace item synced; reason "Error Correction"). `DELETE_knowledge_product` hard-deleted every `results_center` row of the result (F → 0 rows). The 15 `Result Center Tagged` rows stay in `notifications` and are all HIDDEN with `link_row_exists = 0`: rc 15041 (2), rc 15282 (5), rc 16176 (8). With an FK `ON DELETE SET NULL` they would have become visible; the no-FK + EXISTS design holds | PASS |
| 6 | `EXPLAIN ANALYZE` of the unread count core (user 575; simplified form of the pending count, TypeORM adds the result/type joins) | `Index lookup on n using IDX_notifications_target_read_created (target_user=575, read=0)` rows=89, no table scan; Select #2 `Single-row index lookup on rc using PRIMARY` loops=30; Select #3 `Single-row index lookup on p using PRIMARY` loops=4; total actual time 1.14 ms. Filter output 88 of 89: one unread row hidden by the predicate, and 88 equals the header unread badge seen in the UI (check 2b) | PASS |

- **Note for 2b:** the search box only covers the loaded page ("Load more pending"), so the absence was also checked on the chronological list across the notification's date window.

- **P-19 (final): CONFIRMED on PRTest data.** All 244 stored `Result Bilateral Project Tagged` rows on PRTest were resolved by migration B: 240 bound, 4 left unbound as `ambiguous` by design (check 1b), 0 `none`. So project text resolves to its link on the real population, whatever the shape mix; the reporter-shape P3 was also confirmed on PROD (T-4, 13 of 13).
- **Deviations:** (1) the deploy log lines of migration B were not captured; the post-run table state stands in for them. (2) The reporter's result (31436) is not in PRTest; AC-12 is evidenced on PRTest result 8940 (check 2b, links genuinely inactive, so the Disqualifier does not apply) plus the T-4 local gate on a clone of PROD result 34792. (3) Checks 3–5 used the owner's test result 9165; the owner granted themselves a temporary SP01 role in PRTest for it (to be removed by the owner). The emitter never receives their own tag notification (pre-existing filter), so 3–5 were verified by SQL rather than the owner's inbox.
- **Final status:** PASS. Review: `checklist` (HITL; no Reviewer, budget 8/8 already spent).
