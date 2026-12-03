# Proposal — Stale "tagged" notifications after an untag (ITSM-1529 C)

> **Answer first:** a "Result Center Tagged" or "Result Bilateral Project Tagged" notification stays visible forever. This includes the list, the bell and the counters, even after the center or project was removed from the result. The reason is that the row does not record which link it describes, and nothing re-checks the link.
>
> **Recommended fix:** record the link on each new tagged row; hide rows whose link is inactive in the notification readers; backfill the old rows once, scoped by `result_id`. A row the backfill cannot match stays visible.
>
> **Route:** `/akili-specify` in Bug Mode. A migration is involved, so expect Full depth.

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `bugfix/itsm-1529-stale-tag-notifications` — slug derived from the free-text argument "ITSM-1529 C y D" (item C only; D goes to `/akili-quick`, see §7) |
| Type | **Bug** |
| Deliverable | software |
| Stack (detected) | NestJS 11 + TypeORM (`onecgiar-pr-server/package.json`) → `nestjs-feature`, `nestjs-data`, `nestjs-testing`. Angular 21 (`onecgiar-pr-client/package.json`) → `angular-developer`. Client impact is expected to be none (§7). *Recorded from the constitution's Skill Map evidence; `stack-detection.md` table not re-run* |
| Approval Mode | `gated` |
| Ticket | ITSM-1529 (item C), `alliance-ti.atlassian.net` service desk. **Source:** the connector is not authorized for `alliance-ti`. The source is a screenshot the user shared on 2026-12-02 of the ticket thread: PRMS Support's reply to the reporter (Notifications point 2 for C, point 7 for D) and the reporter's answer. Plus the 2026-12-01 analysis and a code diagnosis (2026-12-02) |
| Visual source | None (backend behaviour; no UI change planned) |
| Depends on | none. Parallel-safe: **no**. It adds a migration (`notifications`) and touches the notification readers shared by the list, the bell and the counters |
| Related | `bugfix/contribution-decision-authorization` (ITSM-1529 E, done). ITSM-1529 D (Received/Sent tooltip): `/akili-quick` |
| Owner | PRMS dev team |
| Status | approved by the user (2026-12-02, "si aprueb vaoms con el specify") |

## 2. Intent

A tagged notification should only be shown while the center or project it announces is still linked to the result.

## 3. Problem / Current Behavior

- **Rows do not say what they are about.**
  - The `notifications` table has `notification_id`, `notification_level`, `notification_type`, `target_user`, `emitter_user`, `result_id`, `review_history_id`, `text`, `read`, `created_date` and `read_date` (`notification.entity.ts:26-123`).
  - It has no center or project reference and no `is_active`.
  - The center or project appears only in the free `text`: an acronym (`result-tagged-notification.service.ts:95`), `"<code> (<owner>)"` (`:146`) or a sentence (`:243`, `:373`). A code comment admits this (`:93-96`).
- **Untagging does not touch notifications.**
  - A center is untagged through `updateCenter`/`logicalDelete`, which set `results_center.is_active = 0` (`results-centers.repository.ts:102-104, 214-253`). The callers are `results_by_institutions.service.ts:746, 798`, `results-package-toc-result.service.ts:241` and `bilateral-center.service.ts:2343`.
  - A project is untagged through `syncBilateralProjects`, which sets `results_by_projects.is_active = false` (`results_by_projects.service.ts:94-101`).
  - No code updates or deletes notification rows. `grep -rnE "notificationRepository\.(delete|update|remove|softDelete)|UPDATE notification|DELETE FROM notification" src --include=*.ts` (excluding specs) finds 0 matches.
- **Readers never check the link.**
  - The endpoints are `GET notification/updates` (`notification.controller.ts:126` → `getAllNotifications`, `notification.service.ts:841`), `attention-counts` (`:190` → `countPendingUpdates :339`), `updates-pop-up` (`:204` → `:1052`) and `recent-activity` (`:209` → `:475`/`:643`).
  - They filter only on `target_user`, `read`, an active result, the owner initiative and the phase (`notification.service.ts:55-59, 322-333, 1058-1068`).
  - `obj_result_by_project` is loaded for display only: inactive links are trimmed from the payload, but the row stays (`:1158-1160`).
