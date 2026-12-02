# Tasks: PPU (global admin) edits a result under QA review

## 1. Scope of this task list

- **Module / feature:** `quality-assurance` / `ppu-admin-unsubmit-in-qa`
- **Linked spec:** `requirements.md` + `design.md` (r2, `judgment.md` APPROVED) in this folder
- **Owner / driver:** Santi (business). Implementation: PRMS back + front
- **Status:** `complete for code` (PAU-T-1…T-6 done; PAU-T-7 partial: step 5 deferred to the new QA timeline, step 6 pending a DB run)
- **Budget (design § 12):** 7 tasks · ~480 LOC · 8 review rounds. Tripwire: 9 tasks, ~650 LOC (re-baselined to ~1,200 then ~1,400 on 2026-11-30, see `design.md` § 12), 11 rounds.
- **Branch:** own branch from `staging` (per root `AGENTS.md`); never on `qa-development-2026-ss` with its uncommitted portfolio-overview work.

## 2. Pre-flight checklist

- [x] `requirements.md` approved (Santi, 2026-11-30)
- [x] `design.md` approved (Judgment Day, `judgment.md`)
- [x] P-8 (Nicoleta is an active global admin; confirmed by the user 2026-11-30) — not blocking code; blocking release (PAU-T-7)
- [x] No migration in this spec
- [x] No conflicting in-flight spec on the unsubmit / QA lock (searched `docs/specs/` for `qa-review-lock`, `unsubmit`: only archived `quality-assurance--qa-intake`)

## 3. Task list

### `PAU-T-1` — One "active global admin" helper (server)

- [x] **Status:** done 2026-11-30, Reviewer PASS (see `execution.md`)

- **Type:** server
- **Description:** Add one exported helper that answers "is this user an active global admin?" for any executor with `.query` (repository or `DataSource`): user active, and among the user's **active** `role_by_user` rows with no initiative, action area and center, the lowest `role` is 1 (design DD-1). Document next to the QA lock constant that it is the only definition for the QA lock bypass.
- **Implements:** PAU-NFR-1; enables PAU-R-1, PAU-R-2
- **Design refs:** DD-1, DD-2, P-7, P-11
- **Files (expected):** `onecgiar-pr-server/src/shared/constants/qa-review-lock.constant.ts` (or a sibling `shared/utils/` file), its spec
- **Depends on:** — · **Blocks:** PAU-T-2, PAU-T-3
- **Estimate:** S
- **Backend route:** `nestjs-expert` · test-first (`tdd`) · project conventions (raw SQL with bound params, as `RoleByUser.repository.ts`)
- **Review:** full — authorization predicate
- **Tests:** spec with a stub executor: (a) one active role-1 null-scope row → true; (b) role-1 row inactive only → false; (c) role-1 row with an initiative → false; (d) user inactive → false; (e) active role 1 + active role 2 null-scope → true; (f) no rows → false; (g) the SQL binds `userId` (no interpolation).
- **Verification:**
  - **Falsifier:** drop `rbu.active > 0` from the predicate → case (b) goes green-to-red; drop the null-scope conditions → case (c) red.
  - **Red run:** `npx jest src/shared --testPathPattern qa-review-lock` — predicted — greenfield artifact (observed in PAU-T-1)
  - **Disqualifier:** a spec that only asserts the SQL string contains words, with no stubbed rows, is not evidence of the predicate.
  - **Consumers:** none (new symbol); used by PAU-T-2, PAU-T-3
- **Definition of done:** [x] red observed and quoted in `execution.md` [x] (a)–(g) green [x] `npm run build` (server) green [x] lint clean
- **Skills:** `nestjs-expert`, `tdd`

### `PAU-T-2` — Admin unsubmit while In QA, `in_qa` kept (server)

- [x] **Status:** done 2026-11-30, Reviewer PASS (see `execution.md`)

