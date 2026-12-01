# Design: PPU (global admin) edits a result under QA review

## 1. Document Control

| Field | Value |
|---|---|
| Spec | `quality-assurance/ppu-admin-unsubmit-in-qa` |
| Depth | Standard (re-checked in § 12) |
| Requirements | `requirements.md` PAU-R-1 … PAU-R-5, PAU-NFR-1 … 4 |
| Verified at | `onecgiar_pr` `58aa2474b` |
| Revision | r2 — Judgment Day round-1 fixes J-1, J-2, J-3 (+ J-4, J-5, J-6, J-12, J-13), see `judgment.md` |
| Backend route | NestJS: `nestjs-expert` (project Skill Map); no new module, no migration |
| Frontend route | Angular: `angular-developer`; no new screen, one notice text |

## 2. Executive Summary

One rule, applied at every place that enforces the QA lock today: **"In QA locks everyone except an active global admin."** The server answers "active global admin" with **one** shared query helper (DD-1); the client with the role signal it already has (`rolesSE.isAdmin`), which only drives the UI — the server decides. `in_qa` is never written. No migration, no new route, no QA Platform change.

## 3. Architecture Overview

| # | Lock point today | Change |
|---|---|---|
| L1 | Unsubmit UPDATE with `NOT (in_qa = 1 AND v.status = 1)` (`result.repository.ts:281-290`), called by W1/W2 and IPSR (`submissions.service.ts:217, 282`) | Admin (DD-1) → new `unsubmitAsAdmin` (same SET, no QA predicate). Others → today's method |
| L2 | Section-save guard `QaReviewLockGuard` on 48 `@LockedWhileInQa` routes in 24 controller files (`shared/guards/qa-review-lock.guard.ts`) | When the result is In QA, the guard runs the DD-1 helper on `request.user.id` with the `DataSource` it already injects. Admin → pass |
| L3 | **General Information save** refuses In QA inside the service, not by the guard (`results.service.ts:797-806`; routes `results.controller.ts:474, 725`) | Same DD-1 helper on `user.id` (the method already receives `TokenDto`) with the service's `_dataSource`. Admin → continue |
| L4 | Client W1/W2 read-only (`current-result.service.ts:112-116`, re-applied after the role refresh at `:60-75`) and save button (`section-bottom-bar.component.ts:267-281`) | Shared util takes the admin flag (DD-7) |
| L5 | Client IPSR read-only and its post-refresh re-apply (`api.service.ts:158-170`), IPSR detail (`innovation-package-detail.component.ts:40`) | Same util; re-apply reads the admin flag after the refresh (DD-8) |
| L6 | Sidebar: `lockedByQa` = util **or** `inQA && globalVariablesSE.get.in_qa` (`result-sections.service.ts:273-276`), used by Submit (`:283`), Unsubmit (`:303-305`), notice (`:321-323`); `aiReviewDisabled` has its own `inQA && in_qa global && status_id == 1` branch (`:243`) | Both branches skip for admin (DD-7b); admin notice (DD-9) |
| — | Submit (server) | No change: submit does not read `in_qa` (P-4); its role gate already admits the global admin (P-11) |

Out of scope: legacy `panel-menu.component.html` locks (J-8 suspect: no `<app-panel-menu>` tag found; T5 confirms it is unused before closing).

## 4. Extended Directory Structure

No new folders. Files touched:

| Area | File |
|---|---|
| Server | `shared/constants/qa-review-lock.constant.ts` (DD-1 helper + doc), `shared/guards/qa-review-lock.guard.ts`, `api/results/results.service.ts` (General Information), `api/results/result.repository.ts` (`unsubmitAsAdmin`), `api/results/submissions/submissions.service.ts` (2 unsubmit paths), their specs |
| Client | `shared/utils/qa-review-lock.util.ts`, `shared/services/current-result.service.ts`, `shared/services/api/api.service.ts`, `pages/ipsr/pages/innovation-package-detail/innovation-package-detail.component.ts`, `.../section-bottom-bar/section-bottom-bar.component.ts`, `.../result-sections-sidebar/result-sections.service.ts` + `.html`, their specs |
| Docs | `docs/specs/quality-assurance/ppu-admin-unsubmit-in-qa/follow-up-query.sql` (PAU-R-5) |

