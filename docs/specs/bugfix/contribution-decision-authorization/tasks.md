# Tasks — Contribution request decision authorization

> **Answer first:** two tasks on one server file and its specs.
> - **CDA-T-1** writes the regression and matrix tests and shows them red on today's code.
> - **CDA-T-2** adds the guard and the conditional write, turns T-1 green, and adapts the existing specs.
>
> One PR, about 260 LOC.

## 1. Scope

| Field | Value |
|---|---|
| Module / feature | results → share-result-request (contribution decision) |
| Linked spec | `requirements.md` and `design.md` in this folder; `docs/prd.md` AC-3, AC-9; `docs/trd/trd.md` (results module); `docs/ux-ui/design.md`: no UI change |
| Owner | PRMS dev team |
| Status | in-progress |
| Budget (design §1) | 2 tasks · ~260 LOC · 3 review rounds |

## 2. Pre-flight

- [ ] `requirements.md` and `design.md` approved. Design approved 2026-12-01 ("Continue" at the Phase 2 gate).
- [ ] CDA-OQ-1 and CDA-OQ-2 take their defaults (no owner-side decision when `is_map_to_toc = 0`; 409) unless the user changes them at the tasks gate.
- [ ] No conflicting in-flight spec. `grep -rl "share-result-request" docs/specs --include=tasks.md`, excluding `archive/`, lists none `in-progress`. Confirm at execute.
- [ ] No migration. `npm run migration:check` is unaffected.

## 3. Task list

### CDA-T-1 — Regression and matrix tests (red on current code)

- **Status:** [x] PASS 2026-12-01 (execution.md)

- **Type:** tests
- **Description:** Add a new `describe('CDA — contribution decision authorization')` to `share-result-request.service.spec.ts`. It covers CDA-AC-1 and CDA-AC-3..AC-13 on **both** `updateResultRequestByUser` and `updateResultRequestByUserV2` (`it.each` over the two methods). CDA-AC-2 (member accepts, unchanged behaviour) is covered by T-2's existing happy-path specs.
  - Each refusal case asserts, on the same call:
    1. the HTTP status in the returned `status`;
    2. the exact message (requirements §6, design §4);
    3. **no** call to `_shareResultRequestRepository.update`;
    4. **no** call to `_resultByInitiativesRepository` writes;
    5. **no** contribution-decision notification.
  - Test setup:
    - The row comes from `_shareResultRequestRepository.findOne` with `request_type: 'contribution'`.
    - Membership comes from `mockRoleByUserRepository.isUserAdmin` / `hasActiveRoleOnInitiative`. Add these two `jest.fn()`s to the existing mock object at `share-result-request.service.spec.ts:60-63`.
  - AC-12 stubs `update` → `{ affected: 0 }` for an authorized member on a pending row.