- **Type:** server
- **Description:** Add `unsubmitAsAdmin` to `ResultRepository` (same SET as `unsubmitUnlessUnderQaReview`: `status = 0, status_id = 1`, no QA predicate, never `in_qa`). In `SubmissionsService`, W1/W2 (`:181-240`) and IPSR (`:246-311`) unsubmit: after the role gate and justification check, if the PPU helper says admin → `unsubmitAsAdmin`, else today's method. `submission` row and messages unchanged.
- **Implements:** PAU-R-1 (all three scenarios, incl. "BUT not without justification" and "AND IT MUST leave `in_qa = 1`"), PAU-NFR-2, PAU-NFR-4
- **Design refs:** DD-3, DD-4, DD-5, P-1, P-11
- **Files (expected):** `api/results/result.repository.ts`, `api/results/submissions/submissions.service.ts`, `submissions.service.spec.ts`
- **Depends on:** PAU-T-1 · **Blocks:** PAU-T-7
- **Estimate:** M
- **Backend route:** `nestjs-expert` · test-first (`tdd`) · project conventions
- **Review:** full — authorization + write path
- **Tests:** for both paths: admin + In QA → 200, `unsubmitAsAdmin` called, one `submission` row with user and comment; non-admin + In QA → 409 with the existing message, no `submission` row; admin without comment → 400 before any UPDATE; repository spec: `unsubmitAsAdmin` SQL has no `in_qa` in SET or WHERE and `unsubmitUnlessUnderQaReview` is byte-identical to today.
- **Verification:**
  - **Falsifier:** route the admin to `unsubmitUnlessUnderQaReview` (affected 0) → admin case returns 409 → red; add `in_qa = 0` to the new SET → repository assertion red.
  - **Red run:** `npx jest src/api/results/submissions/submissions.service.spec.ts` — predicted — greenfield artifact (observed in PAU-T-2): the new admin cases fail on the 409 assertion before the change.
  - **Disqualifier:** a red from mock setup (unresolved provider, missing stub) is not a red; the red must be the status assertion.
  - **Consumers:** `submissions.service.spec.ts`, `submissions.service.ip-emails.spec.ts`, `api/qa-catalog/qa-release.unlocks-editing.spec.ts` (must stay green)
- **Definition of done:** [x] red quoted [x] both paths green [x] server build + lint green
- **Skills:** `nestjs-expert`, `tdd`

### `PAU-T-3` — Admin saves sections while In QA: guard + General Information (server)

- [x] **Status:** done 2026-11-30, Reviewer PASS (see `execution.md`)

- **Type:** server
- **Description:** In `QaReviewLockGuard.canActivate`, after the lock query finds a result In QA, run the PAU-T-1 helper on `request.user?.id` with the injected `DataSource`; admin → return true; no user or non-admin → 409 as today. In `ResultsService.createResultGeneralInformation` (`:797-806`), apply the same with `user.id` and `_dataSource`. No constructor changes.
- **Implements:** PAU-R-2 (both scenarios, incl. "BUT not dependent on the route"), PAU-NFR-3
- **Design refs:** DD-2, DD-3, DD-6, P-2, P-3, P-9
- **Files (expected):** `shared/guards/qa-review-lock.guard.ts` + spec, `api/results/results.service.ts`, `results.service.qa-lock.spec.ts`
- **Depends on:** PAU-T-1 · **Blocks:** PAU-T-7
- **Estimate:** M
- **Backend route:** `nestjs-expert` · test-first (`tdd`) · project conventions
- **Review:** full — shared guard on 48 routes
- **Tests:** guard: locked + admin → true; locked + non-admin → 409; locked + no `request.user` → 409; not locked → true and the admin query is NOT run; multi-result target (`bodyArrayKey` lookup) locked + admin → true (J-11). General Information: In QA + admin → proceeds past the lock; In QA + non-admin → 409.
- **Verification:**
  - **Falsifier:** call the admin check before the lock query → "not locked → admin query not run" red; return true when `request.user` is missing → "no user" case red.
  - **Red run:** `npx jest src/shared/guards/qa-review-lock.guard.spec.ts src/api/results/results.service.qa-lock.spec.ts` — predicted — greenfield artifact (observed in PAU-T-3)
  - **Disqualifier:** a guard test that overrides the guard (as the 13 controller specs do) proves nothing about the bypass.
  - **Consumers:** the 13 controller specs with `overrideGuard(QaReviewLockGuard)` (must stay green, class unchanged), `qa-review-lock.guard.spec.ts`, `results.service.qa-lock.spec.ts`
- **Definition of done:** [x] red quoted [x] all listed specs green [x] server build + lint green
- **Skills:** `nestjs-expert`, `tdd`

### `PAU-T-4` — Client lock util and form read-only follow the admin flag

- [x] **Status:** done 2026-11-30, Reviewer PASS (see `execution.md`)