## 5. Data Model

No change. Reads only: `result.in_qa`, `result.status_id`, `version.status`, `users.active`, `role_by_user` (DD-1), `submission` (PAU-R-5). `in_qa` is never in any SET of this spec (PAU-NFR-2).

## 6. API Design

No new routes. Behavior change on existing ones, for an active global admin only:

| Route | Today while In QA | Active global admin after |
|---|---|---|
| `PATCH unsubmit/:resultId`, `PATCH unsubmit-ipsr/:resultId` | 409 | 200, `status_id 3 → 1`, `in_qa` kept |
| 48 `@LockedWhileInQa` save routes | 409 | as if not In QA |
| General Information save (`results.controller.ts:474`, V2 `:725`) | 409 | as if not In QA |
| `PATCH submit/:resultId`, `submit-ipsr/:resultId` | not blocked by the server (client hides the button) | unchanged server; client shows the button |

Error texts unchanged for everyone else.

## 7. Backend Module Design

- **DD-1 One definition of "active global admin", one helper.** Predicate: the user is active (`users.active > 0`) and, among their **active** `role_by_user` rows with no initiative, action area and center, the lowest `role` is 1. It is the admin branch of `validationRolePermissions` (`RoleByUser.repository.ts:195-217`, the gate unsubmit and submit already pass) **plus** `rbu.active > 0`. Shipped as one exported helper that takes any executor with `.query` (repository or `DataSource`) and is used by L1, L2 and L3. Not reused: `isUserAdmin` (reads the first unordered row, `RoleByUser.repository.ts:20-63`; J-3). Consequence of the stricter `rbu.active`: a user whose only admin row is inactive passes the existing role gate but not the bypass → 409, fail closed. PAU-NFR-1.
- **DD-2 The guard and the General Information service call the helper with the `DataSource` they already inject**, not by injecting `RoleByUserRepository`: the guard is applied through the `LockedWhileInQa` decorator in 24 controller files, and Nest resolves guard dependencies in each host module, so a new constructor dependency would have to be provided in every one of them. `DataSource` is global. Rejected: `ApplicationAdminGuard` composition (throws 403 for non-admins).
- **DD-3 Order: lock check first, admin check only when locked.** Ordinary saves pay nothing. No `request.user` / no `user.id` → non-admin → 409 as today (fail closed). One admin check per request covers multi-result targets (`bodyArrayKey`, lookups): all ids are the caller's request.
- **DD-4 Unsubmit: two repository methods, not a flag.** `unsubmitUnlessUnderQaReview` unchanged; `unsubmitAsAdmin` = same SET, no QA predicate. QIN-R-6 tests stay valid.
- **DD-5 The `submission` row and the justification check are unchanged** (PAU-NFR-4).
- **DD-6 System processes unaffected** (PAU-NFR-3): the guard is only on user routes; the General Information path is a user route.

## 8. Frontend / UX Component Architecture

- **DD-7 `isResultLockedByQaReview(result, isAdmin?)`** returns false when `isAdmin` is true; callers pass `rolesSE.isAdmin`. Missing argument = today's result (locked), so a forgotten caller fails closed.
- **DD-7b The global-variable branches skip for admin too.** In `result-sections.service.ts`, both `lockedByQa`'s `inQA && in_qa global` branch and `aiReviewDisabled`'s `inQA && in_qa global && status_id == 1` branch are false when `rolesSE.isAdmin`.
- **DD-8 Role-refresh race.** First apply runs with the admin flag known at that moment (may be stale or false → locked = fail closed). Both re-applies after the role refresh (W1/W2 `current-result.service.ts:60-75`, IPSR `api.service.ts:162-168`) read `rolesSE.isAdmin` **after** the refresh and set `readOnly` from it: locked for non-admin, **actively editable** (`readOnly = false`, unless another rule — discontinued, AVISA; the closed phase keeps its existing admin rule — keeps it read-only; amended 2026-11-30) for admin. The client flag is UI only; a stale "admin" (cached roles, J-10) can at most open a form the server then refuses.
- **DD-9 Admin notice.** In the sidebar, when the result is In QA and the viewer is admin: "Under QA review. As admin you can unsubmit to apply the PPU changes; submit again when done." Non-admin notice unchanged. Existing notice styling.
- Page mode / environment: existing result-detail sidebar, no layout change.

