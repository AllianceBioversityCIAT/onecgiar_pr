# Tasks — Bilateral create accepts a non-CGIAR creator (ITSM-2578)

## 1. Scope

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-2578-bilateral-external-user` |
| Depth | Lite · Bug Mode |
| Inputs | `requirements.md`, `design.md`, `judgment.md` (APPROVED) |
| Branch | `bugfix/itsm-2578-bilateral-external-user` (from `origin/staging` `1cd006938`) |
| Estimated LOC | ~30 prod + ~120 test |

## 2. Pre-flight

- [x] Branch clean except this spec folder; `node_modules` present in `onecgiar-pr-server`.
- [x] Node on PATH (memory: `C:\nvm4w\nodejs`); Jest runs with `--maxWorkers=2`.

## 3. Task list

### BEU-T-1 — `createFull` option `skipCognitoRegistration` (regression-first)

| Field | Value |
|---|---|
| Status | [x] done (PASS 2026-12-21, see execution.md) |
| Size | S |
| Depends on | — |
| Requirements | BEU-FR-1 (SC-1 THEN / AND IT MUST NOT call microservice / BUT no email — service side), BEU-FR-3 (SC-5 THEN / BUT) |
| Design | DD-1, §8, P-1, P-3, P-4, P-11 |
| Skills | `nestjs-expert`, `tdd` |
| Review | `full` — touches the shared user-creation service used by the admin panel; FR-3 must stay intact |

**Scope**

- Backend route: `nestjs-expert` · test-first (`tdd`).
- `user.service.ts`: widen the `createFull` options type (`:92`) and the `registerExternalUser` options type (`:152`) with `skipCognitoRegistration?: boolean`. In `registerExternalUser`, after `handleNonCgiarUser`, when the option is true, return `false` (no confirmation email) without reading the OTP allow-list or calling `registerInCognitoIfNeeded`. Nothing else changes.
- `user.service.spec.ts` (inside `describe('createFull')` `:418`; reset/mock `findOneByEmail`, `saveUserToDB`, `getParam` as the `OTP-T-17` block at `:597` does):
  - (a) non-CGIAR dto + `{ skipAllEmails: true, skipCognitoRegistration: true }` → `createUser` **not** called, `saveUserToDB` called, confirmation email not sent, result has the saved user.
  - (b) same dto + `{ skipAllEmails: true }` only → `createUser` called (today's behaviour kept for any other caller).
  - (c) admin path, no options, domain not OTP-listed → `createUser` called with a payload containing `emailConfig` (explicit; `:653`/`:671` only assert `toHaveBeenCalled`).

**Verification**

- `cd onecgiar-pr-server && npx jest src/auth/modules/user --silent --reporters=summary --maxWorkers=2`
- `npx tsc --noEmit -p onecgiar-pr-server/tsconfig.json` and `npx eslint src/auth/modules/user/user.service.ts --quiet`

| Verification field | Value |
|---|---|
| Falsifier | (1) Revert the `registerExternalUser` early return → test (a) red: `expect(createUser).not.toHaveBeenCalled()` fails. (2) Mutation: honour the option on every call (ignore the flag) → tests (b) and (c) red. (3) Mutation: return before `handleNonCgiarUser` → an extra case with empty names + option expects the "Some fields contain errors" error → red. (4) Pass `skipCognitoRegistration: 'yes'` → `tsc` red. All executed after the change and quoted in `execution.md` |
| Red run | Baseline at `1cd006938`: `grep -c skipCognitoRegistration user.service.ts` → `0`. Test (a) is greenfield: `predicted — greenfield artifact (observed in BEU-T-1)`; write (a) first, run it on unchanged code and quote the assertion-level red (`expect(jest.fn()).not.toHaveBeenCalled()` … `Number of calls: 1`) before the fix |
| Disqualifier | A red from a missing mock (`getParam` undefined, `findOneByEmail` not stubbed) is not a red. A test (a) that never reaches `registerExternalUser` (e.g. dto with `is_cgiar: true` or a CGIAR email) passes for the wrong reason: assert `saveUserToDB` was called with `is_cgiar: false`. (b)/(c) green while `createUser` is mocked to throw would mean the error path is tested, not the call — mock it resolved |
| Consumers | Callers of `createFull` (P-3): `bilateral.service.ts:1549` (BEU-T-2), `user.controller.ts:117` (must stay unchanged — tests b/c). Specs: `user.service.spec.ts` `:418-680`, `user.controller.spec.ts` (mocks the service; untouched) |

**Done criteria**

- [x] Assertion-level red of (a) quoted before the fix; falsifiers 1–4 executed and quoted after.
- [x] Targeted Jest, `tsc`, eslint green.
- [x] No change to `registerInCognitoIfNeeded`, `handleCgiarUser`, or the default (no-options) path.

### BEU-T-2 — `findOrCreateUser`: pass the option, blank-name fallback, real cause in the log (regression-first)

| Field | Value |
|---|---|
| Status | [x] done (PASS 2026-12-21; TEST HITL H-1 pending, owner Santiago) |
| Size | S |
| Depends on | BEU-T-1 |
| Requirements | BEU-FR-1 (SC-1 caller side, SC-2, SC-3), BEU-FR-2 (SC-4 THEN / BUT), BEU-FR-4 (SC-6 THEN / AND / BUT) |
| Design | DD-2, DD-3, DD-4, P-2, P-5, P-12 |
| Skills | `nestjs-expert`, `tdd` |
| Review | `checklist` — one private method; contract and admin path already covered by BEU-T-1 |

**Scope**

- Backend route: `nestjs-expert` · test-first (`tdd`).
- `bilateral.service.ts` `findOrCreateUser` (`:1527`):
  - `createFull` call (`:1549`) options become `{ skipCgiarAdLookup: true, skipAllEmails: true, skipCognitoRegistration: true }`.
  - `first_name` (`:1540`): the payload `name` as sent when it is a string with non-whitespace content, otherwise `(no name)`; no trimming.
  - No-`id` branch (`:1565-1569`) and `catch` (`:1575-1579`): the first argument of `logger.error` includes `createFull`'s `message` and `status` (not `response`). Add no new email/payload to the text; keep the thrown `BadRequestException` text byte-identical.
- `bilateral.service.spec.ts` (next to the test at `:1075`, `makeService` stub `createFull: jest.fn()` at `:107`):
  - (a) new external email, `createFull` resolves `{ id: 77 }` → returns id 77; `createFull` called with `is_cgiar: false`, `last_name: '(external)'`, and options containing `skipCognitoRegistration: true`.
  - (b) `name: "   "`, `name: ""`, missing name → `first_name: '(no name)'`; `name: " Sadie "` → `first_name: " Sadie "`.
  - (c) existing user → returned, `createFull` not called (SC-2).
  - (d) `@cgiar.org` new email → `is_cgiar: true`, same options (SC-3).
  - (e) `createFull` resolves `{ message: 'Email configuration is invalid', status: 500 }` → rejects with `BadRequestException('Unable to create user account for <email>. Please contact support.')` and `logger.error`'s first argument contains `Email configuration is invalid` and `500`.
- `onecgiar-pr-server/docs/bilateral-result-summaries.en.md`: change-log row "ITSM-2578 — bilateral external users are created in PRMS only; no request/response change".

**Verification**

- `cd onecgiar-pr-server && npx jest src/api/bilateral/bilateral.service.spec.ts --silent --reporters=summary --maxWorkers=2`
- `npx tsc --noEmit -p onecgiar-pr-server/tsconfig.json` and `npx eslint src/api/bilateral/bilateral.service.ts --quiet`
- HITL (Santiago, **TEST**, after deploy): `POST /api/bilateral/create` with a new external email in `created_by` → 201; `SELECT id, email, is_cgiar, first_name, last_name FROM users WHERE email = '<that email>'` (**TEST**) → one row, `is_cgiar = 0`, `last_name = '(external)'`. Also settles P-7 in practice (no microservice call).

| Verification field | Value |
|---|---|
| Falsifier | (1) Revert the options change → test (a) red on `skipCognitoRegistration: true`. (2) Mutation: keep `?? '(no name)'` → test (b) red for `"   "` (receives `"   "`). (3) Mutation: add `.trim()` → test (b) red for `" Sadie "`. (4) Mutation: log M only via `error.stack` → test (e) red on the first-argument assertion. (5) Change the thrown text → test (e) red. Executed after the change and quoted |
| Red run | Baseline at `1cd006938`: `grep -c skipCognitoRegistration bilateral.service.ts` → `0`; `:1540` is `first_name: userData.name ?? '(no name)'`. Tests (a), (b), (e) are greenfield: `predicted — greenfield artifact (observed in BEU-T-2)`; write them first and quote their assertion-level reds before the fix |
| Disqualifier | A red caused by `makeService` setup (repository stubs, `adminUser` undefined) is not a red. Test (e) asserting `toHaveBeenCalled()` without the first-argument content passes under mutation 4 — not evidence. A green on (a) that does not assert the options object passes under mutation 1 — not evidence. The HITL TEST check is the only proof against a real DB; without it the task is reported as "unit-verified, TEST pending", not done |
| Consumers | `findOrCreateUser` call sites (P-2): `bilateral.service.ts:521`, `:528`, `:5164`, `:5168` — unchanged signature. Specs that stub it (`bilateral.service.spec.ts:407`, `:4357`, `:5176`, `:5190` real method) must stay green. Contract readers: STAR / Fetcher (no change — PR states it, AGENTS.md §6) |

**Done criteria**

- [x] Assertion-level reds of (a), (b), (e) quoted before the fix; falsifiers 1–5 executed and quoted after.
- [x] Full `bilateral.service.spec.ts` green, plus `tsc` and eslint.
- [x] Change-log row added; payload sections untouched.
- [x] HITL TEST result recorded in `execution.md` (or recorded as pending with owner Santiago).

## 4. Dependency graph

`BEU-T-1` → `BEU-T-2`.

## 5. Coverage (scenario/clause → task)

| Clause | Owner |
|---|---|
| SC-1 THEN (user created, `is_cgiar = 0`, `(external)`, id returned) | BEU-T-2 (a) + HITL TEST |
| SC-1 AND IT MUST NOT call the microservice | BEU-T-1 (a) (service) + BEU-T-2 (a) (option passed) |
| SC-1 BUT no email | BEU-T-1 (a) (confirmation email not sent) |
| SC-2 existing user | BEU-T-2 (c) |
| SC-3 CGIAR unchanged | BEU-T-2 (d) |
| SC-4 THEN `(no name)` / BUT no blank stored, no rejection | BEU-T-2 (b) |
| SC-5 THEN (`emailConfig` sent) / BUT option does not leak | BEU-T-1 (b), (c) |
| SC-6 THEN (M in first arg) / AND same 400 / BUT no tokens/secrets/payload | BEU-T-2 (e) + Reviewer reads the new log text |
| NFR compatibility / data | BEU-T-2 change-log row; no migration |

## 6. Rollout

Commit on the bugfix branch → merge to `staging` (team flow; no PR into staging) → release PR `staging → master`. PR text: `/api/bilateral/*` unchanged, Fetcher untouched. After PROD deploy: ask STAR (Manuel) to resend any failed KPs; reply on ITSM-2578.

## 7. Roll-back

Revert the commits; no data or migration. Users created meanwhile stay as valid PRMS-only users.
