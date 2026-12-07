# Proposal — Notifications Excel Export

> **In one line:** an **Export to Excel** button in the Notifications module that downloads the contribution requests the user can see in the selected phase, with the 22 columns of the manual export sent to Nicoleta on 2026-12-03 **plus one missing column: the Center that owns each linked W3/Bilateral project**. Server-built `.xlsx`, same visibility rules as the inbox, no migration, `/api/bilateral/*` untouched.

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `docs/specs/notifications/notifications-excel-export/` |
| Slug | `notifications-excel-export` — derived from free-text argument (meeting transcript + Teams screenshot); placed under `notifications/` per the spec taxonomy |
| Type | Change |
| Deliverable | software |
| Stack (detected) | Angular 21 (`onecgiar-pr-client/package.json`) → `angular-developer`, `tailwind-design-system`, `spartan` · NestJS 11 + TypeORM (`onecgiar-pr-server/package.json`) → `nestjs-expert`, `api-design-principles` |
| Approval Mode | gated |
| Requirement source | (1) Teams, Nicoleta Trifa, 2026-12-03 08:32 UTC (screenshot). (2) Status meeting Nicoleta / Angel Jarrín / Santiago, transcript min 10:00–15:13. (3) Manual export `Notifications_20260103_SS.xlsx` sent in the same Teams chat 2026-12-03 (938 rows × 22 columns). (4) Same chat 12:25 UTC: *"yes, pls, just 2026… previous years should be closed by now… for P/As too, do not show notifications before the 2026 reporting phase"* |
| Ticket | none yet — create a Jira P2 story before `/akili-specify` |
| Commitment | Santiago to Nicoleta, 2026-12-03: *"I'll implement the export button next week"* (week of 2026-12-07). Nicoleta: *"not urgent, but it will be a nice feature"* |
| Visual source | none supplied (questions skipped: brief names both sources — the screenshot and the existing inbox UI) |
| Depends on | none |
| Parallel-safe | yes — new read-only endpoint, no migration, no change to existing payloads |
| Base branch | `qa-development-2026-ss` @ `60909b200` |
| Date | 2026-12-07 |
| Superseded in part | By `design.md` rev 2 / `requirements.md`: **NEX-DD-1** the endpoint returns JSON rows and the **client** builds the `.xlsx` (Option A's "builds the workbook with `exceljs`" below is historical); columns are **24**, not 23 (`direction` added per OQ-4, `bilateral_project_centers` at #22); visibility is parity with the Received/Sent views (OQ-3/OQ-4/OQ-5 taken as recommended) |

## 2. Intent

Let every user export their notifications to Excel so teams can triage them offline (*"export their notification and share with the team to see which have to manage what notification"*), and let the PMU export **all** active notifications, which Nicoleta used to chase 4–5 programs holding 100+ pending requests.

## 3. Problem / Current Behavior

| Today | Evidence |
|---|---|
| The Notifications module (`/results-notifications`) has Requests (received/sent), Updates and Settings tabs, and **no export** | `onecgiar-pr-client/docs/development-context/notifications-module-unification.md` (module map); no `exceljs` import under `pages/results/pages/results-outlet/pages/results-notifications/` — `grep -rln exceljs` over the client app lists no file there |
| The only way to get the list is a manual DB export by the dev team | Teams 2026-12-03: `Notifications_20260103.csv` (11:55) and `Notifications_20260103_SS.xlsx` (14:35) |
| The manual export has no column for the Center that owns each linked bilateral project; Nicoleta added it with a lookup formula | Transcript 13:55–15:13 (*"Center who mapped the Bilateral project. That's the only bit that is missing"*); 22 headers read from the workbook, none of them a project Center |
| `lead_center` does not answer that question: a result can have a project from AfricaRice and no lead center | Transcript 14:24 |
| The received inbox is already scoped by role (app admin `role === 1` sees all; others see their initiatives) and phase (`version_id`) | `share-result-request.service.ts:541,558-566` (`getReceivedResultRequest` → `$_getMaxRoleByUser` → `buildWhereReceivedConditions`), `:1061-1092` (admin bypass) |
| A project's owning Center is already resolvable: `organization_code` → institution → center, with a `source_center_acronym` fallback | `bilateral-projects.service.ts:99-133` (`resolveProjectLeadCenter`), `bilateral.service.ts:6041` (`resolveProjectOwnerCenter`); columns at `clarisa-projects.entity.ts:72-77,149-156` |
| Server already builds Excel with `exceljs` | `onecgiar-pr-server/package.json:62`; `reporting-full-metadata-export.service.ts:5` |

## 4. Proposed Outcome

A **Export to Excel** button on the Notifications page downloads one `.xlsx` row per contribution request (`share_result_request`, active) visible to the user in the **selected phase**.

### Columns (the 22 of the manual export, same order, + 1)

| # | Column | Nicoleta's weight |
|---|---|---|
| 1 | `notification_id` | nice to have (lets colleagues find it in PRMS) |
| 2 | `notification_type` (e.g. contribution) | not needed, keep anyway |
| 3 | `notification_status` — Pending / Accepted / Rejected | **very important** |
| 4–5 | `sent_date`, `response_date` | — |
| 6 | `sender_type` — Program / Center | important (image: *"program or center"*) |
| 7–9 | `sender`, `sender_program_code`, `sender_program_name` | important |
| 10 | `lead_center` | kept; not useful alone |
| 11 | `sent_by_user` | — |
| 12–13 | `result_code`, `result_title` | important |
| 14 | `funding_source` (W1/W2, W3/Bilateral) | **important** — pooled and non-pooled both wanted |
| 15 | `result_type` | — |
| 16 | `result_status` | **important** (filter to Submitted) |
| 17–18 | `phase`, `phase_year` | — |
| 19–20 | `receiver_program_code`, `receiver_program_name` | **important** (*"who needs to act"*) |
| 21 | `bilateral_projects` — W3/Bilateral projects linked as contributors | **important** |
| 22 | `responded_by_user` | — (traceability Angel asked about) |
| **23 (new)** | **`bilateral_project_centers`** — owning Center of each project in col. 21, same order | **the only missing bit** |

### Who sees what

| User | Rows |
|---|---|
| App admin / PMU (`role === 1`) | every active request in the phase (the "all notifications" ask) |
| Any other user | the same set the Requests tabs show them (received + sent) |

## 5. Scope

- Server: one read-only endpoint returning the `.xlsx` (or rows), reusing the inbox scoping and the existing project-owner resolver.
- Client: one button + loading state in the Notifications page header, using the current phase dropdown value.
- Phase filter defaults to the selected phase; Nicoleta's working default is **Reporting 2026 only**.

## 6. Non-Goals

- The **Updates** tab (read/unread updates have no Pending/Accepted/Rejected status) — see OQ-3.
- Accept/reject from the Excel, or re-import.
- Hiding pre-2026 phases from the inbox itself (separate ask in the same chat — *"do not show notifications before the 2026 reporting phase"*; track separately).
- The other meeting topics: W3 lead contact person (already answered — memory `bilateral-lead-contact-empty-not-a-bug`), same-phase result versioning for Scaling for Impact (Jan 2026 budget item), QA reports.
- Any change to `/api/bilateral/*` — the W3/Bilateral form ↔ API ↔ Fetcher rule does not apply; say so in the PR.

## 7. Affected Users, Systems, And Specs

| Area | Files |
|---|---|
| Server | `api/results/share-result-request/` (controller, service, repository); reads `bilateral-projects.service.ts` owner resolver |
| Client | `pages/results/pages/results-outlet/pages/results-notifications/` (component, service), `shared/services/api/results-api.service.ts` (`GET_` method) |
| Related specs | archived `notifications--inbox-paginated-load` (scoping/visibility), `notifications--bell-*`, `notifications/bilateral-contributor-tagging` (project-owner Center rule) |
| Users | PMU (Nicoleta), program focal points, Center users |

## 8. Visual Reference

- Source: None
- Location: —
- Notes: one secondary button in the existing Notifications header next to the phase/entity filters; follows `docs/ux-ui/design.md` button tokens. No mockup needed.

## 9. Requirement Delta Preview

### ADDED Requirements

- The Notifications page offers **Export to Excel** for the selected phase.
- The file contains the 23 columns above, one row per active contribution request.
- `bilateral_project_centers` lists the owning Center of each linked W3/Bilateral project, aligned with `bilateral_projects`.
- Rows respect the same visibility as the Requests tabs; app admins get every request.

### MODIFIED Requirements

- none

### REMOVED Requirements

- none

## 10. Approach Options

| Option | How | Pros | Cons |
|---|---|---|---|
| **A. Server-built `.xlsx` endpoint** | `GET /api/results/request/export?version_id=` builds the workbook with `exceljs`, one SQL with joins, reuses `buildWhereReceivedConditions` | One query; funding source, projects and owner Centers resolved server-side; same pattern as the full-metadata export; admin "all" works | New endpoint + tests |
| B. Client-side from inbox payloads | Build the workbook in the browser from `get/received` + `get/sent` | No new endpoint | Inbox is paginated (history is keyset-paged), payloads lack funding source / projects / owner Center → would bloat hot inbox payloads; admin "all" is thousands of rows |
| C. Admin-only SQL report | Keep running the manual query on request | No dev | Not what was promised; users can't self-serve |

## 11. Recommended Approach

**Option A.** It is the smallest change that returns all 23 columns for both admin and normal users without touching the inbox payloads. Return the file synchronously (938 rows today); fall back to the queued export pattern only if PROD volume demands it.

## 12. Risks, Dependencies, And Open Questions

| ID | Item |
|---|---|
| R-1 | Projects with neither `organization_code` nor a mappable `source_center_acronym` → owner Center blank. Measure coverage in PROD at specify (`UNVERIFIED — confirm at source before relying on it`) |
| R-2 | Visibility must match the inbox exactly (admin bypass at `share-result-request.service.ts:1061-1092`); a mismatch leaks other programs' requests |
| R-3 | Lambda response size/time for an admin "all phases" export — keep phase mandatory |
| OQ-1 | Multi-project results: one row per request with `;`-joined projects/centers (as today), or one row per project? **Recommend joined**, matching the file Nicoleta already filters |
| OQ-2 | Owner Center = project's `organization_code` institution (with acronym fallback), as the bilateral module already uses — confirm that's what Nicoleta means by *"center who mapped the project to the program"* |
| OQ-3 | Include the Updates tab? **Recommend no** (no status column; not in the ask) |
| OQ-4 | Non-admin export: received + sent together with a `direction` column, or only the active tab? **Recommend together + `direction`** |
| OQ-5 | Allow "all phases" for admins, or always one phase? **Recommend one phase** (R-3, and Nicoleta only wants 2026) |

## 13. Success Criteria

- Nicoleta exports Reporting 2026 from PROD and gets the same rows and columns as `Notifications_20260103_SS.xlsx` (for the same date) plus a filled `bilateral_project_centers`, without a lookup formula.
- A program focal point's export contains exactly the requests shown in their Requests tabs.
- No change in `get/received` / `get/sent` response shape or timing.

## 14. Next Step

```text
/akili-specify notifications/notifications-excel-export
```
