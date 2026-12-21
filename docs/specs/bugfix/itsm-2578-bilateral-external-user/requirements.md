# Requirements — Bilateral create accepts a non-CGIAR creator (ITSM-2578)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-2578-bilateral-external-user` |
| Type | Bug |
| Deliverable | software |
| AI Agent | no |
| Depth | Lite · Bug Mode |
| Approval Mode | gated |
| Source | `proposal.md` (approved by Santiago 2026-12-21, option A) · Jira ITSM-2578 |
| Prefix | `BEU` |

## 1. Executive Summary

When `POST /api/bilateral/create` (or the upsert-by-code path) receives a `created_by` / `submitted_by` with a non-CGIAR email that is not yet in PRMS, PRMS SHALL create that user in its own database only. It does not register the user with the auth microservice and sends no email. Today that registration is rejected, so the whole result fails with `Unable to create user account for <email>`. In PROD, no external user has been created by bilateral since 2026-02-24.

## 2. Glossary

| Term | Meaning |
|---|---|
| Bilateral external user | A `users` row created by the bilateral API for a non-CGIAR email: `is_cgiar = 0`, `last_name = '(external)'` |
| Auth microservice registration | `POST /auth/register` on `one-cgiar-microservices/auth-microservice`, which creates the Cognito account |
| Admin user creation | `POST` handled by `user.controller.ts:117` → `createFull(dto, userId)` with no options |

## 3. System Context & Scope

- Entry: `BilateralService.findOrCreateUser` (`bilateral.service.ts:1527`), called on create (`:521`, `:528`) and upsert-by-code (`:5164`, `:5168`).
- Today, for a non-CGIAR email, `UserService.createFull` (`user.service.ts:89`) → `registerExternalUser` (`:121`, `:150`) → `registerInCognitoIfNeeded` (`:170`, `:273`) posts to the microservice without `emailConfig`. The microservice requires it (`one-cgiar-microservices` `origin/main` `auth-microservice/src/api/auth/auth.service.ts:283-295`). Whether that branch is the one deployed in PROD is `UNVERIFIED — confirm at source before relying on it` (owner: Cristian; does not change the fix).
- `createFull` returns errors instead of throwing (`user.service.ts:133-135`). `findOrCreateUser` therefore only logs `createFull did not return a valid user object` and never the actual cause (`bilateral.service.ts:1565-1582`).
- `findOrCreateUser` falls back to `(no name)` only when `name` is null or undefined (`bilateral.service.ts:1540`). Over HTTP, `name: ""` is already rejected by the DTO (`@IsNotEmpty`, `create-bilateral.dto.ts:49-50`, `:84-85`). A whitespace-only name passes both the DTO and `handleNonCgiarUser`'s `!first_name` check (`user.service.ts:246`) and would be stored as blanks. `name: ""` only reaches `handleNonCgiarUser`'s rejection on a direct service call. So FR-2 is data hygiene, not the cause of ITSM-2578.
- **In scope:** `findOrCreateUser`, a new opt-in `createFull` option, and tests.
- **Out of scope:** the auth microservice; the `/api/bilateral/*` payload (unchanged, so the Fetcher and STAR are untouched); the CGIAR path; existing users (including PROD id 2491); the client.

## 4. Personas

| Persona | Change |
|---|---|
| Bilateral producer (STAR / Alliance) | Results with an external creator or submitter are accepted |
| PRMS admin | Creating users from the admin panel stays exactly as today |
| Support (PRMS) | Bilateral logs state why a user could not be created |

## 5. Functional Requirements

### BEU-FR-1 — Bilateral creates external users in PRMS only

When the bilateral API needs a user for a non-CGIAR email that does not exist, the system SHALL create it in PRMS (`is_cgiar = 0`, guest platform role, `last_name = '(external)'`) without calling the auth microservice and without sending any email.

#### Scenario BEU-SC-1 — The failing case (ITSM-2578)

- GIVEN no user exists for `new.person@uvm.edu`
- AND the auth microservice would reject a registration (as `/auth/register` does today without `emailConfig`)
- WHEN the bilateral API resolves `created_by: { name: "Sadie Shelton", email: "new.person@uvm.edu" }`
- THEN a user is created with `is_cgiar = 0`, `first_name = "Sadie Shelton"`, `last_name = '(external)'`, and its id is returned
- AND IT MUST NOT call the auth microservice
- BUT it must NOT send a confirmation, welcome, or validation email

#### Scenario BEU-SC-2 — Existing user unchanged

- GIVEN a user already exists for the email
- WHEN the bilateral API resolves it
- THEN that user is returned and nothing is created, as today