## 9. Shared Contracts

None. The QA Platform contract (`/qa/results/release`, `qa-intake.repository.ts`) is untouched; it relies on `in_qa = 1` being preserved (P-5). While the PPU has the result unsubmitted (`status_id = 1, in_qa = 1`) a QA release would be refused `not_submitted` (J-7); in the PPU flow QA sends nothing until the last Done, so this is a documented window, not a change.

## 10. Design Decisions (summary)

| DD | Decision | Requirement |
|---|---|---|
| DD-1 | One "active global admin" helper (validationRolePermissions admin branch + `rbu.active`) | PAU-NFR-1 |
| DD-2 | Guard and General Information use the helper via `DataSource` | PAU-R-2 |
| DD-3 | Admin check only when locked; fail closed | PAU-R-1, PAU-R-2 |
| DD-4 | Separate `unsubmitAsAdmin` | PAU-R-1 |
| DD-5 | `submission` row unchanged | PAU-NFR-4 |
| DD-6 | System processes untouched | PAU-NFR-3 |
| DD-7 / 7b | Util takes `isAdmin`; global-variable branches skip for admin | PAU-R-4 |
| DD-8 | Re-apply reads admin after refresh, actively editable for admin | PAU-R-4 |
| DD-9 | Admin-only notice | PAU-R-4 |
| DD-10 | PAU-R-5 as a saved read-only SQL in the spec folder | PAU-R-5 |

**Reversion challenge (Step 2.3).** DD-1…DD-9 lift a delivered guard (QIN-R-6 and the edit lock) for one role. *What does removing it break?* (a) An admin edit during QA steps 1–4 changes Reporting under a running assessment; QA keeps its own snapshot (round-2 membership never reloaded, QA `load-rules.ts`), so the assessment is not corrupted. Accepted with R1. (b) `qa-release.unlocks-editing.spec.ts` stays true. (c) The comments "admins included" (`current-result.service.ts:112`, `api.service.ts:158`, `qa-review-lock.util.ts:8`) become false and are updated.

## 11. Premise Ledger

