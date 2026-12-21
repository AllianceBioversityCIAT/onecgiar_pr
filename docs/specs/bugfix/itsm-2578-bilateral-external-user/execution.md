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
