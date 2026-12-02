# Requirements — Stale "tagged" notifications after an untag

> **Answer first:** a "tagged" notification names one center or one bilateral project. It MUST be shown, and counted, only while that center or project is still linked to the result. Untagging hides it everywhere, and re-tagging the same link shows it again. Rows already stored follow the same rule once they are matched to their link; a row that cannot be matched with certainty stays visible. Who is notified and with what text do not change; a hidden row no longer blocks the notification for a different, newly tagged link (STN-R-8).

## 1. Document Control

| Field | Value |
|---|---|
| Module / sub-feature | `notifications` → tagged notifications (center / bilateral project) |
| Spec path | `bugfix/itsm-1529-stale-tag-notifications` |
| Type | **Bug** — Bug Mode |
| Deliverable | software |
| AI Agent | no |
| Depth | **Full**: a migration on `notifications`, a data backfill, and shared readers (list, pop-up, recent activity, counters) |
| Approval Mode | gated |
| Status | approved (2026-12-02, Phase 1 "Continue to design") |
| Ticket | ITSM-1529 (item C). Source: the user's screenshot of the ticket thread (PRMS Support reply, Notifications point 2) |
| Proposal | `proposal.md` (approved by the user 2026-12-02) |
| Owner | PRMS dev team |

## 2. Executive Summary

When a result is untagged, its "Result Center Tagged" and "Result Bilateral Project Tagged" notifications stay visible and counted for as long as the result is active. On 17 November projects from several Centers, 14 of them IFPRI, were tagged on result 31436 by mistake and removed; every user of those Centers still sees the tag.
- The notification row does not record which link it names.
- Untagging does not touch notifications.
- No reader checks the link.

This spec makes visibility follow the link, for new and for existing rows. PRMS Support has already promised the reporter that the fix "will also clear the ones you received".

## 3. Glossary

| Term | Meaning |
|---|---|
| Tagged notification | A `notifications` row of type `Result Center Tagged` or `Result Bilateral Project Tagged` |
| Link | The row that ties the result to the tagged Center (`results_center`) or bilateral project (`results_by_projects`) |
| Named link | The single link a tagged notification names: the Center for a Center row, and the project whose code is in the text for a project row |
| Active link | Its `is_active` is true |
| Untag | The link becomes inactive, or its row is physically deleted (the knowledge-product reset deletes `results_center` rows, `results-centers.repository.ts:90`) |
| Re-tag | The same link becomes active again |
| Reader | Any server path that returns notifications or counts them for the notification center, the bell, the pop-up or recent activity |
| Matched / unmatched row | A stored tagged row whose named link could / could not be identified with certainty |

## 4. System Context & Scope

**Today** (verified at `2f4684832`):
- **No link reference on the row.** The `notifications` columns are id, level, type, `target_user`, `emitter_user`, `result_id`, `review_history_id`, `text`, `read`, `created_date` and `read_date` (`notification.entity.ts:26-123`). The named Center or project appears only in `text`.
- **Each row names one link.**
  - Direct Center tag: the text is the Center's acronym or code (`result-tagged-notification.service.ts:89-97`).
  - Direct project tag: `"<project code> (<owner>)"` (`:132-148`).
  - Pending Review announcement (BCT): `"<reporter> has tagged the bilateral project <code> from your center (<owner>)"`, or a sentence naming the Center's institution (`:210-258`).
- **One row per user per type per result.** `emitFor` skips users who already hold a row of that type for the result, and also skips users already notified earlier in the same call (`:334-347, 397-409`, end of `emitFor`). When several projects of one Center are tagged together, each of that Center's users gets one row, naming the first project.
- **Untagging writes only the link.** `results_center.is_active = 0` through `updateCenter`/`logicalDelete` (`results-centers.repository.ts:102-104, 214-253`). The knowledge-product reset hard-deletes a result's `results_center` rows (`fisicalDelete`, `:89-90`, called from `delete-recover-data.service.ts:795+`). `results_by_projects.is_active = false` through `syncBilateralProjects` (`results_by_projects.service.ts:94-101`). No code updates or deletes notifications (`grep -rnE "notificationRepository\.(delete|update|remove|softDelete)|UPDATE notification|DELETE FROM notification" src --include=*.ts`, excluding specs → 0).
- **Readers filter only on** user, read state, active result, owner initiative and phase (`notification.service.ts:55-59, 322-333, 877-913, 1058-1068`). Endpoints: `GET notification/updates`, `updates-pop-up`, `attention-counts`, `recent-activity` (`notification.controller.ts:126, 204, 190, 209`).
- **Re-tagging is silent.** Callers emit only for newly inserted links; reactivating an existing link emits nothing (`results-centers.repository.ts:184-197`; `results_by_projects.service.ts:37-48, 116-118`).

