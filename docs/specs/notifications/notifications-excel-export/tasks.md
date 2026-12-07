# Module Spec — Notifications Excel Export — Tasks

> **In one line:** 4 tasks. 3 server tasks (T1 rows + mapper, T2 visibility ids, T3 endpoint) and 1 client task (T4 button + workbook). T1's sender and project-code premises were settled against the manual export on PROD (2026-12-07, Pivot): sender/receiver = requester/approving, project code = `short_name`. About 1 200 LOC with tests, in one PR.

## 1. Scope of this task list

| Field | Value |
|---|---|
| Module / feature | `notifications` / `notifications-excel-export` |
| Linked spec | `requirements.md`, `design.md` (rev 3, Pivot 2026-12-07), `judgment.md` (APPROVED; N-1..N-4 folded into T1/T2 below; N-1 superseded by the Pivot rule) |
| Owner | Santiago Sánchez |
| Status | executed — 4/4 tasks PASS 2026-12-07 (awaiting `/akili-validate`) |
| Ticket | [P2-4275](https://cgiarmel.atlassian.net/browse/P2-4275) (User Story, created 2026-12-07) |
| Commit format | `<emoji> <type>(<scope>) [P2-4275]: <description> [SPEC:notifications/notifications-excel-export]` |

## 2. Pre-flight checklist

- [x] `requirements.md` approved (Phase 1, 2026-12-07)
- [x] `design.md` approved (Phase 2 + Judgment Day APPROVED)
- [x] Jira ticket created (P2-4275)
- [x] T1 step 1: the original `Notifications_20260103` SQL, or TEST DB access, is available for the parity diff — ran on PROD read-only 2026-12-07, see Pivot Record in `execution.md`
- [x] No migration (design §5)
- [x] No conflicting in-flight spec on `share-result-request`. Checked `docs/specs/notifications/`: `bilateral-contributor-tagging` and `bilateral-review-decision` touch notification emission, not the inbox scoping

## 2A. Design deltas taken here (carried from judgment info items)

| Item | Applied in | Rule |
|---|---|---|
| N-1 | T1 mapper | **Superseded by the Pivot rule (2026-12-07, NEX-DD-4 rev 3).** Was: bilateral-created rows with a set `owner` give `sender_type = Program` (the owner program). Now: the Center fallback applies when `requester_initiative_id` is NULL or equals the receiver (the approving initiative), whatever the owner is. Evidence: 10828 (requester NULL, owner SP09, shared SP06) is `Center` in the manual export. `requirements.md` glossary and the NEX-R-2 "Sender and receiver" scenario were corrected in the Pivot amendment |
| N-2 | T1 SQL | The lead Center is **one row per result**: deterministic single pick (`is_leading_result = 1` first, then lowest `results_center` id) |
| N-3 | T1 step 1 | Done 2026-12-07. The diff covered the **whole** sender/receiver rule (P-15 widened), not only the fallback; it ran on PROD, not TEST. Evidence in `execution.md` → Pivot Record: NEX-T-1 |
| N-4 | T1 | Done in the Pivot amendment 2026-12-07: `requirements.md` §4 cite `:1029-1110` → `:1029-1143` |
| Service split | T2/T3 | 8 specs build `ShareResultRequestService` with its full dependency list (consumer sweep below). So the service gets one public, dependency-free method (`getExportRequestIds`), and the export orchestration lives in a new `NotificationsExportService`. Design §4/§7 are updated in T3 |

## 3. Task list

### NEX-T-1 — Export rows SQL, projects read, and pure row mapper
- **Status:** [x] PASS 2026-12-07, attempt 1 after the Pivot (Reviewer PASS; see `execution.md`)

- **Type:** server
- **Description:** Step 1 is done: P-15 (whole sender/receiver rule) and P-16 (project code column) were settled by diffing a draft export SQL against the manual `Notifications_20260103` query on PROD, 2026-12-07 (`execution.md` → Pivot Record: NEX-T-1). P-15 was refuted; the user set the rule (NEX-DD-4 rev 3). Remaining work: add `ShareResultRequestRepository.getExportRows(ids)` (one parameterized SQL per chunk of ≤ 1 000 ids, single lead Center per result per N-2, plural funding source per P-8, returning requester, approving, owner and shared initiative ids + `official_code` + name) and `getExportProjects(resultIds)` (active `results_by_projects` ⨝ `clarisa_projects`, de-duplicated by project id, ordered by project id, returning `clarisa_projects.short_name` as the project code (P-16) plus `organization_code` and `source_center_acronym`). Add the pure `utils/notification-export.mapper.ts`: the 24-column constant (NEX-R-3 order), receiver/sender rule per NEX-DD-4 (receiver = approving; sender = requester, `Program`; Center fallback when the requester is NULL or equals the receiver; `[advisory-grade]` approving-NULL fallback to the old P-11 side), status/date/pending rules, `; `-joined projects with aligned owner acronyms (empty slot when unresolved, via `resolveProjectOwnerCenter` + an injected code→acronym map). The `requirements.md` corrections (rule, N-4 cite) were applied in the Pivot amendment of 2026-12-07.
- **Implements:** NEX-R-3 (all clauses), NEX-R-4 (all three scenarios; project code = `short_name`), NEX-R-2 "Sender and receiver" scenario (rev 3 clauses: receiver = approving, sender = requester as `Program`, Center fallback when the requester is NULL or equals the receiver, incl. `BUT … NOT leave sender blank`)
- **Files (expected):** `onecgiar-pr-server/src/api/results/share-result-request/utils/notification-export.mapper.ts` (+ `.spec.ts`), `share-result-request.repository.ts` (+ spec additions)
- **Depends on:** —
- **Blocks:** NEX-T-3
- **Estimate:** M
- **Skills:** `nestjs-expert`, `tdd`
- **Scope — Backend route:** lead `nestjs-expert`; test-first (`tdd`) for the mapper
- **Review:** full. Reason: correctness of the headline columns and the sender/receiver rule refuted twice already (J-1, then the Pivot)
- **Verification:**
  - **Command:** `cd onecgiar-pr-server && npx jest src/api/results/share-result-request --silent --reporters=summary --forceExit` and `npx tsc --noEmit -p tsconfig.json`
  - **Falsifier:** (a) Mapper fixture, a row with owner SP12, shared SP08, requester SP08, approving SP12, non-ToC (real case 11484). Apply the old P-11 rule (receiver = shared) and the `receiver_program_code = SP12`, `sender_program_code = SP08` assertions go red. (b) Fixture, a `primary` row (requester NULL, approving SP03, lead Center IITA). Remove the fallback and the `sender_type = Center`, `sender = IITA` assertion goes red. (c) Fixture, a row with requester NULL, owner SP09, shared SP06, approving SP06 (real case 10828). Apply the superseded N-1 rule (owner program as sender) and the `sender_type = Center` assertion goes red. (d) Projects `[A (IWMI), B (unresolvable), C (AfricaRice)]`. Drop the empty slot and `bilateral_project_centers = 'IWMI; ; AfricaRice'` goes red. (e) Swap two names in the column constant and the 24-name order assertion goes red. (f) Repository: two lead `results_center` rows for one result. Remove the single pick and the "one row per request id" assertion goes red. (g) Assign a `string` to a `Date | null` field of the row type: `tsc` red while Jest stays green. (h) Projects fixture where `short_name ≠ external_code` (real case 10173: `N-343005-GAIA Phase II` vs `N-343005`). Read `external_code` as the project code (in the SQL select list or the mapper's code field) and the `bilateral_projects = 'N-343005-GAIA Phase II'` assertion goes red.
  - **Red run:** predicted, greenfield artifact (observed in NEX-T-1). The mapper and repository methods do not exist at specify time. Quote each red verbatim in `execution.md` before the task closes.
  - **Disqualifier:** the diff clause is satisfied: the diff ran on PROD for Reporting 2026 with all ids of the phase on both sides (2026-12-07, Pivot Record), and the user set the rule. The spirit stays: do not patch the mapper to fit. If a fixture drawn from a real PROD case (11484, 10828, 10173, a `primary` row) disagrees with NEX-DD-4 or with `short_name`, stop, Pivot and ask the user. A diff run against a phase other than Reporting 2026, or against fewer than all ids of that phase, is not evidence: report it as inconclusive.
  - **Consumers:** `ShareResultRequestRepository` is pinned by 11 spec files (`grep -rln "ShareResultRequestRepository\b" --include=*.spec.ts onecgiar-pr-server/src` → 11). Only methods are added, so no constructor or signature changes and no consumer update. The mapper is new and has no consumers.
- **Definition of done:**
  - [x] P-15 and P-16 outcomes recorded in `execution.md` with the diff command/query as run, the row count compared, and mismatches listed (Pivot Record: NEX-T-1, 2026-12-07)
  - [x] Falsifiers (a)–(h) executed against the post-change code, each red quoted
  - [x] `requirements.md` corrections applied in the Pivot amendment 2026-12-07 (NEX-R-2 rule, glossary, N-4 cite `:1029-1143`); forward/backward sweep clean
  - [x] Lint clean (`npx eslint "{src,apps,libs,test}/**/*.ts" --quiet`), no token/PII logged

### NEX-T-2 — Visible request ids for the export (inbox parity)

- **Status:** [x] PASS 2026-12-07, attempt 1 (two lens Reviewers PASS; see `execution.md`)

- **Type:** server
- **Description:** Add public `ShareResultRequestService.getExportRequestIds(user, versionId)`. It uses only existing dependencies, with no constructor change. Steps: role + inits as `getReceivedResultRequest` does; conditions from the existing `buildWhereReceivedConditions` / `buildWhereSentConditions` with `{ obj_result: { version_id } }` (sent also with `requested_by = user.id`, as today). Admin (role 1): received builder only, every id tagged `all`. Others: received ids tagged `received`, sent ids tagged `sent`, and received wins on overlap. One ids-only `find` per builder with the where-array `[pendingOwner, pendingShared, ...done]`, de-duplicating `pendingOwner === pendingShared`, with no `take` and no cursor. Returns `Map<id, direction>`.
- **Implements:** NEX-R-2 (admin scenario incl. `BUT … NOT add rows`; non-admin scenario incl. `BUT … NOT include` and `AND IT MUST NOT be limited to the first history page`; Center-only scenario; empty-phase scenario at id level)
- **Files (expected):** `share-result-request.service.ts`, `share-result-request.service.spec.ts`
- **Depends on:** —
- **Blocks:** NEX-T-3
- **Estimate:** S
- **Skills:** `nestjs-expert`, `tdd`
- **Scope — Backend route:** lead `nestjs-expert`; test-first (`tdd`)
- **Review:** full. Reason: authorization surface. A wrong builder leaks other programs' requests (R-2).
- **Verification:**
  - **Command:** `cd onecgiar-pr-server && npx jest src/api/results/share-result-request/share-result-request.service.spec.ts --silent --reporters=summary --forceExit` + `npx tsc --noEmit -p tsconfig.json`
  - **Falsifier:** (a) Scoped user with inits [SP12]. Spy on `find`: the where-array must contain the exact objects returned by spied `buildWhereReceivedConditions`/`buildWhereSentConditions`. Replace with a hand-built `{ is_active: true }` and the identity assertion goes red. (b) Add `take: 20` and the "no `take`/cursor" assertion goes red. (c) Admin: also call the sent builder and the "sent builder not called for role 1" assertion goes red. (d) Id 7 in both received and sent. Let sent overwrite and `direction(7) = received` goes red. (e) Remove `version_id` from one where entry and the "every where entry carries `obj_result.version_id`" assertion goes red. (f) Center-only user (inits = []) gives an empty map with no throw.
  - **Red run:** predicted, greenfield artifact (observed in NEX-T-2). The method does not exist. Quote the reds in `execution.md`.
  - **Disqualifier:** if making the builders reachable requires changing their signature or behavior, stop. That fires the `shared-state` trigger the design declared not fired. Pivot.
  - **Consumers:** `ShareResultRequestService` is pinned by 9 spec files: `share-result-request.service.spec.ts`, `share-result-request.controller.spec.ts`, `contribution-decision-notification.spec.ts`, `notification.service.spec.ts`, `result.spec.ts`, `results-toc-results.service.spec.ts`, `results-package-toc-result.service.spec.ts`, `apply-framework-result-associations.service.spec.ts`, `results-framework-reporting.service.spec.ts` (`grep -rln "ShareResultRequestService\b" --include=*.spec.ts onecgiar-pr-server/src`). The constructor is unchanged, so they stay untouched; the full share-request folder suite runs green.
- **Definition of done:**
  - [x] Falsifiers (a)–(f) executed, reds quoted
  - [x] The existing `share-result-request.service.spec.ts` suite is still green and unchanged except for additions
  - [x] Lint clean

### NEX-T-3 — `GET /api/results/request/export` endpoint and `NotificationsExportService`

- **Status:** [x] PASS 2026-12-07, attempt 1 (Reviewer PASS + boot smoke 401/400/200; see `execution.md`)

- **Type:** server
- **Description:** New `NotificationsExportService` in the share-request module. It validates `version_id` (required, `/^[1-9]\d*$/`) and throws `BadRequestException('Invalid version_id')` before any try/catch. Then it calls `getExportRequestIds`, `getExportRows` in chunks, `getExportProjects`, loads `ClarisaCenter` + institution acronyms once (`buildCenterIndex`), maps with `mapNotificationExportRow`, logs one line (user id, version id, row count, duration ms), and returns `{ columns, rows }`. The controller route is `@Get('export')` with `@ApiOperation` and a required `@ApiQuery('version_id')`, returning the standard envelope. Add `ClarisaCenter` and `ClarisaInstitution` to the module's `forFeature` and register the service. Update `design.md` §4/§7 for the service split (correction closure: sweep `getNotificationsExport` across the spec folder).
- **Implements:** NEX-R-5 (both scenarios: HTTP 400 incl. `BUT … NOT fall back to "all phases"`; 401 is the middleware property, manual at validation), NEX-R-2 empty-phase scenario end to end (`rows: []`), NEX-R-3 `columns` contract, NFR observability and no-N+1
- **Files (expected):** `share-result-request/services/notifications-export.service.ts` (+ `.spec.ts`), `share-result-request.controller.ts` (+ spec additions), `share-result-request.module.ts`, `design.md` (§4, §7)
- **Depends on:** NEX-T-1, NEX-T-2
- **Blocks:** — (NEX-T-4 consumes the contract)
- **Estimate:** S
- **Skills:** `nestjs-expert`, `api-design-principles`
- **Scope — Backend route:** lead `nestjs-expert`; `api-design-principles` for the contract
- **Review:** full. Reason: new API surface and module wiring.
- **Verification:**
  - **Command:** `cd onecgiar-pr-server && npx jest src/api/results/share-result-request --silent --reporters=summary --forceExit` + `npx tsc --noEmit -p tsconfig.json` + `npm run start:dev` smoke with a TEST token (`curl -s -o /dev/null -w "%{http_code}" -H "auth: <redacted>" ".../api/results/request/export"` → 400; `?version_id=<Reporting 2026 id>` → 200). Never paste the token in logs or `execution.md`.
  - **Falsifier:** (a) Missing `version_id`. Catch the exception inside the try/catch (envelope 200) and the "rejects with `BadRequestException`" assertion goes red. (b) `version_id=0` and `abc` both reject. (c) Spy repositories: `getExportProjects` called once and the center repo `find` called once for 1 500 ids; a per-row call goes red. `getExportRows` called twice for 1 500 ids (chunking); one call goes red. (d) `columns` deep-equals the mapper constant. (e) Logger receives no `auth`/token string: assert on the logged message. (f) Remove the `ClarisaInstitution` entry from `forFeature` and the start:dev smoke fails with DI/metadata error (manual).
  - **Red run:** predicted, greenfield artifact (observed in NEX-T-3). Quote it in `execution.md`.
  - **Disqualifier:** if `ClarisaCenter`/`ClarisaInstitution` in `forFeature` re-introduces the bilateral module cycle (P-5) or breaks app bootstrap, stop and Pivot. A smoke run against PROD is forbidden; TEST/local only.
  - **Consumers:** `share-result-request.controller.spec.ts` builds `ShareResultRequestController`. The new constructor dependency must be provided there (mock `NotificationsExportService`). Grep: `grep -rln "ShareResultRequestController\b" --include=*.spec.ts onecgiar-pr-server/src`; every hit is updated and green. `ShareResultRequestModule` imports: `bilateral.module.ts:36,153`, `notification` module (forwardRef). Bootstrap is verified by the start:dev smoke.
- **Definition of done:**
  - [x] Falsifiers (a)–(f) executed, reds quoted
  - [x] Swagger shows the endpoint with a required `version_id`
  - [x] `design.md` §4/§7 updated to the service split; sweep for `getNotificationsExport` clean
  - [ ] PR description states that `/api/bilateral/*` and the Fetcher are unaffected (AGENTS.md §6 W3 rule) — owed at PR time
  - [x] Lint clean; no secret in logs

### NEX-T-4 — Export to Excel button, API method, workbook builder

- **Status:** [x] PASS 2026-12-07, attempt 1 (Reviewer PASS; see `execution.md`)

- **Type:** client
- **Description:** Add `ResultsApiService.GET_notificationsExport(versionId)`. Add `internationalization/notifications-export.copy.ts` (label, no-phase tooltip, error toast). Add `notifications-export.workbook.ts` (exceljs: sheet `Notifications`, headers from `columns`, ISO → date cells, bold + frozen header, auto-filter, returns a Blob). In `ResultsNotificationsComponent`, add a secondary **Export to Excel** button in the list-view header row inside `@if (!isSettingsRoute)`, replacing the `flex-1` spacer slot. It has an `exporting` signal (disabled + spinner + `aria-busy`), is disabled with tooltip when `phaseFilter` is empty, shows the toast on error with no file, and saves `PRMS_Notifications_<phase_name>_<YYYY-MM-DD>.xlsx` with `saveAs`. Record the page mode/environment class per `impeccable-bridge`.
- **Implements:** NEX-R-1 (both scenarios: selected phase only, loading/disabled, list view on both Received and Sent, `BUT … NOT appear on Settings`, error toast incl. `BUT … NOT download an empty or partial file`), NEX-R-3 file-level header/date cells, NFR accessibility
- **Files (expected):** `onecgiar-pr-client/src/app/shared/services/api/results-api.service.ts`, `src/app/internationalization/notifications-export.copy.ts`, `pages/results/pages/results-outlet/pages/results-notifications/notifications-export.workbook.ts` (+ `.spec.ts`), `results-notifications.component.{ts,html}` (+ spec additions)
- **Depends on:** — (contract from design §6; merge after NEX-T-3)
- **Blocks:** —
- **Estimate:** M
- **Skills:** `angular-developer`, `tailwind-design-system`, `spartan`, `impeccable-bridge`
- **Scope — Design route:** `impeccable-bridge` phase: polish on an existing screen. Page mode: application list view. No new direction; existing tokens. `platform: web`
- **Review:** checklist. Reason: a scoped UI addition with no shared symbol behavior change.
- **Verification:**
  - **Command:** `cd onecgiar-pr-client && npx jest src/app/pages/results/pages/results-outlet/pages/results-notifications --silent --reporters=summary --no-coverage` + `npx ng build` + `npx ng lint --quiet`
  - **Falsifier:** (a) Workbook read back with `exceljs`: swap two headers and the 24-name order assertion goes red; write dates as strings and the `cell.type === Date` assertion goes red. (b) Component: `phaseFilter = 31` → API called with `31`; hard-code the first phase and the assertion goes red. (c) API error → `saveAs` not called and toast shown; call `saveAs` in `finalize` and the assertion goes red. (d) `isSettingsRoute = true` → no button in the DOM; move the button outside the `@if` and the assertion goes red. (e) `exporting` true → button `disabled` and `aria-busy="true"`. (f) Pass a numeric phase to a `string`-typed copy function: `ng build` red, Jest green.
  - **Red run:** predicted, greenfield artifact (observed in NEX-T-4). Quote it in `execution.md`.
  - **Disqualifier:** jsdom cannot evaluate visual placement or contrast. A green Jest run does not prove the button sits correctly in the header. The visual check is done at the validation HITL pause (or a T6 review), never inferred from Jest.
  - **Consumers:** `results-notifications.component.spec.ts`, `results-notifications.service.spec.ts`, `notification-item.component.spec.ts` (`grep -rln "ResultsNotificationsComponent\|results-notifications.component" --include=*.spec.ts --include=*.cy.ts onecgiar-pr-client/src onecgiar-pr-client/cypress`). The component spec gets the new `ResultsApiService` method mocked; all three stay green. `ResultsApiService` only gets an added method.
- **Definition of done:**
  - [x] Falsifiers (a)–(f) executed, reds quoted
  - [x] Strings in the `.copy.ts` file; uses the custom `auth` header via the existing interceptor (no `Authorization: Bearer`)
  - [x] Coverage of touched files ≥ client thresholds
  - [x] Lint clean

## 4. Dependency graph
