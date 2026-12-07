# Module Spec — Notifications Excel Export — Design

> **In one line:** a new read-only endpoint `GET /api/results/request/export?version_id=` resolves the visible request ids with the **same condition builders** the inbox uses (ids only, unpaged), reads the export columns with one SQL query plus one bulk project query, and returns **JSON rows**; the client builds the `.xlsx` with `exceljs` (already used by the MDS export) and saves it. Sender and receiver follow the **manual export's rule** (receiver = approving initiative, sender = requester initiative); visibility still follows the inbox.

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `docs/specs/notifications/notifications-excel-export/` |
| Depth | Standard |
| Type / Deliverable / AI Agent | Change / software / no |
| Base | `qa-development-2026-ss` @ `60909b200` |
| Requirements | `requirements.md` (NEX-R-1..5) |
| Skills | `nestjs-expert`, `api-design-principles` (server) · `angular-developer`, `tailwind-design-system`, `spartan`, `impeccable-bridge` (client) |
| Backend route | lead `nestjs-expert` (project Skill Map); `api-design-principles` for the new endpoint contract |
| Revision | rev 3 — Pivot 2026-12-07 (P-15 refuted on PROD diff; NEX-DD-4 rewritten, P-16 settled) · rev 2 (2026-12-07) — Judgment Day round 1 fixes J-1..J-4, S-1..S-4, I-1..I-11 (`judgment.md`) |
| Date | 2026-12-07 |

## 2. Executive Summary

| Decision | Choice |
|---|---|
| Where the workbook is built | Client (`exceljs`), from JSON rows — DD-1 |
| How visibility is enforced | Reuse `buildWhereReceivedConditions` / `buildWhereSentConditions`, ids only, unpaged, buckets merged into one where-array per builder — DD-2 |
| How columns are read | One raw SQL over the id set + one bulk projects query + preloaded Center index; pure mapper — DD-3 |
| Sender / receiver | Receiver = `approving_initiative`; sender = `requester_initiative` (`sender_type = Program`); when the requester is NULL or equals the receiver, sender = the result's lead Center (`sender_type = Center`) — DD-4 |
| Migration | none |
| `/api/bilateral/*` | unchanged |

## 3. Premise Ledger

