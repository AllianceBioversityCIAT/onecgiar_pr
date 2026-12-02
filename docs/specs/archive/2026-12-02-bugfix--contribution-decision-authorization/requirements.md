# Requirements — Contribution request decision authorization

> **Answer first:** only a platform admin, or a member of the initiative a contribution request is addressed to, can accept or decline it. A request can be decided once. Every refusal writes nothing and notifies no one. Authorized decisions behave exactly as today.

## 1. Document Control

| Field | Value |
|---|---|
| Module / sub-feature | `results` → share-result-request (contribution decision) |
| Spec path | `bugfix/contribution-decision-authorization` |
| Type | **Bug** — Bug Mode |
| Deliverable | software |
| AI Agent | no |
| Depth | **Full** — auth/security work (the depth table names auth as Full). The proposal said Lite; raised at specify, kept concise |
| Approval Mode | gated |
| Status | approved (2026-12-01) |
| Ticket | ITSM-1529 (item E) |
| Proposal | `proposal.md` (approved by the user 2026-12-01) |
| Owner | PRMS dev team |

## 2. Executive Summary

`PATCH /api/results/request/update` (V1 and V2) runs the **contribution** decision with no authorization and no state check.
- Any authenticated user can accept or decline any contribution request. Ids are sequential, so they are easy to guess.
- A user can flip a request that was already decided.
- The result check uses the `result_id` the client sends, not the request's own result.

This spec closes those gaps with the guard the **primary** branch already enforces (`primary-program-request.service.ts:668-680`). Who sees which request, the payload shapes and the side effects of an authorized decision do not change.

## 3. Glossary

| Term | Meaning |
|---|---|
| Contribution request | A `share_result_request` row with `request_type = 'contribution'`: one initiative asked to be added as contributor (role 2) to another initiative's result |
| Primary request | A `share_result_request` row with `request_type = 'primary'` (bilateral primary-SP flow). **Out of scope**: already guarded |
| Deciding initiative | The initiative whose members receive the request in *Received*. It is `shared_inititiative_id` when `is_map_to_toc = 0`, and `owner_initiative_id` when `is_map_to_toc = 1` |
| Member | A user with an active `role_by_user` row (any role) on an active initiative |
| Platform admin | A user with application-level role 1: no initiative, action area or center on the row, active |
| Pending | `request_status_id = 1` and `is_active = 1` |
| Decision | `request_status_id` 2 (accept) or 3 (decline) |

## 4. System Context & Scope

**Today** (all claims verified at `d437b2089`):
- **The controller only decodes the JWT.** It hands the user to the service with no role check: `share-result-request.controller.ts:499-505` (V1) and `:552-558` (V2).
- **Contribution decisions are written with no checks.** The contribution branch writes `approved_by`, `aprovaed_date` and the DTO's `request_status_id` with no membership, status or value check: `share-result-request.service.ts:1706`, which leads to `:2007-2020`. V2 does the same at `:2292` → `:2331-2338`.
- **The result check uses the client's `result_id`.** The "result is active" check looks up `rr.result_id` from the DTO (`:1673-1676`, V2 `:2260-2263`). The loaded request row is only used to pick the branch (`:1693-1697`).
- **Accepting has side effects.** It creates or activates the contributor `results_by_inititiative` row, maps ToC and budget (`handleRequestApproval` `:2022-2043`), and emits the lead-centre notification (`:1721`, `:2310`).
- **The primary branch is already guarded.** It rejects any value other than 2 or 3 with 400 (`:1752`) and inactive rows with 409 (`:1768`). Inside a locked transaction it returns 403 to non-members/non-admins and 409 to non-pending rows (`primary-program-request.service.ts:660-680`). Its error texts live in `share-result-request.service.ts:1836-1866`.
- **The client already handles 409** on the inbox and bell decision paths, with the "already answered" toast: `notification-item.component.ts:1856`, `results-notifications.service.ts:422`. A 403 falls into the generic "Error when requesting" toast (`notification-item.component.ts:1865`).

**In scope:** server contribution branch of V1 and V2, and their tests.

**Out of scope:**
- The primary branch.
- Creating requests (`POST request/create/:resultId`, follow-up ticket).
- The other system writers of `share_result_request`.
- Who sees requests (Received/Sent).
- Client UI changes. A 403 is only reachable by a hand-built call or a role revoked mid-session; the generic error toast is acceptable. *This deviates from the proposal, which listed client copy, and is recorded here on purpose.*
- `/api/bilateral/*`, which is not touched.

## 5. Stakeholders / Personas

| Persona (`docs/prd.md` §3) | What changes |
|---|---|
| SP / Initiative member deciding their own request | Nothing |
| Platform admin | Nothing |
| Any other authenticated user (incl. Center-only users) | Can no longer decide requests not addressed to them |
| PMU / portfolio lead | Contributor links and `approved_by` can be trusted again |

## 6. Functional Requirements

### Requirement CDA-R-1: Only authorized users decide a contribution request