**In scope:** visibility of tagged notifications in every reader; recording the named link on new rows; matching existing rows once.

**Out of scope:**
- Notifying on untag or re-notifying on re-tag (already out of scope in `archive/2026-11-11-notifications--w1w2-center-tagged/requirements.md:57`).
- Deleting notification rows.
- Other notification types (contribution accepted/declined, primary program requests).
- Who is notified and the wording. The dedup rule changes only as STN-R-8 states.
- The client: it renders what it receives.
- Received/Sent copy (ITSM-1529 D, `/akili-quick`).
- Role cleanup for the reporter (admin action).
- `/api/bilateral/*`: not touched, so the W3/Fetcher rule does not apply.

## 5. Stakeholders / Personas

| Persona (`docs/prd.md` §3) | What changes |
|---|---|
| Center user (e.g. the IFPRI focal point) | No longer sees or counts tags for Centers or projects removed from a result |
| SP / Initiative member | Same, for their tagged rows |
| Result submitter who untags | Nothing changes in the flow; their correction now also clears the downstream notification |
| Platform admin | Nothing |

## 6. Functional Requirements

### Requirement STN-R-1: An untagged Center hides its notification

The system MUST NOT return or count a `Result Center Tagged` notification whose named Center link on that result is inactive or no longer exists.

#### Scenario: Center removed after the tag (reproduction of the bug)
- GIVEN result R with Center C linked, and user U of C holding a `Result Center Tagged` row for R that names C
- WHEN C's link on R becomes inactive
- AND U opens the notification center, the bell or recent activity
- THEN that row is not returned
- AND the counters U sees do not include it
- BUT it must NOT be deleted: the row remains stored

#### Scenario: Center link physically deleted (added at Judgment Day round 1, JD-1)
- GIVEN U's row is bound to C's link on R
- WHEN the knowledge-product reset deletes R's `results_center` rows
- THEN the row is not returned and not counted
- BUT it must NOT become visible again because its link reference is gone

#### Scenario: Center still linked
- GIVEN the same row and C's link still active
- THEN the row is returned and counted exactly as today

### Requirement STN-R-2: An untagged bilateral project hides its notification

The system MUST NOT return or count a `Result Bilateral Project Tagged` notification whose named project link on that result is inactive or no longer exists.

#### Scenario: Mistaken mass tag, then untag (result 31436 case)
- GIVEN result R with projects P1..Pn of several Centers linked in one save, and user U of the Center owning P1 holding one project row for R that names P1
- WHEN every project link on R becomes inactive
- THEN U's row is not returned and not counted
- AND IT MUST hold for rows written by the direct tag flow **and** by the Pending Review announcement

#### Scenario: Only the named project is removed
- GIVEN U's row names P1, and another project P2 of the same Center is still linked to R
- WHEN P1's link becomes inactive
- THEN U's row is hidden, because its text names a link that is no longer true
- BUT it must NOT show a different project's name in its place

### Requirement STN-R-3: Re-tagging the same link shows the notification again

The system MUST return and count a tagged notification again when its named link becomes active again.

#### Scenario: Untag then re-tag
- GIVEN a row hidden because its named link went inactive
- WHEN the same link becomes active again
- THEN the row is returned and counted again, with its original read state
- BUT it must NOT create a new notification

### Requirement STN-R-4: Every reader agrees

The rule in STN-R-1..R-3 MUST apply identically to the notification list (`updates`), the pop-up (`updates-pop-up`), recent activity (`recent-activity`) and the counters (`attention-counts`).

#### Scenario: Counter matches the list
- GIVEN user U whose unread tagged rows are partly hidden by STN-R-1/R-2
- THEN the unread count U sees equals the number of unread rows the list returns for the same filters
- BUT it must NOT count a hidden row in any counter

### Requirement STN-R-5: New tagged notifications follow their link

A tagged notification created after this change MUST be bound to its named link at creation, so that STN-R-1..R-3 apply to it with no further action. When the link cannot be resolved at creation (no active link row), the row is created unbound, stays visible, and the miss is logged as a count. When several active rows exist for the same pair, it is bound to one of them. *(Amended at Judgment Day round 1, JD-5.)*

#### Scenario: Tag after release, untag later
- GIVEN the change is released
- WHEN Center C is tagged on R (user U notified) and later untagged
- THEN U's new row is hidden
- AND IT MUST hold for every emitter: the W1/W2 partners save, the IPSR contributors save, create-from-framework, and the Pending Review announcement

### Requirement STN-R-6: Existing notifications are matched once

The system MUST bind each existing tagged row to its named link where the link can be identified with certainty. It MUST leave a row it cannot identify unbound, and that row stays visible.