Count: 18 premises — 16 verified, 2 `UNVERIFIED` (High: 0, Low: 2).
Blast-radius triggers: `live-path` fires (the design names a user action: clicking **Export to Excel**) → P-10; `shared-state` and `consumer` do not fire — the inbox condition builders and the owner-Center resolver are **called, not changed**, and no existing exported symbol, selector, event, response shape or stored field changes (only new symbols are added).

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | Received visibility is built by `buildWhereReceivedConditions(inits, role, extra)`: role `1` returns unscoped pending conditions (`pendingOwner === pendingShared`, same object) and an unscoped `done`; others are scoped to the user's initiatives | location | `onecgiar-pr-server/src/api/results/share-result-request/share-result-request.service.ts:1029-1143` | `60909b200` | DD-2 needs its own scoping → parity lost; High | — |
| P-2 | Sent visibility is built by `buildWhereSentConditions` with `requested_by = user.id` merged as an extra condition (sent is per-user, not per-program); `obj_result.version_id` merges the same way | location | `share-result-request.service.ts:1511-1530, 1567-1646` | `60909b200` | DD-2 sent half changes; High | — |
| P-3 | `done` is an array of OR where-clauses (non-admin received: 3 entries; admin received: 2 — `contribution`, and `primary` with result status not in `PRIMARY_PREPARATION_STATUS_IDS`); pending + done can be passed together as one where-array to `find` | data-env | `share-result-request.service.ts:1091-1143`; precedent of a merged where-array ids-only read: `getPendingReceivedIndex` `:696-729`; ids-only `find` precedent `markAllSeen` `:804-830` | `60909b200` | DD-2 query shape changes; Low | — |
| P-4 | The project owner Center is resolved by the pure `resolveProjectOwnerCenter(project, index)` over a `buildCenterIndex(centers)` loaded once; it returns a Center **code** (acronym needs the institution join) | existence | `onecgiar-pr-server/src/api/bilateral/utils/project-owner-center.util.ts:24-79` | `60909b200` | DD-3 reimplements owner resolution; Low | — |
| P-5 | `ShareResultRequestModule` cannot import `BilateralModule`: `bilateral.module.ts` imports `ShareResultRequestModule`; foreign entities are read via `TypeOrmModule.forFeature`, which today lists only `ResultsByProjects`, `ClarisaProjectMapping`, `ShareResultRequestSeen` | other | `share-result-request.module.ts:85-89`; `grep -n "ShareResultRequestModule" onecgiar-pr-server/src/api/bilateral/bilateral.module.ts` → import present | `60909b200` | Module wiring in T2 changes; Low | — |
| P-6 | No server endpoint returns a binary file today | existence | `grep -rn "StreamableFile\|Content-Disposition\|binaryMimeTypes\|binaryMediaTypes\|isBase64Encoded" --include=*.ts --include=*.yaml onecgiar-pr-server/src onecgiar-pr-server/serverless.yaml` → 0 hits (both judges re-ran, 0) | `60909b200` | DD-1 could build server-side; Low | — |
| P-7 | The client already ships `exceljs` and `file-saver` and builds workbooks in the browser | existence | `onecgiar-pr-client/package.json:56-57`; `bilateral-results-list.component.ts:20,1535` (`saveAs`); `bilateral-results-list/mds-export/mds-workbook.ts` | `60909b200` | DD-1 adds a dependency; Low | — |
| P-8 | Funding source in the result list query is `IF(r.source = 'Result', 'W1/W2', 'W3/Bilaterals')`; another query uses the singular `W3/Bilateral` (`:1098`) — the export uses the plural, as the manual export and the results filter do | data-env | `result.repository.ts:781, 1098, 1635`; `results.controller.ts:242` | `60909b200` | Mapper value rule changes; Low | — |
| P-9 | The lead Center of a result is `results_center` with `is_active = 1 AND (is_leading_result = 1 OR is_primary = 1)` (the `lead_centers` CTE) | location | `result.repository.ts:4196-4203` (`getPendingReviewCountByProgram`), same CTE at `:3310` | `60909b200` | T1 writes its own expression; Low | — |
| P-10 | **Live path:** `/results-notifications` → `ResultsNotificationsComponent`; the list view (title + header row) renders inside `@if (!isSettingsRoute)` (`results-notifications.component.html:7-30`), Settings is the only child route; phase in `ResultsNotificationsService.phaseFilter` (`results-notifications.service.ts:78`) → new `ResultsApiService.GET_notificationsExport` → new route on `ShareResultRequestController` (`@Controller()` empty, `share-result-request.controller.ts:32`), mounted at `request` under results (`results.routes.ts:128-129`) → `/api/results/request/export` | live-path | files/lines as listed | `60909b200` | Button placement or route changes in T3/T2; Low | — |
| P-11 | The inbox side that must act is `shared_inititiative_id` when `!is_map_to_toc`, else `owner_initiative_id` — the rule the inbox and the decide check use; `approving_inititiative_id` is **not** that side for every writer. **It governs visibility (which tab shows a request), not the export's sender/receiver columns (P-15, NEX-DD-4).** `is_map_to_toc` is 0 on every request of Reporting 2026 (PROD, 2026-12-07), so its ToC branch never fires there | location | `share-result-request.service.ts:2125-2142` (`canDecideContributionRequest`), `:1059-1074` (received pending conditions); writers `:317-340` (`buildShareResultRequest`), `results.service.ts:5091-5100`, `primary-program-request.service.ts:346-358, 830-840`, `bilateral.service.ts:1720-1728` | `60909b200` | Inbox-visibility reading changes (NEX-DD-2, P-13); the export columns do not depend on it, except the advisory fallback in NEX-DD-4; Low | — |
| P-12 | `requester_initiative_id` is NULL on `primary` rows and on bilateral-created rows; on `primary` rows `owner = shared = approving = requested SP`. PROD 2026-12-07 also shows a NULL requester with distinct owner and shared (10828: owner SP09, shared SP06) | data-env | `primary-program-request.service.ts:346-358, 830-840`; `bilateral.service.ts:1720-1728`; `bilateral-center.service.ts:2024`; PROD diff in the Pivot Record (`execution.md`) | `60909b200`; PROD 2026-12-07 | NEX-DD-4 Center fallback changes; High | — |
| P-13 | `getUserInitiatives` returns only role rows with `initiative_id` not null → a Center-only user gets `In([])` and sees no requests in the inbox, so the export is header-only for them (parity) | data-env | `share-result-request.service.ts:1023-1027` | `60909b200` | Persona/scenario in R-2 changes; Low | — |
| P-14 | Auth is the `JwtMiddleware` on `/api/(.*)` (401 is a middleware property); the controller has no `@UseGuards`, only `@UseInterceptors(ResponseInterceptor)`; `returnErrorRes` returns an envelope, so a real HTTP 400 needs a thrown `BadRequestException` before the try/catch | other | `share-result-request.controller.ts:32-33`; `share-result-request.service.ts:605-607` (envelope pattern) | `60909b200` | 400/401 test layer changes; Low | — |
| P-15 | **Replaced by the user's rule, 2026-12-07.** The manual export's sender/receiver = receiver `approving_initiative`, sender `requester_initiative` (`sender_type = Program`, `sender = sender_program_code` = requester `official_code`); Center fallback (`sender_type = Center`, `sender` = lead Center, sender program columns empty) when the requester is NULL or equals the receiver. The original P-15 (rule = inbox deciding side, fallback only for `primary`/bilateral rows) is **REFUTED as written**: `receiver_program_code` differed on 584 / 924 common rows, all `contribution`, `is_map_to_toc = 0`, requester = shared, approving = owner. The new rule agrees on 924 / 924 | data-env | Pivot Record in `execution.md`; draft SQL and compare steps in `t1-parity/` (scratchpad diff, per `notification_id`). The Center cases seen: 14 `primary` rows and 10828 (requester NULL, owner SP09, shared SP06; manual `Center`). The "requester equals the receiver" branch is the user's rule; the Pivot Record lists no row that exercises it | PROD 2026-12-07 (Reporting 2026, `version.id` 8) | Sender/receiver columns change; High | Done at T1 step 1. Mapper tests (NEX-T-1 falsifiers a–c) lock the rule |
| P-16 | The manual export's `bilateral_projects` value (e.g. `W-D-0523`) is `clarisa_projects.short_name` | data-env | PROD diff: 45 / 45 manual rows with projects match `short_name`, except 4 multi-project rows that match in content and differ only in order (the manual order is not project id order). `external_code` fails on 10173 (`N-343005-GAIA Phase II` vs `N-343005`); `external_project_id` fails on 42. `clarisa-projects.entity.ts:20, 131-145` | PROD 2026-12-07 | DD-3 project column changes; High (headline column for the requester) | Done at T1 step 1. The design keeps project id order; the order difference is accepted (`requirements.md` A-5) |
| P-17 | 1 000 rows × 24 columns as JSON stay well under the 6 MB Lambda synchronous response limit (estimate < 1 MB) | data-env | `UNVERIFIED — confirm at source before relying on it` | — | DD-1 needs paging; Low | Measured on TEST at validation — owner validation HITL |
| P-18 | "Center who mapped the project to the program" = the project's owning Center as `resolveProjectOwnerCenter` returns it; `clarisa_project_mappings` has no center column (`onecgiar-pr-server/src/clarisa/clarisa-projects/entity/clarisa-project-mapping.entity.ts:11-63`) | other | `UNVERIFIED — confirm at source before relying on it` (user-stated interpretation) | — | Source of `bilateral_project_centers` changes; Low for code (resolver swap), High for the requester | Santiago with Nicoleta at the validation HITL pause |

