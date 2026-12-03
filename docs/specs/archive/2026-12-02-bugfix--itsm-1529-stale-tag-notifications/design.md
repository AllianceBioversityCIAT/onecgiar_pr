# Design — Stale "tagged" notifications after an untag

> **Answer first:** add two nullable link references to `notifications`: one to `results_center` and one to `results_by_projects`.
> - The tagged emitters fill them.
> - These are plain indexed columns with **no database FK**, so a hard-deleted link cannot turn a row visible again (JD-1).
> - One shared **visibility predicate** ("no link, or a link row with that id exists and is active") is applied at every query site that returns, counts or deduplicates result notifications. That is six read sites plus the dedup lookup.
> - A one-off backfill binds stored rows when exactly one link on the same result matches their text.
>
> Untag and re-tag need no writer change: visibility follows `is_active`. There is no endpoint, payload or client change.

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `bugfix/itsm-1529-stale-tag-notifications` |
| Type / Depth | Bug (Bug Mode) / Full |
| Status | approved (2026-12-02): Judgment Day APPROVED after 2 fix rounds (`judgment.md`); Phase 2 "Continue to tasks" |
| Requirements | `requirements.md` STN-R-1..R-8, STN-AC-1..14 |
| Stack route | NestJS 11 + TypeORM (Skill Map) → `nestjs-feature`, `nestjs-data`, `nestjs-testing`; `error-handling-patterns` for the backfill's fail-soft. `software-architect` → `references/backend-routing.md` not read: there is no new module or integration, and the persistence change is additive columns on an existing table |
| Budget | **5 tasks** (4 code + 1 HITL) · **~1900 LOC** (≈300 production, ≈150 migrations, ≈650 specs as estimated; raised from ~1100 by the user on 2026-12-02 at the STN-T-4 tripwire, the overrun being test specs) · **8 review rounds** (4 code tasks × 1, plus 2 margin for the shared-reader task; raised from 6 to 8 by the user on 2026-12-02 at STN-T-4: parallel lens review of migration B plus 1 rework margin) |
| Exploration | Design scout, 2026-12-02 (citations as run below); Leader reads of `result-tagged-notification.service.ts` and `notification.service.ts:470-710` |

## 1A. Premise Ledger