- **Implements:** CDA-R-1 (both refusal clauses), R-2 (owner-side, NULL id, inactive role/initiative), R-3, R-4, R-5, R-6, R-7. AC-1, AC-3..AC-13.
- **Files (expected):** `onecgiar-pr-server/src/api/results/share-result-request/share-result-request.service.spec.ts`
- **Scope:** test file only; no production code. `Backend route: stack NestJS; test-first lead tdd support nestjs-testing`
- **Skills:** `tdd`, `nestjs-testing`
- **Depends on:** —
- **Blocks:** CDA-T-2
- **Estimate:** M
- **Review:** `full` — this is the security regression gate. Its assertions decide whether T-2 is proven
- **Verification:**
  - **Falsifier:** on today's code (`d437b2089`), AC-1 for V1 with `request_status_id = 2` and a non-member caller returns `status: 200` (`HttpStatus.OK`), and `_shareResultRequestRepository.update` is called once. A test asserting 403 **must** fail on that assertion. If it passes on today's code, the fixture is inert: for example, the row mock is `request_type: 'primary'`, or the result mock returns null so the call exits early at `:1678` with 400.
  - **Red run:** `predicted — greenfield artifact (observed in CDA-T-1)`. Command: `npx jest src/api/results/share-result-request/share-result-request.service.spec.ts -t "CDA" --silent=false` in `onecgiar-pr-server`. The Done criteria require the red quoted verbatim in `execution.md`, showing `Expected: 403` / `Received: 200` (or the equivalent `expect(received).toBe(expected)` diff) on the **status assertion**. A red from a missing mock method (`isUserAdmin is not a function` on today's code is impossible, because today's code never calls it), a TypeError or a timeout is **not** a red.
  - **Disqualifier:**
    - A case that is red only because of setup (the result mock is missing → 400 before the branch) is not evidence. Every refusal case must reach the contribution write on today's code, proven by asserting that `update` **was** called in a twin "today" observation recorded in `execution.md`.
    - AC-12 cannot be red on today's code for the right reason, because today's code ignores `affected`. Its red is: status 200 and `handleRequestApproval` side effects present, expected 409.
  - **Consumers:** none (test-only). The mock object at `:60-63` is shared by the whole spec file. Adding methods is additive, and the existing 92 tests must still pass on today's code: run the full file, not only `-t CDA`.
- **Definition of done:**
  - [ ] Every CDA case red on `d437b2089` on its behavioural assertion, quoted in `execution.md`, except cases that are green by design today: AC-3 admin happy path and AC-4's owner-side accept, listed as "green today, must stay green".
  - [ ] The rest of `share-result-request.service.spec.ts` stays green on today's code.
  - [ ] Both V1 and V2 are covered by every refusal case (CDA-R-7).
  - [ ] Every scenario clause of requirements §6 maps to a named `it` in the task's `execution.md` entry. There is one exception: R-1 "Member decides" / R-8 unchanged, which are owned by T-2's existing specs.
  - [ ] eslint quiet on the spec file.

### CDA-T-2 — Guard plus conditional write on the contribution branch (V1 and V2)

- **Status:** [x] Reviewer PASS ×2 2026-12-02; CI full suite + coverage green on Node 20 (`8f9a6e548`) and PRTest manual checks passed — execution.md *Gate closure*

- **Type:** server
- **Description:** Implement design §2 steps 3, 5 and 6 and DD-1..DD-4 in `share-result-request.service.ts`:
  - **Step 3:** a null loaded row returns 404 `The request was not found`, placed after the existing missing-id check and before the primary dispatch. On the primary branch this only changes the outcome of a non-existent id, which today falls through as a no-op 200. See the Disqualifier.
  - **The guard (DD-1)**, a private method called on the contribution branch of both entry points, checks in order:
    1. the decision is 2 or 3, else 400 `A contribution request can only be accepted or declined`;
    2. the deciding initiative (DD-2), and `isUserAdmin` OR (id not null AND `hasActiveRoleOnInitiative`), else 403;
    3. `request_status_id === 1 && is_active`, else 409 `This request was already answered`;
    4. the row's `result_id` is active, else 400 `The result was not found`.
  - **The conditional write (DD-3):** `updateShareResultRequest` takes the loaded row. It updates with criteria `{ share_result_request_id, request_status_id: 1, is_active: true }` and returns `affected === 1`. A `false` result returns 409 and skips `handleRequestApproval` and the notification.
  - **Refusal log:** at `warn`, with the reason, request id and user id only (design §9).
  - **Existing tests:** update mocks in `share-result-request.service.spec.ts` and `contribution-decision-notification.spec.ts` that exercise the contribution happy path. They gain `isUserAdmin` / `hasActiveRoleOnInitiative` resolving to grant access, `update` → `{ affected: 1 }`, and a pending/active row. Assertions on behaviour must not change.
- **Implements:** CDA-R-1..R-8, AC-1..AC-14.
- **Files (expected):**
  - `onecgiar-pr-server/src/api/results/share-result-request/share-result-request.service.ts`
  - `…/share-result-request.service.spec.ts` (mocks only)
  - `…/contribution-decision-notification.spec.ts` (mocks only)