- **Ticket thread (PRMS Support reply, Notifications point 2):** "On 17 November a large number of bilateral projects from several Centers, including 14 IFPRI projects, were tagged on this result by mistake and later removed. The result currently has no bilateral projects linked. The notifications were not withdrawn when the tags were removed." So the trigger is mainly `RESULT_BILATERAL_PROJECT_TAGGED`, emitted for many projects in one save.
- **Emission is deduplicated across saves.**
  - Callers pass only newly inserted links (`results-centers.repository.ts:184-197`; `results_by_institutions.service.ts:775-785`; `results_by_projects.service.ts:37-48, 116-118`).
  - `emitFor` skips users who already have a tagged row for the result (`result-tagged-notification.service.ts:334-347, 397-409`).
  - It also dedups **within one call**: `userIds.forEach((id) => notifiedSet.add(id))` after each target (`result-tagged-notification.service.ts`, end of `emitFor`). So a save that tags N projects of the same Center gives each of that Center's users **one** row, naming the first project. *(Corrected at specify, 2026-12-02. An earlier draft guessed rows could be per project × user.)*
  - The 111 rows on result 31436 are therefore most likely 111 distinct users across the Centers whose projects were tagged. `UNVERIFIED — confirm at source before relying on it`. Owner: a dev with PROD read access, running `SELECT notification_type, COUNT(*), COUNT(DISTINCT target_user), COUNT(DISTINCT text) FROM notifications WHERE result_id = 31436 GROUP BY 1`.
- **The client does not filter.** It uses the type only for wording and chips (`notification-item.component.ts:542-547, 629, 1677-1682`; `pop-up-notification-item.component.ts:325`; `notification-type.constants.ts:395, 462, 560`; bell counts `results-notifications.service.ts:208`).

## 4. Proposed Outcome

- A tagged notification is visible in the list, the bell, the pop-up, the recent activity and the counters **only while its link is active**. Untagging hides it; re-tagging (reactivating the same link) shows it again.
- New tagged rows record their link at emission time.
- Existing rows are matched to their link once. A row that cannot be matched with certainty stays visible: the fallback is today's behaviour, and the fix never hides a valid notification by mistake.
- No change to who is notified or to the wording. *(Amended at specify, 2026-12-02: a hidden row no longer blocks the notification for a different, newly tagged link — STN-R-8, decided by the user.)*

## 5. Scope

- Server: the `notifications` entity plus a migration (a nullable link reference); the two direct emitters (`notifyTaggedCenters`, `notifyTaggedBilateralProjects`); the four readers and the counter; a one-off backfill for existing tagged rows.
- `notifyBilateralContributorsOnSubmission` (`:174`) is included **only if** its rows describe a single link. The specify phase confirms this.
- Tests: emitter, reader filter (list and count parity) and backfill matcher.

## 6. Non-Goals

- Notifying on untag, or re-notifying on re-tag. Already out of scope in `archive/2026-11-11-notifications--w1w2-center-tagged/requirements.md:57`. Unchanged.
- Hard-deleting notification rows. That would also reset the dedup, so a later Pending Review would notify again.
- Other notification types tied to a link (`RESULT_CONTRIBUTION_ACCEPTED/DECLINED`, `PRIMARY_PROGRAM_REQUEST_*`). They are recorded as siblings only (§9).
- ITSM-1529 D (Received/Sent tooltip): `/akili-quick`.
- `/api/bilateral/*` payloads are not touched, so the W3/Fetcher rule does not apply.

## 7. Affected Users, Systems, And Specs

| Area | Impact |
|---|---|
| Center and SP users (IFPRI reporter) | Stop seeing tags their center or project no longer has. Unread counts drop accordingly |
| `notifications` table | New nullable column(s) plus a migration (`migration:check:ci` gate) |
| `result-tagged-notification.service.ts` | Writes the link on emit |
| `notification.service.ts` readers and counter | Hide rows whose link is inactive, in **all** read paths: list, pop-up, recent activity and counts. Counts must equal list length |
| Client | None expected. A row that disappears is just absent from the payload |
| Prior specs | `notifications/w1w2-center-tagged`, `w1w2-project-tagged`, `bilateral-project-tagged` (archived). None decided what happens after an untag (`…w1w2-project-tagged/proposal.md:83`, `…bilateral-project-tagged/requirements.md:55`) |

