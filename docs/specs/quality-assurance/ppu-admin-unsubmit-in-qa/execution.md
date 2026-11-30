# Execution: PPU (global admin) edits a result under QA review

## Document Control

| Field | Value |
|---|---|
| Spec | `quality-assurance/ppu-admin-unsubmit-in-qa` |
| Branch | `feat/ppu-admin-unsubmit-in-qa`, from `origin/staging` (`0a7eeeb69`) + the two spec commits cherry-picked (`8ffa08bd3`, `7ce8bee28`) |
| Worktree | `D:\Desarrollo Empresa\onecgiar_pr-ppu`. The main checkout (`qa-development-2026-ss`, uncommitted portfolio-overview work) is not touched (tasks.md § 1, user choice 2026-11-30) |
| Approval Mode | `gated` in the proposal. On 2026-11-30 the user asked to continue to the end of the spec without per-task pauses. Routine gates auto-pass. HALT, Pivot, budget tripwire, `FATAL_FAIL` and spec tensions still stop |
| Leader | Claude Code session, Opus 5.5 (T1) |
| Implementer / Reviewer | Fallback sub-prompts seeded with `.agents/implementer.md` / `.agents/reviewer.md`, on `sonnet` (T2) and `opus` (T3). The `.claude/agents/akili-*` wrappers were not registered in this session, which started in the parent folder |
| Persona drift | `akili doctor --agents`: leader `primary-instructions` OUTDATED (matched 2.36.0). Implementer and reviewer CURRENT. Not fixed on the spec branch (shared-file discipline); pending for `staging` |
| Commits | One per passed task on the spec branch (user choice, 2026-11-30). No pushes |

## Task Execution History

### PAU-T-4 — Client lock util and form read-only follow the admin flag

| Field | Value |
|---|---|
| Final status | PASS |
| Date | 2026-11-30 |
| Attempts | 1 |
| Skills / effort | `angular-developer`, `tdd` (task list) · effort `high` (async role-refresh race). Wave 1, in parallel with PAU-T-1 (disjoint packages) |
| Requirements covered | PAU-R-4 (form part), DD-7, DD-8, design § 10 reversion challenge (c) |

**Attempt 1**

- runtime events: spawn failure ×1 (agent type `akili-implementer` not found) → rung 1 (immediate retry via fallback sub-prompt with the persona file, same T2 model)
- files changed: `onecgiar-pr-client/src/app/shared/utils/qa-review-lock.util.ts` + `.spec.ts`; `shared/services/current-result.service.ts` + `current-result.service.qa-lock.spec.ts`; `shared/services/api/api.service.ts` + `.spec.ts`; `pages/results/pages/result-detail/components/section-bottom-bar/section-bottom-bar.component.ts` + `.spec.ts`; `pages/ipsr/pages/innovation-package-detail/innovation-package-detail.component.ts` + `.spec.ts`; `pages/results/pages/result-detail/CLAUDE.md` (folder-doc bullet + `Verified:` stamp, required by `onecgiar-pr-client/CLAUDE.md` § 10)
- Red (Implementer): util (stub ignoring the flag) `isResultLockedByQaReview(inQa, true)` → `Expected: false / Received: true`; `current-result.service.qa-lock.spec` 3 reds `Expected: false / Received: true`; `api.service.spec` 2 reds (admin, deferred refresh); `section-bottom-bar` admin `canSave` `Expected: true / Received: false`; `innovation-package-detail` admin `unsubmitLockedByQa` `Expected: false / Received: true`
- Falsifier (both re-applies read `isAdmin` before awaiting the refresh): `Tests: 3 failed, 93 passed`, all `Expected: false / Received: true`; mutation restored
- Implementer verification: `npx jest src/app/shared/utils/qa-review-lock.util.spec.ts src/app/shared/services section-bottom-bar innovation-package-detail result-sections --no-coverage` → `Test Suites: 107 passed, 107 total`, `Tests: 2019 passed, 2019 total`; `npm run build` → success, 0 errors
- Evidence re-run (Leader inline, non-author): same jest command → `Test Suites: 107 passed, 107 total` / `Tests: 2019 passed, 2019 total` → **VERIFIED**
- Reviewer (opus): **PASS**. "The diff meets DD-7, DD-8, Reversion challenge (c) and the PAU-R-4 form part. A missing argument still returns locked, so it fails closed. Both post-refresh re-applies read `isAdmin` inside the `.then` that runs after the role refresh. The service tests settle the role refresh later through a promise, so they do exercise the race. `result-sections.service.ts` and the sidebar are untouched." No path lifts the lock for a non-admin. The `result-detail/CLAUDE.md` edit is in scope under the folder-docs rule

**Implementer Not Done / Assumptions (verbatim gist)**

- "Closed-phase admin conflicts with the brief. The brief says an admin on a closed phase stays read-only. Existing code and an existing test ('`is_phase_open` 0 and user is admin → `readOnly` false') make an admin editable on a closed phase, so I left that rule alone. The QA lock only applies when `is_phase_open == 1`."
- The IPSR post-refresh re-apply stays gated on the package being a QA-lock candidate, as before.
- `src/environments/environment.ts` and `environment.prod.ts` are gitignored and were missing in the worktree. They were copied from the main checkout so jest and the build could run. They stay untracked and are not committed.

None of these names a blocker or owes work. No continuation was needed.

**Spec tension (pending a user decision at the next stop):** the tasks.md test bullet "admin on a closed phase → stays read-only" contradicts the existing closed-phase rule (`readOnly = !isAdmin`), and DD-8 defers to the existing rule. Reviewer's proposed amendment:
- tasks.md PAU-T-4 Tests: "non-admin on a closed phase → stays read-only; admin on a closed phase is unchanged (editable, existing rule)".
- DD-8 parenthetical: "(discontinued, AVISA; closed phase keeps its existing admin rule)".

**ADVISORY (4R, recorded only)**

- Readability: in `api.service.ts` the re-apply gate calls `isResultLockedByQaReview(response)` with no flag on purpose ("this package is a QA candidate"). A one-line comment would stop a future "fix" from adding the flag.
- Reliability: `applyIpsrReadOnlyLock` reads `response.status_id` instead of `dataControlSE.currentResult.status_id`. It is the same object, so behaviour is unchanged.
- Risk: the client flag is UI only (P-7 / DD-8). A cached "admin" can open the form before the refresh only if the cached flag was already true. The server decides.

**spawns:** implementer ~68 calls, 184,733 tokens, ended partial (Not Done / Assumptions, no owed item); reviewer 11 calls, 122,535 tokens, ended complete

**Running totals vs budget (design § 12):** tasks 1/7 (tripwire 9) · LOC +345 / −74 (tripwire ~650) · review rounds 1 (tripwire 11)
