# Execution — Contribution request decision authorization

## Document Control

| Field | Value |
|---|---|
| Spec path | `bugfix/contribution-decision-authorization` |
| Ticket | ITSM-1529 (item E) |
| Branch | `bugfix/itsm-1529-contribution-decision-auth`, created from `qa-development-2026-ss` at `d437b2089` (the spec baseline). The user picked this at the first gate, 2026-12-01. The session had started on `feature/itsm-1317-center-mds-export`, which does not contain `d437b2089` |
| Approval Mode | `gated` (Document Control). On 2026-12-01, mid-run, the user said: "continua hasta que termines, cuando termines subes a performance-refactor con push listo". The routine continue gates are treated as user-approved. HALT, Pivot, budget tripwire and `FATAL_FAIL` still stop |
| Leader | Claude Code, `claude-opus-5-5` (T1) |
| Implementer / Reviewer wrappers | `akili-implementer` (`sonnet`, T2) / `akili-reviewer` (`opus`, T3). Author ≠ auditor |
| Persona drift | `akili doctor --agents` on 2026-12-01 reports implementer and reviewer CURRENT. Leader `primary-instructions` is OUTDATED (2.36.0) and tester `prove-behavior` is OUTDATED. Not fixed here: `.agents/` is a shared file, and this is a spec branch. **Pending item for `staging`:** run `akili doctor --agents --fix`. The doctor also reports that `nestjs-expert` in the `AGENTS.md` Skill Map is RETIRED and should be replaced by `nestjs-feature` plus the official set |
| Pre-flight | Conflicting specs: `grep -rl share-result-request docs/specs --include=tasks.md` (excluding archive) → `contributor-accept-owner-indicators` (done) and `reporting-memory-runners` (not-started). None is in progress. No migration |

## Task Execution History

### CDA-T-1 — Regression and matrix tests (red on current code)

- **Final status:** PASS. Date: 2026-12-01. Implementer attempts: 1.
- **Skills:** `tdd`, `nestjs-testing` (task list). **Effort:** `xhigh`, raised from the `medium` default because this is the security regression gate. **Model:** T2 `sonnet` (no escalation).
- **spawns:**
  - implementer: 60 calls, 235983 tokens, ended complete.
  - reviewer: 13 calls, 96650 tokens, ended complete.

#### Attempt 1

- **Files changed:** `onecgiar-pr-server/src/api/results/share-result-request/share-result-request.service.spec.ts` (+828/−4).
  - New `describe('CDA — contribution decision authorization')`: 74 `it`, V1 and V2 through `it.each`. It is the last block in the file.
  - New mocks: `isUserAdmin`, `hasActiveRoleOnInitiative` and `getUserIdsByCenter` on `mockRoleByUserRepository`; `save`, `update` and `saveIndicatorsPrimarySubmitter` on `mockResultsTocResultRepository`.
  - Four providers changed from `{}` or inline objects to named doubles: `ResultByInitiativesRepository`, `ResultInitiativeBudgetRepository`, `ResultsCenterRepository` and `ClarisaInitiativesRepository`.
  - New import: `notification.enum`.