Count check: verified P-1..P-16 = 16 (P-15 and P-16 settled on PROD 2026-12-07, see the Pivot Record in `execution.md`); `UNVERIFIED` P-17 (Low), P-18 (Low) = 2.

## 4. Architecture Overview

```text
[Notifications list view] --click--> ResultsApiService.GET_notificationsExport(phaseId)
        |                                   |
        |                          GET /api/results/request/export?version_id=N   (auth header)
        |                                   v
        |                 ShareResultRequestController.exportNotifications
        |                                   v
        |   NotificationsExportService.getExport(user, versionId)   (services/notifications-export.service.ts)
        |     0. version_id required → else throw BadRequestException (HTTP 400), outside the try/catch
        |     1-2. ids: ShareResultRequestService.getExportRequestIds(user, versionId)
        |        role + inits (same calls as getReceivedResultRequest); admin → received builder only;
        |        else received builder ∪ sent builder; per builder ONE find({ select id,
        |        where: [pendingOwner, pendingShared, ...done] }); no filter added downstream
        |     3. rows: ShareResultRequestRepository.getExportRows(ids)  -- one SQL, chunks ≤ 1 000
        |     4. projects: one SQL over results_by_projects + clarisa_projects for the result ids;
        |        ClarisaCenter + institution acronyms loaded once → CenterIndex
        |     5. mapNotificationExportRow(...)  -- pure: order, sender/receiver rule, direction
        |                                   v
        |                 { response: { columns, rows }, message, status }
        v
NotificationsExportWorkbook.build(columns, rows) (exceljs) --> saveAs(PRMS_Notifications_<phase>_<date>.xlsx)
```