#### Scenario: Unambiguous stored row
- GIVEN a stored project row for R whose text contains project code `N-123`, and exactly one project link on R carries that code
- WHEN the matching runs
- THEN the row is bound to that link and follows STN-R-2/R-3

#### Scenario: Ambiguous or unknown stored row
- GIVEN a stored row whose text matches no link on R, or more than one
- THEN the row stays unbound and visible
- BUT it must NOT be bound to a guessed link
- AND IT MUST NOT change the row's text, read state or dates

#### Scenario: The reporter's case
- GIVEN the stored IFPRI rows on result 31436, whose project links are all inactive today
- WHEN the change is released
- THEN those rows are no longer returned or counted for the reporter

### Requirement STN-R-7: Nothing else changes

The system MUST keep unchanged:
- every other notification type's visibility;
- who is notified, when, the dedup rule (except as STN-R-8 states) and the stored text;
- the response shape of every reader;
- read/unread handling of visible rows;
- rows whose link stays active.

### Requirement STN-R-8: A hidden notification does not block a new link's notification

When deciding whether a user was already notified for a result, the system MUST ignore that user's tagged rows whose named link is inactive or no longer exists. Rows that are bound to an active link, or unbound, still block, as today. *(Decided by the user 2026-12-02, STN-OQ-1.)*

#### Scenario: Real tag after a mistaken one (31436 case)
- GIVEN user U of Center C holds a project row for R that names P1, and P1's link on R is inactive (row hidden)
- WHEN a different project P2 of C is newly tagged on R
- THEN U receives a new project row naming P2
- AND IT MUST be the only visible project row U has for R at that moment
- AND IT MUST hold that U never has two visible rows naming the **same** link. If P1 is later re-activated, U can see one row per active link (P1's original and P2's). Both are true. *(Guarantee narrowed at the design reversion challenge, 2026-12-02. This also narrows, in this edge only, the BCT "never both types" rule (`notifications/bilateral-contributor-tagging` BCT-R-9) and the W1/W2 "same type twice → no new row" rule.)*

#### Scenario: Same link reactivated
- GIVEN the same hidden row naming P1
- WHEN P1's link on R becomes active again
- THEN no new notification is created, and the existing row is shown again (STN-R-3)
- BUT it must NOT leave U with two visible rows naming the same link

#### Scenario: Visible row still blocks
- GIVEN U holds a visible project row for R (an active or unbound link)
- WHEN another project of C is newly tagged on R
- THEN U receives nothing new, as today