**Count:** 26 premises · 26 verified · 0 `UNVERIFIED`. *(Recounted at Judgment Day round 2: 23 · 3. P-8 and P-26 settled at STN-T-2, P-23 at STN-T-3, P-20 at STN-T-4 and P-19 at STN-T-5, all 2026-12-02/03; recount at `/akili-validate`, 2026-12-03.)*
**Blast-radius triggers:**
- `live-path` fires: the user opens the notification center, the bell or recent activity. Branch points: four endpoints, and `hasInitiativeRoles` in recent activity.
- `shared-state` fires: `emitResultNotification` is shared by 8 call sites, and the readers are shared by the list, the bell and the counters.
- `consumer` fires: a stored field is added to `notifications`, and the `where` objects pinned by specs change.

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | Nothing fixes this on any branch | existence | `git log --all --oneline -S "RESULT_CENTER_TAGGED" -- onecgiar-pr-server/src` → 7 commits, all about emission or wording; `git log --all --oneline -i --grep "untag"` → 4 commits, none about notifications | `2f4684832` | Spec unnecessary (High) | — |
| P-2 | `notifications` has no link reference and no `is_active` | location | `notification.entity.ts:26-123` (columns listed in requirements §4) | `2f4684832` | DD-1 would duplicate a column (Low) | — |
| P-3 | `results_center`: PK `id` int (entity); `center_id` varchar(15); `result_id` bigint; `is_active` boolean | location | `results-center.entity.ts:16-17, 19-20, 22-23, 51-57`. A legacy table: no CREATE TABLE in `src/migrations` (Judgment B) | `2f4684832` | The column type in DD-1 differs. Harmless because there is no FK constraint (JD-7) (Low) | — |
| P-4 | `results_by_projects`: PK `id` int; `result_id`, `project_id` bigint; `is_active` from `BaseEntity` | location | `results_by_projects.entity.ts:14-21`; `shared/entities/base-entity.ts:5-10`; `1759945082423-AddedResultByProjectForBilateral.ts:7` (`int NOT NULL AUTO_INCREMENT`) | `2f4684832` | The column type in DD-1 is wrong (Low) | — |
| P-5 | Neither link table has a unique key on (result, center) or (result, project) | existence | Neither entity has `@Unique`/`@Index`; `grep -rniE "UNIQUE" src/migrations \| grep -iE "results_center\|results_by_projects"` → 0; the CREATE TABLE has PK `id` only (`1759945082423-AddedResultByProjectForBilateral.ts:7`) | `2f4684832` | A unique key would make matching by pair safe. As it is true (no unique key): DD-5 (backfill) leaves duplicates unbound, and DD-3 (emit) binds the lowest active id (Low) | — |
| P-6 | Untag is a soft write. **But `results_center` has one hard-delete path:** `ResultsCenterRepository.fisicalDelete` (`delete rc from results_center rc where rc.result_id = ?`), called by `DELETE_knowledge_product`. `results_by_projects` has none | existence | **Corrected at Judgment Day (JD-1).** `grep -rniE "delete\s+\w+\s+from\s+(results_center\|results_by_projects)\|delete\s+from\s+(results_center\|results_by_projects)" src --include=*.ts`, excluding specs and migrations → 1 hit, `results-centers.repository.ts:90`; caller `delete-recover-data.service.ts:795+`. The original case-sensitive grep missed it. Soft writers: `results-centers.repository.ts:102-104, 214-253`; `results_by_projects.service.ts:97-101` | `2f4684832` | With `ON DELETE SET NULL`, a deleted link turns its rows visible again, so STN-R-1 is unmet. **Hence DD-1 has no FK, and the predicate requires the link row to exist** (**High**) | — |
| P-23 | TypeORM `find`/`count` (with `relations`) accept one `Raw` key per column, which expresses "NULL or an active link row exists" on the root alias and survives `applyKeysetCursor`'s where-array spreading | location | **Settled at STN-T-3, 2026-12-02:** on a disposable MySQL 8, a `find` and a `count` with `relations` plus root-alias `Raw` keys, and the paged keyset `find`, all execute and filter (`execution.md` STN-T-3). Before that, partial: `keyset-cursor.util.ts:93-111` spreads each where entry, so extra keys survive (Judgment A). The `Raw` form on `count` with `relations` is not exercised in this repo | — | DD-2's `find` form must change (Low) | **STN-T-1**: the regression test drives every `find`/`count` site through the predicate |
| P-24 | Three reads deliberately stay unfiltered: the emit-time `findOne` (`notification.service.ts:170`, socket payload of a just-created row), `updateReadStatus` (`:748`) and `updateAllReadStatus` (`:788`, which also marks hidden rows read) | other | Judgments A and B: `grep -n "_notificationRepository\." src/api/notification/notification.service.ts` | `2f4684832` | — (decision, not a dependency): mark-all-read flips hidden rows; on a later re-tag they show as read. Harmless; documented | — |
| P-25 | A user belonging to two tagged Centers gets one row, naming the first Center. After that Center is untagged they see nothing for the second, which is still active | other | `result-tagged-notification.service.ts:343-347, 387` (dedup per user within a call) (Judgment A) | `2f4684832` | Accepted edge (consistent with STN-AC-4); no design change (Low) | — |
| P-26 | Migration A's index names equal the entity's `@Index` names, and the entity declares no relation for the two columns, so TypeORM `schema:log` shows no diff on `notifications` (corrected at STN-T-2: `npm run migration:check` only counts pending migration files and never compares entities with the schema) | data-env | **Settled at STN-T-2, 2026-12-02:** on a disposable MySQL 8, `schema:log` → 0 statements on `notifications`; falsifier (entity `@Index` renamed) → `DROP INDEX` + `CREATE INDEX` | STN-T-2 | `migration:check:ci` fails, or a later generated migration drops the indexes (Low) | **STN-T-2**: `npm run migration:check` after the entity change and migration A |
| P-7 | Re-tagging the same pair reactivates the existing link row, with no insert and no emit | location | `results_by_projects.service.ts:30-48, 116-118`; `results-centers.repository.ts:184-197`, used at `results_by_institutions.service.ts:760-785` and `results-package-toc-result.service.ts:249-259` | `2f4684832` | STN-R-3 would produce duplicates (High) | — |
| P-8 | Seven other link inserters (`bilateral.service.ts:5576, 5964, 6083, 4288`; `bilateral-center.service.ts:586, 2356`; `results-knowledge-products.service.ts:1778`) might insert a new row for a pair that already has an inactive one | data-env | **Settled at STN-T-2, 2026-12-02:** 5 of 7 reuse or reactivate the existing row. `bilateral.service.ts:4288` (`saveResultProject`) plain-inserts, and on a rejected-result resubmission `bilateral-resubmission.service.ts:1008` deactivates all project links first, so each pair gets a new id once per resubmission (not on every save). `results-knowledge-products.service.ts:1778` can insert for a pair that only has an inactive row (rare). **Impact was higher than Low:** BCT AC32 is narrowed for project rows; see the reversion challenge and STN-R-8's new scenario | — | A re-insert gives the pair a new link id. The old row stays hidden and a new tagged row may be emitted; still at most one visible (STN-R-8 holds) (Low) | **STN-T-2** first step: read the seven sites and record the result |
| P-9 | `emitResultNotification(level, type, userIds, emitter, resultId, renderedText?, reviewHistoryId?)` builds one row per user and saves them in one batch | location | `notification.service.ts:104-112, 139-150` | `2f4684832` | DD-3's additive parameter does not fit (Low) | — |
| P-10 | `emitResultNotification` has 8 non-spec call sites | consumer | `grep -rn "emitResultNotification(" src --include=*.ts \| grep -v spec` → `bilateral.service.ts:922`, `result-tagged-notification.service.ts:375`, `results.service.ts:3050, 3079, 3304`, `primary-program-request.service.ts:1471`, `share-result-request.service.ts:1967`, `submissions.service.ts:349` | `2f4684832` | Another caller would break on a non-optional parameter (Low) | — |
| P-11 | `notifyTaggedCenters` and `notifyTaggedBilateralProjects` receive codes or ids, not link rows. BCT already loads link rows with ids | location | `result-tagged-notification.service.ts:76-101, 112-152` (inputs); BCT `centerRows :191-194`, `projectRows :212-215`; callers keep only codes or ids (`results_by_institutions.service.ts:792`; `results_by_projects.service.ts:116-118`; `apply-framework-result-associations.service.ts:151-152`) | `2f4684832` | DD-3 could take ids from callers instead of a lookup (Low) | — |
| P-12 | `emitFor` dedups per type (direct flow) or across types (BCT), against stored rows **and** within the call | location | `result-tagged-notification.service.ts:334-347, 397-427`; `userIds.forEach((id) => notifiedSet.add(id))` at the end of the `emitFor` loop | `2f4684832` | One row could name several links, which breaks the one-row-one-link model (High) | — |
| P-13 | The query sites that return, count or select result notifications are exactly: history `find` (`notification.service.ts:878-898`); pending `find` via `buildPendingWheres().resultScoped` (`:902-913, 322-329`); `countPendingUpdates` (`:345-351`, same `buildPendingWheres`); pop-up `find` (`:1058-1081`); recent activity `buildResultNotificationBaseQuery` (`:643-672`, used `:498-504`); global feed `getGlobalResultNotifications` (`:674-702`: a `MAX()` subquery with no link join, then the base query). `centerNoticeWhere` (`:298-314, 444-473`) covers PRIMARY_PROGRAM types only (`:34-38`). No other module reads `notifications`. The three unfiltered reads are P-24 | live-path | Design scout: `grep -n "_notificationRepository\.\|createQueryBuilder('notification" src/api/notification/notification.service.ts`, plus a Leader read of `:470-710`. Both Judgment Day judges searched `src` for `Notification` repository use, `getRepository(Notification)` and raw SQL: no other reader | `2f4684832` | A missed site keeps showing stale rows (High) | — |
| P-14 | Recent activity takes the per-user query when `hasInitiativeRoles`, otherwise the global feed (latest notification per result, for all users) | live-path | `notification.service.ts:490-509, 674-702` | `2f4684832` | Center-only users (the reporter) would still see stale tags there (High) | — |
| P-15 | Sites 1–4 use `find`/`count` options; sites 5–6 use QueryBuilder; no raw SQL reads `notifications` | location | Scout: `grep -rniE "(from\|join) notifications" src` → 0; the `find` sites at P-13 | `2f4684832` | DD-2's two-form predicate does not cover a site (Low) | — |
| P-16 | `notification.service.spec.ts` pins `where` objects with `toEqual` (for example `:2541-2557`) | consumer | `grep -n "toEqual" src/api/notification/notification.service.spec.ts` around the `find.mock.calls` assertions | `2f4684832` | Fewer spec updates (Low) | — |
| P-17 | Stored text shapes: Center C1 (`created by … has tagged the <name\|code>. Click…`), C2 (BCT `reported by … has tagged the <name\|center_id>. Click…`), C3 (bare `<acronym\|code>`). Project P1 (`created by … has tagged the <short\|full>. Click…`), P2 (bare `<short\|full>`), P3 (`<code> (<owner>)`), P4 (`reported by … has tagged the <code> of your center. Click…`), P5 (P4 + ` (<owner>)`), P6 (`<reporter> has tagged the bilateral project <code> from your center (<owner>)`). In every project shape the code may instead be the fallback `project <id>` (JD-4) | data-env | `git log --follow -p -- onecgiar-pr-server/src/api/notification/services/result-tagged-notification.service.ts`: 8 commits `1d26cf931`→`bc42f5554`; HEAD `:95, :139-140, :146, :206, :233-234, :243, :254-256, :373` | `2f4684832` | The backfill misses a shape and leaves those rows visible (Low: safe fallback) | — |
| P-18 | Readers already parse P3 and P6 (`parseTaggedProjectLabel`, `parseCenterReportedProjectText`) | location | `notification.service.ts:1526-1537, 1560-1576` | `2f4684832` | DD-5 writes parsers from scratch (Low) | — |
| P-19 | `clarisa_project.short_name` holds the project code shown in the text (e.g. `N-343005`) | data-env | **Settled at STN-T-5, 2026-12-03: CONFIRMED.** On PRTest, migration B resolved all 244 stored project rows (240 bound, 4 left `ambiguous` by design, 0 `none`); on PROD the reporter's shape P3 matched 13 of 13 (STN-T-4). Before that: **at the code level the text is built from `project.shortName`, mapped to the column `short_name`** (`result-tagged-notification.service.ts:139-140, 233-234`; `clarisa-projects.entity.ts:20-21`; both judges). Not settled: today's data still equals the value stored at emit time (CLARISA sync may rename). Drift ends in "unmatched", which is safe; fixtures show `A-AG10156`, `CSICAP` | — | Project rows do not match, and the 31436 fix (AC-12) fails (**High**) | **STN-T-5** (PRTest dry-run: the matched / unmatched counts for result 31436); first checked by **STN-T-4**'s fixture built from a PRTest sample |
| P-20 | The number of stored tagged rows is small enough for a single-pass backfill in a migration | data-env | **Settled at STN-T-4, 2026-12-02** (run on PROD, read-only): 503 project rows over 29 results and 7,303 Center rows over 427 results; the largest result has 111 rows, so per-result commits are viable | STN-T-4 | The backfill must batch (DD-5 already batches by result) (Low) | **STN-T-4** first step: `SELECT COUNT(*) FROM notifications n JOIN notification_type t … WHERE t.type IN (…)` on PRTest |
| P-21 | Jenkins applies migrations automatically at deploy | other | `onecgiar-pr-server/CLAUDE.md` §5 (confirmed by the deployment owner, 2026-09-02) | `2f4684832` | The backfill would need a manual run (Low) | — |
| P-22 | An existing migration adds a nullable column and an index to `notifications`, with `information_schema` guards (it also adds an FK, which this design does **not** copy) | location | `src/migrations/1790700000000-NotificationReviewHistoryLink.ts:39-101` | `2f4684832` | No exemplar (Low) | — |