## 5. Data Model

No entity or migration change. Reads: `share_result_request`, `request_status`, `result` (+ `version`, `result_type`, `result_status`), `clarisa_initiatives`, `users`, `results_center` + `clarisa_center` + `clarisa_institutions` (lead Center, P-9), `results_by_projects`, `clarisa_projects`.

## 6. API Design

| Field | Value |
|---|---|
| Method + path | `GET /api/results/request/export` (P-10) |
| Query | `version_id` — **required**, positive integer; else the service throws `BadRequestException('Invalid version_id')` outside the try/catch → HTTP 400 (NEX-R-5, P-14) |
| Auth | `auth` JWT via the global `JwtMiddleware` (P-14); no extra role — visibility does the scoping (NEX-R-2) |
| Response 200 | `{ response: { columns, rows }, message, status }`. `columns`: array of the 24 header names in NEX-R-3 order. `rows`: array of objects keyed by those names; dates as ISO-8601 strings; absent values `null` |
| Errors | 400 bad/missing `version_id`; 401 from middleware; 500 via `_handlersError.returnErrorRes` with no internals |
| Telemetry | one `Logger.log`: user id, version id, row count, duration ms — no token, no names |
| Swagger | `@ApiOperation` + required `@ApiQuery('version_id')` |
| Bilateral impact | none — `/api/bilateral/*` untouched; the PR states the form↔API↔Fetcher rule does not apply |

## 7. Backend Module Design

| Unit | Responsibility | NEX-R |
|---|---|---|
| `ShareResultRequestController.exportNotifications` | Read `version_id`, call service, return envelope | R-5 |
| `NotificationsExportService.getExport` (new, `services/notifications-export.service.ts`) | Validate `version_id` (required, `/^[1-9]\d*$/`, throws `BadRequestException('Invalid version_id')` outside the try/catch); call `getExportRequestIds`; `getExportRows` in chunks of ≤ 1 000 ids; `getExportProjects` once; load `ClarisaCenter` + institution acronyms once (`buildCenterIndex` + code → acronym map); map with `mapNotificationExportRow`; log one line (user id, version id, row count, duration ms); return `{ columns, rows }`; errors after validation → `HandlersError.returnErrorRes` envelope | R-2, R-3, R-5 |
| `ShareResultRequestService.getExportRequestIds` (NEX-T-2) | Visibility ids only (NEX-DD-2): role + inits; build conditions with `{ obj_result: { version_id } }`; **admin (role 1): received builder only**, `direction = all`; **others**: received builder → `received`, sent builder → `sent`, a request in both → one row `received`; per builder one ids-only `find` with the where-array `[pendingOwner, pendingShared, ...done]` (de-duplicating `pendingOwner === pendingShared`), no cursor, no `take` (P-3) | R-2, R-5 |
| `ShareResultRequestRepository.getExportRows(ids)` | One parameterized SQL per chunk of ≤ 1 000 ids returning: id, `request_type`, status name, requested/approved dates, `is_map_to_toc`, requester, approving, owner and shared initiative ids (the first two drive the sender/receiver columns, P-15; owner, shared and `is_map_to_toc` feed only the advisory fallback in NEX-DD-4) + `official_code` + name for each, requested-by and approved-by user names, result code/title/type/status, funding source (P-8, plural), phase name/year, lead Center acronym (P-9) | R-3 |
| Projects read | One parameterized SQL over `results_by_projects` (active) joined to `clarisa_projects` for the result ids, ordered by project id, de-duplicated by project id; returns `clarisa_projects.short_name` as the project code (P-16, verified) plus `organization_code`, `source_center_acronym`. Order stays project id; the manual export's order differs on 4 multi-project rows, accepted | R-4 |
| Center index | `ClarisaCenter` + `ClarisaInstitution` added to the module's `forFeature` (P-5); loaded once per export → `buildCenterIndex`; code → institution acronym map | R-4 |
| `mapNotificationExportRow` (pure, new `utils/notification-export.mapper.ts`) | Column-order constant; **receiver** = the `approving_initiative` side (`receiver_program_code`/`receiver_program_name`); **sender** = the `requester_initiative` side, `sender_type = Program`, `sender = sender_program_code` = its `official_code`, `sender_program_name` = its name; if the requester is NULL or equals the receiver (P-12, P-15) → `sender_type = Center`, `sender` = lead Center acronym, sender program code/name empty; **advisory fallback** (`[advisory-grade]`, defensive, not evidence-backed: `approving_initiative` is NULL on no row of Reporting 2026) → receiver = the old P-11 side (shared if `!is_map_to_toc`, else owner); status name → `Pending`/`Accepted`/`Rejected`; `response_date`/`responded_by_user` null while Pending; projects and owner acronyms `; `-joined in the same order, empty slot when unresolved | R-3, R-4 |