- **Implementer verification:** `npx jest src/api/results/share-result-request/share-result-request.service.spec.ts -t "CDA" --silent=false --no-coverage` → `Tests: 66 failed, 125 skipped, 8 passed, 199 total`. Every red is on the behavioural assertion: none comes from fixture integrity, a TypeError or a timeout. Verbatim, identical for V1 and V2:
  ```
  AC-1 (V1 dec 2/3, V2 dec 2/3, null-admin ×2), AC-4 ×8, AC-5 ×4, AC-6 ×4
    expect(response.status).toBe(status);  Expected: 403  Received: 200
  AC-7 ×8 + admin ×2, AC-8 ×4:  Expected: 409  Received: 200
  AC-9 ×8, AC-11 ×4:            Expected: 400  Received: 200
  AC-10 ×2:                     Expected: 404  Received: 500
  AC-12 lost race ×4:  expect(response.status).toBe(HttpStatus.CONFLICT);  Expected: 409  Received: 200
  AC-12 conditional ×2: Expected: ObjectContaining {"is_active": true, "request_status_id": 1, "share_result_request_id": 77}  Received: 77
  AC-13 ×4: expect(received).toMatchObject(expected)
    - "message": "You are not authorized to decide this request", - "status": 403,
    + "message": "The requests have been updated successfully",   + "status": 200,
  ```
  - AC-10's 500 comes from today's production code: the null row is dereferenced and the error is swallowed by the catch (`Cannot destructure property 'shared_inititiative_id' of 'findShare' as it is undefined`).
  - **Green today, must stay green (8):** AC-3 admin declines ×2; AC-4 owner-Y member accepts on `is_map_to_toc=1` ×2; AC-5 admin decides a NULL-id request ×2; R-5 missing `share_result_request_id` keeps today's 400 ×2.
  - **Twin "today" observation** (a temporary probe spec, deleted afterwards). Every refusal case reaches the contribution write on `d437b2089`:
    - Accept (×40, covering AC-1 dec 2, AC-4 X-only, AC-5, AC-6, AC-8, AC-11, AC-12): `status=200 update=1(->2) contribSave=1 budgetSave=1 notif=1 swallowed=null`.
    - Decline (×19, covering AC-1 dec 3 and the AC-7 flips): `status=200 update=1(->3) tocWrites=1 notif=1`.
    - AC-9: `update=1(->1 | ->4 | ->undefined | ->null) tocWrites=1`.
    - AC-12 (`affected:0`): `status=200 update=1 contribSave=1 budgetSave=1 notif=1`.
    - AC-10: `status=500 update=1`.
  - **Discrimination check** (a temporary reference guard in the service, reverted; `cmp` shows the file byte-identical): 74/74 pass. Eight one-line mutations were each caught: deciding always shared → 8 failures; no admin bypass → 6; no NULL check → 4; pending before authorize → 2; no row-result check → 4; unconditional write → 7; `is_active` not checked → 2; row check on the DTO id → 4.
  - **Full file:** `Tests: 66 failed, 133 passed, 199 total`. All 125 pre-existing tests pass; the spec said "~92" and the real count is 125. **eslint `--quiet`:** exit 0.
- **Evidence re-run (non-author, Leader-inline):** **VERIFIED**. `npx jest …service.spec.ts --silent --no-coverage` → `Tests: 66 failed, 133 passed, 199 total`, with the same Expected/Received distribution (403×24, 409×20, 400×14, 404×2 vs 500×2, criteria ×2). `npx eslint …service.spec.ts --quiet` → OK.
- **Reviewer verdict:** **PASS** (`opus`, checklist mode). Summary: "CDA-T-1 conforms. The new describe covers AC-1 and AC-3..AC-13 on both methods. `expectRefused` makes all five required assertions on every refusal. Production code is unchanged." The pins it found:
  - Conditional-write criteria: spec-backed (DD-3).
  - Returned-not-thrown refusals: spec-backed (DD-1).
  - 404: not over-pinned.
  - Row-result check through `_resultRepository.findOne`: reasonable.
- **runtime events:** none.

#### ADVISORY (4R, recorded, not gating)
- RELIABILITY: the T-2 row-result check should reuse `_resultRepository.findOne({ where: { id: row.result_id, is_active: true } })`, or add the method it uses to the double. Otherwise a TypeError is swallowed and reads like a behaviour failure. → Carried into the T-2 brief.
- READABILITY: AC-13 `expect(v2).toEqual(v1)` also pins the `response` field. This is fine under the DD-1 shared guard. → Noted in the T-2 brief.
- RESILIENCE: the CDA `beforeEach` `mockReset`s shared doubles, and the reset outlives the block. A describe added after CDA would inherit bare doubles. Recorded only.
- SPEC: design §2 and §5 disagreed on the "value" vs "exists" order. → Resolved by the execute-time edit below.

#### Requirements covered (clause → `it`, each ×2 methods)