- **Type:** client
- **Description:** `isResultLockedByQaReview(result, isAdmin?)` returns false when `isAdmin` is true (missing = today). Pass `rolesSE.isAdmin` from `current-result.service.ts`, `api.service.ts` (IPSR), `section-bottom-bar.component.ts` (`viewOnlyReason`, `canSave`), `innovation-package-detail.component.ts`. Both post-refresh re-applies (`current-result.service.ts:60-75`, `api.service.ts:162-168`) read `isAdmin` after the refresh: non-admin → `readOnly = true`; admin → `readOnly = false` unless discontinued or AVISA keeps it read-only (the closed phase keeps its existing admin rule; amended 2026-11-30). Update the "admins included" comments (3 sites).
- **Implements:** PAU-R-4 (form part), DD-7, DD-8
- **Design refs:** DD-7, DD-8, P-6, P-7
- **Files (expected):** `shared/utils/qa-review-lock.util.ts`, `shared/services/current-result.service.ts`, `shared/services/api/api.service.ts`, `section-bottom-bar.component.ts`, `innovation-package-detail.component.ts`, their specs
- **Depends on:** — · **Blocks:** PAU-T-5, PAU-T-7
- **Estimate:** M
- **Design route:** existing screens, no visual change · `angular-developer`
- **Review:** full — lock shared by W1/W2 and IPSR
- **Tests:** util: (In QA, admin) → false; (In QA, non-admin) → true; (In QA, arg missing) → true. Services: role refresh resolved **deferred** (not synchronous) with admin → `readOnly` ends false; with non-admin → ends true; non-admin on a closed phase → stays read-only; admin on a closed phase is unchanged (editable, existing rule). *(Amended 2026-11-30, user decision: spec tension found in execution.)*
- **Verification:**
  - **Falsifier:** make the re-apply read `isAdmin` before awaiting the refresh → deferred admin case ends read-only → red.
  - **Red run:** `npx jest src/app/shared/utils/qa-review-lock.util.spec.ts src/app/shared/services` — predicted — greenfield artifact (observed in PAU-T-4)
  - **Disqualifier:** service tests with a synchronous role mock do not exercise the race; they are not evidence for DD-8.
  - **Consumers:** `qa-review-lock.util.spec.ts`, specs of `current-result.service`, `api.service`, `section-bottom-bar`, `innovation-package-detail`
- **Definition of done:** [x] red quoted [x] specs green [x] `npm run build` (client) green
- **Skills:** `angular-developer`, `tdd`

### `PAU-T-5` — Sidebar buttons, AI review and admin notice

- [x] **Status:** done 2026-11-30, Reviewer PASS (see `execution.md`)

- **Type:** client
- **Description:** First step: settle P-12 — repo-wide search for `app-panel-menu`; if used, stop and report (scope change). Then in `result-sections.service.ts` make `lockedByQa` and `aiReviewDisabled` skip both the util and the `inQA && globalVariablesSE.get.in_qa` branch for an admin (DD-7b). Add `showAdminQaNotice` (In QA and admin) and the text "Under QA review. As admin you can unsubmit to apply the PPU changes; submit again when done." in the sidebar (i18n file per project rule), shown instead of the non-admin notice.
- **Implements:** PAU-R-4 (both scenarios, incl. "BUT not the non-admin text" for admin)
- **Design refs:** DD-7b, DD-9, P-10, P-12
- **Files (expected):** `result-sections.service.ts`, `result-sections-sidebar.component.html`, an `internationalization/` copy file, both specs
- **Depends on:** PAU-T-4 · **Blocks:** PAU-T-7
- **Estimate:** S
- **Design route:** existing notice styling, no new tokens · `angular-developer`
- **Review:** checklist
- **Tests:** global `in_qa` on + In QA + Submitted: admin → Unsubmit enabled, admin notice shown, non-admin notice absent; member → Unsubmit disabled, non-admin notice shown; admin + Editing → Submit not blocked by QA, AI review not blocked by QA.
- **Verification:**
  - **Falsifier:** leave the global-variable branch untouched → admin Unsubmit stays disabled → red.
  - **Red run:** `npx jest result-sections` — predicted — greenfield artifact (observed in PAU-T-5)
  - **Disqualifier:** a test with the global `in_qa` off does not cover DD-7b.
  - **Consumers:** `result-sections.service.spec.ts`, `result-sections-sidebar.component.spec.ts`
- **Definition of done:** [x] P-12 result recorded [x] red quoted [x] specs green [x] client build green
- **Skills:** `angular-developer`

### `PAU-T-6` — Follow-up query for unsubmitted results In QA

- [x] **Status:** done 2026-11-30, Reviewer PASS (see `execution.md`)