- **Scope:** `Backend route: stack NestJS; api-contract lead api-design-principles support nestjs-feature; error-model lead error-handling-patterns support nestjs-feature; implement lead nestjs-feature support nestjs-auth, nestjs-data; test-suite lead the spec's scenarios support nestjs-testing`
- **Skills:** `api-design-principles`, `error-handling-patterns`, `nestjs-feature`, `nestjs-auth`, `nestjs-data`, `nestjs-testing`
- **Depends on:** CDA-T-1
- **Blocks:** —
- **Estimate:** M
- **Review:** `lenses` — authorization on a write path (correctness-critical). The Reviewer audits on a different model from the Implementer
- **Verification:**
  - **Falsifier, run against the post-change code:**
    - Delete the authorization call inside the guard → AC-1 goes red, with 200 instead of 403.
    - Drop `request_status_id: 1` from the update criteria and make `affected` always 1 → AC-12 goes red.
    - Swap DD-2's branches (owner when `!is_map_to_toc`) → AC-4 goes red on both directions.
    - Each mutation is applied, observed red, and reverted, with the output quoted in `execution.md`.
  - **Red run:** CDA-T-1's red cases (observed in CDA-T-1). After this task: `npx jest src/api/results/share-result-request --silent --reporters=summary --forceExit` → all green, including the primary specs `:1136-1440` and `contribution-decision-notification.spec.ts`.
  - **Compile gate:** `npx tsc --noEmit -p tsconfig.json` in `onecgiar-pr-server` must be clean. Falsifier: pass a non-row value (e.g. `user.id`) where the loaded `ShareResultRequest` is expected → tsc red (`TS2345`). *(Corrected 2026-12-02 at execute: the DTO `rr` is itself typed `ShareResultRequest` — `CreateShareResultRequestDto.result_request`, dto line 16 — so passing it compiles. The DTO-vs-stored-row distinction is guarded behaviourally by CDA-AC-11 and AC-4, not by the type system.)*
  - **Disqualifier:**
    - **Stop and escalate (Pivot), do not patch, if** any **primary** spec changes outcome, other than the new 404 for a non-existent id. If an existing primary spec pins a 200 for a missing row, that is a CDA-R-8 conflict: stop and ask the user before changing it.
    - **Stop and escalate if** an existing contribution happy-path assertion must change *behaviour*, not only mocks, to pass. That means the guard rejects a legitimate decider, so the design premise P-7 is wrong.
  - **Consumers:**
    - `updateShareResultRequest` callers: `:1706` (V1) and `:2337` (V2 wrapper) (design P-10).
    - Test suites pinning the endpoint: `contribution-decision-notification.spec.ts`, `share-result-request.controller.spec.ts`, `share-result-request.service.spec.ts` (design P-13; the controller spec mocks the service, so expect no change).
    - Clients: `notification-item.component.ts`, `results-notifications.service.ts`, `share-request-modal.component.ts`, `notification-item-innovation.component.ts`. No change needed (design P-11, P-12).
- **Definition of done:**
  - [ ] All CDA-T-1 cases green, every case observed red in T-1, and the three mutations observed red and reverted (quoted).
  - [ ] The whole `share-result-request` folder is green. Server suite: `npx jest --silent --reporters=summary --forceExit` green, coverage gates met.
  - [ ] `tsc --noEmit` clean. `npx eslint "{src,apps,libs,test}/**/*.ts" --quiet` clean.
  - [ ] No token, DTO dump or initiative name in any new log or message (`.cursorrules`).
  - [ ] Swagger `@ApiResponse` blocks on the two controller routes already list 403. Add 404/409 entries only if missing (`share-result-request.controller.ts:456-559`). This is a docs-only edit.
  - [ ] The PR description states "No `/api/bilateral/*` payload change — W3/Fetcher rule not applicable".
  - [ ] Commit `🔧 fix(share-result-request) [ITSM-1529]: enforce membership and pending state on contribution decisions [SPEC:bugfix/contribution-decision-authorization]`, with no apostrophes in the subject.