## 2. Architecture Overview

| Layer | Change |
|---|---|
| Entity / DB | `notifications` gains `results_center_id` (int, nullable, indexed) and `result_by_project_id` (int, nullable, indexed). There is **no FK constraint** (JD-1: a hard-deleted link must hide its rows, not null them). Migration A |
| Emit (`notification.service.ts`) | `emitResultNotification` takes one more **optional** trailing argument, the link reference, and writes it onto every row of the batch. The other 7 callers are unchanged |
| Emit (`result-tagged-notification.service.ts`) | Each target carries its link id. Direct flows look it up by (result, center code) / (result, project id) among **active** rows. On one match, bind it. On several (duplicates, P-5), bind the lowest `id` and log a warning count. On none, leave it unbound and log a warning count (JD-5). BCT uses the ids it already loads |
| Dedup | `getAlreadyNotifiedUserIds` applies the visibility predicate, so a hidden row does not block (STN-R-8) |
| Readers (`notification.service.ts`) | All six sites (P-13) apply the visibility predicate |
| Backfill | Migration B binds stored tagged rows by result-scoped text matching (DD-5) |
| Client | None |

**Visibility predicate** (one definition, two forms): a row is visible when
- (`results_center_id` is NULL, **or** a `results_center` row with that id **exists and** is active)
- **and** (`result_by_project_id` is NULL, **or** a `results_by_projects` row with that id **exists and** is active).