The system MUST allow a decision on a contribution request only for a platform admin, or a member of the request's deciding initiative.

#### Scenario: Non-member is refused (reproduction of the bug)
- GIVEN a pending contribution request R addressed to initiative X (`is_map_to_toc = 0`, `shared_inititiative_id = X`)
- AND a user A who is not a platform admin and has no active role on X
- WHEN A sends `PATCH request/update` (V1 or V2) for R with `request_status_id = 2`
- THEN the response is **403** with message `You are not authorized to decide this request`
- BUT it must NOT change R (status, `approved_by`, `aprovaed_date`), create or activate any `results_by_inititiative` row, write ToC or budget rows, or emit any notification
- AND IT MUST behave the same for `request_status_id = 3`

#### Scenario: Member of the deciding initiative decides
- GIVEN the same R and a user M with an active role on X
- WHEN M accepts R
- THEN the response, the stored decision and every side effect are the same as before this change

#### Scenario: Platform admin decides
- GIVEN the same R and a platform admin who has no role on X
- WHEN the admin declines R
- THEN the decision is applied as today

### Requirement CDA-R-2: The deciding initiative follows the Received list

The system MUST resolve the deciding initiative from the stored request, never from the DTO. The deciding initiative is `shared_inititiative_id` when `is_map_to_toc = 0`, and `owner_initiative_id` when `is_map_to_toc = 1`.

#### Scenario: ToC-mapping request is decided by the owner
- GIVEN a pending contribution request with `is_map_to_toc = 1`, owner Y and shared X
- WHEN a member of Y (not of X) accepts it
- THEN it is applied
- BUT a member of X only (not of Y, not admin) MUST receive 403

#### Scenario: No deciding initiative
- GIVEN a contribution request whose deciding-initiative id is NULL
- THEN only a platform admin MAY decide it, and every other user receives 403

#### Scenario: Inactive initiative membership
- GIVEN a user whose only role on X is inactive, or whose X is an inactive initiative
- THEN the user receives 403

### Requirement CDA-R-3: A request is decided once

The system MUST apply a decision only to a pending contribution request (`request_status_id = 1` and `is_active = 1`).

#### Scenario: Re-deciding a decided request
- GIVEN a contribution request already accepted (2) or declined (3)
- WHEN any authorized user sends a decision for it
- THEN the response is **409** with message `This request was already answered`
- BUT it must NOT change the request, its side-effect rows or send a notification

#### Scenario: Cancelled or draft request
- GIVEN a contribution request with `is_active = 0`, or with `request_status_id = 4` (draft)
- THEN the response is **409** and nothing is written

### Requirement CDA-R-4: Only accept or decline is a valid decision

The system MUST reject any `request_status_id` other than 2 or 3 on the contribution branch with **400** before any write, using the message `A contribution request can only be accepted or declined`.

#### Scenario: Re-opening via the DTO
- GIVEN a pending or decided contribution request
- WHEN a caller sends `request_status_id = 1` (or 4, or a missing value)
- THEN the response is 400
- AND IT MUST NOT write anything

### Requirement CDA-R-5: The server decides from its own record

The system MUST identify the request and its result from the stored row loaded by `share_result_request_id`.
- A missing request id keeps today's invalid-request response (`createInvalidShareRequestResponse`).
- An id that matches no row returns **404** `The request was not found`.
- The "result is active" check MUST use the stored row's `result_id`. If that result is not active, the response is today's 400 `The result was not found`.

#### Scenario: Mismatched result id in the body
- GIVEN a pending request R whose stored `result_id` is an inactive result
- WHEN a caller sends R's id together with the id of some other, active result
- THEN the response is 400 `The result was not found`, and nothing is written

### Requirement CDA-R-6: Concurrent decisions cannot both win

When two authorized decisions on the same pending contribution request arrive together, the system MUST apply exactly one of them. The other MUST receive 409 and produce no side effects and no notification.

#### Scenario: Double click / two members at once
- GIVEN a pending request R and two authorized decision calls processed concurrently
- THEN exactly one call returns 200 and records its decision
- AND the other returns 409
- BUT it must NOT run `handleRequestApproval` or emit a notification for the losing call

### Requirement CDA-R-7: V1 and V2 behave identically

Every rule in CDA-R-1..R-6 MUST hold for both `PATCH request/update` and `PATCH v2/request/update`, with the same status codes and messages.

### Requirement CDA-R-8: Nothing else changes

The system MUST keep unchanged:
- the primary branch;
- the success response envelope (`'requestData'`, `The requests have been updated successfully`, 200);
- the side effects and notification of an authorized decision;
- the Received/Sent queries.

## 7. Non-Functional Requirements

| Dimension | Target |
|---|---|
| Security | Server-side enforcement (`docs/prd.md` **AC-3**: "the frontend MUST NOT be the sole gatekeeper"). Authorization and state checks run before any write |
| Privacy | Refusal messages MUST NOT name initiatives, users or result titles |
| Observability | A refused decision is logged at `warn` with user id, request id and reason only (`forbidden` / `conflict`). No token, no DTO dump (`.cursorrules`, **AC-9**) |
| Performance | At most two extra indexed queries per decision (admin check and membership check). No measurable change in latency |
| Backwards compatibility | No payload or schema change. No migration. Clients already handle 409 |