| Clause | `it` (title prefix) |
|---|---|
| R-1 non-member 403, no writes or notification, same for 3 | `CDA-AC-1 %s: non-admin without a role on X cannot decide %i` (decisions 2, 3); `CDA-AC-1 … isUserAdmin → null` |
| R-1 admin decides | `CDA-AC-3 … admin with no role on X declines` |
| R-1 member decides | T-2 (existing happy-path specs) |
| R-2 owner-side ToC; X-only member 403 | `CDA-AC-4 … OWNER Y … accepts`; `… member of X only … cannot decide %i`; `… is_map_to_toc=0 … owner Y only` (CDA-OQ-1) |
| R-2 NULL deciding id | `CDA-AC-5 …` shared NULL; owner NULL (member of X); admin-NULL (green) |
| R-2 inactive role or initiative | `CDA-AC-6 … only role on X is inactive / X itself is an inactive initiative` |
| R-3 re-decide | `CDA-AC-7` (status 2/3 × decision 2/3, plus admin) |
| R-3 cancelled or draft | `CDA-AC-8` (cancelled, draft) |
| R-4 values 1 / 4 / missing | `CDA-AC-9` (1, 4, undefined, null) |
| R-5 not found / missing id / mismatched result | `CDA-AC-10` (404), `CDA-R-5 … missing id`, `CDA-AC-11` (decisions 2, 3) |
| R-6 concurrent | `CDA-AC-12 … affects 0 rows` (decisions 2, 3); `… status write is conditional on a pending, active row` |
| R-7 parity | `CDA-AC-13` (AC-1/7/9/12 scenarios), plus every case running on V1 and V2 |
| Design §5 order | 4 cases under "design §5 — check order" |
| R-8 unchanged | T-2 |

#### Decisions made
- **Execute-time spec edit, 2026-12-01: `design.md` answer-first list (lines 4–5) and §5 "Check order" row.** "value → exists" was changed to "exists → value". Reason: §2 step 3 and the T-2 task text put the 404 for a missing row before the primary dispatch, which means before the guard's value check. §5 said the opposite (found by the Reviewer). No requirement orders these two checks, so no approved meaning changes. The CDA tests leave the order open. → Carried into the T-2 Reviewer brief as a named conformance check.
- **Commit deferred to T-2.** design §11 and T-2's DoD name a **single** commit for the fix ("revert the single commit"). T-1's test-only diff stays uncommitted and ships in the T-2 commit. The spec documents are committed separately as `docs(specs)`.

#### Issues encountered
- During the run, the user's branch round-trip through GitHub Desktop (22:17:13–22:17:28) stashed the untracked spec folders (`stash@{0}`, "!!GitHub_Desktop<bugfix/itsm-1529-…>"). The Leader restored them with `git stash apply stash@{0}` and unstaged them back to untracked. `stash@{0}` is kept as a backup.
- Implementer lookup note: it read `tasks.md` §3 CDA-T-1 despite the brief; this had no effect.
- **Heads-up for T-2:** the existing test "a contribution request never calls the primary service…" (~line 1185) stubs `updateShareResultRequest` → `undefined` and uses a row with no `request_status_id` or `is_active`. The guard will change its outcome, so it needs a mock-only update.
- **Running budget totals:** 1/2 tasks · ~828 LOC so far (tests; budget ~260 LOC total, ≈190 for specs) · 1/3 review rounds. **The LOC is over budget** for the test portion. See the T-1 gate note.
- **Budget tripwire (T-1 gate, 2026-12-01).** The tripwire fired at 828 LOC against ~190 budgeted for tests (~260 total). The run stopped and escalated to the user. **User decision: "Continue, revise budget"**, which raises the revised budget to ~1000 LOC. Tasks (2) and review rounds (3) are unchanged. Not auto-approved.

#### Final verification
VERIFIED red matrix (66 red / 8 green-by-design / 125 pre-existing green), eslint clean.

### CDA-T-2 — Guard plus conditional write on the contribution branch (V1 and V2)

