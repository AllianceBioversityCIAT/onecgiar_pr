# Tasks — Stale "tagged" notifications after an untag

> **Answer first:** five tasks, executed in order.
> - **STN-T-1:** the red regression tests at every read site and at the dedup.
> - **STN-T-2:** the columns (migration A, entity) and the emitters plus dedup.
> - **STN-T-3:** the shared visibility predicate wired into the six readers, which turns T-1 green.
> - **STN-T-4:** the text matcher and the backfill (migration B).
> - **STN-T-5:** the PRTest checks (HITL).
>
> One PR, about 1100 LOC. Chaining PRs is optional; see §6.

## 1. Scope

| Field | Value |
|---|---|
| Module / feature | notifications → tagged notifications (Center / bilateral project) |
| Linked spec | `requirements.md` STN-R-1..R-8 and `design.md` in this folder; `judgment.md` (APPROVED); `docs/prd.md` AC-9; `docs/trd/trd.md`: none (no new module); `docs/ux-ui/design.md`: no UI change |
| Owner | PRMS dev team |
| Status | approved (2026-12-02, Phase 3 "Continue"); in-progress (T-1..T-4 done; T-3 full-suite gate and migration:check:ci owed to CI; T-5 HITL pending) |
| Budget (design §1) | 5 tasks · ~1900 LOC (raised from ~1100 by the user, 2026-12-02, at the STN-T-4 tripwire) · 8 review rounds (raised from 6 by the user, 2026-12-02, at STN-T-4; see execution.md) |

## 2. Pre-flight

- [x] `requirements.md` approved (Phase 1, 2026-12-02); `design.md` Judgment Day APPROVED and Phase 2 "Continue to tasks" (2026-12-02).
- [x] No conflicting in-flight spec. `grep -rl "notification.service\|result-tagged-notification" docs/specs --include=tasks.md`, excluding `archive/`, lists none `in-progress`. Confirm at execute.
- [x] Migration-bearing (T-2 and T-4): one migration task at a time (`leader.md` boundary table). Held: T-2 and T-4 ran serially (execution.md).
- [x] Branch: superseded by the user (2026-12-02): work on `qa-development-2026-ss` itself (see execution.md Document Control).

## 3. Task list

### STN-T-1 — Regression tests at every read site and at the dedup (red on current code)

- **Status:** [x]
- **Type:** tests
- **Description:**
  - Add a `describe('STN — tagged notification visibility')` to `notification.service.spec.ts`, and one to `result-tagged-notification.service.spec.ts`.
  - For **each** site in design P-13, assert that the query it builds carries the visibility predicate on **both** link columns. The six sites are: history `find`, pending `find`, `countPendingUpdates`, pop-up `find`, recent activity (QueryBuilder base) and the global feed's `MAX()` subquery. For the dedup, use `getAlreadyNotifiedUserIds`.
    - `find`/`count` sites: the captured `where` objects carry `results_center_id` and `result_by_project_id` keys, and those keys hold `Raw` operators (design §2, P-23).
    - QueryBuilder sites: the `andWhere` / `where` SQL captured from the builder mock references both columns. For the global feed, it is captured from the `MAX()` builder, not only from the base query (DD-6, JD-8).
  - The tests reference only column names, not the helper, so they compile on today's code.