A bound row whose link was hard-deleted is therefore hidden (JD-1).
- **`find` / `count` form:** one `Raw` key per link column, on the root alias (P-23). A relation filter is never used, because it inner-joins and would drop unbound rows (JD-2).
- **QueryBuilder form:** the same two conditions as `andWhere` clauses.

Only tagged rows ever carry a link, so every other type passes by construction (STN-R-7).

## 3. Data Model Changes

| Change | Detail |
|---|---|
| Migration A, schema | Add the two columns and two indexes, with **no FK constraints**, guarded by `information_schema` like P-22. `down` drops the indexes, then the columns |
| Migration B, data | Bind existing tagged rows (DD-5), committing in batches per result, never as one long transaction (JD-9). `down` sets both columns back to NULL **for tagged types only**, so the rows return to "unbound, visible" |
| Entity | `Notification` gains the two plain columns with **no relation declared** (so TypeORM cannot generate an FK) and `@Index` declarations whose names match migration A, so the entity-vs-schema diff (`schema:log`) stays empty (P-26). *(Round 2, D-4.)* |

`npm run migration:check` (pending migrations) must stay clean, and TypeORM `schema:log` must show no diff on `notifications`.

## 4. API Surface

None. The four endpoints keep their parameters and response shapes. Rows are only absent. `/api/bilateral/*` is not touched, so the W3/Fetcher rule does not apply.

