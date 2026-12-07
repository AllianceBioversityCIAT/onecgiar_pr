# Module Spec — Notifications Excel Export — Requirements

> **In one line:** a user on the Notifications page clicks **Export to Excel** and gets one `.xlsx` row per contribution request they can see in the selected phase, with the 22 columns of the manual export (2026-12-03) plus a `direction` column and the **owning Center of each linked W3/Bilateral project**.

## 1. Document Control

| Field | Value |
|---|---|
| Module / sub-feature | `notifications` / `notifications-excel-export` |
| Spec path | `docs/specs/notifications/notifications-excel-export/` |
| Type | Change |
| Deliverable | software |
| AI Agent | no |
| Depth | Standard |
| Approval Mode | gated |
| Status | approved (2026-12-07) |
| Owner | Santiago Sánchez (dev) · requester Nicoleta Trifa (PMU) |
| Ticket(s) | none yet — create a P2 story before `/akili-execute` |
| Source | `proposal.md` (approved 2026-12-07, OQ-1/3/4/5 taken as recommended) |
| PRD links | G (consolidation), `US-D2` (phase-scoped exports), `AC-3` (authorization), `AC-5` (phase correctness) |
| Amendment | 2026-12-07, Pivot of NEX-T-1: NEX-R-2 "Sender and receiver" and the Sender/Receiver glossary terms follow the manual export (requester → approving); project code is `short_name` (NEX-R-4). Decided by the user, see `execution.md` |
| Date | 2026-12-07 |

## 2. Executive Summary

| | |
|---|---|
| Problem | No export in the Notifications module; the PMU depends on a manual DB query, and that query lacks the project-owning Center (Nicoleta fills it with a lookup formula) |
| Outcome | Self-service `.xlsx` for every user, scoped like their inbox; app admins get every request in the phase |
| Not changed | Inbox payloads, `/api/bilateral/*`, data model (no migration) |

## 3. Glossary

| Term | Meaning |
|---|---|
| Notification / request | One active row of `share_result_request` (kinds `contribution` and `primary`) — what the Received/Sent views list. Not the update notifications |
| Sender | The requester program (`requester_initiative_id`), `sender_type = Program`. When the requester is NULL or equals the receiver (`primary` rows, and rows such as 10828), the result's lead Center (`sender_type = Center`) |
| Receiver | The approving program (`approving_initiative_id`), as in the PMU's manual export. It is not always the side the inbox shows the request to (design P-11, P-15) |
| Linked bilateral project | A W3/Bilateral project attached to the result as contributor (`results_by_projects`) |
| Owning Center | The CGIAR Center a bilateral project belongs to, resolved the same way the bilateral module resolves it today |
| Direction | `received` or `sent`, from the exporting user's point of view; `all` for app-admin rows. "Sent" is per user (requests the user issued), as in the Sent view |

## 4. System Context & Scope

Current behavior (each claim cited or marked):

- The Notifications page (`/results-notifications`) offers Requests (received/sent), Updates and Settings tabs and no export — `onecgiar-pr-client/docs/development-context/notifications-module-unification.md`; `grep -rln exceljs onecgiar-pr-client/src/app` lists no file under `results-notifications/`.
- Received visibility depends on the user's max role: role `1` (app admin) bypasses initiative scoping; others are scoped to their initiatives, split into pending-owner, pending-shared and done buckets — `onecgiar-pr-server/src/api/results/share-result-request/share-result-request.service.ts:1029-1143` (`buildWhereReceivedConditions`).
- Requests carry a `request_type` of `contribution` or `primary` — `share-result-request.entity.ts:50-59`.
- Funding source is derived from `result.source`: `Result` → `W1/W2`, `API` → `W3/Bilaterals` — `result.repository.ts:781`, `result.entity.ts:51-54`.
- A project's owning Center is resolved from `clarisa_projects.organization_code`, with a `source_center_acronym` fallback — `onecgiar-pr-server/src/api/bilateral/utils/project-owner-center.util.ts:24-79` (`resolveProjectOwnerCenter`).
- The inbox treats the `shared` initiative as the one that must act when the request is not a map-to-ToC request, else the `owner` initiative — `share-result-request.service.ts:2125-2142`. The export's sender and receiver columns do **not** follow this rule; they follow the manual export (requester → approving), see NEX-R-2. `is_map_to_toc` is 0 on every request of Reporting 2026 (PROD, 2026-12-07).
- A Center-only user (no initiative role rows) sees no requests in the inbox — `share-result-request.service.ts:1023-1027`.
- The 22 columns and their values are those of `Notifications_20260103_SS.xlsx` (Teams, 2026-12-03 14:35 UTC, 938 rows × 22 cols, headers read from the file).

