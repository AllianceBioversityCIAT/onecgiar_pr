# Design — Contribution request decision authorization

> **Answer first:** one private guard in `ShareResultRequestService`, called by V1 and V2 on the contribution branch **before** any write. It checks, in order:
> 1. load the stored row (a missing row is 404, before the primary dispatch — §2 step 3);
> 2. validate the decision;
> 3. authorize against the deciding initiative;
> 4. require pending;
> 5. check the row's own result.
>
> The status write then becomes a **conditional update** (`WHERE … AND request_status_id = 1 AND is_active = 1`). Zero affected rows means 409 and no side effects. There is no new module, endpoint, migration, payload change or client change.

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `bugfix/contribution-decision-authorization` |
| Type / Depth | Bug (Bug Mode) / Full |
| Status | approved (2026-12-01) |
| Requirements | `requirements.md` CDA-R-1..R-8, CDA-AC-1..14 |
| Stack route | NestJS 11 + TypeORM 0.3.20 + mysql2 3.x → `nestjs-expert`, `api-design-principles`, `error-handling-patterns` (Skill Map). `software-architect` → `references/backend-routing.md` not read: no new module or integration, so the change is not architecturally significant |
| Budget | 2 tasks · ~260 LOC (≈70 service, ≈190 specs) · 3 review rounds (security path, two specs, one review each plus one rework margin) |

## 1A. Premise Ledger