## 8. Visual Reference

- Source: None.
- Notes: backend-only. Rows disappear; there is no new UI state. Showing them as "removed" instead is open question OQ-1.

## 9. Bug Diagnosis

### Observed Symptom
An IFPRI focal point sees "Result Center Tagged" / "Result Bilateral Project Tagged" notifications for a center or project that is no longer on the result. They inflate the inbox and the bell counts. PRMS Support confirmed it on the ticket for result 31436: projects from several Centers (14 of them IFPRI) were tagged on 17 November by mistake and removed; "the notifications were not withdrawn when the tags were removed." Support has already told the reporter: "We are fixing this so that notifications about tags that no longer exist stop showing, which will also clear the ones you received." This **commits the fix to cover existing rows**, so OQ-3 (backfill) is effectively decided.

### Reproduction Steps
1. Tag center C on result R through W1/W2 partners. Every user of C gets "Result Center Tagged".
2. Remove C from R and save. `results_center.is_active = 0`.
3. As a user of C, open the notification center or the bell.
4. **Expected:** the tag is gone. **Actual:** it is still listed and counted.

The same steps with a bilateral project apply (`results_by_projects.is_active = false`).

### Root Cause (confirmed)
Tagged notifications are write-once rows that do not reference the link they describe. The center or project exists only in `text` (`notification.entity.ts`; `result-tagged-notification.service.ts:93-96`). No untag writer touches notifications (grep: 0 writers). No reader joins `results_center` or `results_by_projects` (`notification.service.ts:55-59, 322-333, 877-913`). So once a link goes inactive, its notification stays visible for as long as the result is active.

### Blast Radius

| Check | Recorded as | Result |
|---|---|---|
| **Already fixed?** | `git log --all --oneline -S "RESULT_CENTER_TAGGED" -- onecgiar-pr-server/src` → `cb27be98b 5118d811a 66f12c3f3 b0cee19ce 487200d8a 9765d86b8 1d26cf931` (emission and wording only). `git log --all --oneline -i --grep "untag"` → `cd16e3408 da1f9f005 f2165ffe4 7de824a44` (none about notifications) | **Not fixed** on any branch |
| **Live path?** | Client `GET notification/updates` \| `updates-pop-up` \| `attention-counts` \| `recent-activity` → `NotificationController :126 / :204 / :190 / :209` → `getAllNotifications` / `countPendingUpdates` / pop-up / `buildResultNotificationBaseQuery` → `buildPendingWheres().resultScoped` plus the history `find` (`notification.service.ts:322-333, 877-913`) → rows filtered only on user, read, active result and phase | The fix sits on the path. **All four readers plus the counter** must change together |
| **Siblings on the same state** | `RESULT_CONTRIBUTION_ACCEPTED/DECLINED` (`notification.enum.ts:18-19`), same reader, no link check. `PRIMARY_PROGRAM_REQUEST_*` (`CENTER_NOTICE_TYPES` `notification.service.ts:34-38`, `centerNoticeWhere :298-314`), no link check. Pending share requests read live `share_result_request` status (`countPendingReceived :372`), so they are **not** affected | Recorded. Out of scope (decisions, not tags, so a later state change does not make them false) |
| **Downstream consumers** | Client: `results-api.service.ts:880, 885, 889, 1651`; `results-notifications.service.ts:208`; `notification-item.component.ts`; `pop-up-notification-item.component.ts:325`; `notification-type.constants.ts`; `bell-quick-inbox.copy.ts:58-59`. Server tests: `result-tagged-notification.service.spec.ts`, notification service specs | The client needs no change (it renders what it gets). Server specs gain cases |

- **Data integrity:** read-only for the user. The backfill writes only the new link column; no existing value changes.
- **Security:** none. It narrows what a user sees, never widens it.