Backend route: lead `nestjs-expert`; `api-design-principles` for §6; `tdd` recommended for the mapper and the service scoping.

## 8. Frontend / UX Component Architecture

| Unit | Change | NEX-R |
|---|---|---|
| `ResultsApiService.GET_notificationsExport(versionId)` | `GET …api/results/request/export?version_id=` (naming rule `HTTP_METHOD_descriptiveName`) | R-1 |
| `notifications-export.workbook.ts` (new, next to the component, pattern of `mds-workbook.ts`) | One sheet `Notifications`, header row from `columns`, ISO strings → Excel date cells, bold header, frozen first row, auto-filter | R-3 |
| `ResultsNotificationsComponent` | **Export to Excel** secondary button in the list-view header row (inside `@if (!isSettingsRoute)`, P-10; left of the Received/Sent toggle, replacing the empty `flex-1` spacer slot); `exporting` signal → disabled + spinner + `aria-busy="true"`; disabled with tooltip when no phase is selected; on error → existing toast; filename `PRMS_Notifications_<phase_name>_<YYYY-MM-DD>.xlsx` | R-1 |
| `internationalization/notifications-export.copy.ts` (new) | Button label, tooltip, error toast text, following the `*.copy.ts` pattern used by the component (`results-notifications.component.ts:20`) | R-1 |

Page mode: existing application screen; T3 records the environment class per `impeccable-bridge` → *Environment classification*; existing tokens only, no new direction.

## 9. Shared Contracts

The column-name constant lives on the server (single source); the client renders whatever `columns` returns, so a header change is a one-place server edit.

## 10. Design Decisions

### NEX-DD-1 — JSON rows, workbook built in the client
- **Why:** no binary-response pattern on the Lambda/API Gateway path today (P-6); the client already builds workbooks with `exceljs` (P-7); ~1 000 rows is small JSON (P-17).
- **Rejected:** server `exceljs` + binary response — needs API Gateway binary media types and a response pattern untested in this stack. This supersedes the proposal's "endpoint builds the workbook" wording (recorded in `proposal.md` Document Control).
- **Reversion challenge:** n/a — nothing removed.

### NEX-DD-2 — Visibility by reuse, ids only, unpaged
- **Why:** NEX-R-2 demands parity with the list view; calling the same builders (P-1, P-2) keeps parity when they change. Ids-only, where-array `find` follows `getPendingReceivedIndex`/`markAllSeen` (P-3). No cursor and no `take`, so history is complete. Admin uses only the received builder because the admin sent builder still carries `requested_by = me` (P-2). Center-only users get a header-only file, as their inbox is empty (P-13).
- **Rejected:** a hand-written visibility SQL (drifts from the inbox; leak risk).

### NEX-DD-3 — One SQL + bulk projects + pure mapper
- **Why:** NFR "no N+1"; the Center index is ~15 rows loaded once (P-4); mapper purity makes R-3/R-4 testable without a DB.