**Count:** 14 premises · 14 verified · 0 `UNVERIFIED`.
**Blast-radius triggers:**
- `live-path` fires: the design names a user action (accept/decline) and a branch point (V1/V2, contribution/primary).
- `shared-state` fires: the design changes the private writer `updateShareResultRequest`, which is shared by V1 and V2.
- `consumer` fires: the HTTP status codes of an existing endpoint change.

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | Nothing fixes this already, on any branch | existence | `git log --all --oneline -i --grep="ITSM-1529"` → only `d437b2089` (client filters). `git log --all -S"isAuthorized" -- onecgiar-pr-server/src/api/results/share-result-request/share-result-request.service.ts` → 0 hits | `d437b2089` | Spec unnecessary (High) | — |
| P-2 | Live path: client `PATCH_updateRequest` (`results-api.service.ts:976`, base V2 when `isP25`) → controller `updateRequest` `:499-505` / `updateRequestV2` `:552-558` → `updateResultRequestByUser` `:1662` / `V2` `:2249` → result check by DTO `:1673` / `:2260` → row load `:1693` / `:2279` → primary? → `dispatchPrimaryDecision` (else) → `updateShareResultRequest` `:1706` / `updateShareResultRequestV2` `:2292` → `handleRequestApproval` → `emitContributionDecisionNotification` `:1721` / `:2310` | live-path | Files and lines read in this session | `d437b2089` | Guard placed on the wrong path (High) | — |
| P-3 | The controller has no role or guard decorator on either update route | location | `share-result-request.controller.ts:456-559`: only `@UserToken()` | `d437b2089` | A guard already exists, so the design would duplicate it (Low) | — |
| P-4 | `_roleByUserRepository` is already injected in `ShareResultRequestService` | existence | `share-result-request.service.ts:86` | `d437b2089` | A constructor and module change is needed (Low) | — |
| P-5 | `isUserAdmin(userId)` is true only for an active app-level role 1 row (initiative, action area and center all null) | location | `RoleByUser.repository.ts:20-50` | `d437b2089` | The admin bypass is wider or narrower than intended (High) | — |
| P-6 | `hasActiveRoleOnInitiative(userId, initiativeId)` requires `rbu.active > 0` and `clarisa_initiatives.active > 0` (any role) | location | `RoleByUser.repository.ts:277-292` | `d437b2089` | CDA-AC-6 is not met by reuse (High) | — |
| P-7 | Received shows `is_map_to_toc = false` rows to members of `shared_inititiative_id`, and `is_map_to_toc = true` rows to members of `owner_initiative_id`; admins (role 1) see all | other | `share-result-request.service.ts:1059-1073` | `d437b2089` | The deciding-initiative rule (DD-2) blocks legitimate deciders (High) | — |
| P-8 | `ResponseInterceptor` turns a returned `{ status }` into the HTTP status | location | `shared/Interceptors/Return-data.interceptor.ts:30, 46` | `d437b2089` | 403/409/404 would ship as 200 (High) | — |
| P-9 | `Repository.update` returns `UpdateResult.affected`, filled from mysql `affectedRows`. The update always changes `request_status_id` 1 → 2/3, so a match is always a change | data-env | `node_modules/typeorm/query-builder/UpdateQueryBuilder.js:176-177` (`raw.affectedRows` → `result.affected`); typeorm 0.3.20 (`node_modules/typeorm/package.json`); mysql2 `^3.12.0` (`package.json:67`) | `d437b2089` | The race guard reads `undefined` → every decision gets 409 (High) | — |
| P-10 | `updateShareResultRequest` has exactly two callers: V1 `:1706` and the V2 wrapper `:2337` | shared-state | `grep -n "updateShareResultRequest(" share-result-request.service.ts` → `:1706`, `:2007` (definition), `:2337` | `d437b2089` | Another caller would inherit the conditional write (Low) | — |
| P-11 | The UI offers accept/decline only on pending rows. Inbox: `rowMode` is `'decide'` only when `isPending` (`request_status_id === 1 && !isSent`). IPSR: the buttons sit inside `*ngSwitchCase="1"` | consumer | `notification-item.component.ts:503-505, 518-520`; `notification-item-innovation.component.html:3` (case 1 spans buttons at `:47, :62`), cases 2/3/4 at `:69, :86, :103` | `d437b2089` | The new 409 breaks a legitimate re-decide flow (High) | — |
| P-12 | Clients already treat 409 as "already answered" on the inbox and bell paths; any other error shows a generic toast | consumer | `notification-item.component.ts:1856` (409) and `:1865` (generic); `results-notifications.service.ts:422` (bell 409) | `d437b2089` | A client change would be needed (Low) | — |
| P-13 | The server tests that pin the decision endpoint are exactly these 3 files | consumer | `grep -rln "updateResultRequestByUser\|request/update" src test --include=*.ts \| grep -i "spec\|e2e"` (run in `onecgiar-pr-server`) → `contribution-decision-notification.spec.ts`, `share-result-request.controller.spec.ts`, `share-result-request.service.spec.ts` (31 call sites) | `d437b2089` | Unlisted suites break (Low) | — |
| P-14 | The primary branch is dispatched before the contribution write. A guard placed after the primary dispatch cannot change primary behaviour | live-path | V1 `:1697-1704` (`if (loadedRequest?.request_type === PRIMARY) return dispatchPrimaryDecision…`); V2 `:2283-2290` | `d437b2089` | CDA-R-8 is at risk (High) | — |

## 2. Architecture Overview

| Layer | Change |
|---|---|
| Controller (`share-result-request.controller.ts`) | None |
| Service (`share-result-request.service.ts`) | New private guard. `updateShareResultRequest` becomes a conditional write that returns whether it won. V1 and V2 call the guard, then the write, on the contribution branch only |
| Repository / DB | None. Reuses `RoleByUserRepository` and `ShareResultRequestRepository.update` |
| Client | None (P-11, P-12) |

**Contribution branch, after the change** (V1 and V2 are identical; the pre-existing steps are unchanged):
1. `share_result_request_id` missing → `createInvalidShareRequestResponse` (as today).
2. DTO result check (as today; kept so primary behaviour is untouched, P-14).
3. Load the row (as today) → **null → 404**.
4. Primary → `dispatchPrimaryDecision` (as today, unchanged).
5. **Guard** (DD-1):
   - decision not 2 or 3 → 400;
   - not authorized → 403;
   - not pending or inactive → 409;
   - the row's own result inactive → 400.