## 5. Backend Module Design

| Unit | Responsibility |
|---|---|
| Visibility helper (new, in `src/api/notification/`) | Owns the predicate's SQL once, exposed as (a) a `find`-options fragment for sites 1–4 and the dedup lookup, and (b) a QueryBuilder condition for sites 5–6. Lead: `nestjs-data` |
| `emitResultNotification` | Optional link argument, spread onto each row like `review_history_id` (P-9) |
| `ResultTaggedNotificationService` | Resolves each target's link id (DD-3); passes it through `emitFor`; dedup through the helper (DD-4) |
| Tagged-text matcher (new pure module) | Extracts the center label or project code from each shape (P-17), reusing the parse logic of P-18 where it fits. Returns `match` / `none` / `ambiguous` against a result's link rows. Unit-tested. Lead: `nestjs-testing` |
| Migration B | Streams tagged rows result by result, loads that result's link rows (any `is_active`), calls the matcher, and writes the link id only on `match`. Logs counts per type and outcome (NFR). Idempotent: it only touches rows whose link columns are both NULL |

## 6. Frontend / UX

None. Rows disappear from payloads; counters come from the same server rule.

## 7. Security & Observability

- Narrows visibility only.
- Migration B logs `{type, matched, none, ambiguous}` counts. No user ids, text or tokens (`.cursorrules`, AC-9).

## 8. Performance

- Each predicate is two indexed lookups (the link table PK) inside the existing query. Sites 1–4 use a correlated `EXISTS` per bound row, which is cheap with the PK.
- `attention-counts` is the hot path. The predicate adds no table scan, since `notifications(target_user, read, created_date)` already narrows first (`1790800000000-NotificationsTargetReadCreatedIndex.ts:29`).
- Migration B runs once and batches per result.

## 9. Testing Plan

| Layer | What | Where |
|---|---|---|
| Regression (red first) | Per reader site, a tagged row bound to an inactive link is still returned or counted on today's code. Today the row cannot be bound, so the red is driven through the predicate seam (STN-T-1 Falsifier) | `notification.service.spec.ts` (new `describe('STN')`) |
| Unit | AC-1..6, 11 on the six sites; AC-13/14 dedup; AC-7 per emitter | `notification.service.spec.ts`, `result-tagged-notification.service.spec.ts` |
| Unit | Matcher: every shape P-17, plus collisions (shared acronym, duplicate link rows, duplicate `short_name`) → AC-8/9 | new matcher spec |
| Migration | up / down / up on a local DB; a second B run changes nothing (AC-10) | STN-T-4 |
| Manual | PRTest: B's counts; result 31436 (AC-12); untag → hidden, re-tag → shown (AC-1/5); a KP hard-delete path hides rather than shows (JD-1); `EXPLAIN` of the `attention-counts` query (JD-10) | STN-T-5 |