### In scope

- One export action on the Notifications page for the phase selected in its phase dropdown.
- A server endpoint that returns the export rows (JSON), applying the same visibility as the Received/Sent views; the client builds the `.xlsx` (design NEX-DD-1).
- The 22 existing columns + `direction` + `bilateral_project_centers`.

### Out of scope

- The Updates tab (no request status) — proposal OQ-3.
- Accepting/rejecting from Excel, re-import.
- Multi-phase / "all phases" export — proposal OQ-5.
- Hiding pre-2026 phases from the inbox (separate ask, 2026-12-03 Teams).
- Any `/api/bilateral/*` change (the W3/Bilateral form ↔ API ↔ Fetcher rule does not apply; the PR states so).

## 5. Stakeholders / Personas

| Persona | What changes |
|---|---|
| PMU / platform admin (role 1) | Exports every active request of a phase without asking the dev team |
| Program focal point / submitter | Exports the requests their Received/Sent views already show, to triage with the team |
| Center-only user (bilateral, no initiative role) | Gets a header-only file, matching their empty Received/Sent views (parity, not a new capability) |
| Dev team | Stops running the manual query |

User stories:

- **NEX-US-1** — As a PMU lead, I want to download every active notification of a phase, so that I can chase programs with many pending requests.
- **NEX-US-2** — As a program focal point, I want to download my notifications, so that my team can split who handles what offline.
- **NEX-US-3** — As a PMU lead, I want to see which Center owns each linked bilateral project, so that I can contact that Center's MELIA focal point.

## 6. Functional Requirements

### NEX-R-1 — Export action on the Notifications page

The Notifications page SHALL offer an **Export to Excel** action that downloads a `.xlsx` for the phase currently selected in its phase dropdown.

#### Scenario: Export the selected phase

- GIVEN a signed-in user on `/results-notifications` with phase "Reporting 2026" selected
- WHEN they click **Export to Excel**
- THEN a file named `PRMS_Notifications_<phase name>_<YYYY-MM-DD>.xlsx` downloads
- AND the button shows a loading state and is disabled until the download finishes or fails
- BUT it must NOT export a phase other than the selected one
- AND IT MUST be available on the notifications list view (both Received and Sent), always exporting both directions
- BUT it must NOT appear on the Settings route (a configuration screen with no list)

#### Scenario: The export fails

- GIVEN the server returns an error
- WHEN the user clicks **Export to Excel**
- THEN an error toast is shown and the button returns to its idle state
- BUT it must NOT download an empty or partial file

### NEX-R-2 — Rows are the requests the user can see

The export SHALL contain one row per active request (`is_active = true`, result active) in the selected phase that the user can see in the Received/Sent views.

#### Scenario: App admin

- GIVEN a user whose max role is app admin (role 1)
- WHEN they export Reporting 2026
- THEN every request the admin's Received view lists for that phase (pending and full history) is a row, with `direction = all`
- AND that includes `contribution` requests of every status (Pending, Accepted, Rejected) and `primary` requests as the view shows them (resolved `primary` rows only once the result left preparation)
- BUT it must NOT add rows the admin's Received view would not show (parity over completeness)

#### Scenario: Non-admin user

- GIVEN a program focal point of SP12
- WHEN they export Reporting 2026
- THEN the rows are exactly the union of what their **Received** view (pending + full history) and **Sent** view show for that phase, each with `direction = received` or `sent` (a request in both is one row, `received`)
- BUT it must NOT include any request their tabs would not show (no request between two other programs)
- AND IT MUST NOT be limited to the first history page of the paginated inbox

#### Scenario: Center-only user