- **Implements:** STN-R-1, R-2 (the readers never return or count a hidden row), STN-R-4 (every reader agrees), STN-R-8 (dedup reads through the predicate). AC-1, 3, 6, 13 (seam level).
- **Files (expected):** `onecgiar-pr-server/src/api/notification/notification.service.spec.ts`, `…/services/result-tagged-notification.service.spec.ts`
- **Scope:** test files only. `Backend route: stack NestJS; test-first lead tdd support nestjs-testing`
- **Skills:** `tdd`, `nestjs-testing`
- **Depends on:** —
- **Blocks:** STN-T-3
- **Review:** `full`. This is the regression gate, and it is a seam test whose limits must be audited.
- **Verification:**
  - **Falsifier:** on today's code no site carries the keys. `grep -rc "results_center_id\|result_by_project_id" onecgiar-pr-server/src/api/notification/` → 0 hits in every file, observed at `2f4684832` on 2026-12-02. An assertion that the history `find` `where` has `results_center_id` must fail. If any T-1 case is green on today's code, it is inert: for example, it inspects a `find` call that was never made, or the builder mock returns a fixed SQL string.
  - **Red run:** predicted from the observed baseline grep. Command: `npx jest src/api/notification --silent=false -t "STN"` in `onecgiar-pr-server`. Done requires the red quoted verbatim in `execution.md` **per site** (6 sites plus dedup), on the key or SQL assertion (`Expected path: "results_center_id"` / `Received: undefined`, or the `toContain` diff). A TypeError, a mock that was never called, or a timeout is not a red.
  - **Disqualifier:**
    - A case whose red comes from the mock setup (the site never reached because a required mock returned `undefined`) is not evidence. Each case also asserts that the site's `find`/`count`/builder **was** called.
    - **This is a presence assertion. It proves the predicate is wired at every site, not that the SQL hides rows**, because the unit harness mocks TypeORM and evaluates no SQL. The behaviour proof is STN-T-3's local DB check and STN-T-5 on PRTest. Record this limit in `execution.md`.
  - **Consumers:** `notification.service.spec.ts` pins `where` with `toEqual` (design P-16, e.g. `:2541-2557`). T-1 adds cases and does not edit those pins; T-3 updates them. The full files must stay green apart from the STN cases: run `npx jest src/api/notification --silent --reporters=summary`.
- **Definition of done:**
  - [x] Every STN case is red on today's code at its key or SQL assertion, quoted per site.
  - [x] All existing tests in both files are still green.
  - [x] The presence-assertion limit is recorded.
  - [x] eslint is quiet on both spec files.

### STN-T-2 — Link columns, emit-time binding and the dedup predicate