### Fix Strategy

| Option | What | Trade-off |
|---|---|---|
| **A. Read-time EXISTS on the user's center** | Join `role_by_user` → center → active `results_center` or `results_by_projects`, matching via `text` | No migration, but the project owner center is resolved in memory (`resolveProjectOwnerCenter`), not in SQL. The query is heavy, repeated in 5 places, and keyed on free text. **Rejected** |
| **B. Hide on untag** | New `is_active` column on `notifications`; the untag writers map the link → recipients and deactivate | Every untag writer (4 call sites plus project sync) must change; re-tagging needs reactivation logic. Old rows need a text-parsing backfill anyway |
| **C. Link reference + read filter (recommended)** | Nullable `results_center_id` / `result_by_project_id` on `notifications` (or one polymorphic pair), set at emit time. Every reader adds `LEFT JOIN link … WHERE link IS NULL OR link.is_active = 1` for the tagged types. A one-off backfill matches old rows by `result_id` plus the acronym or project code in `text` | One indexed join. Untag and re-tag work with no writer changes. The fallback (NULL link → visible) keeps unmatched rows at today's behaviour. Cost: a migration plus a backfill |

**Recommendation: C.** It is the smallest change that is correct for both directions (untag hides, re-tag shows), and it touches no untag writer. The backfill is safe because it is scoped by `result_id`, so a result's text can only match that result's own links. Ambiguous matches are left NULL.

Route: `/akili-specify bugfix/itsm-1529-stale-tag-notifications` in **Bug Mode**, which requires a regression test: tag → untag → the reader hides the row and the count drops (red today). Depth Full: migration plus shared readers.

## 10. Risks, Dependencies, And Open Questions

| ID | Item | Default if unanswered |
|---|---|---|
| OQ-1 | Hide the row, or keep it as history marked "removed"? | **Hide** (it matches the reporter's complaint) |
| OQ-2 | Should a hidden row's unread state still count anywhere? | **No**: counts must equal the list |
| OQ-3 | Backfill old rows, or fix only from now on? | **Backfill**. Support already promised the reporter it "will also clear the ones you received". NULL when ambiguous |
| OQ-4 | `notifyBilateralContributorsOnSubmission` rows (BCT flow, `:174`): does one row map to one link? | Confirm at specify. Excluded if not |
| OQ-5 | Should the lead center or project be treated differently? | No |

- **Risk: backfill mismatch.** Acronyms or codes can collide within a result only if two linked centers share an acronym. The matcher must require a unique match.
- **Risk: list vs. count drift.** The filter must be shared (one helper), or the bell disagrees with the list. This is the same class of issue as `INC-*`.
- **Performance:** one indexed link lookup per reader; negligible. *(Specify: the columns carry no FK constraint, design STN-DD-1.)*
- **Data check:** the 31436 count query (§3), before specify.
- **Ticket text:** read from the user's screenshot of the thread, not through the connector (not authorized for `alliance-ti`).
- **Not code (admin action, recorded only):** the reporter confirms "I should not have any SP/A role, only an IFPRI role". Their SP07/SP09/SP12 memberships should be removed by a platform admin. That is outside this spec.

## 11. Success Criteria

- After an untag, users of that center or project no longer see the tag in the list, pop-up, recent activity or counters. After a re-tag, they see it again.
- Result 31436's stale tags disappear for users whose link is inactive. Rows with an active link stay.
- No other notification type changes visibility. Emission, recipients and wording are unchanged.
- The regression test is red before the fix and green after; `migration:check:ci` is green.

## 12. Next Step

```text
/akili-specify bugfix/itsm-1529-stale-tag-notifications
```

Bug Mode, Full depth (migration plus shared readers).

**ITSM-1529 D** (Received vs Sent tooltip, copy only, reusing the existing tooltip pattern): `/akili-quick itsm-1529-received-sent-tooltip`. The copy is already promised on the ticket (Support reply, Notifications point 7): "Received lists requests addressed to the programs you belong to and that may need your decision. Sent lists requests you created. Updates, such as 'project tagged', appear in both views. We will add an explanation on the page."
