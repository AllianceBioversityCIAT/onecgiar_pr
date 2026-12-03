# Archive Summary — Contribution decision authorization (ITSM-1529 E)

**Outcome:** delivered and verified. Only admins and members of the deciding initiative can accept or decline a contribution request, a decision is final, and two simultaneous decisions cannot both win. Live in PRTest and on `staging`.

## 1. Document Control

| Field | Value |
|---|---|
| Original Spec Path | `docs/specs/bugfix/contribution-decision-authorization/` |
| Archive Date | 2026-12-02 |
| Archive Path | `docs/specs/archive/2026-12-02-bugfix--contribution-decision-authorization/` |
| Final Status | **PASS**, 2 accepted WARN (`validation-report.md`) |
| Type / Depth | Bug (security) · Full · Approval Mode `gated` |
| Ticket | ITSM-1529 item E (`alliance-ti.atlassian.net` service desk) |
| Commits | `73a1fe371` docs · `d7eef5a1b` fix · `9eb9ea318` closing evidence; `staging` @ `551f87bfe` |

## 2. Requirements Delivered

| ID | Behaviour | Status |
|---|---|---|
| CDA-R-1 | Only admins or members of the deciding initiative decide (else 403) | ✅ |
| CDA-R-2 | Deciding initiative from the stored row (`shared` or `owner` per `is_map_to_toc`) | ✅ |
| CDA-R-3 | A decided, cancelled or draft request → 409, nothing written | ✅ |
| CDA-R-4 | Only 2 or 3 accepted (else 400) | ✅ |
| CDA-R-5 | Unknown id → 404; the stored row's result is checked | ✅ |
| CDA-R-6 | Conditional write: one winner, the loser gets 409 with no side effects | ✅ |
| CDA-R-7 | V1 and V2 identical | ✅ |
| CDA-R-8 | Member happy path and primary flow unchanged | ✅ |

## 3. Files Changed

| File | Change |
|---|---|
| `onecgiar-pr-server/src/api/results/share-result-request/share-result-request.service.ts` | +205/−11: guard, 404, conditional write, refusal logging |
| `…/share-result-request.controller.ts` | +16: Swagger 404/409 |
| `…/share-result-request.service.spec.ts` | +848: 74 CDA cases (V1+V2) and mock updates |
| `…/contribution-decision-notification.spec.ts` | mocks only |

No migration, DTO, payload or client change.

## 4. Test Evidence

| Evidence | Result |
|---|---|
| CDA cases, red on `d437b2089` | Green after the fix |
| CI Node 20 (`8f9a6e548`) | Full server suite and coverage green |
| PRTest manual checks | 404, 400, 409, 200, race (one 200 and one 409), 403 from a non-admin account |
| PRTest data written | Requests 192 and 409 declined (old Reporting 2022 items) |

## 5. Validation Summary

PASS. Lint, tsc and CI are green, and every clause is owned and verified. WARN 1: delivered by direct merge to `staging`, not a PR (team flow; satisfied by merge `551f87bfe`). WARN 2: one untouched load-order spec fails locally on Node 26 (environment).

## 6. Accepted Warnings and Follow-Ups

- [ ] New ticket: requester check on `POST request/create/:resultId` (design §13).
- [ ] Admin: remove the reporter's SP07, SP09 and SP12 memberships, then reply on ITSM-1529.
- Advisory, accepted: 404-before-403 id probing (low); a non-transactional approval after the winning write (DD-3); a shared `not_found` log reason.

## 7. Historical Notes

- The proposal said Lite; depth was raised to Full at specify (auth on a write path).
- The budget tripwire fired twice (T-1 tests 828 against ~190 LOC; the final total +1080 against the revised ~1000). The user accepted both times.
- The Implementer died twice on host process exits and was recovered at rung 4 with no attempt lost.
- The full suite could not run locally (Node 26). It was deferred to CI with a probe, and CI confirmed it.
- The 403 check needed a teammate's account with its admin role temporarily removed. User Management cannot remove an existing user's Admin role: `update/roles` ignores `role_platform`.

## 8. Diagrams

None. The spec has no `diagrams/` folder or baseline slot.