6. **Conditional write** (DD-3): 0 affected → 409, and skip 7–8.
7. `findShare` → `handleRequestApproval[V2]` (as today).
8. `emitContributionDecisionNotification` (as today) → 200.

## 3. Data Model Changes

None. No entity, no migration. `npm run migration:check` stays clean.

## 4. API Surface

`PATCH /api/results/request/update` and `PATCH /v2/api/results/request/update` keep the same body and the same success envelope. New failure outcomes on the contribution branch only:

| Code | Message (exact) | When |
|---|---|---|
| 400 | `A contribution request can only be accepted or declined` | `request_status_id` ∉ {2, 3} |
| 403 | `You are not authorized to decide this request` | Not admin, and not a member of the deciding initiative |
| 404 | `The request was not found` | No row for the id |
| 409 | `This request was already answered` | Row not pending or inactive, **or** the conditional write affected 0 rows |
| 400 | `The result was not found` | The row's own result is inactive |

The 403, 404 and 409 texts are the same strings the primary mapper already returns (`share-result-request.service.ts:1836-1856`). Bilateral/platform-report impact: none. `/api/bilateral/*` is not touched, so the W3/Bilateral ↔ Fetcher rule does not apply.

## 5. Server Workflow / Business Rules

| Rule | Source | Applied as |
|---|---|---|
| Deciding initiative = `shared_inititiative_id` if `!is_map_to_toc`, else `owner_initiative_id` | CDA-R-2, P-7 | Read from the loaded row only |
| Authorized = `isUserAdmin(user.id)` OR (deciding id not null AND `hasActiveRoleOnInitiative(user.id, decidingId)`) | CDA-R-1/2, P-5, P-6 | Admin check first (cheap, short-circuits) |
| Pending = `request_status_id === 1 && is_active` | CDA-R-3 | Checked on the loaded row, then re-enforced by the conditional write |
| Check order: exists → value → **authorize → pending** → result (amended 2026-12-01 at execute: "exists" is §2 step 3, before the primary dispatch; the guard starts at "value") | CDA-R-1/3/4/5 | Authorization comes before the state check, so a non-member learns nothing about the request's state (always 403) |

## 6. Frontend Plan

No change (requirements §4 Out of scope; P-11, P-12). Legitimate users never reach 403. A stale tab or a double click gets the existing "already answered" toast.

## 7. Security & Authorization

- **Closes the bypass:** server-side enforcement per `docs/prd.md` AC-3, before any write.
- **No information leak:** refusal messages are generic (CDA NFR Privacy). A non-member always gets 403, whatever the request's state.
- **Primary branch:** untouched (P-14).
- **Residual:** the create path (`POST request/create/:resultId`) still has no requester check. This is a follow-up ticket (proposal OQ-3), outside this spec.

## 8. Performance & Capacity

At most two extra indexed `role_by_user` queries per decision: the admin check, then membership only when not admin. The conditional update replaces the existing update, so it adds no extra query. Negligible.

## 9. Observability

The guard logs refusals with `this._logger.warn`, carrying **only** the reason (`forbidden` / `conflict` / `not_found` / `invalid_decision`), `share_result_request_id` and `user.id`. It never logs the DTO, the token or initiative names (`.cursorrules`, AC-9). Successful decisions keep today's logging.

## 10. Testing Plan

| Layer | What | Where |
|---|---|---|
| Regression (red first) | AC-1 non-member → 403 with **no** `update`, **no** `handleRequestApproval` effect and **no** notification, on V1 and V2 | `share-result-request.service.spec.ts` (new `describe`) |
| Unit | AC-2..AC-13 matrix on V1 and V2 (`it.each`) | same |
| Existing | Happy-path specs plus `contribution-decision-notification.spec.ts`: mocks gain `isUserAdmin` / `hasActiveRoleOnInitiative` and `update` → `{ affected: 1 }`. Primary specs unchanged | the 3 files (P-13) |
| Static | `npx tsc --noEmit -p tsconfig.json`, eslint quiet | server |
| Manual (residual risk R-6) | On PRTest, send two simultaneous PATCH calls for one pending request with an authorized token: one 200, one 409 | Validate step |