- **Type:** docs
- **Description:** Add `follow-up-query.sql` in this folder: read-only SELECT of results with `in_qa = 1`, open version, `status_id = 1`, with the user and date of their latest `submission` row (the unsubmit). Header comment: TEST/production read-only, purpose, how to read it.
- **Implements:** PAU-R-5 (scenario incl. "AND a resubmitted result is NOT listed")
- **Design refs:** DD-10
- **Files (expected):** `docs/specs/quality-assurance/ppu-admin-unsubmit-in-qa/follow-up-query.sql`
- **Depends on:** — · **Blocks:** PAU-T-7
- **Estimate:** S
- **Review:** checklist
- **Tests:** manual on qatest during PAU-T-7: after unsubmit 8591 is listed; after resubmit it is not.
- **Verification:**
  - **Falsifier:** filter on `status_id = 3` instead of 1 → the unsubmitted result is missing.
  - **Red run:** n/a (no test gate)
  - **Disqualifier:** a query with any INSERT/UPDATE/DELETE fails the task.
  - **Consumers:** none (no shared symbol changed)
- **Definition of done:** [x] file added [x] both manual checks recorded in PAU-T-7
- **Skills:** —

### `PAU-T-7` — End-to-end check on qatest and release step

- [~] **Status:** in progress 2026-11-30. Steps 1, 2, 3 and 4 verified (see `execution.md`). Step 5 (PPU Done → Quality Assessed) is deferred: the QA timeline data was deleted, so it runs on the next round-2 timeline. Step 6 (follow-up query) is pending a DB run

- **Type:** rollout
- **Description:** After PAU-T-2…T-6 are deployed to TEST: (1) settle P-8 with a read-only SELECT of Nicoleta's `role_by_user` rows (owner Santi); (2) put 8591 back to `in_qa = 1` (it was cleared by hand on 2026-11-30); (3) as a global admin: unsubmit 8591, edit the title, submit; check `status_id = 3, in_qa = 1`; (4) as a program member: unsubmit refused, form read-only; (5) PPU marks Done in QA → Reporting `status_id = 2, in_qa = 0`; (6) run the PAU-T-6 query before and after the resubmit.
- **Implements:** PAU-R-1…R-5 end to end; defect class "end-to-end across systems" (requirements § 7)
- **Depends on:** PAU-T-2, PAU-T-3, PAU-T-4, PAU-T-5, PAU-T-6
- **Estimate:** S
- **Review:** checklist (evidence: screenshots + SELECT outputs in `execution.md`)
- **Verification:**
  - **Falsifier:** step (5) leaves Reporting at `status_id = 3` → the `in_qa` preservation failed.
  - **Red run:** n/a (manual, at the HITL pause)
  - **Disqualifier:** running steps on production, or skipping step (4).
  - **Consumers:** QA Platform `qaed` release (unchanged contract)
- **Definition of done:** [ ] six steps recorded [x] P-8 settled
- **Skills:** —

## 4. Dependency graph

```
PAU-T-1 ──┬── PAU-T-2 ──┐
          └── PAU-T-3 ──┤
PAU-T-4 ── PAU-T-5 ─────┼── PAU-T-7
PAU-T-6 ────────────────┘
```

Parallel-safe: server (T-1 → T-2, T-3), client (T-4 → T-5) and docs (T-6) branches.

## 5. Test plan / coverage map

| Requirement clause | Task |
|---|---|
| PAU-R-1 main, non-admin, IPSR, "not without justification", "MUST leave in_qa = 1" | PAU-T-2 |
| PAU-R-2 main, non-admin, "not dependent on the route" | PAU-T-3 |
| PAU-R-3 resubmit + final release | PAU-T-5 (Submit enabled), PAU-T-7 (end to end) |
| PAU-R-4 admin view, "not the non-admin text", member view | PAU-T-4, PAU-T-5 |
| PAU-R-5 listed / "resubmitted NOT listed" | PAU-T-6, PAU-T-7 |
| PAU-NFR-1 one definition | PAU-T-1 |
| PAU-NFR-2 no `in_qa` write | PAU-T-2 |
| PAU-NFR-3 system processes | PAU-T-3 |
| PAU-NFR-4 submission row | PAU-T-2 |

## 6. Rollout & roll-back

- Rollout: one PR to `staging` (est. ~480 LOC; split into server PR (T-1…T-3) and client PR (T-4, T-5) if review prefers).
- Roll-back: revert the PR; no data or migration to undo. Results an admin left unsubmitted show in the PAU-T-6 query.