#### Scenario: Rejected bilateral result resubmitted with the same projects
*(Added at execute, 2026-12-02, user decision at the STN-T-2 gate. P-8's read showed that this path gives each project link a new id.)*
- GIVEN user U of owner Center C holds a project row for bilateral result R, bound to P1's link row L1
- WHEN R is rejected and then resubmitted with the same contributing project P1, which deactivates L1 and inserts a new link row L2 for the same pair (`bilateral-resubmission.service.ts:1008`, then `bilateral.service.ts:4288`)
- THEN U receives one new project row bound to L2, and the row bound to L1 is hidden
- AND IT MUST hold that U has at most one visible row for that project on R
- BUT this narrows BCT AC32 ("no second tagging notification on resubmission", `notifications/bilateral-contributor-tagging/requirements.md:192-196`) for **project** rows on a **rejected-result** resubmission only. Center rows are unaffected, because their link rows are reactivated and keep their ids

## 7. Non-Functional Requirements

| Dimension | Target |
|---|---|
| Correctness | One shared visibility rule used by all four readers (STN-R-4). List length and counts cannot drift |
| Performance | Only indexed primary-key lookups on the link tables per reader query, with no table scan and no relation join. No measurable latency change on `updates` / `attention-counts` (EXPLAIN in STN-T-5) |
| Data safety | The migration only adds nullable columns; existing values are never rewritten. The matching is idempotent (a re-run changes nothing) and never binds an ambiguous row. The migration has a working `down` |
| Backwards compatibility | No response shape change and no client change. Unbound rows behave exactly as today |
| Observability | The matching logs counts only (matched / unmatched / ambiguous per type), never user ids, tokens or text (`.cursorrules`, `docs/prd.md` AC-9) |
| Security | Narrows what a user sees; never widens it |

## 8. Acceptance Criteria & Defect Classes

| ID | Given | When | Then |
|---|---|---|---|
| STN-AC-1 | Center row bound to an inactive **or deleted** Center link | Any reader | Not returned, not counted (R-1, R-4) |
| STN-AC-2 | Center row bound to an active link | Any reader | Returned and counted as today (R-1, R-7) |
| STN-AC-3 | Project row (direct or BCT) bound to an inactive project link | Any reader | Not returned, not counted (R-2, R-4) |
| STN-AC-4 | Named project inactive, another project of the same Center active | Any reader | Row hidden (R-2) |
| STN-AC-5 | Hidden row whose link is re-activated | Any reader | Returned and counted again, read state kept; no new row (R-3) |
| STN-AC-6 | Unread tagged rows, some hidden | `attention-counts` vs `updates` | Count equals the list's unread length (R-4) |
| STN-AC-7 | A tag emitted after release (each emitter) | Inspect the stored row | Bound to its named link (R-5) |
| STN-AC-8 | A stored row with exactly one matching link on its result | Matching runs | Bound (R-6) |
| STN-AC-9 | A stored row with zero or several matching links | Matching runs | Unbound and visible; text, read and dates unchanged (R-6) |
| STN-AC-10 | Matching run twice | Second run | No change (NFR data safety) |
| STN-AC-11 | Other notification types | Any reader | Visibility unchanged (R-7) |
| STN-AC-12 | Result 31436 on PRTest (data copy) | After release | The reporter's stale tags are gone; rows with active links remain (R-6) |
| STN-AC-13 | U holds a hidden row naming P1 (inactive) | P2 of the same Center newly tagged | U gets one new row naming P2. With a visible row instead, nothing new is created. If P1 is then re-activated, U sees exactly one row per active link and never two for the same link (R-8) |
| STN-AC-14 | U holds a hidden row naming P1 | P1 re-activated | No new row; the old one is visible again (R-3, R-8) |

| Defect class this spec can produce | Gate that catches it |
|---|---|
| A reader still returns or counts hidden rows (missed read path) | Jest service specs: AC-1/3/6 asserted on **each** of the four readers. The regression test is red on today's code |
| Over-hiding: a valid row disappears | Jest AC-2, AC-9, AC-11, plus the existing notification specs staying green |
| List vs count drift | Jest AC-6 on the same fixture through both paths |
| Emitter writes no or a wrong link | Jest AC-7 per emitter (`result-tagged-notification.service.spec.ts`) |
| Matching binds the wrong link | Jest AC-8/9 over a fixture with acronym or code collisions, plus a manual review of the matching's counts on a PROD copy (PRTest) before release. **The full spread of historical text shapes has no automated gate**; substitute: AC-12 on PRTest plus the logged unmatched/ambiguous counts. Accepted residual risk: unmatched rows stay visible (today's behaviour) |
| Migration defect | `npm run migration:check:ci`, a working `down` (reviewed), and running up/down on local |
| Compile / type error | `npx tsc --noEmit -p tsconfig.json` |
| Lint | `npx eslint "{src,apps,libs,test}/**/*.ts" --quiet` |

## 9. Dependencies & Assumptions

- **Upstream:** link tables `results_center` (keyed by `result_id` + `center_id` code) and `results_by_projects` (`result_id` + `project_id`), both with `is_active`.
- **Downstream:** client notification components and the bell count (no change expected; they render the payload).
- **Deploy:** Jenkins applies migrations automatically at deploy (`onecgiar-pr-server/CLAUDE.md` §5), so the matching can ship as a migration or as a one-off command. That is decided in design.
- **Assumption:** a user belongs to the Center a Center row names (the row was sent to that Center's users). Visibility follows the named link, not the user's current roles.

## 10. Open Questions

| ID | Question | Default if not answered |
|---|---|---|
| STN-OQ-1 | Should dedup ignore rows whose link is inactive? | **Closed 2026-12-02: yes**, as STN-R-8. The user confirmed that reactivating the same link reuses the existing row, which STN-R-3 covers |
| STN-OQ-2 | Hide the row, or show it as "removed"? | **Hide** (proposal OQ-1) |

## 11. Requirement ID Index

| ID | Title | AC |
|---|---|---|
| STN-R-1 | Untagged Center hides its notification | AC-1, 2 |
| STN-R-2 | Untagged project hides its notification | AC-3, 4 |
| STN-R-3 | Re-tag shows it again | AC-5 |
| STN-R-4 | Every reader agrees | AC-1, 3, 6 |
| STN-R-5 | New rows follow their link | AC-7 |
| STN-R-6 | Existing rows matched once | AC-8, 9, 10, 12 |
| STN-R-7 | Nothing else changes | AC-2, 11 |
| STN-R-8 | A hidden row does not block a new link's notification | AC-13, 14 |

**Cross-references:** `docs/prd.md` AC-9 (security, no secrets in logs). Archived specs `notifications--w1w2-center-tagged`, `w1w2-project-tagged`, `bilateral-project-tagged`, `bilateral-contributor-tagging` (emission rules this spec does not change).