## 11. Backwards Compatibility & Rollback

- **Compatibility:** additive failure codes only. Legitimate success responses are byte-identical.
- **Rollback:** revert the single commit. No data is migrated, so nothing needs undoing.
- **Historical rows:** rows decided by unauthorized users are not touched (requirements §4 Out of scope).

## 12. Design Decisions

### CDA-DD-1 — One private guard shared by V1 and V2 (proposal option A)
- **Decision:** a single private method on `ShareResultRequestService` that takes the loaded row, the decision and the user, and returns either "proceed" or the ready error response. Both entry points call it right after the primary dispatch (P-14).
- **Why:** smallest diff, and V1/V2 parity by construction (CDA-R-7).
- **Rejected:** a NestJS guard (it would parse the body and load the row a second time, and need a primary exemption); unifying with `PrimaryProgramRequestService` (a large refactor of the approval code inside a security fix).

### CDA-DD-2 — Deciding initiative mirrors the Received query
- **Decision:** `shared_inititiative_id` when `!is_map_to_toc`, `owner_initiative_id` otherwise; a NULL id means admin only.
- **Why:** whoever can *see* a pending request can decide it, and no one else (P-7).
- **Rejected:** using `approving_inititiative_id`. It is filled by `buildShareResultRequest` (`:332-334`) with the opposite convention from what Received shows, so trusting it would block every legitimate decider.

### CDA-DD-3 — Conditional write instead of a transaction with a lock
- **Decision:** `updateShareResultRequest` updates with criteria `{ share_result_request_id, request_status_id: 1, is_active: true }` and reports `affected === 1`. When it loses, the caller returns 409 and skips the approval side effects and the notification.
- **Why:** one atomic SQL statement settles the race (CDA-R-6) without wrapping the non-transactional approval code (`approveRequest`, ToC, budget) in a transaction. P-9 guarantees `affected` is filled.
- **Rejected:** the primary-style `manager.transaction` with `pessimistic_write`. It is stronger (side effects in the same transaction) but would touch every repository the approval path uses. Deferred.

### CDA-DD-4 — Keep the DTO result check, add a row-based check
- **Decision:** the existing DTO-based check stays as it is, because primary depends on it and CDA-R-8 forbids changing primary. The guard adds a check on the row's own `result_id`.
- **Why:** it satisfies CDA-R-5 without touching primary.

### CDA-DD-5 — No client change
- **Decision:** none.
- **Why:** P-11 and P-12. This deviates from the proposal and is recorded in requirements §4.

### Reversion challenge (Step 2.3)
The design removes one shipped behaviour: re-deciding a decided contribution request (409 now).
- **Question:** "what does removing this break?"
- **Answer:** no UI path re-decides. Inbox actions exist only in `'decide'` mode, which requires pending; IPSR buttons exist only under `request_status_id` case 1 (P-11).
- **Server-side writers:** results.service, the bilateral centre form and the ToC sync change `share_result_request` status through their own `repository.update` calls, not through this endpoint (P-10, proposal Blast Radius siblings), so none of them is affected.
- **Outcome:** no breakage found.

## 13. Open Gaps & Follow-ups

| Item | Owner |
|---|---|
| Create path has no requester-membership check | New ticket after this spec |
| Transactional decision (DD-3 rejected alternative) | Only if partial-write issues appear |
| CDA-OQ-1/OQ-2 defaults (no owner-side decision when `is_map_to_toc = 0`; 409) | Confirmed by the user unless changed at this gate |
