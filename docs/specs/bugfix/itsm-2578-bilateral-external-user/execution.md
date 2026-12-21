# Execution — Bilateral create accepts a non-CGIAR creator (ITSM-2578)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-2578-bilateral-external-user` |
| Branch | `bugfix/itsm-2578-bilateral-external-user` (from `origin/staging` `1cd006938`) |
| Approval Mode | gated |
| Leader | `opus` (Claude Code) |
| Implementer / Reviewer wrappers | `.claude/agents/akili-implementer.md` / `akili-reviewer.md` |
| Persona drift | `akili doctor --agents` 2026-12-21: no blocking drift |
| Started | 2026-12-21 |

## Task Execution History

### BEU-T-1 — `createFull` option `skipCognitoRegistration` — PASS

| Field | Value |
|---|---|
| Date | 2026-12-21 |
| Final status | PASS (attempt 1) |
| Implementer attempts | 1 |
| Effort | medium |
| Skills assigned | `nestjs-testing`, `tdd` (Skill Map's `nestjs-expert` is not installed; `nestjs-testing` is the nearest installed skill — Leader deviation) |
| Requirements covered | BEU-FR-1 (SC-1 service side: no microservice call, no email), BEU-FR-3 (SC-5) |

**Attempt 1**

- Files changed: `onecgiar-pr-server/src/auth/modules/user/user.service.ts` (+14/−2), `onecgiar-pr-server/src/auth/modules/user/user.service.spec.ts` (+99).
- Change: `skipCognitoRegistration?: boolean` added to the `createFull` and `registerExternalUser` options types (+ JSDoc on `createFull`); in `registerExternalUser`, right after `handleNonCgiarUser`, `if (options?.skipCognitoRegistration) { return false; }`. New `describe('BEU-T-1: skipCognitoRegistration option')` inside `describe('createFull')`: tests (a), (b), (c) and the empty-names case.
- Baseline: `grep -c skipCognitoRegistration user.service.ts` → `0` before, `4` after.
- Red before fix (types widened only, test (a) written first):
  ```
  × (a) creates the user in PRMS only: no Cognito call, no email
  expect(jest.fn()).not.toHaveBeenCalled()
  Expected number of calls: 0
  Received number of calls: 1
  1: {"email": "new.person@uvm.edu", "firstName": "Sadie Shelton", "lastName": "(external)", "skipWelcomeEmail": true, "username": "new.person@uvm.edu"}
  ```
- Falsifiers (executed after the change, each restored):
  1. Early return disabled → (a) red: `Expected number of calls: 0 / Received number of calls: 1`.
  2. Flag ignored, always honoured → (b) red: `Expected number of calls: >= 1 / Received number of calls: 0`; (c) red: `Expected: ObjectContaining {"emailConfig": Any<Object>}`.
  3. Early return moved before `handleNonCgiarUser` → only the empty-names case red.
  4. `skipCognitoRegistration: 'yes'` → `src/auth/modules/user/user.service.spec.ts(725,34): error TS2322: Type 'string' is not assignable to type 'boolean'.`
- Implementer verification: `npx jest src/auth/modules/user --silent --reporters=summary --maxWorkers=2` → `Test Suites: 3 passed, 3 total / Tests: 59 passed, 59 total`; `npx tsc --noEmit -p tsconfig.json` → clean; `npx eslint src/auth/modules/user/user.service.ts --quiet` → clean.
- Evidence re-run (Leader-inline, non-author): **VERIFIED** — same commands → `Test Suites: 3 passed, 3 total`, `Tests: 59 passed, 59 total`, tsc OK, eslint OK.
- Reviewer verdict: **PASS** — matches DD-1, FR-1/SC-1 (service side), FR-3/SC-5; `createFull` forwards `options` to `registerExternalUser` (`user.service.ts:126-129`), early return at `:166-168`; admin caller `user.controller.ts:117` unchanged with no options; `registerInCognitoIfNeeded` / `handleCgiarUser` untouched; red is behavioural, not setup.
- runtime events: none

ADVISORY (4R, non-gating):

- RELIABILITY: in (a) the no-email assertion is also satisfied by `skipAllEmails: true`; the no-Cognito assertion carries the FR-1 proof. A case with `{ skipCognitoRegistration: true }` alone would pin the `return false` for email too. Recorded only.
- READABILITY: `registerExternalUser` JSDoc (`user.service.ts:152`) documents only `options.skipAllEmails`. Recorded only.
- RISK: R-1 (externals created with the flag have no Cognito account; admin `createFull` later refuses them as "already exists") — already accepted in design §6.

spawns: implementer 19 calls, 127728 tokens, ended complete; reviewer 6 calls, 66097 tokens, ended complete

Decisions made: Skill deviation above. No execute-time spec edits.

Issues encountered: Implementer's first scripted edits failed (Python not installed; CRLF mismatch in a Node edit); switched to the Edit tool, no stray changes. Jest printed a pre-existing "worker process has failed to exit gracefully" warning; not investigated (out of scope).

Running totals vs budget (design §10): tasks 1/2 · LOC 14 prod + 99 test (budget ~30 + ~120) · review rounds 1 (budget 1 per task) — within budget.

Final verification: green (Jest 59/59, tsc, eslint).

### BEU-T-2 — `findOrCreateUser`: option, blank-name fallback, real cause in the log — PASS

| Field | Value |
|---|---|
| Date | 2026-12-21 |
| Final status | PASS (attempt 1) — unit-verified, **TEST HITL pending** (owner Santiago) |
| Implementer attempts | 1 |
| Effort | medium |
| Skills assigned | `nestjs-testing`, `tdd` (same Skill Map deviation as BEU-T-1) |
| Requirements covered | BEU-FR-1 (SC-1 caller side, SC-2, SC-3), BEU-FR-2 (SC-4), BEU-FR-4 (SC-6) |

**Attempt 1**

- Files changed: `onecgiar-pr-server/src/api/bilateral/bilateral.service.ts` (+12/−4), `onecgiar-pr-server/src/api/bilateral/bilateral.service.spec.ts` (+123), `onecgiar-pr-server/docs/bilateral-result-summaries.en.md` (+1 change-log row, payload sections untouched).
- Change: `createFull` options `{ skipCgiarAdLookup: true, skipAllEmails: true, skipCognitoRegistration: true }`; `first_name` = `name` as sent when it is a non-blank string, else `(no name)` (no trimming); no-`id` branch folds `message=<M>, status=<S>` into the inner `Error`; the `catch` first argument of `logger.error` is now `Failed to create user for email <email>: message=<error.message>, status=<error.status ?? 'n/a'>`, stack stays second; thrown `BadRequestException` text unchanged. New `describe('findOrCreateUser PRMS-only creation (ITSM-2578, BEU-FR-1/2/4)')`, 9 tests.
- Reds before fix (unchanged code):
  - (a)/(d): `toHaveBeenCalledWith` diff `- "skipCognitoRegistration": true,`
  - (b) `"   "`: `Expected: "(no name)"  Received: "   "`; `""`: `Expected: "(no name)"  Received: ""`
  - (e) both variants: `Expected substring: "Email configuration is invalid"  Received string: "Failed to create user for email ext@partner.org:"`
  - Missing name, `" Sadie "`, SC-2 green on unchanged code (expected — characterisation)
- Falsifiers (after change, each restored from backup; `diff` identical):
  1. Option line removed → SC-1, SC-3 red `- "skipCognitoRegistration": true,`
  2. `userData.name != null` → `Expected: "(no name)" Received: "   "` / `Received: ""`
  3. `.trim()` added → `Expected: " Sadie " Received: "Sadie"`
  4. Stack-only logging → both SC-6 red `Received string: "Failed to create user for email ext@partner.org: see stack"`
  5. Thrown text changed → `Expected message: "Unable to create user account for ext@partner.org. Please contact support." Received message: "Could not create account for ext@partner.org. Please contact support."`
- Implementer verification: `npx jest src/api/bilateral/bilateral.service.spec.ts --silent --reporters=summary --maxWorkers=2` → 301/301; `npx tsc --noEmit -p tsconfig.json` → exit 0; `npx eslint src/api/bilateral/bilateral.service.ts --quiet` → exit 0.
- Evidence re-run (Leader-inline, non-author): **VERIFIED** — `Test Suites: 1 passed, 1 total`, `Tests: 301 passed, 301 total`, tsc OK, eslint OK; no leftover backup files.
- Reviewer verdict: **PASS** — DD-2/3/4, FR-1/2/4 met term by term; DD-4 on the no-`id` path satisfied (M and `status=500` reach the first argument via `error.message`; `.response` never read); catch path adds nothing sensitive (message was already in the logged stack); 400 text byte-identical; call sites unchanged; tests meet every disqualifier.
- runtime events: none

Not Done / Assumptions (Implementer, verbatim in substance):

- HITL TEST check not run (after deploy, owner Santiago) — allowed by done criteria as pending.
- No-`id` branch logs once (in the catch); the real status is in the message text and the catch's own `status=` reads `n/a` for that Error — chosen over a second inner `logger.error` to avoid a double log.
- Log adds only message and status; the email in log/Error text is pre-existing (DD-4).

ADVISORY (4R, non-gating):

- READABILITY: no-`id` log line is noisy — `...: message=User creation failed: ... for email=X (message=M, status=500), status=n/a`, email appears twice. A typed error or a local the catch reads would give `Failed to create user for email X: message=M, status=500`. Recorded only.
- RELIABILITY: a non-string `message` would log `[object Object]`; cannot happen today (`returnErrorRes` gives a string). Recorded only.
- RISK: the second SC-6 variant rejects with a plain object, so the `error.stack` branch with a thrown `Error` is covered only by the no-`id` variant. Recorded only.

spawns: implementer 33 calls, 142462 tokens, ended partial (HITL pending, allowed); reviewer 4 calls, 48383 tokens, ended complete

Decisions made: none beyond the Implementer's logging choice above. No execute-time spec edits. AGENTS.md §6 W3/Bilateral rule: payload unchanged → change-log row only; the PR must say "`/api/bilateral/*` unchanged, Fetcher untouched".

Running totals vs budget (design §10): tasks 2/2 · LOC 26 prod + 222 test (budget ~30 + ~120; test LOC over by ~100 — 13 tests vs the planned ~8, no tripwire on test volume, prod within) · review rounds 2 (budget 1 per task) — within budget.

Final verification: green (Jest 301/301, tsc, eslint). TEST HITL pending.

## Pending HITL

| ID | Check | Env | Owner |
|---|---|---|---|
| H-1 | After deploy: `POST /api/bilateral/create` with a new external email in `created_by` → 201; `SELECT id, email, is_cgiar, first_name, last_name FROM users WHERE email = '<that email>'` → one row, `is_cgiar = 0`, `last_name = '(external)'`. Also settles P-7 in practice | **TEST** | Santiago |

## Summary

Both tasks PASS on the first attempt (no reworks, no checkpoints, no waivers, no skips). Bilateral now creates non-CGIAR creators/submitters in PRMS only (no auth microservice call, no email); admin user creation unchanged; blank names become `(no name)`; the real `createFull` failure reason is logged. `/api/bilateral/*` request/response unchanged. Left: H-1 on TEST after deploy, merge to `staging`, release PR `staging → master`, then `/akili-validate`.