### NEX-DD-4 — Receiver = approving initiative; sender = requester initiative, lead Center fallback
- **Rule (the user's decision, 2026-12-07, "Approving/requester (manual)"):** receiver = `approving_initiative_id` side. Sender = `requester_initiative_id` side, `sender_type = Program`. When the requester is NULL or equals the receiver → `sender_type = Center`, `sender` = the result's lead Center (N-2 single pick), sender program code/name empty. If `approving_initiative_id` is NULL (not seen in Reporting 2026) the receiver falls back to the old P-11 side (shared if `!is_map_to_toc`, else owner). `[advisory-grade]`: the fallback is a defensive rule, not evidence-backed.
- **Why:** the PMU's existing file (the manual export) uses approving/requester, and the purpose of this export is to replace that file. The inbox rule (P-11) disagrees with that file on 584 of 924 common rows, those where the shared program is the requester (P-15). Visibility (NEX-T-2, which ids are rows) is unchanged: still inbox parity. Only the sender/receiver columns change.
- **Rejected:** the inbox deciding-side rule (P-11) for the columns: parity with the inbox view, but 584 rows disagree with the file the PMU already uses.
- **History:** rev 1 chose requester/approving; Judgment Day J-1 replaced it with the inbox rule on a source reading. Rev 3 restores requester/approving because the PROD diff shows the manual export uses it (924 / 924) and the user chose it. The judgment N-1 rule (bilateral-created rows with a set owner give `sender_type = Program` from the owner program) is superseded.

### NEX-DD-5 — `version_id` required on export
- **Why:** NEX-R-5 and the size/time NFR; unlike the inbox, omission is a 400, thrown before the try/catch (P-14).

## 11. Security, Performance, Observability

| Concern | Plan |
|---|---|
| Authorization | Same builders as the inbox; admin bypass only via role 1 as today |
| Injection | Ids bound as parameters; no string interpolation |
| Performance | Id queries: 1 (admin) or 2 (others, one per builder); row queries: ⌈ids / 1 000⌉; + 1 projects query + 1 centers query + the existing role and initiatives lookups. Target < 10 s p95 server time on TEST (measured at validation; accepted risk until then) |
| Payload | JSON < 6 MB Lambda limit (P-17, measured at validation) |
| Logs | one line per export, no token/PII (`.cursorrules`) |
| Rollback | revert the PR; no data written |

## 12. Testing Plan

| Level | What |
|---|---|
| Server unit (mapper) | 24-column order; receiver/sender for shared-as-requester (approving = owner), owner-as-requester, `primary` (requester NULL, owner = shared = approving), requester NULL with distinct owner and shared (Center, not Program), requester equal to receiver, approving NULL (advisory fallback); project code from `short_name`, not `external_code`; status/funding/date/pending rules; 0/1/2 projects, duplicate project de-dup, unresolved owner keeps its slot |
| Server unit (service) | admin → received builder only + `direction=all`; scoped user → received ∪ sent, received wins; `version_id` merged into every where entry; one `find` per builder with no `take`/cursor; missing/invalid `version_id` → `BadRequestException`; Center-only user (no initiatives) → empty rows |
| Server unit (controller) | delegates and returns envelope; 400 propagates |
| Type gate | `npx tsc --noEmit -p tsconfig.json` (server), `npx ng build` (client) |
| Client | api method URL; workbook header order and date cells (read back with `exceljs`); button disabled/loading/error/no-phase; button not rendered on Settings |
| Manual (validation HITL) | TEST: admin export Reporting 2026 vs the manual query — same `notification_id` set, sender/receiver per id, headers; opens in Excel; time and payload within NFR; 401 without token (middleware) |

## 13. Budget (tripwire)

| Expected | Value |
|---|---|
| Tasks | 4 |
| LOC | ~520 production + ~560 tests ≈ 1 080 |
| Review rounds | 6 (1–2 per task) |

## 14. Open Gaps

- P-15 and P-16 settled at T1 step 1 on PROD, 2026-12-07 (Pivot Record in `execution.md`); P-17 and P-18 at validation.
- Hiding pre-2026 phases in the inbox — separate ask, not this spec.
- For the 639 Reporting 2026 rows where the shared program is the requester, the inbox `pendingOwner` entry may list the request in the requester's Received tab rather than the approver's (`share-result-request.service.ts:~1126`). UNVERIFIED — confirm at source before relying on it. Out of scope; possibly related to P2-4259. For the user to decide whether it earns its own proposal.
- Multi-project order: the export lists projects in project id order; the manual export differs on 4 rows. Accepted.
- Sender/receiver rows with `approving_initiative_id` NULL use the old P-11 side. Defensive, not evidence-backed (none in Reporting 2026).