- GIVEN a user with no initiative role rows (Center-only)
- WHEN they export
- THEN a header-only workbook downloads, matching their empty Received/Sent views

#### Scenario: Sender and receiver

- GIVEN a request with owner SP12, shared SP08, requester SP08 and approving SP12, not map-to-ToC
- THEN `receiver_program_code = SP12`, `sender_type = Program`, `sender = SP08` and `sender_program_code = SP08`
- AND the receiver is always the `approving_initiative` and the sender is the `requester_initiative`, whatever `is_map_to_toc` says
- AND for a request whose requester is NULL or equals the receiver (a `primary` request, or a request with requester NULL, owner SP09, shared SP06 and approving SP06), `sender_type = Center`, `sender` is the result's lead Center, and `sender_program_code` and `sender_program_name` are empty
- BUT it must NOT leave `sender` blank when the result has a lead Center

#### Scenario: Empty phase

- GIVEN no visible requests in the selected phase
- WHEN the user exports
- THEN a workbook with the header row only downloads

### NEX-R-3 — Columns

The workbook SHALL have one sheet, `Notifications`, with these headers in this order: `notification_id`, `notification_type`, `notification_status`, `sent_date`, `response_date`, `sender_type`, `sender`, `sender_program_code`, `sender_program_name`, `lead_center`, `sent_by_user`, `result_code`, `result_title`, `funding_source`, `result_type`, `result_status`, `phase`, `phase_year`, `receiver_program_code`, `receiver_program_name`, `bilateral_projects`, `bilateral_project_centers`, `responded_by_user`, `direction`.

#### Scenario: Value rules

- GIVEN any exported row
- THEN `notification_status` is one of `Pending`, `Accepted`, `Rejected`
- AND `funding_source` is `W1/W2` or `W3/Bilaterals`
- AND `sent_date` / `response_date` are Excel date-time cells; `response_date` and `responded_by_user` are empty while Pending
- AND `sender_type` is `Program` or `Center`
- BUT it must NOT include user emails, internal ids other than `notification_id`, or tokens

### NEX-R-4 — Linked bilateral projects and their owning Centers

`bilateral_projects` SHALL list the `short_name` of the active W3/Bilateral projects linked to the result, and `bilateral_project_centers` SHALL list the owning Center acronym of each, in the same order, both joined with `; `.

#### Scenario: Two projects from two Centers

- GIVEN result 31850 linked to projects A (owned by IWMI) and B (owned by AfricaRice)
- THEN `bilateral_projects` = `A; B` and `bilateral_project_centers` = `IWMI; AfricaRice`

#### Scenario: Owner cannot be resolved

- GIVEN a linked project with no `organization_code` and no mappable `source_center_acronym`
- THEN its position in `bilateral_project_centers` is empty (`A; ` → `IWMI; `) so positions stay aligned
- BUT it must NOT fail the export

#### Scenario: No linked project

- GIVEN a W1/W2 result with no linked project
- THEN both cells are empty

### NEX-R-5 — Authorization and phase validation

The export endpoint SHALL require the `auth` JWT and a positive integer phase id.

#### Scenario: Missing or bad phase

- GIVEN a request without `version_id`, or with a non-positive-integer value
- THEN the server responds with HTTP status 400 (not a 200 envelope carrying an error)
- BUT it must NOT fall back to "all phases"

#### Scenario: No token

- GIVEN no `auth` header
- THEN the server responds 401

## 7. Non-Functional Requirements

| Dimension | Target |
|---|---|
| Performance | Reporting 2026 admin export (~1 000 rows today): the endpoint answers in < 10 s p95 with a JSON payload < 6 MB (Lambda synchronous limit) on TEST; no N+1 per row (owners resolved in bulk) |
| Backwards compatibility | `get/received`, `get/sent`, `/api/notification/*` and `/api/bilateral/*` responses byte-identical in shape |
| Security | JWT-gated; visibility = Received/Sent views; no secrets/PII beyond names already shown in the inbox in logs (`.cursorrules`) |
| Accessibility | Button has an accessible name and a busy state announced to screen readers (`docs/ux-ui/design.md` status & live regions) |
| Observability | Log one line per export: user id, phase id, row count, duration — no tokens |