Count: 12 rows · 10 verified · 2 `UNVERIFIED` (P-8 High, P-12 Low).
Blast-radius triggers: `live-path` (unsubmit / save / open result), `shared-state` (the lock predicate read by the sites in § 3), `consumer` (exported util, guard, helper; pinned by specs).

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | Unsubmit refuses In QA for every role via the UPDATE predicate; both paths call it | location | `result.repository.ts:281-290`; `submissions.service.ts:217, 282` (both judges re-ran) | 58aa2474b | DD-4 wrong target (High) | — |
| P-2 | 48 `@LockedWhileInQa` routes in 24 controller files | shared-state | `grep -rn "@LockedWhileInQa" --include=*.ts onecgiar-pr-server/src \| grep -v spec` → 48 lines, 24 files (both judges) | 58aa2474b | DD-2 scope (High) | — |
| P-3 | `JwtMiddleware` sets `request.user` on every `@LockedWhileInQa` route (no locked route in the excludes) | live-path | `app.module.ts:146-168`; judge A checked `bilateral-center.controller.ts` routes are not excluded | 58aa2474b | DD-3 needs another source (High) | — |
| P-4 | Server submit does not read `in_qa` | existence | `grep -n "in_qa" onecgiar-pr-server/src/api/results/submissions/*.ts` → 0 non-spec hits; `submissions.controller.ts:19,33` no `@LockedWhileInQa` | 58aa2474b | PAU-R-3 needs a server task (Low) | — |
| P-5 | `qaed` release needs `status_id = 3 AND in_qa = 1` | data-env | `api/qa-catalog/qa-intake.repository.ts:150-160` | 58aa2474b | Option A fails (High) | — |
| P-6 | Client admin flag = `application.role_id == 1`, `application` = first role row with `role_level_name = 'Application'` | location | `roles.service.ts:87-90`; `role-by-user.service.ts:105, 138-153` (judges A and B) | 58aa2474b | DD-7 input (Low) | — |
| P-7 | Client flag and server DD-1 helper can disagree for users with several role rows; the server decides, the client is UI only | data-env | refuted-as-equal by both judges (`role-by-user.service.ts:138-153` vs `RoleByUser.repository.ts:195-217`); consequence bounded by DD-3/DD-8 | 58aa2474b | UI shows a button the server refuses, or hides one it allows (Low) | — |
| P-8 | Nicoleta (PPU) is an active global admin per DD-1 | data-env | UNVERIFIED — confirm at source before relying on it (user-stated: "always Nicoleta") | — | Feature does not reach the PPU (High for the outcome) | T7 release step: read-only SELECT of her `role_by_user` rows; owner Santi |
| P-9 | General Information save has its own in-service QA lock, not the guard | location | `results.service.ts:797-806`; routes `results.controller.ts:474, 725`; spec `results.service.qa-lock.spec.ts` (both judges) | 58aa2474b | PAU-R-2 unmet (High) | — |
| P-10 | Sidebar locks also on `inQA && globalVariablesSE.get.in_qa` (Submit, Unsubmit, notice, AI review) | shared-state | `result-sections.service.ts:243, 273-276, 283, 303-305, 321-323`; global set in `app.component.ts:205` (both judges) | 58aa2474b | PAU-R-4 unmet (High) | — |
| P-11 | Unsubmit and submit role gate `validationRolePermissions` admits a user whose lowest null-scope role is 1 | location | `RoleByUser.repository.ts:195-217`; `submissions.service.ts:116, 188` | 58aa2474b | The admin is stopped before the QA check (High) | — |
| P-12 | Legacy `panel-menu.component.html` locks are not rendered | existence | UNVERIFIED — confirm at source before relying on it (judge A: no `<app-panel-menu>` tag found; declared in `result-detail.module.ts:27`) | — | One more client site (Low) | T5 first step: repo-wide search for `app-panel-menu` |

Consumers (copied to tasks): server — 13 controller specs with `overrideGuard(QaReviewLockGuard)` (guard class kept, unaffected), `shared/guards/qa-review-lock.guard.spec.ts`, `api/results/results.service.qa-lock.spec.ts`, `api/qa-catalog/qa-release.unlocks-editing.spec.ts`, submissions specs; client — `shared/utils/qa-review-lock.util.spec.ts`, `result-sections.service.spec.ts`, `result-sections-sidebar.component.spec.ts`, specs of `current-result.service`, `api.service`, `section-bottom-bar`, `innovation-package-detail`.
## 12. Budget (Step 2.4)

| Measure | Estimate |
|---|---|
| Tasks | 7 |
| LOC (code + tests) | ~480 (≈170 server, ≈250 client, ≈60 docs/SQL) |
| Review rounds | 8 |

Depth check: still Standard. Tripwire for `/akili-execute`: stop and escalate past 9 tasks, ~650 LOC or 11 review rounds.

**Re-baselined 2026-11-30 (user decision, `execution.md` budget tripwire):** after 4 of 7 tasks the LOC reached +707, driven by tests (DD-8 race specs). New LOC tripwire: **~1,200**. Tasks and review-round tripwires are unchanged. **Second re-baseline 2026-11-30 (user decision):** after PAU-T-2 and PAU-T-3 the LOC reached +1,298. New LOC tripwire: **~1,400**.