#### Scenario BEU-SC-3 — CGIAR emails unchanged

- GIVEN a new `@cgiar.org` email
- WHEN the bilateral API resolves it
- THEN the user is created as today (`is_cgiar = 1`, no AD lookup, no microservice call, no email)

### BEU-FR-2 — Blank name is treated as missing

The system SHALL use `(no name)` as the first name when the payload `name` is absent, empty, or only whitespace. A non-blank name is stored exactly as sent (no trimming), as today.

#### Scenario BEU-SC-4 — Empty name

- GIVEN `findOrCreateUser` receives `{ name: "   ", email: "new.person@example.org" }` (HTTP-reachable), or `name: ""` on a direct service call (over HTTP the DTO rejects `""` first), with no existing user
- WHEN the bilateral API resolves it
- THEN the user is created with `first_name = '(no name)'`
- BUT it must NOT store a blank first name, nor fail with "Some fields contain errors or are incomplete"

### BEU-FR-3 — Admin user creation keeps registering in Cognito

User creation outside the bilateral path SHALL keep its current behaviour: non-CGIAR users are registered with the auth microservice (unless their domain is in `OTP_ALLOWED_EMAIL_DOMAINS`) and get the confirmation email as today.

#### Scenario BEU-SC-5 — Admin path untouched

- GIVEN an admin creates a non-CGIAR user through `createFull` without options
- WHEN the domain is not OTP-allow-listed
- THEN the auth microservice is called with `emailConfig`, as today
- BUT it must NOT be affected by the new option

### BEU-FR-4 — The real reason is logged

When user creation fails on the bilateral path, the system SHALL log the reason `createFull` returned (its message and status). The consumer keeps receiving the same 400 `Unable to create user account for <email>. Please contact support.`

#### Scenario BEU-SC-6 — Failure is diagnosable

- GIVEN `createFull` returns an error object (no `id`) with message M
- WHEN `findOrCreateUser` handles it
- THEN the bilateral logger records M in the logged message text (first argument), not only inside a stack
- AND the response is the same `BadRequestException` text as today
- BUT it must NOT log tokens, secrets, or the payload body

## 6. Non-Functional Requirements

| Dimension | Target |
|---|---|
| Compatibility | `/api/bilateral/*` request and response unchanged; `createFull` default behaviour unchanged |
| Security | No new credentials; bilateral externals get no login account (correct: they are authorship records) |
| Observability | One `error` log line with the `createFull` message on failure (BEU-FR-4) |
| Data | Created inside the existing `saveUserToDB` flow; no migration |

## 7. Defect Classes → Gates

| Defect class | Gate |
|---|---|
| Option not honoured: microservice still called on the bilateral path | `user.service.spec.ts`: `createFull(nonCgiarDto, id, { skipAllEmails, <new option> })` → `createUser` not called, user saved (red on current code: no option, `createUser` called) |
| Bilateral does not pass the option | `bilateral.service.spec.ts`: `findOrCreateUser` calls `createFull` with the option set (red on current code) |
| Option leaks into the admin path | `user.service.spec.ts`: `createFull(nonCgiarDto, id)` with no options → `createUser` called with `emailConfig` (existing assertions at `:653`, `:671` only check `toHaveBeenCalled`; a new explicit `emailConfig` assertion is required) |
| Blank name stored or rejected | `bilateral.service.spec.ts`: `name: "   "`, `""` and missing → `createFull` receives `first_name '(no name)'`; `" Sadie "` → stored as sent (red for `"   "` on current code: receives `"   "`) |
| Real cause not logged | `bilateral.service.spec.ts`: `createFull` resolves `{ message: M, status: 500 }` → the **first argument** of `logger.error` contains M; thrown text unchanged |
| Type/compile error | `npx tsc --noEmit -p onecgiar-pr-server/tsconfig.json` |
| Works in mocks, not end to end (DB constraint, real `saveUserToDB`) | **No automated check** (`saveUserToDB` is mocked). Substitute: on **TEST** after deploy, `POST /api/bilateral/create` with a new external email → 201 and a `users` row `is_cgiar = 0`, `last_name = '(external)'`; HITL by Santiago |

## 8. Requirement ID Index

| ID | Covered by |
|---|---|
| BEU-FR-1 / SC-1, SC-2, SC-3 | BEU-T-1, BEU-T-2 |
| BEU-FR-2 / SC-4 | BEU-T-2 |
| BEU-FR-3 / SC-5 | BEU-T-1 |
| BEU-FR-4 / SC-6 | BEU-T-2 |