## 10. Backwards Compatibility & Rollback

- **Compatibility:** an unbound row behaves exactly as today, so a partial backfill is safe.
- **Rollback:** revert the code, then run B `down` and A `down`. No existing value was rewritten.

## 11. Design Decisions

### STN-DD-1 — Two typed, indexed link columns with no FK constraint, not a polymorphic pair
- **Decision:** `results_center_id` and `result_by_project_id`, plain nullable indexed `int` columns. *(Amended at Judgment Day round 1, JD-1: originally FK + `SET NULL`.)*
- **Why:**
  - `results_center` is hard-deleted by `DELETE_knowledge_product` (P-6). With `SET NULL` the rows would become unbound and visible again, and STN-R-1 would fail. With `CASCADE` they would be deleted, and STN-R-1 "BUT it must NOT be deleted" would fail.
  - Without an FK, the predicate's "row exists and is active" hides them and keeps them stored.
  - It also removes the deploy risk of an FK type mismatch on the legacy `results_center.id` (JD-7).
  - Index use is unchanged.
- **Rejected:** FK + `SET NULL` (rows reappear); FK + `CASCADE` (rows deleted); a `link_type` + `link_id` pair (a CASE in every query); a `target_center_code` column (Center rows only, and it cannot express "this link row", P-5).
- **Trade-off accepted:** no referential integrity on these two columns. A dangling id is meaningful here ("the link is gone, so hide") rather than corrupt.

### STN-DD-2 — Read-time visibility, one predicate, every site
- **Decision:** visibility is computed from the link's `is_active` at read time, through one helper used by all six sites (P-13, P-14) and the dedup.
- **Why:** untag and re-tag need no writer changes (P-6, P-7). List and count cannot drift (STN-R-4).
- **Rejected:** deactivate on untag (proposal option B: 4+ writer changes, reactivation logic, and recipient mapping at untag time); a read-time match on `text` (proposal option A: heavy and fragile).

### STN-DD-3 — Emitters resolve the link themselves
- **Decision:** the direct flows look up the active link by (result, center code) / (result, project id) inside the emitter, binding the matching active row, or the lowest active `id` when several match (P-5; see below). BCT reuses its loaded ids (P-11).
- **Why:** caller signatures stay untouched (4 callers), and the link was just written, so the lookup is fresh.
- **Duplicates or a miss (JD-5):** several active rows for the pair (P-5 allows it) → bind the lowest `id`. No active row → leave the notification unbound. Both cases log a warning count (no user ids). An unbound new row is a known residual: visible, today's behaviour.
- **Rejected:** changing the notify callers to pass link rows (`results_by_institutions.service.ts:792`, `results-package-toc-result.service.ts:271`, `results_by_projects.service.ts:116-118` via `syncBilateralProjects`, `apply-framework-result-associations.service.ts:151`; a wider diff in other modules for no behavioural gain).

### STN-DD-4 — Dedup ignores hidden rows (STN-R-8)
- **Decision:** `getAlreadyNotifiedUserIds` reads through the visibility predicate.
- **Why:** user decision STN-OQ-1. Re-tagging the same link emits nothing (P-7), so the old row reappears and no duplicate **for that link** is possible. A *different* link notifies. The guarantee is at most one visible row per link (see the reversion challenge).
- **Form:** the predicate adds **two `Raw` keys** (one per link column) to the existing `where` object, never an OR array. The pin at `result-tagged-notification.service.spec.ts:444-455` reads only `where.result_id` and `where.obj_notification_type`; STN-T-2 updates it deliberately if it compares the whole object.

### STN-DD-5 — Backfill as a data migration, result-scoped, unique-match only
- **Decision:** migration B uses the pure matcher. For each tagged row it extracts the label or code by shape (P-17) and matches it against **that result's** link rows (of any state).
  - Center rows match on institution acronym, name or center code.
  - Project rows match on project `short_name` (or full name for P1/P2).
  - It binds only when exactly one link row matches. Zero or several leave the row unbound.
- **Matching rules (JD-6):** compare trimmed, case-insensitive, **exact equality**, never substring.
  - Project codes also match the fallback `project <id>` against `project_id` (JD-4).
  - The `(<owner>)` suffix is stripped only as the **last** parenthesised group, so a project name that contains parentheses still parses.
  - The C2 shape matches on the institution name.
