# Proposal — Bilateral create fails for a non-CGIAR creator (ITSM-2578)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-2578-bilateral-external-user` |
| Slug | `itsm-2578-bilateral-external-user` — derived from the free-text argument |
| Type | Bug |
| Deliverable | software |
| Stack (detected) | NestJS 11 + TypeORM (`onecgiar-pr-server/package.json`) → `nestjs-expert`; Angular 21 (`onecgiar-pr-client/package.json`) → `angular-developer` (no client change planned) |
| Approval Mode | gated |
| Requirement source | Jira ITSM-2578 (Manuel Almanzar, Alliance — "Error creating KP when the creator has a non-CGIAR email address"), screenshot shared by Santiago 2026-12-21; Teams message from Manuel, 2026-12-17 15:23 UTC, with the exact error text |
| Visual source | none (backend only) |
| Ticket | ITSM-2578 |
| Branch | `bugfix/itsm-2578-bilateral-external-user` (from `origin/staging`) |
| Depends on | none |
| Parallel-safe | yes — touches only `bilateral.service.ts` `findOrCreateUser` and `user.service.ts` `createFull` options |
| Date | 2026-12-21 |

## Intent

`POST /api/bilateral/create` must accept a result whose `created_by` / `submitted_by` has an email outside CGIAR. That is the behaviour it had until February 2026.

## Problem / Current Behavior

- STAR sends a KP with creator `sadie.shelton@uvm.edu`. PRMS answers `Unable to create user account for Sadie.shelton@uvm.edu. Please contact support.` (ticket text and Teams message, 2026-12-17).
- That message is thrown by `BilateralService.findOrCreateUser` (`bilateral.service.ts:1527-1580`) when `UserService.createFull` returns no `id`. **This is not KP-specific.** `findOrCreateUser` runs for every result type, before any handler (`bilateral.service.ts:521`, `:528`). STAR only hit it on a KP.
- For a non-CGIAR email, `createFull` (`user.service.ts:89`) takes `registerExternalUser` (`user.service.ts:150`). If the domain is not in `OTP_ALLOWED_EMAIL_DOMAINS`, that calls `registerInCognitoIfNeeded(dto, skipAllEmails=true)` (`user.service.ts:273`). Because `skipAllEmails` is true, the payload sent to the auth microservice `POST /auth/register` carries `skipWelcomeEmail: true` and **no `emailConfig`** (`user.service.ts:284-285`).
- On the auth microservice (`one-cgiar-microservices`, `origin/main` 6f16514), `RegisterUserDto.emailConfig` is required (`@ValidateNested`, no `@IsOptional`), and `AuthService.registerUser` rejects a missing one with `400 Email configuration is invalid` (`auth.service.ts:283-295`). `skipWelcomeEmail` does not exist on that branch (`git grep skipWelcomeEmail origin/main` → 0 hits). Whether `origin/main` is what runs in PROD is `UNVERIFIED — confirm with Cristian (microservice deploy)`.
- `registerInCognitoIfNeeded` only tolerates "exists" errors (`user.service.ts:340-350`). Any other error becomes a 500 `Error while creating user`. `createFull` catches it and *returns* the error (`user.service.ts:131-133`), so the bilateral `catch` never sees the real cause and logs only `createFull did not return a valid user object`.
- **PROD (`users`, query run by Santiago 2026-12-21):** the last users created by the bilateral path (`last_name = '(external)'`, `is_cgiar = 0`) are dated 2026-02-24 (ids 1467, 1579, 1767, 1829, 1834). None appear after that. Commit `652959a64` (2026-02-25, "Add skipAllEmails option for Bilateral Users") introduced the payload above.
- `sadie.shelton@uvm.edu` already exists in PROD (id 2491, created 2026-12-17 16:30, `last_name = 'Shelton'`, so someone created it by hand). A STAR retry today will find it and pass. The bug remains for the next unknown external email.

## Proposed Outcome

- The bilateral path creates a non-CGIAR user **only in PRMS** (`users` row, `is_cgiar = 0`, guest role), without calling the auth microservice and without sending any email. This matches what it already does for CGIAR users (`skipCgiarAdLookup`).
- A blank or whitespace `name` falls back to `(no name)`, the same as a missing one.
- If user creation fails, the bilateral log records the actual reason returned by `createFull` (no email, token or secret in the log). The consumer still gets the same 400 message.
- User creation from the admin panel (`user.controller.ts:117`, no options) keeps registering in Cognito with the welcome email, unchanged.