- **Final status:** Reviewer **PASS** ×2 (parallel lenses). **Task held at `[~]`:** the DoD full-server-suite + coverage gate could not run in this environment. See *Not Done*. Date: 2026-12-02. Implementer attempts: 1, with no FAIL.
- **Skills:** `nestjs-feature`, `nestjs-auth`, `nestjs-data`, `nestjs-testing`, `error-handling-patterns`, `api-design-principles` (the task list). The rung-4 worker got the same list minus `api-design-principles`: the contract was already written, so only verification remained. **Effort:** `xhigh` (auth on a write path). **Model:** T2 `sonnet`; Reviewers `opus` ×2.
- **spawns:**
  - implementer#1: not reported by host, ended died (process exit).
  - implementer#1 resumed by message: not reported by host, ended died (process exit).
  - implementer#2 (rung 4, fresh): 70 calls, 181313 tokens, ended partial (`Not Done`).
  - reviewer risk+reliability: 10 calls, 75680 tokens, ended complete.
  - reviewer readability+resilience: 10 calls, 57158 tokens, ended complete.

#### Attempt 1
- **runtime events:**
  - Implementer died on host process exit, twice. Recovery: rung 1 tree probe → rung 3 resume-by-message (died again) → **rung 4, a fresh worker audits the partial diff and continues**. That recovered the attempt.
  - The tree probes found falsifier leftovers: mutation #2 (criteria without `request_status_id: 1`, plus `return true`), restored by the resumed worker; and mutation #3 (DD-2 swapped), found and fixed by the rung-4 worker before its first run.
  - Recovering cost no attempt.
- **Continuations:** none. The Leader poked the rung-4 worker once after it went idle-without-report (its background job had finished). It reported on the poke.
- **Files changed** (all under `onecgiar-pr-server/src/api/results/share-result-request/`):
  - `share-result-request.service.ts` +205/−11:
    - 404 on a null row before the primary dispatch (V1 and V2);
    - `guardContributionDecision`, `canDecideContributionRequest`, `refuseContributionDecision`, `logContributionRefusal`;
    - `updateShareResultRequest(row)` with conditional criteria, returning `affected === 1`; V2 wrapper returns the boolean.
  - `share-result-request.service.spec.ts` +841/−7: the T-1 block, plus mock-only updates.
  - `contribution-decision-notification.spec.ts` +18/−5: mocks only.
  - `share-result-request.controller.ts` +16: Swagger `@ApiResponse` 404/409 on both routes.
- **Implementer verification:**
  - Folder `npx jest src/api/results/share-result-request` → `Test Suites: 1 failed, 7 passed, 8 total`, `Tests: 1 failed, 366 passed, 367 total`.
    - CDA 74/74 green; primary-program-request spec 82 green; notification spec 21 green.
    - The single failure is `services/primary-program-request.load-order.spec.ts`. That file is untouched; it fails at load under Node v26 (`buffer-equal-constant-time` → removed `SlowBuffer`).
  - **Mutations** (each applied, observed red and reverted; `cmp` identical, hunk diff confirmed):
    1. Authorization call removed → 25 red, e.g. `CDA-AC-1 updateResultRequestByUser: non-admin without a role on X cannot decide 2 …` → `Expected: 403 / Received: 200`.
    2. `request_status_id:1` dropped from the criteria and `return true` → 7 red, all AC-12 → `Expected: 409 / Received: 200`.
    3. DD-2 swapped → 42 red, AC-4 in both directions (`Expected: 200 / Received: 403` for an owner-Y member; the X-only 403 cases).
  - **tsc falsifier**, as corrected (see Decisions): `service.ts(1727,9): error TS2345: Argument of type 'number' is not assignable to parameter of type 'ShareResultRequest'.`, then reverted.
  - Final `npx tsc --noEmit -p tsconfig.json` exit 0. `npx eslint "{src,apps,libs,test}/**/*.ts" --quiet` exit 0.
  - **Existing tests:** removed lines contain 0 `expect(`. The changes are mocks only:
    - `updateShareResultRequest[V2]` spies now resolve `true` instead of `undefined`;
    - row fixtures gain `request_status_id: 1`, `is_active: true` and `result_id`;
    - `isUserAdmin` resolves false and `hasActiveRoleOnInitiative` true.
  - **Full server suite:** INCONCLUSIVE. Output: `Test Suites: 25 failed, 387 passed, 412 total`, `Tests: 2 failed, 7548 passed, 7550 total`. The run was OOM-reaped and the coverage gates were not confirmed. The 21+ load failures are Node 26 `SlowBuffer`; the others are a SIGTERM, an EUNKNOWN and `qa-catalog.snapshot.spec.ts`.