- **Batches:** commit per result (JD-9).
- **Why:** Jenkins runs it automatically (P-21); it is reviewable and idempotent, and the result scope makes false matches near-impossible. Ambiguity falls back to today's behaviour.
- **Rejected:** a one-off manual script (no audit trail, easy to forget per environment); pure SQL `UPDATE … JOIN` with string parsing across 9 shapes (unreadable and hard to test).
- **Note:** the matcher is imported by a migration, so it must be treated as frozen once B ships. A later change to it needs a new migration, never an edit (`src/CLAUDE.md` §9).

### STN-DD-6 — The global feed applies the predicate inside its `MAX()`
- **Decision:** `getGlobalResultNotifications` excludes hidden rows **before** picking the latest notification per result.
- **Why:** Center-only users take this path (P-14). Filtering after `MAX()` would drop a result entirely instead of showing its latest visible notification.
- **Where (JD-8):** the `MAX()` subquery (`notification.service.ts:678-687`) has no link join. The predicate's QueryBuilder form is added **there**. Its presence in the shared base query (`:643-672`, which the second step `:697` reuses) is defensive only, never a substitute.

### Reversion challenge (Step 2.3) — run 2026-12-02, one reviewer
**DD-4** removes delivered behaviour: a stored tagged row blocked every later tag notification for that user and result.

**Verdict: BREAKAGE, in one edge.**
- **Holds, except one path:** AC32. On a resubmission with the same contributors the Center links stay active (reactivated, same id), so the old rows still block (`bilateral-contributor-tagging/requirements.md:192-196`). **Corrected at execute, 2026-12-02 (STN-T-2, P-8):** on a **rejected-result** resubmission the project links get new ids (`bilateral-resubmission.service.ts:1008` deactivates them, `bilateral.service.ts:4288` inserts new ones), so each owner-center user gets one new project row and the old one is hidden. The user accepted this at the STN-T-2 gate; it is a requirements scenario under STN-R-8. There is no re-notify storm: each link row can produce at most one emission, and a reactivated link's own row blocks again.
- **Breaks:** after untag P1 → tag P2 (new row) → re-activate P1, the user holds two visible rows, one per active link. That narrows BCT-R-9 ("never both", `bilateral-contributor-tagging/requirements.md:185`) and W1/W2 "same type twice → no new row" (`archive/2026-11-13-notifications--w1w2-project-tagged/requirements.md:154-158`) in that edge.
- **Resolution (the reviewer's smallest fix, applied):** STN-R-8 now guarantees **at most one visible row per link**, not per (user, result, type). Every visible row names a link that is active, so it is true. No extra mechanism is added.
  - Rejected: "show only the newest visible row per user, result and type" in every reader (a much larger change for a rare edge).
  - The narrowing is recorded here and in requirements STN-R-8. The `bilateral-contributor-tagging` spec is not edited from this branch. **Pending item for `staging`:** add a cross-reference note there.
- **Test impact:**
  - The dedup tests at `result-tagged-notification.service.spec.ts:400, 425, 465, 485, 578, 978, 1001` use a `find` mock that ignores `where`. They stay green but prove nothing about hidden rows, so AC-13/14 need new fixtures.
  - `:444-455` pins `where.result_id` / `where.obj_notification_type`. So the dedup predicate is added as **two `Raw` keys on the same where object** (never an OR array). The pin only gains keys.
- **Still to check:** BCT reads link state after the commit (`:170-171`, suggested by the doc comment and not proven). Owner: STN-T-2.

## 12. Open Gaps & Follow-ups

| Item | Owner |
|---|---|
| P-8: seven link inserters | Settled at STN-T-2 (AC32 narrowed for project rows on rejected-result resubmission; user-accepted) |
| P-19 (High): is `short_name` the code in the text? | Settled at STN-T-5: confirmed on PRTest data |
| P-20: tagged row volume | Settled at STN-T-4 |
| A unique key on the link tables (P-5) | Follow-up; out of scope |
| P-23: `Raw` form on `count` with `relations` | Settled at STN-T-3 (real MySQL) |
| P-25: a user in two tagged Centers (accepted edge) | Recorded; no task |
| P-26: index names vs entity | Settled at STN-T-2 (`schema:log`) |