## Scope

- `UserService.createFull`: new option (working name `skipCognitoRegistration`) that, for non-CGIAR users, skips `registerInCognitoIfNeeded` and the OTP-domain branch.
- `BilateralService.findOrCreateUser`: pass the new option; blank-name fallback; log `createFull`'s error message when there is no `id`.
- Regression tests: `user.service.spec.ts` (option skips Cognito; without the option, Cognito is still called) and `bilateral.service.spec.ts` (external creator → user created, no microservice call; blank name → `(no name)`).
- Change-log row in `onecgiar-pr-server/docs/bilateral-result-summaries.en.md` stating the fix with **no change to the contract**.

## Non-Goals

- Changing the auth microservice (`RegisterUserDto`, `skipWelcomeEmail`). That is a separate service and the fix does not depend on it.
- Registering bilateral-created externals in Cognito retroactively, or touching the 5 historical `(external)` users or Sadie's user (id 2491).
- Changing the `/api/bilateral/*` payload. The Fetcher and STAR are untouched; the PR states this explicitly (AGENTS.md §6 W3/Bilateral rule).
- Revisiting the `is_cgiar` rule (`/cgiar/` on the domain) or the email lookup.

## Affected Users, Systems, And Specs

| Who / what | Effect |
|---|---|
| STAR / Alliance (Manuel, Fabio) and any bilateral producer | Results with an external creator or submitter are accepted again |
| `api/bilateral` (`findOrCreateUser`, both callers: create `:521/:528`, upsert-by-code `:5164/:5168`) | Fixed |
| `auth/modules/user` (`createFull`) | New opt-in option; default behaviour unchanged |
| Admin panel user creation | Unchanged; must stay that way (regression test) |
| Auth microservice | No longer called from the bilateral path for externals |

## Visual Reference

- Source: None
- Notes: backend-only fix, no UI.

## Bug Diagnosis

### Observed Symptom

`POST /api/bilateral/create` → 400 `Unable to create user account for <email>. Please contact support.` whenever `created_by` or `submitted_by` is a non-CGIAR email that does not yet exist in `users`.

### Reproduction Steps

1. Environment: TEST (or local with the auth microservice reachable at `origin/main`).
2. `POST /api/bilateral/create` with any valid result and `created_by: { name: "X", email: "<new-address>@example.org" }`.
3. Expected: result created, user `(external)` created. Actual: 400 with the message above, and no user or result.
4. Deterministic in a unit test: mock `AuthMicroserviceService.createUser` to throw `HttpException('Email configuration is invalid…', 400)`. `findOrCreateUser` then throws the generic BadRequest. This becomes the red test.

The end-to-end repro in TEST was not run (it would create a Cognito user and a result in TEST). It is planned as the first task of the spec.

### Root Cause (confirmed)

Since `652959a64` (2026-02-25), the bilateral path calls `createFull(..., { skipAllEmails: true })`. For non-CGIAR users, that sends `/auth/register` a payload without `emailConfig`. The auth microservice requires `emailConfig` and rejects the call with 400 (`one-cgiar-microservices` `origin/main` `auth-microservice/src/api/auth/auth.service.ts:283-295`, `dto/register-user.dto.ts:145-147`). PRMS turns that into a 500, `createFull` swallows it, and the bilateral reports a generic error. This is backed by the code on both sides and by the PROD timeline (last bilateral external 2026-02-24, commit 2026-02-25, none since). The microservice's exact response in PROD is `UNVERIFIED — confirm in the PROD logs (Cristian), searching "Email configuration is invalid" / "Error creating user"`. The fix holds whatever the microservice's reason is.

### Blast Radius