- **Evidence re-run (non-author, Leader-inline):** **VERIFIED**.
  - Folder → `Test Suites: 1 failed, 7 passed, 8 total` / `Tests: 1 failed, 366 passed, 367 total`, with the same load-order failure.
  - `-t CDA` → `Tests: 125 skipped, 74 passed, 199 total`.
  - `tsc` OK; eslint on the folder OK.
  - Probe: `node -e "require('buffer-equal-constant-time')"` → `TypeError: Cannot read properties of undefined (reading 'prototype')`, reproduced outside jest.
  - `qa-catalog.snapshot.spec.ts` run alone: the "committed snapshot is current" mismatch (−465/+465, field-key catalog) is in the qa-catalog module, which this diff does not touch.
- **Reviewer verdicts** (parallel lens mode, both `opus`):
  - **Risk + reliability: PASS.** "Nothing writes before the guard on either branch… DD-2 final state is correct… lost race → 409 before the findShare reload, the approval and the notification… primary unchanged except the 404."
  - **Readability + resilience: PASS.** "Refusal codes and messages match design §4 word for word… pre-existing tests changed mocks only… Swagger and logging meet the DoD."
  - Both named conformance checks (design §5 amendment; tasks compile-gate correction) conform.

#### ADVISORY (4R, recorded, not gating; none becomes a task)
- RISK: a missing id returns 404 before authorization, so any authenticated user can probe whether an id exists. Accepted by the amended §5 and low severity. Record as a residual risk next to the create-path gap.
- RELIABILITY / RESILIENCE (both reviewers): `not_found` is logged both for a missing row (404) and for the row's inactive result (400). Splitting them would need a design §9 amendment. Not done.
- RELIABILITY: `handleRequestApproval` after the winning write is still non-transactional. This was deferred before (DD-3).
- RISK: the DTO result check still runs before the 404 (DD-4, primary parity). No action.
- READABILITY: two message literals could become static constants, and the reason union could become a type alias.
- RESILIENCE: P-9 (mysql2 `affectedRows`) is only proven against the real driver by the manual double-PATCH on PRTest. Do not skip it at validate.
- Note: the existing tests stub the update *helper* to return `true` rather than mocking `update` to return `{ affected: 1 }` (tasks.md text). The Reviewer judged this equivalent and mocks only.

#### Requirements covered
CDA-R-1..R-8, AC-1..AC-14. AC-2 and AC-14 are covered by the existing happy-path and primary specs, green.

#### Decisions made
- **Execute-time spec edit, 2026-12-02: `tasks.md` §3 CDA-T-2 "Compile gate".** The falsifier was corrected from "pass the DTO `rr`" to "pass a non-row value (e.g. `user.id`)". Reason: `CreateShareResultRequestDto.result_request` is typed `ShareResultRequest` (dto line 16), so the original falsifier compiles. The DTO-vs-row distinction is guarded by AC-11 and AC-4. No requirement changes. A sweep of the spec folder found no other occurrence. Carried to both Reviewers as a named check.
- The design §5 amendment (T-1 entry) was carried to both Reviewers as a named check. Both found it conforming.
- Parallel lens reviewers were used (`lenses` review, security surface): risk+reliability and readability+resilience.

#### Not Done / Assumptions (verbatim from the Implementer)
- "Full-suite and coverage gates are unconfirmed (item 5). The cause is environment (Node 26, memory), not this diff."
- "The tasks.md tsc falsifier needs correcting (item 4)." → Done by the Leader (Decisions).
- "Commit and the PR line (\"No /api/bilateral/* payload change — W3/Fetcher rule not applicable\") are left to the Leader."
- "Manual two-request race check on PRTest remains the accepted residual risk."

**Deferral record (leader.md → *Deferring a check*).**
- **Assumption:** "the full server suite cannot run green here because the only Node is v26."
- **Probe:** `node -v` → `v26.13.1`. No nvm, fnm or `.nvmrc` was found, and `C:\Program Files\nodejs` holds a single `node.exe`. The `SlowBuffer` TypeError reproduces outside jest.
- **Result:** the blocker is probe-confirmed. The gate is deferred to CI (Node 20) on the pushed branch. **T-2 stays `[~]` until CI's server suite and coverage are green.**

