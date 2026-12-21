# Design — Bilateral create accepts a non-CGIAR creator (ITSM-2578)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-2578-bilateral-external-user` |
| Depth | Lite · Bug Mode |
| Requirements | `requirements.md` (approved 2026-12-21) |
| Verified at | `1cd006938` (`origin/staging`) |
| Skills | `nestjs-expert` (Skill Map), `tdd`, `systematic-debugging` |
| Backend route | `nestjs-expert` — service-level option + caller change, no new module |

## 1. Executive Summary

`UserService.createFull` gets one opt-in option that, for non-CGIAR users, skips the auth-microservice registration (and the OTP-domain branch that only decides that registration). `BilateralService.findOrCreateUser` passes it. Two more changes in `findOrCreateUser`: it treats a blank name as missing, and it carries `createFull`'s error message into the log. Without the option, every other caller behaves exactly as today.

## 2. Architecture Overview

```
BilateralService.findOrCreateUser            (bilateral.service.ts:1527)
  ├─ name: blank → '(no name)'               (DD-3)
  └─ UserService.createFull(dto, adminId, { skipCgiarAdLookup, skipAllEmails, skipCognitoRegistration })   (DD-2)
       ├─ is_cgiar = 1 → unchanged
       └─ is_cgiar = 0 → registerExternalUser
            ├─ handleNonCgiarUser (name check, role_platform = 2)  — unchanged
            ├─ skipCognitoRegistration → return "no email"         (DD-1, new)
            └─ else OTP-domain check / registerInCognitoIfNeeded   — unchanged
       └─ saveUserToDB                                              — unchanged
  └─ no id → log createFull message/status, throw same 400          (DD-4)
```

## 3. Directory Structure

No new files. Touched:

| File | Change |
|---|---|
| `onecgiar-pr-server/src/auth/modules/user/user.service.ts` | `createFull` options type + `registerExternalUser` early return |
| `onecgiar-pr-server/src/api/bilateral/bilateral.service.ts` | `findOrCreateUser`: option, blank-name fallback, error log |
| `onecgiar-pr-server/src/auth/modules/user/user.service.spec.ts` | Regression + admin-path tests |
| `onecgiar-pr-server/src/api/bilateral/bilateral.service.spec.ts` | Regression tests for `findOrCreateUser` |
| `onecgiar-pr-server/docs/bilateral-result-summaries.en.md` | Change-log row "no contract change" |

## 4. Data Model

No change. The user is written by the existing `saveUserToDB` (`user.service.ts:356`). No migration.

## 5. API Design

`/api/bilateral/*`: request and response unchanged. The 400 text on failure is unchanged (BEU-FR-4).

## 6. Backend Module Design — Design Decisions

| DD | Decision | Req | Rejected alternative |
|---|---|---|---|
| DD-1 | New `createFull` option `skipCognitoRegistration` (boolean, default false). In `registerExternalUser`, after `handleNonCgiarUser`, when the option is true, return "do not send confirmation email" and skip the OTP-domain lookup and `registerInCognitoIfNeeded`. Same placement as the CGIAR `skipCgiarAdLookup` branch. | FR-1, FR-3 | Reuse `skipAllEmails` to also mean "no Cognito": it would change the meaning of an existing flag silently. Send `emailConfig` again (proposal B): emails people who never log in. |
| DD-2 | `findOrCreateUser` passes `{ skipCgiarAdLookup: true, skipAllEmails: true, skipCognitoRegistration: true }`. Both callers (create `:521/:528`, upsert `:5164/:5168`) get it because they share the method. | FR-1 | Per-caller option: no caller needs Cognito. |
| DD-3 | First name = payload `name` exactly as sent when it is a string with non-whitespace content; otherwise (absent, non-string, empty or whitespace-only) `(no name)`. Stored names are not trimmed, so CGIAR and normal names stay as today (judgment J-4). `last_name` stays `(external)`. Over HTTP `""` is DTO-rejected; the reachable blank case is whitespace-only (P-12). | FR-2 | Relax `handleNonCgiarUser`: it also guards the admin form. |
| DD-4 | When `createFull` returns no `id`, its `message` and `status` (never its `response`, which can nest the microservice error) are written into the **first argument** of `logger.error`, so they show without reading the stack (judgment J-3). The new text adds no email or payload. The email already in the existing Error/log text (`bilateral.service.ts:1567`, `:1577`) is pre-existing and left as is (out of scope). The thrown `BadRequestException` text is unchanged. | FR-4 | Make `createFull` throw: it changes the return contract for the admin controller. |

**Reversion challenge (Step 2.3):** DD-1 removes the Cognito registration that bilateral externals got before 2026-02-25. Question: *what does removing it break?*