## 4. Dependency Graph

```
CDA-T-1 (red tests)
   └── CDA-T-2 (guard + conditional write → green)
```

There are no parallel branches, because both tasks touch the same spec file.

## 5. Test Plan

| Test ID | Type | Covers | Location |
|---|---|---|---|
| CDA-TEST-1 | unit (server), V1+V2 | AC-1, AC-5, AC-6 (R-1, R-2) | `share-result-request.service.spec.ts` › CDA |
| CDA-TEST-2 | unit (server), V1+V2 | AC-3, AC-4 (admin; owner-side vs shared-side) | same |
| CDA-TEST-3 | unit (server), V1+V2 | AC-7, AC-8, AC-9 (R-3, R-4) | same |
| CDA-TEST-4 | unit (server), V1+V2 | AC-10, AC-11 (R-5) | same |
| CDA-TEST-5 | unit (server), V1+V2 | AC-12 (R-6, conditional write) | same |
| CDA-TEST-6 | existing unit | AC-2, AC-14 (R-8) | `share-result-request.service.spec.ts` (`:1136-1440` and happy paths), `contribution-decision-notification.spec.ts` |
| CDA-TEST-7 | manual | R-6 real concurrency (accepted residual risk) | PRTest, at `/akili-validate` |

**Clause coverage:**

| Requirement clause | Owner |
|---|---|
| R-1 non-member refused, `BUT` no writes and no notification, `AND IT MUST` hold for status 3 | T-1 (TEST-1), T-2 |
| R-1 member decides | T-2 (TEST-6) |
| R-1 admin decides | T-1 (TEST-2) |
| R-2 owner-side ToC, `BUT` shared-only member gets 403 | T-1 (TEST-2) |
| R-2 NULL deciding id | T-1 (TEST-1) |
| R-2 inactive role or initiative | T-1 (TEST-1) |
| R-3 re-decide, `BUT` nothing written | T-1 (TEST-3) |
| R-3 cancelled or draft | T-1 (TEST-3) |
| R-4 values 1 / 4 / missing, `AND IT MUST NOT` write | T-1 (TEST-3) |
| R-5 not found | T-1 (TEST-4) |
| R-5 mismatched result | T-1 (TEST-4) |
| R-6 concurrent, `BUT` the loser runs no approval and no notification | T-1 (TEST-5), TEST-7 |
| R-7 parity | every T-1 case runs on V1 and V2 |
| R-8 unchanged | T-2 (TEST-6) |
| NFR logging and privacy | T-2 DoD |

## 6. Rollout & Verification

- [ ] One PR targeting `staging`, using the commit convention.
- [x] CI green on `performance-refactor` (`8f9a6e548`, Node 20). SonarCloud and `staging` CI run on the PR.
- [x] Manual on PRTest (2026-12-02, execution.md *Gate closure*):
  - [x] a decision by an authorized caller → 200 (admin path, decline of id 192);
  - [x] a hand-built PATCH by a non-member → 403 (second account, request 1066 left untouched);
  - [x] repeating the decision → 409 (V1 and V2);
  - [x] two simultaneous PATCH calls → one 200 and one 409 (TEST-7, id 409).

## 7. Cleanup & Follow-ups

- [ ] New ticket: create path (`POST request/create/:resultId`) requester check (design §13).
- [ ] ITSM-1529 C (stale tagged notifications) and D (Received/Sent copy) → next `/akili-propose`.

## 8. Roll-back Plan

1. Revert the single commit or PR. There is no migration, flag or payload change.
2. No data needs undoing: refused calls never wrote anything.

## Skip-eligible tasks

None. Both tasks are on an authorization write path.