## 8. Defect Classes and Gates

| Defect class | Gate |
|---|---|
| Visibility leak / missing rows (wrong scoping) | Server Jest: service tests per role (admin, scoped user, Center-only user) against stubbed repository conditions; parity test that the export's scoping uses the same condition builders as `get/received` / `get/sent` |
| Swapped or blank sender/receiver | Server Jest: mapper tests for shared-as-requester, owner-as-requester, `primary` (requester NULL), requester NULL with distinct owner and shared, and requester equal to receiver fixtures. The diff against the manual query ran at T1 on PROD, 2026-12-07 (`execution.md` → Pivot Record: NEX-T-1) |
| Wrong column order (server contract) | Server Jest: the `columns` array equals the 24 names in order |
| Wrong header/date cells in the file | Client Jest: build the workbook, read it back with `exceljs`, assert the 24 headers in order and date-typed cells |
| Wrong value mapping (status, funding source, dates, empty-when-pending) | Server Jest: row-mapper unit tests over a fixture covering each status, both sources, pending vs responded |
| 400 returned as a 200 envelope | Server Jest: service throws `BadRequestException`; controller test propagates it |
| 401 without token | Global `JwtMiddleware` property — no new test; checked manually at validation |
| Owner Center misaligned / missing | Server Jest: mapper tests with 0, 1, 2 projects and one unresolvable owner |
| Type-contract errors the test runner hides | `npx tsc --noEmit -p tsconfig.json` (server) and `npx ng build` (client) |
| Button wiring (phase passed, loading, error) | Client Jest component/service tests |
| File opens in Excel and matches the manual export | **No automated check** — human check at the validation HITL pause: export Reporting 2026 as admin on TEST and compare headers/row count with a fresh run of the manual query |
| Lambda size/time limits in the deployed env | **No automated check** — measured on TEST at validation; accepted risk until then |

## 9. Requirement ID Index

| ID | Title |
|---|---|
| NEX-R-1 | Export action on the Notifications page |
| NEX-R-2 | Rows are the requests the user can see |
| NEX-R-3 | Columns |
| NEX-R-4 | Linked bilateral projects and owning Centers |
| NEX-R-5 | Authorization and phase validation |

## 10. Dependencies & Assumptions

| Item | Note |
|---|---|
| Upstream | `share-result-request` scoping, `versioning` (phase list), `results_by_projects`, `clarisa_projects`, `clarisa_institutions`/centers |
| Downstream | none (download only) |
| A-1 | "Center who mapped the project to the program" = the project's owning Center as resolved by the bilateral module. `UNVERIFIED — confirm at source before relying on it`; user-stated interpretation, settled by Santiago with Nicoleta before validation (proposal OQ-2; design P-18) |
| A-3 | Column position: `bilateral_project_centers` sits right after `bilateral_projects` (#22) and `direction` is last (#24) — a deliberate change from the proposal's "23, centers last"; confirm with Nicoleta at validation |
| A-2 | One row per request with `; `-joined projects (proposal OQ-1, as recommended) |
| A-4 | Sender and receiver follow the manual export: receiver = approving initiative, sender = requester initiative, Center fallback when the requester is NULL or equals the receiver. Verified on PROD, 924 / 924 common rows (design P-15). Visibility (which requests are rows) is unchanged: inbox parity |
| A-5 | `bilateral_projects` is `clarisa_projects.short_name`, verified on PROD, 45 / 45 rows (design P-16). Projects are listed in project id order. On 4 multi-project rows the manual export lists the same projects in another order; accepted difference |

## 11. Open Questions

None blocking. A-1 is confirmed with the requester before validation; the column is built either way.

## Required cross-references

`docs/prd.md` (`US-D2`, `AC-3`, `AC-5`) · `docs/ux-ui/design.md` (top bar notifications, status & live regions) · `docs/trd/trd.md` (Notification module, W4, client API naming `HTTP_METHOD_descriptiveName`) · `docs/specs/archive/2026-10-01-notifications--inbox-paginated-load/` (scoping) · `docs/specs/notifications/bilateral-contributor-tagging/` (project-owner Center rule).