- A bilateral external who later needs to log in has no Cognito account. Because the PRMS row already exists, admin `createFull` refuses them ("The user already exists", `user.service.ts:97-103`). `updateUserStatus` / `updateUserRoles` do not register in Cognito: `grep -n "registerInCognitoIfNeeded" user.service.ts` → only `:170`.
- Weight: since 2026-02-25 bilateral has created **no** externals, so today none of them has an account either. Before February, all of them got a temporary-password email they had never asked for.
- Decision: accepted as **R-1**. Workaround: support registers the person directly in the auth microservice (Cristian). No design change.

## 7. Frontend

None.

## 8. Shared Contracts

`createFull` options type gains one optional field. Additive; existing callers compile unchanged.

## 9. Premise Ledger

Count: 10 verified · 2 UNVERIFIED (0 High, 2 Low).
Blast-radius triggers: `live-path` (bilateral create action), `shared-state` (`findOrCreateUser` shared by two flows), `consumer` (exported `createFull` signature).

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | The failing request reaches `registerInCognitoIfNeeded` | live-path | `BilateralController.create` → `BilateralService.create` → `dataSource.transaction` (`bilateral.service.ts:515`) → `findOrCreateUser` (`:521`) → `createFull` (`:1549`) → branch `is_cgiar = false` (`user.service.ts:120-124`) → `registerExternalUser` → domain not OTP-listed (`:166`) → `registerInCognitoIfNeeded` (`:170`) → `createUser` (`:335`) | 1cd006938 | DD-1 targets the wrong branch — High | — |
| P-2 | `findOrCreateUser` has exactly two call flows, and both need the fix | shared-state | `grep -n "findOrCreateUser(" onecgiar-pr-server/src --include=*.ts -r` (non-spec) → `bilateral.service.ts:521, 528, 1527 (def), 5164, 5168` | 1cd006938 | DD-2 misses a caller — Low | — |
| P-3 | `createFull` has two production callers: bilateral and the admin controller | consumer | `grep -rn "\.createFull(" onecgiar-pr-server/src --include=*.ts` (non-spec) → `bilateral.service.ts:1549`, `user.controller.ts:117` | 1cd006938 | FR-3 protection covers the wrong caller — High | — |
| P-4 | Only `createFull` registers in Cognito | location | `grep -n "registerInCognitoIfNeeded\|_awsCognitoService\." user.service.ts` → `:170` (call), `:273` (def), `:335` | 1cd006938 | R-1 workaround wrong — Low | — |
| P-5 | `createFull` returns errors instead of throwing | other | `user.service.ts:133-135` `catch → return this._handlersError.returnErrorRes({ error })` | 1cd006938 | DD-4 must catch, not read the return — Low | — |
| P-6 | The microservice requires `emailConfig` and has no `skipWelcomeEmail` | data-env | `one-cgiar-microservices` `git show origin/main:auth-microservice/src/api/auth/auth.service.ts` → `:283-295`; `git grep -n skipWelcomeEmail origin/main -- auth-microservice/src` → 0 hits | microservices 6f16514 | Root cause is something else in the microservice; fix still removes the call — Low | — |
| P-7 | The deployed microservice is `origin/main` | data-env | UNVERIFIED — confirm at source before relying on it | — | Same as P-6 — Low | PROD logs / Cristian; HITL TEST check after deploy |
| P-8 | No bilateral external created in PROD after 2026-02-24 | data-env | UNVERIFIED — confirm at source before relying on it (`user-stated`: PROD query screenshot by Santiago 2026-12-21) | — | Regression date wrong; fix unchanged — Low | Santiago (query already run) |
| P-9 | No existing test pins the `skipAllEmails` payload or the Cognito call from bilateral | other | `grep -rn "skipAllEmails\|skipCgiarAdLookup\|skipWelcomeEmail" onecgiar-pr-server/src --include=*.spec.ts` → 0 hits | 1cd006938 | Extra spec updates in T-1 — Low | — |
| P-11 | No flow other than `createFull` assumes an external user exists in Cognito | other | `user.service.ts:1593-1610` (`deactivateExternalUser`, DB only); `:1617-1679` (`createOrUpdateUserFromAuthProvider` accepts an existing PRMS row); `createUser` called only at `:335` (re-run by both judges) | 1cd006938 | R-1 would hide a broken flow — Low | — |
| P-12 | Over HTTP the DTO rejects `name: ""`; whitespace-only passes | data-env | `create-bilateral.dto.ts:49-50`, `:84-85` (`@IsNotEmpty()` on `name`) | 1cd006938 | SC-4 HTTP wording — Low | — |
| P-10 | Not fixed on any branch | existence | `git log --all --grep=2578` → 0; `git log --all --since=2026-12-01 -- onecgiar-pr-server/src/auth/modules/user/user.service.ts` → 0 | 1cd006938 | Spec unnecessary — High | — |

## 10. Budget

| Metric | Expected |
|---|---|
| Tasks | 2 |
| LOC | ~30 production + ~120 test |
| Review rounds | 1 per task |