- **Status:** [x]
- **Type:** server + migration
- **Description:**
  - **First step: settle P-8.** Read the seven link inserters (`bilateral.service.ts:5576, 5964, 6083, 4288`; `bilateral-center.service.ts:586, 2356`; `results-knowledge-products.service.ts:1778`). Record in `execution.md` whether any inserts a new row for a pair that already has an inactive one. Expected impact is Low. If one does, record it; the design already tolerates it.
  - **Also settle:** that BCT reads the link state after the commit (the reversion challenge's open item, `result-tagged-notification.service.ts:170-171`). Record the outcome.
  - **Migration A** (design §3, DD-1):
    - Two nullable `int` columns, `results_center_id` and `result_by_project_id`, each indexed, with **no FK constraint**.
    - `information_schema` guards, mirroring `1790700000000-NotificationReviewHistoryLink.ts` but without its FK.
    - `down` drops the indexes, then the columns.
  - **Entity:** two plain columns, **no relation**, and `@Index` names equal to migration A's (P-26).
  - **`emitResultNotification`:** an optional trailing link-reference argument, spread onto every row like `review_history_id` (P-9). The other 7 callers are unchanged (P-10).
  - **`ResultTaggedNotificationService`** (DD-3):
    - The direct flows resolve the active link by (result, center code) / (result, project id). On one match, bind it. On several, bind the lowest `id`. On none, leave it unbound. Log a warning count for the several and none cases, with no user ids.
    - BCT passes the ids it loads.
    - Thread the reference through `emitFor`.
  - **Dedup** (DD-4): `getAlreadyNotifiedUserIds` reads through the visibility predicate. Use the predicate helper (create it here in its `find` form) with two `Raw` keys, never an OR array. Update the `:444-455` pin deliberately only if it compares the whole object.
- **Implements:** STN-R-5 (new rows bound; unbound plus log on a miss; lowest id on duplicates), STN-R-8 (all three scenarios), STN-R-3 (no new row on reactivation, which follows from P-7 and is asserted). AC-7, 13, 14.
- **Files (expected):** `src/migrations/<ts>-STN-NotificationTaggedLinkColumns.ts`; `notification/entities/notification.entity.ts`; `notification/notification.service.ts` (emit only); `notification/services/result-tagged-notification.service.ts`; the new predicate helper in `notification/`; specs `result-tagged-notification.service.spec.ts`, `notification.service.spec.ts` (emit cases).
- **Scope:** `Backend route: stack NestJS; data lead nestjs-data support nestjs-feature; implement lead nestjs-feature; test-suite lead the spec's scenarios support nestjs-testing`
- **Skills:** `nestjs-feature`, `nestjs-data`, `nestjs-testing`
- **Depends on:** STN-T-1
- **Blocks:** STN-T-3, STN-T-4
- **Review:** `lenses`. It is migration-bearing, and it changes a dedup the BCT spec relies on.
- **Verification:**
  - **Falsifier:**
    1. Remove the link argument from the emitter's `emitResultNotification` call → AC-7 cases red (the stored row lacks `result_by_project_id`). One case per emitter: partners save, IPSR, framework, BCT project, BCT center.
    2. Drop the predicate from `getAlreadyNotifiedUserIds` → the AC-13 case red. With a mocked `find` that **honours** the predicate key, a hidden row blocks P2's notification.
    3. Bind on "first row" instead of "lowest id" with two active duplicates → the duplicate case red.
    Each mutation is applied, observed red and reverted, quoted in `execution.md`.
  - **Red run:** the new AC-7/13/14 cases are red before the change. The emit cases are greenfield seams. Write `predicted — greenfield artifact (observed in STN-T-2)`; the red is quoted in `execution.md`.
  - **Migration gate:** TypeORM `schema:log` shows no diff on `notifications` after the entity change and migration A (settles P-26). Run up / down / up on a local DB (infrastructure §6). Falsifier: rename one `@Index` so it differs from the migration → `schema:log` reports a pending change. *(Corrected at execute 2026-12-02: `migration:check` only counts pending files and cannot see entity drift.)*
  - **Compile gate:** `npx tsc --noEmit -p tsconfig.json` clean. Falsifier: pass the link reference where `reviewHistoryId` is expected → tsc red.
  - **Disqualifier:**
    - A dedup test whose `find` mock ignores `where` (like the existing cases at `:400, 425, 465, 485, 578, 978, 1001`) cannot show hidden-row behaviour. AC-13/14 need a mock that filters on the predicate key, or they are not evidence.
    - **Stop and escalate (Pivot) if** P-8's read shows an inserter that **deletes and re-inserts** link rows on every save. That would rebind constantly and break the "one visible row per link" model.
  - **Consumers:**
    - The 8 `emitResultNotification` call sites (P-10). Only the tagged one passes the new argument.
    - Spec suites: `result-tagged-notification.service.spec.ts`, `notification.service.spec.ts`, `results_by_institutions.service.spec.ts`, `results-package-toc-result.service.spec.ts`, `apply-framework-result-associations.service.spec.ts`, `bilateral.service.spec.ts`, `results.service.spec.ts`, `primary-program-request.service.spec.ts`, `share-result-request.service.spec.ts`, `contribution-decision-notification.spec.ts`, `results-framework-reporting.service.spec.ts` (`grep -rlE "getAllNotifications|countPendingUpdates|emitResultNotification|notifyTagged" src --include=*.spec.ts`).
- **Definition of done:**
  - [x] P-8 and the BCT post-commit read are recorded.
  - [x] Migration A: up/down/up locally; `schema:log` shows no diff on `notifications`.
  - [x] The three mutations are observed red and reverted.
  - [x] The listed suites are green; tsc and eslint clean.
  - [x] No user id, text or token appears in the new logs.

### STN-T-3 — The visibility predicate on all six read sites

- **Status:** [x]
- **Type:** server
- **Description:**
  - Apply the predicate helper from T-2 at every site in P-13:
    - the `find` form (two `Raw` keys) at the history `find`, `buildPendingWheres().resultScoped` (pending `find` and `countPendingUpdates`) and the pop-up `find`;
    - the QueryBuilder form at `buildResultNotificationBaseQuery`, and **inside** the global feed's `MAX()` subquery (DD-6). The base-query copy there is defensive only.
  - The predicate SQL is "column NULL, or a link row with that id exists **and** is active", so a deleted link hides its rows (DD-1, JD-1).
  - Update the `toEqual` `where` pins in `notification.service.spec.ts` (P-16) by adding the two keys only. No other expected value changes.
  - **Leave unfiltered** the three reads in P-24.
- **Implements:** STN-R-1 (inactive or deleted Center link; the row stays stored), STN-R-2 (inactive project link; the named-project-only scenario; direct and BCT rows), STN-R-3 (re-activation shows the row again with its read state), STN-R-4 (all readers agree; the count equals the list), STN-R-7 (other types unaffected; unbound rows unchanged). AC-1..6, 11.
- **Files (expected):** `notification/notification.service.ts`, `notification/notification.service.spec.ts`, the predicate helper (if T-2 left only its `find` form)
- **Scope:** `Backend route: stack NestJS; data lead nestjs-data support nestjs-feature; test-suite lead the spec's scenarios support nestjs-testing`
- **Skills:** `nestjs-data`, `nestjs-feature`, `nestjs-testing`
- **Depends on:** STN-T-1, STN-T-2
- **Blocks:** STN-T-5
- **Review:** `lenses`. It touches shared readers (list, bell, counters) and the hot `attention-counts` path.
- **Verification:**
  - **Falsifier:**
    1. Remove the predicate from `buildPendingWheres` → the T-1 pending and count cases red.
    2. Apply the global feed predicate only to the base query, not to the `MAX()` subquery → the T-1 global feed case red.
    3. Change the predicate to "NULL OR active" without "exists" → the new deleted-link case red. That case is asserted on the predicate's SQL text, and in the local DB check below.
    Each mutation is applied, observed red and reverted, and quoted.
  - **Red run:** T-1's per-site reds (observed in T-1). After this task: `npx jest src/api/notification --silent --reporters=summary --forceExit` is all green.
  - **Behaviour check (local DB, required):** this closes T-1's presence-assertion gap. On the local MySQL (infrastructure §6), seed one result with:
    - a Center link and a project link;
    - three tagged rows: bound to the active link, bound to an inactive link, and bound to a deleted link;
    - one unbound row and one non-tagged row.
    Call `GET notification/updates` and `GET notification/attention-counts` for the target user. Expected: the bound-active, unbound and non-tagged rows are returned; the inactive and deleted ones are not; the count equals the list's unread length. Then re-activate the inactive link: the row returns with its read state. Quote the responses (ids and counts only) in `execution.md`.
  - **Disqualifier:**
    - A pin update that changes any expected value other than adding the two keys means the task changed reader behaviour beyond scope. Stop and report.
    - If `Raw` on `count` with `relations` errors or is ignored (P-23 refuted), go to Pivot. Do not switch to an OR-array where without approval.
  - **Consumers:** `notification.controller.spec.ts` (mocks the service; no change expected), `notification.service.spec.ts`, client callers `results-api.service.ts:880, 885, 889, 1651` and `results-notifications.service.ts:208` (no change; payload shape unchanged).
- **Definition of done:**
  - [x] All T-1 cases green; the three mutations observed red and reverted.
  - [x] Local DB behaviour check quoted.
  - [~] **Owed to CI (Node 20)** — local Node v26 run: 7832 passed; 21 suites fail at the `@nestjs/jwt` import, plus an unrelated `qa-catalog` snapshot test; see execution.md. Full server suite `npx jest --silent --reporters=summary --forceExit` green, with coverage gates met (on Node 20, or CI if the local Node is newer; see `bugfix/contribution-decision-authorization` execution.md).
  - [x] tsc and eslint clean.

### STN-T-4 — Text matcher and backfill (migration B)

- **Status:** [x]
- **Type:** server + migration
- **Description:**
  - **First step: settle P-20.** On PRTest (read-only), count the stored tagged rows by type. Record the count, which sizes the batch.
  - **Matcher** (new pure module, `notification/utils/`, DD-5):
    - Extracts the Center label or project code from every shape in P-17: C1–C3, P1–P6, and the fallback `project <id>`.
    - Resolves against **one result's** link rows, of any state. Center rows match on acronym, institution name or center code. Project rows match on `short_name`, full name, or `project <id>` against `project_id`.
    - Comparison is trimmed, case-insensitive and exact; never a substring. The `(<owner>)` suffix is stripped only as the last parenthesised group.
    - Returns `match(linkId)`, `none` or `ambiguous`.
    - Mark it frozen once migration B ships (DD-5 note).
  - **Migration B:**
    - Processes rows result by result, only tagged rows whose two link columns are both NULL. Writes the link id only on `match`. Commits per result.
    - Logs `{type, matched, none, ambiguous}` counts only.
    - `down` sets both columns to NULL for tagged types only.
  - **P-19 fixture:** build at least one matcher case from a real PRTest sample of each project shape (text plus the linked project's `short_name`). Record whether `short_name` equals the code in the text.
- **Implements:** STN-R-6 (unambiguous → bound; ambiguous or unknown → unbound and visible, with text, read state and dates untouched; the reporter's case via T-5), and the NFR data safety (idempotent; never binds an ambiguous row). AC-8, 9, 10.
- **Files (expected):** `notification/utils/tagged-link-matcher.ts` plus its spec; `src/migrations/<ts>-STN-BackfillTaggedNotificationLinks.ts`
- **Scope:** `Backend route: stack NestJS; data lead nestjs-data; test-first lead tdd support nestjs-testing`
- **Skills:** `tdd`, `nestjs-data`, `nestjs-testing`
- **Depends on:** STN-T-2
- **Blocks:** STN-T-5
- **Review:** `full`. It produces derived data that the readers then trust.
- **Verification:**
  - **Falsifier:**
    1. Switch equality to `includes` → a collision case red (a project `N-1` must not match `N-12`).
    2. Strip the first parenthesised group instead of the last → the case of a project name that contains parentheses goes red.
    3. Resolve against all results instead of one → the cross-result case red.
    4. Return the first candidate on ambiguity → the two-Centers-share-an-acronym case red.
    5. Drop the both-NULL guard → the second-run idempotency case changes a row.
    Each mutation is applied, observed red and reverted, and quoted.
  - **Red run:** `predicted — greenfield artifact (observed in STN-T-4)`. The matcher does not exist; its spec is written first and its red quoted.
  - **Migration gate:** on a local DB copy seeded with the same rows as T-3's check plus one row per shape:
    - up binds only the unique matches;
    - a second up changes nothing (row checksum before and after);
    - down nulls only tagged rows;
    - `schema:log` shows no diff on `notifications` (B is data-only, so this is a regression check).
  - **Disqualifier:**
    - A matcher test built only from texts written in the test proves the parser, not the data. **At least one case per project shape uses a real PRTest sample** (P-19). If none can be obtained, record P-19 as still open, and T-5 becomes its only gate.
    - If the P-20 count shows the backfill would hold locks noticeably (per-result batches above about 1 s on PRTest), stop and report before shipping.
  - **Consumers:** none outside the new files. Migrations are excluded from test discovery and coverage (`onecgiar-pr-server/CLAUDE.md` §9), so the matcher carries the coverage.
- **Definition of done:**
  - [x] P-20 recorded; P-19 sample outcome recorded (P3 confirmed on PROD; other shapes owed to T-5).
  - [x] The five mutations observed red and reverted.
  - [x] Migration B up / second-up / down verified locally; `schema:log` shows no diff on `notifications`.
  - [x] Logs contain counts only.
  - [x] tsc and eslint clean.

### STN-T-5 — PRTest verification (HITL)

- **Status:** [x]
- **Type:** manual, run by the owner after deploy to PRTest
- **Description:**
  1. Record migration B's logged counts per type: matched, none, ambiguous.
  2. **Result 31436:** the reporter's stale project tags are no longer listed or counted (AC-12). Any of their rows with an active link remains.
  3. Untag a Center on a test result: its row is hidden. Re-tag it: it is shown with its read state (AC-1, 5).
  4. Untag P1, tag P2 of the same Center: one new row naming P2 (AC-13). Re-activate P1: one row per active link, never two for the same link.
  5. A knowledge-product reset (the hard-delete path) hides, rather than shows, the bound Center rows (JD-1).
  6. Run `EXPLAIN` on the `attention-counts` query for one user: index use on `notifications(target_user, read, created_date)`, PK lookups on the link tables, and no full scan (JD-10).
- **Implements:** STN-R-6 (reporter's case), the end-to-end behaviour of R-1, R-3, R-8, the NFR performance, and P-19 (final).
- **Depends on:** STN-T-3, STN-T-4
- **Review:** `checklist`. The evidence is the owner's observation table.
- **Verification:**
  - **Falsifier:** step 2 fails if P-19 is false (project rows unmatched). This is the single gate for that premise.
  - **Red run:** n/a (manual; the behaviour before release was observed in the ticket thread).
  - **Disqualifier:** a check run before migration B has been applied on PRTest, or against a result whose links were never inactive, is not evidence for AC-12.
  - **Consumers:** n/a.
- **Definition of done:**
  - [x] An observation table for steps 1–6 in `execution.md`, built from the session transcript.
  - [x] P-19 closed (confirmed or refuted). A refutation goes to the Pivot Protocol.

## 4. Dependency Graph

```
STN-T-1 (red seams)
   └── STN-T-2 (columns, emit, dedup)
          ├── STN-T-3 (readers → T-1 green) ──┐
          └── STN-T-4 (matcher + backfill) ───┴── STN-T-5 (PRTest, HITL)
```

T-3 and T-4 touch different files, but both depend on T-2's migration and T-4 adds a migration, so the Leader serializes them (one migration task at a time).

## 5. Test Plan & Clause Coverage

| Requirement clause | Owner |
|---|---|
| R-1 Center untag hides; `BUT` the row is not deleted | T-1 (seam), T-3 (local DB), T-5 step 3 |
| R-1 Center link physically deleted; `BUT` does not become visible again | T-3 (mutation 3 and local DB), T-5 step 5 |
| R-1 Center still linked → as today | T-3 (local DB) |
| R-2 mass tag then untag; `AND IT MUST` hold for direct and BCT rows | T-1, T-3, T-5 step 2 |
| R-2 only the named project removed → hidden; `BUT` no other name shown | T-3 (local DB: a row naming P1 with P1 inactive and P2 active) |
| R-3 re-tag shows again with its read state; `BUT` no new notification | T-2 (no emit on reactivation), T-3 (local DB), T-5 step 3 |
| R-4 every reader agrees; count = list; `BUT` no hidden row counted | T-1, T-3 |
| R-5 new rows bound for every emitter; unbound plus log on a miss; lowest id on duplicates | T-2 |
| R-6 unambiguous → bound | T-4 |
| R-6 ambiguous or unknown → unbound and visible; `BUT` no guessed link; `AND IT MUST NOT` change text, read state or dates | T-4 |
| R-6 reporter's case (31436) | T-5 step 2 |
| R-7 nothing else changes | T-3 (pins add keys only; non-tagged row in the local DB check), T-2 (7 other emit callers unchanged) |
| R-8 real tag after a hidden one → one new row; `AND IT MUST` be the only visible one then; never two for the same link | T-2, T-5 step 4 |
| R-8 same link re-activated → no new row; `BUT` never two visible for the same link | T-2, T-5 step 4 |
| R-8 visible row still blocks | T-2 |
| R-8 rejected bilateral result resubmitted with the same projects → one new row bound to the new link, old one hidden; `AND IT MUST` leave at most one visible row for that project; `BUT` narrows BCT AC32 for project rows only | T-2 (added at execute, 2026-12-02; unit cases in execution.md STN-T-2) |
| NFR performance | T-5 step 6 |
| NFR data safety (idempotent, `down`) | T-4 |
| NFR observability (counts only) | T-2, T-4 DoD |

## 6. Rollout & Verification

- [ ] Merge to `staging` without a PR (team flow: the only PR is `staging` → `master` at release; user decision 2026-12-03). The release PR description lists ITSM-1529 C (T-1..T-4, migrations A and B).
- [ ] CI green: lint, tests, build, `migration:check:ci`, SonarCloud.
- [x] STN-T-5 on PRTest before promotion (2026-12-03, see execution.md).
- [ ] Tell PRMS Support when it is released, so they can close the loop with the reporter (ITSM-1529).

## 7. Cleanup & Follow-ups

- [ ] Pending for `staging`: a cross-reference note in `notifications/bilateral-contributor-tagging` on the narrowed BCT-R-9 edge (design, reversion challenge) **and on AC32, narrowed for project rows on a rejected-result resubmission** (STN-R-8 new scenario, user decision 2026-12-02).
- [ ] Follow-up: a unique key on `results_center` / `results_by_projects` (P-5).
- [x] ITSM-1529 D → `/akili-quick itsm-1529-received-sent-tooltip`. Done 2026-12-02 (`1ff4b1a72`).

## 8. Roll-back Plan

1. Revert the code.
2. Run migration B `down` (null the tagged link columns), then migration A `down` (drop indexes and columns).
3. Nothing else needs undoing: no existing value was rewritten and no row was deleted.

## Skip-eligible tasks

None. Every task touches shared readers, a migration or derived data.