## 8. Acceptance Criteria & Defect Classes

| ID | Given | When | Then |
|---|---|---|---|
| CDA-AC-1 | Pending contribution R to X; caller not admin, no role on X | V1 and V2 decide 2 and 3 | 403; R, contributor row, ToC, budget and notification unchanged (R-1) |
| CDA-AC-2 | Same R; caller with active role on X | Accept | Same 200 and side effects as today (R-1, R-8) |
| CDA-AC-3 | Same R; platform admin with no role on X | Decline | Applied (R-1) |
| CDA-AC-4 | `is_map_to_toc = 1`, owner Y, shared X | A member of Y decides / a member of X only decides | Applied / 403 (R-2) |
| CDA-AC-5 | Deciding id NULL; caller not admin | Decide | 403 (R-2) |
| CDA-AC-6 | Role on X inactive, or X inactive | Decide | 403 (R-2) |
| CDA-AC-7 | R already 2 or 3; caller authorized | Decide | 409 `This request was already answered`; nothing written (R-3) |
| CDA-AC-8 | R `is_active = 0` or status 4 | Decide | 409; nothing written (R-3) |
| CDA-AC-9 | Any R | `request_status_id` 1, 4 or missing | 400; nothing written (R-4) |
| CDA-AC-10 | Unknown request id | Decide | 404 `The request was not found` (R-5) |
| CDA-AC-11 | R's stored result inactive; body carries an active result id | Decide | 400 `The result was not found`; nothing written (R-5) |
| CDA-AC-12 | R pending; the conditional status write affects 0 rows (lost race) | Decide | 409; no approval side effects, no notification (R-6) |
| CDA-AC-13 | Each of AC-1, 7, 9, 12 | Run through V1 and V2 | Same codes and messages (R-7) |
| CDA-AC-14 | Primary request | Decide | Primary tests unchanged and green (R-8) |

| Defect class this spec can produce | Gate that catches it |
|---|---|
| Authorization bypass: a path that writes before or without the check | Jest service specs AC-1/4/5/6, which assert **no write and no notification**, on V1 and V2 |
| Over-blocking: a legitimate decider gets 403 | Jest AC-2/3/4 plus existing happy-path specs (`share-result-request.service.spec.ts`, `contribution-decision-notification.spec.ts`) |
| State bypass: re-decide, reopen | Jest AC-7/8/9 |
| Race: two winners | Jest AC-12 asserts that the status write is conditional on pending and that 0 affected rows yields 409. **A real concurrent DB race has no automated gate in this repo**; substitute is a review of the write's WHERE clause at the Reviewer step, plus a manual double-request check on PRTest. Recorded as accepted residual risk |
| Primary regression | Existing primary specs (`share-result-request.service.spec.ts:1136-1440`) stay green |
| Compile / type error | `npx tsc --noEmit -p tsconfig.json` (server) and the server build |
| Lint | `npx eslint "{src,apps,libs,test}/**/*.ts" --quiet` |

## 9. Dependencies & Assumptions

- **Upstream:** `RoleByUserRepository.isUserAdmin` (`RoleByUser.repository.ts:20`) and `hasActiveRoleOnInitiative` (`:277`). Both are already injected in `ShareResultRequestService` (`share-result-request.service.ts:86`).
- **Downstream:** 4 client callers of `PATCH_updateRequest`. Legitimate callers see no change; 409 is already handled.
- **Assumption:** "members see it in Received" equals "members may decide it". This holds because Received is filtered by the same deciding-initiative rule (`share-result-request.service.ts:1059-1073`).

## 10. Open Questions

| ID | Question | Default if not answered |
|---|---|---|
| CDA-OQ-1 | Should a member of the *owner* initiative ever decide an `is_map_to_toc = 0` request? | **No** (mirrors Received) |
| CDA-OQ-2 | 409 for "already decided"? | **Yes**, same as primary |

## 11. Requirement ID Index

| ID | Title | AC |
|---|---|---|
| CDA-R-1 | Only authorized users decide | AC-1, 2, 3 |
| CDA-R-2 | Deciding initiative follows Received | AC-4, 5, 6 |
| CDA-R-3 | Decided once | AC-7, 8 |
| CDA-R-4 | Only accept/decline | AC-9 |
| CDA-R-5 | Server decides from its own record | AC-10, 11 |
| CDA-R-6 | Concurrent decisions | AC-12 |
| CDA-R-7 | V1/V2 parity | AC-13 |
| CDA-R-8 | Nothing else changes | AC-2, 14 |

**Cross-references:** `docs/prd.md` AC-3 (Authorization) and AC-9 (Security). `docs/trd/trd.md` (results / share-result-request, no dedicated section). Prior pattern: `docs/specs/archive/2026-10-21-bugfix--primary-request-decision-state/`.