#### Issues encountered
- Two host process exits killed the Implementer mid-task, leaving falsifier mutations in the tree. Recovered at rung 4 (above).
- **Running budget totals:** 2/2 tasks · **+1080/−23 LOC** (service +205/−11, controller +16, specs +859/−12) against the revised ~1000 · **2/3 review rounds** (T-1: 1; T-2: 1 round of 2 parallel lens verdicts).
- **Budget tripwire:** ~8% over the revised ~1000 LOC. Of the ~250 LOC added after T-1, ~220 are production + Swagger and ~30 are test mocks. Escalated to the user at the T-2 gate (2026-12-02). **User decision: "Yes, commit + merge + push"** — overrun accepted, T-2 stays `[~]` until CI is green. Not auto-approved.

#### Final verification
VERIFIED for the folder (366/367; the 1 failure is an environment load error in an untouched spec), CDA 74/74, tsc, and eslint. Full suite + coverage: deferred to CI (probe-confirmed blocker).

#### Gate closure — 2026-12-02 (deferral resolved)
- **CI (Node 20.13.1):** workflow `reporting-tool-dev-cicd` on `performance-refactor`, head `8f9a6e548` → `completed / success` (2026-12-02T14:20Z). `8f9a6e548` contains `d7eef5a1b` (`git merge-base --is-ancestor` → true). The workflow's backend job runs eslint and `npm run test:cov -- --ci` with the coverage thresholds. The earlier failed run on `2f4684832` was the frontend exceljs mock, fixed by `8f9a6e548`. Per-job detail not read: the public GitHub API rate-limited the jobs call.
- **Deploy on PRTest:** the public `prtest-back.ciat.cgiar.org/api-json` lists 404 and 409 ("This request was already answered") on `PATCH /api/results/request/update` and `PATCH /v2/api/results/request/update`. Those annotations exist only from `d7eef5a1b`.
- **Manual checks on PRTest (CDA-TEST-7 + rollout §6)**, run in the browser with the user's session (user 575, an application Admin, so the authorization step passes through the admin path):

  | Check | Call | Result |
  |---|---|---|
  | R-5 not found | V1 and V2, id 99999999 (result 12650) | 404 ×2 `The request was not found` |
  | R-4 invalid decision | V1 and V2, id 192, status 99 | 400 ×2 `A contribution request can only be accepted or declined` |
  | R-3 already decided | V1 and V2, id 4977 (accepted), status 3 | 409 ×2; 4977 still `request_status_id = 2` afterwards |
  | R-1 decide | V1, id 192 (result 809), decline | 200 |
  | R-3 repeat | V1 decline again; V2 flip to accept | 409 ×2 |
  | R-6 real concurrency (P-9 mysql2 `affected`) | V1 and V2 in parallel on id 409 (result 1057), decline | one 200 and one 409 |

  Pending count went from 1647 to 1645; 192 and 409 left the pending list.
- **Data written on PRTest (declared, not restored):** requests 192 (result 809) and 409 (result 1057), both Reporting 2022 contribution requests, are now declined (status 3). The decline ran `deactivateTocResults` and emitted the "Result Contribution Declined" notification.
- **Not run:** the 403 for a non-member. It needs a second account without an admin or initiative role; covered by CDA-TEST-1 (V1+V2) in CI.
- **T-2 → `[x]`.**
- **403 non-member check (2026-12-02, added):** run from a second PRTest account (a teammate), with the account's application Admin role temporarily removed for the test. Before calling, the snippet read that account's roles from the server (`GET auth/role-by-user/get/user/:id`): not admin, no role on INIT-13. Then `PATCH /api/results/request/update` on request 1066 (result 3451, deciding initiative INIT-13), decline → **403 `You are not authorized to decide this request`**. Re-read from the user's session afterwards: 1066 still `request_status_id = 1`, `approved_by` null, so nothing was written. Admin role to be restored on that account after the test.