| Check | Recorded as | Result |
|---|---|---|
| **Already fixed?** | `git log --all --grep=2578` → 0 hits; `git log --all --since=2026-12-01 -- onecgiar-pr-server/src/auth/modules/user/user.service.ts` → 0 commits; microservice `git grep skipWelcomeEmail origin/main` → 0 (`origin/dev-auth` dde55f5 only has passwordless-domain logic, and still requires `emailConfig`) | Not fixed on any branch |
| **Live path?** | `BilateralController.create` → `BilateralService.create` → `dataSource.transaction` (`bilateral.service.ts:515`) → `findOrCreateUser` (`:521`, `:528`) → `UserService.createFull` (`:1549`) → `is_cgiar = false` branch (`user.service.ts:119`) → `registerExternalUser` (`:150`) → domain not in OTP list (`:166`) → `registerInCognitoIfNeeded` (`:170`) → `_awsCognitoService.createUser` (`:334`) | On the path the error message proves |
| **Siblings on the same state** | 1) upsert-by-code resolver `bilateral.service.ts:5160-5172` (same `findOrCreateUser`) — fixed by the same change. 2) blank `name` → over HTTP `""` is DTO-rejected (`create-bilateral.dto.ts:49-50`), whitespace-only passes and would be stored blank; `""` only reaches `handleNonCgiarUser`'s rejection (`user.service.ts:246`) on a direct call — hygiene, in scope (corrected after judgment-day 2026-12-21). 3) `createFull` swallowing errors as return values (`user.service.ts:133-135`) — logging only, no change to the return contract | 1 and 2 in scope; 3 limited to logging |
| **Downstream consumers** | `user.controller.ts:117` (admin `createFull` without options — must keep Cognito); STAR/Fetcher (contract unchanged); `bilateral.service.spec.ts` / `user.service.spec.ts` (existing `skipAllEmails` tests to update); 5 historical `(external)` users and Sadie (no action) | Admin is protected by a test; specs updated |

- Data integrity: in the failing case the whole transaction rolls back; no partial results are left. Users that `saveUserToDB` creates on its own connection never reached it, because the failure happens earlier, in Cognito.
- Security: bilateral externals will no longer get a Cognito account. They cannot log in to PRMS, which is correct for an external submitter recorded only for authorship. If one of them later needs access, the admin creates it through the usual flow (Cognito "exists" is not a problem because they will not be in Cognito).

### Fix Strategy

Smallest safe fix: opt-in option on `createFull` that skips Cognito, used only by `findOrCreateUser`, plus the blank-name fallback and the error logging. Route: `/akili-specify` (Lite) in **Bug Mode**, with a regression test that is red before the fix and green after. Not `/akili-quick`: it changes logic and an external integration.

## Approach Options

| Option | What | Pros | Cons |
|---|---|---|---|
| **A. Skip Cognito on the bilateral path** (recommended) | New `createFull` option; `findOrCreateUser` uses it | Removes the dependency on the microservice; matches the CGIAR path; small and local | Bilateral externals stop getting a Cognito account (they did before February, with a welcome email that `652959a64` wanted to remove) |
| B. Send `emailConfig` again | Undo the payload change for externals | Restores February behaviour exactly | Sends the welcome email with a temporary password to people who never log in, which is what `652959a64` tried to avoid |
| C. Teach the microservice `skipWelcomeEmail` | Change `RegisterUserDto` / `registerUser` in `one-cgiar-microservices` | Keeps the account in Cognito without an email | Cross-service deploy by Cristian, two repos, slower; ticket open in the meantime |

## Recommended Approach

**A.** It fixes the ticket within this repo alone. It does not depend on anyone being available to deploy the microservice, and it leaves the bilateral path as "PRMS-only users" for both CGIAR and non-CGIAR accounts. C can be done later if anyone needs these externals to have a Cognito account.

## Risks, Dependencies, And Open Questions

| ID | Item |
|---|---|
| R-1 | An external created by bilateral who later asks for access needs an admin to create their account (they will not be in Cognito). Low impact: no PROD external has asked for it. |
| R-2 | The `skipAllEmails` tests in `user.service.spec.ts` assert the current payload; they must be updated, not deleted. |
| OQ-1 | Exact microservice error in PROD (logs, Cristian). Does not block the fix; it does confirm the cause. |
| OQ-2 | Has STAR tried other KPs with externals since 17-dic? If there are queued failures, they need a retry after deploy. |

## Success Criteria

- Unit: an external creator via `findOrCreateUser` creates the user without calling `AuthMicroserviceService.createUser`; blank/whitespace `name` → `first_name = '(no name)'`; admin `createFull` without options still calls Cognito.
- TEST: `POST /api/bilateral/create` with a new external email → 201, user `(external)` with `is_cgiar = 0`.
- PROD after deploy: STAR resends; no new `Unable to create user account` for external emails.

## Next Step

```text
/akili-specify bugfix/itsm-2578-bilateral-external-user
```

Bug Mode: regression test is mandatory (red → green).
