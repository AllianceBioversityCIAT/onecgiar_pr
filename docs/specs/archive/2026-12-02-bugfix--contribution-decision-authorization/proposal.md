# Proposal — Contribution request decision lacks authorization

> **Answer first:** `PATCH /api/results/request/update` (V1 and V2) lets **any authenticated user** accept or decline **any contribution** `share_result_request`, and re-decide one that is already decided. The fix mirrors what the *primary* branch already does: load the row, check the caller is an admin or has an active role on the deciding initiative, and refuse anything that is not pending.

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/contribution-decision-authorization` |
| Slug | `contribution-decision-authorization` — derived from free-text argument (ITSM-1529 item E) |
| Type | **Bug** (security / authorization) |
| Deliverable | software |
| Stack (detected) | NestJS 11 + TypeORM (`onecgiar-pr-server/package.json`) → `nestjs-expert`, `api-design-principles`, `error-handling-patterns` (from the AGENTS.md Skill Map; `stack-detection.md` not evaluated) |
| Source | ITSM-1529 analysis (2026-12-01). The IFPRI reporter flagged being able to accept/decline SP/A inclusion requests; code review then found the missing check. No Jira AC, no Figma |
| Approval Mode | gated |
| Depends on | none |
| Parallel-safe | yes — no migration, no payload contract change, touches only `share-result-request` server code |
| Related | ITSM-1529 items C (stale tagged notifications) and D (Received/Sent copy) — separate proposals |

## 2. Intent

Only the people a contribution request is addressed to (or a platform admin) can decide it, and a decision is final.

## 3. Problem / Current Behavior

| # | Today | Evidence |
|---|---|---|
| P-1 | The controller passes the JWT user straight to the service. It has no guard or role check beyond `@UserToken`. | `share-result-request.controller.ts` `updateRequest` / `updateRequestV2` (`@Patch('update')`, V1 and `@Version('2')`) |
| P-2 | For a **contribution** row, V1 checks only that the result is active and that a `share_result_request_id` was sent. It then writes `approved_by`, `aprovaed_date` and `request_status_id` from the DTO. | `share-result-request.service.ts:1673-1706`, `updateShareResultRequest` at `:2007-2020` |
| P-3 | There is **no membership check**: the caller does not need any role on `shared_inititiative_id` / `owner_initiative_id`. | Same lines; no call to `RoleByUserRepository` on this path |
| P-4 | There is **no status check**: an already accepted (2) or declined (3) request can be flipped again, and `request_status_id` comes from the DTO unvalidated (any number, including 1 = pending or 4 = draft). | `:2012-2019` writes it blindly |
| P-5 | Accepting has side effects. It creates or activates a `results_by_inititiative` role-2 (contributor) row, maps ToC and budget, and emits a "Result Contribution Accepted/Declined" notification to the lead centre. | `handleRequestApproval` `:2022-2043` → `approveRequest` `:2045+`; `emitContributionDecisionNotification` `:1883` |
| P-6 | V2 has the identical gap. | `updateResultRequestByUserV2` `:2249-2325` → `updateShareResultRequestV2` `:2331` delegates to the same writer |
| P-7 | The **primary** branch already does it right. It loads the row with a pessimistic lock, calls `isAuthorized(user.id, row.shared_inititiative_id)` (admin **or** active role on that initiative, else 403), and refuses non-pending rows with a conflict. | `primary-program-request.service.ts:660-680`, `isAuthorized` `:1254-1265` |
| P-8 | The UI hides the problem. The Received list only shows requests addressed to the user's initiatives (`buildWhereReceivedConditions` `:1029-1075`), so the hole is reachable by calling the API directly with a known id (ids are sequential). | `:1029-1075` |

## 4. Proposed Outcome

| Caller | Request state | Result |
|---|---|---|
| Platform admin | pending | Decision applied (unchanged) |
| Active role on the **deciding initiative** | pending | Decision applied (unchanged) |
| Anyone else | any | **403**, nothing written, no notification |
| Anyone | not pending (2/3/4) or `is_active = 0` | **409**, nothing written |
| Anyone | `request_status_id` not in {2, 3} | **400** |

**Deciding initiative.** This matches who sees the request in Received (`:1059-1073`):
- `is_map_to_toc = 0` → `shared_inititiative_id`
- `is_map_to_toc = 1` → `owner_initiative_id`

## 5. Scope

- Contribution branch of `updateResultRequestByUser` (V1) and `updateResultRequestByUserV2` (V2).
- Load the row server-side once, then run the auth check and the pending check **before** any write. Ideally this happens in one transaction with a lock, as the primary branch does, so two concurrent accepts cannot both pass.
- Validate that `request_status_id` is 2 or 3.
- Return errors through the existing envelope or handler, with no stack traces and no ids of other users.
- Regression tests (red before, green after) for V1 and V2: non-member gets 403, re-decision gets 409, bad status gets 400, member/admin happy path unchanged, and the notification is not emitted on refusal.
- Client: surface 403/409 with the existing error toast in `notification-item`, `contribution-request-drawer`, `share-request-modal` and the IPSR `notification-item-innovation`. Copy only, via `internationalization/`.

## 6. Non-Goals

- **Creating** requests (`POST request/create/:resultId`, `resultRequest` `:179+`) also has no check that the requester belongs to the owner initiative. Lower risk (it only creates pending rows) → listed under Risks, separate ticket.
- Other writers of `share_result_request` (result rejection, contributors-section save, bilateral centre form, ToC sync — see Blast Radius) are system flows, not user decisions. Not touched.
- No change to who **sees** requests (Received/Sent queries).
- No change to `/api/bilateral/*` payloads, so the W3/Bilateral ↔ Fetcher rule does not apply (say so in the PR).

## 7. Affected Users, Systems, And Specs

| Area | Impact |
|---|---|
| SP/Initiative members | None when deciding their own requests |
| Platform admins | None |
| Any other authenticated user | Loses the ability to decide requests not addressed to them (intended) |
| Server | `api/results/share-result-request/share-result-request.service.ts` (+ `.spec.ts`, `contribution-decision-notification.spec.ts`); reuse `RoleByUserRepository.isUserAdmin` / `hasActiveRoleOnInitiative` |
| Client | Error handling at the 4 callers of `PATCH_updateRequest` (`shared/services/api/results-api.service.ts:976`) |
| Related specs | `archive/2026-10-21-bugfix--primary-request-decision-state` (same guard on primary rows — reuse its pattern), `notifications/bilateral-primary-sp-request` (PSR) |

## 8. Visual Reference

- Source: None
- Notes: backend authorization fix; the only UI change is an error message on refusal through the existing toast.

## 9. Bug Diagnosis

### Observed Symptom
A Center user (ITSM-1529, user 209) reported being able to accept or decline requests to include an SP/A in a result. That specific user is legitimately authorized (Member of SP07/SP09/SP12, query 1 of the ITSM analysis). The investigation, however, showed that the endpoint authorizes **nobody**: membership is never checked server-side.

### Reproduction Steps
1. Log in as user A, who has no role on initiative X.
2. Pick a pending contribution request R addressed to X (`share_result_request.request_type = 'contribution'`, `request_status_id = 1`, `shared_inititiative_id = X`, `is_map_to_toc = 0`).
3. `PATCH /api/results/request/update` (or `/v2/...`) with `auth: <A's JWT>` and body `{ result_request: { share_result_request_id: R, result_id: <R.result_id> }, request_status_id: 2 }`.
4. **Expected:** 403, nothing written. **Actual:** 200. `approved_by = A`, R is accepted, X becomes a contributor on the result (role-2 row), and the lead centre is notified.
5. Repeat with `request_status_id: 3`. **Expected:** 409 (already decided). **Actual:** 200, the decision flips.

### Root Cause (confirmed)
The contribution branch of `updateResultRequestByUser` / `V2` goes from the DTO straight to `updateShareResultRequest` (`:1706`, `:2307`). Neither has an authorization or state guard. The guard (`isAuthorized` + `PENDING` check) was added only to the primary branch (`dispatchPrimaryDecision` `:1743` → `primary-program-request.service.ts:668-680`) when PSR landed. The contribution path predates it and was never brought up to the same standard.

### Blast Radius

| Check | Recorded as | Result |
|---|---|---|
| **Already fixed?** | `git log --all --oneline -i --grep="ITSM-1529"` → only `d437b2089` (client filter fix, unrelated). `git log --all -S"isAuthorized" -- …/share-result-request.service.ts` → no hit; the guard exists only in `primary-program-request.service.ts`. Last 8 commits on the file (`54cbcd85d` … `487200d8a`) touch primary/notifications, not the contribution guard | **Not fixed** on any branch |
| **Live path?** | Client `PATCH_updateRequest` (`results-api.service.ts:976`, V1 or V2 by `isP25`) → `ShareResultRequestController.updateRequest`/`updateRequestV2` → `updateResultRequestByUser`/`V2` → `loadedRequest.request_type !== 'primary'` → `updateShareResultRequest` `:2012` (write) → `handleRequestApproval` → `approveRequest` | **On the live path** for every contribution decision made from the UI |
| **Siblings on the same state** | Other `share_result_request` writers: `results.service.ts:4512` (deactivate on result reject), `:5027/:5087/:5107` (pending contributing initiatives sync from the contributors section), `bilateral-center.service.ts:1983, 2015`, `results-toc-results.service.ts:1674` (`updateFromTocByResultAndInitiative`), `share-result-request.service.ts:369` (`saveShareResultRequests`, status taken from DB not DTO). Gating of these by result-edit permission is **UNVERIFIED — confirm at source** at `/akili-specify` (owner: implementer). `resultRequest` create path: no requester-membership check | Out of scope (system flows); create-path gap logged as a follow-up |
| **Downstream consumers** | Client: `notification-item.component.ts`, `results-notifications.service.ts`, `share-request-modal.component.ts`, IPSR `notification-item-innovation.component.ts`. Server tests: `share-result-request.service.spec.ts`, `share-result-request.controller.spec.ts`, `contribution-decision-notification.spec.ts`. Notification emitter `emitContributionDecisionNotification` | All need the refusal paths covered. Existing happy-path specs may need a role mock |

**Security implication.** Unauthorized writes create contributor links (`results_by_inititiative` role 2) and ToC/budget rows. They also falsify the audit trail (`approved_by`) and send misleading notifications. The integrity impact on reported portfolio data is real; it does not leak data.

### Fix Strategy
Smallest safe correction: in the contribution branch, reuse the primary pattern.
1. Load the row.
2. Resolve the deciding initiative.
3. `isUserAdmin || hasActiveRoleOnInitiative`, else 403.
4. Status 1 and active, else 409.
5. Decision in {2, 3}, else 400.
6. Then the existing write and side effects, inside a transaction with a pessimistic lock on the row.

Route: **`/akili-specify` (Lite) in Bug Mode**, with mandatory regression tests on V1 and V2.

## 10. Approach Options

| Option | What | Pros | Cons |
|---|---|---|---|
| **A. Service-level guard in the contribution branch** (reuse `RoleByUserRepository` + a transactional lock like PSR) | One private `assertCanDecideContribution(row, user)` called by V1 and V2 before writing | Smallest diff; same semantics as primary; covers both versions; testable with existing spec mocks | Two code paths (V1/V2) must both call it — mitigated by sharing one helper |
| B. NestJS guard on the route | `@UseGuards(ContributionDecisionGuard)` that loads the row | Declarative; protects future callers | Guard must parse the body and load the row twice; primary rows would need an exemption; more moving parts |
| C. Unify contribution into `PrimaryProgramRequestService`-style decision service | Move both request types behind one decision service | Cleanest long-term | Large refactor of approval/ToC/budget logic; high regression risk for a security fix |

## 11. Recommended Approach

**Option A.** It closes the hole on the exact live path with the least code, matches the guard the team already accepted for primary requests, and keeps V1 and V2 behaviour identical. B and C are refactors that can follow, not part of the fix.

## 12. Risks, Dependencies, And Open Questions

| # | Item | Mitigation / owner |
|---|---|---|
| R-1 | **Legitimate deciders we have not mapped** (e.g. IPSR requests, `is_map_to_toc = 1` owner-side acceptance from `share-request-modal`) could get 403 | Specify phase: enumerate request shapes per caller; tests per shape; the deciding-initiative rule mirrors the Received query so anyone who *sees* a request can still decide it |
| R-2 | Existing clients that **re-send** a decision (double click, retry) now get 409 instead of a silent 200 | Client treats 409 as "already decided" and refreshes the row rather than showing an error |
| R-3 | Historical rows decided by unauthorized users | Out of scope. Optional read-only audit query in specify (`approved_by` without a role on the deciding initiative at decision time — only approximate, since roles change) |
| OQ-1 | Should a member of the **requesting/owner** initiative ever decide a `is_map_to_toc = 0` request? | Default **no** (mirrors Received). Confirm with PO at specify |
| OQ-2 | Error code for "already decided": 409 (like PSR `conflict`) vs 400 | Default 409, consistent with PSR |
| OQ-3 | Create path (`POST request/create/:resultId`) has no requester check | Separate follow-up ticket, not this spec |

## 13. Success Criteria

- A non-member, non-admin decision on a contribution request returns 403 on V1 and V2, and the database and notifications are unchanged.
- A second decision on a decided request returns 409.
- `request_status_id` outside {2, 3} returns 400.
- Members and admins decide exactly as today (existing specs green).
- New regression tests fail on current `HEAD` and pass after the fix.
- Server coverage gates and `npm run migration:check:ci` still pass (no migration expected).

## 14. Next Step

```text
/akili-specify bugfix/contribution-decision-authorization
```

Run in **Bug Mode** (Lite), with mandatory regression tests on V1 and V2.
