# Validation Report — QA "Select Entity" editable + program-role options

**Verdict: PASS with 2 WARN (accepted). Ready for `/akili-archive bugfix/qa-sp-select-entity-programs`.**

## 1. Document Control

| Field | Value |
|---|---|
| Spec | `bugfix/qa-sp-select-entity-programs` · Lite · Bug Mode · gated · ticket P2-3911 |
| Validated at | `a7526c316` (fix), merged to `staging` `f2196b984` and `performance-refactor` `994a31fa7` |
| Date | 2026-12-14 |
| Auditor | Claude Code session on Opus 5.5 (T3). The code was written by the `akili-implementer` wrapper (T2), so author ≠ auditor holds |
| Inputs | proposal, requirements, design, tasks, judgment, execution. No `test-report.md` (Lite spec, no `/akili-test` run), so coverage was checked directly |

## 2. Summary

| Area | Result |
|---|---|
| Tasks | PASS (1/1 `[x]` with Reviewer PASS) |
| Files | PASS (only the 4 designed files and the spec folder) |
| Build / lint / tests | PASS |
| Requirement coverage | PASS (every scenario and clause has a test) |
| Design conformance | PASS (DD-1..DD-6) |
| HITL on TEST | PASS (with a test user), **WARN**: P-9 is not settled for Justin's own PROD rows |
| Budget | **WARN**: LOC +401/−12 against ~210. The user accepted it on 2026-12-14 |

## 3. Task Completion

| Task | Status | Evidence |
|---|---|---|
| QSE-T-1 | PASS | `execution.md`: attempt 1, Reviewer `STATUS: PASS`, non-author re-run VERIFIED, falsifiers (a)–(f) red quoted, Done checklist all `[x]` |
| HITL check (tasks §4) | PASS / WARN | See §9 |

## 4. File Existence

| File (design §Extended Directory Structure) | Expected | Found |
|---|---|---|
| `quality-assurance.component.html` | modified | ✅ |
| `quality-assurance.component.ts` | modified | ✅ |
| `quality-assurance.component.spec.ts` | modified | ✅ |
| `quality-assurance.zoneless.spec.ts` | modified | ✅ |

No other file outside the spec folder changed (`git show --stat a7526c316`).

## 5. Build Integrity

| Check | Command | Result |
|---|---|---|
| Folder tests, Node 20.20.2, on `performance-refactor` | `node node_modules/jest/bin/jest.js --silent --no-coverage --maxWorkers=2 src/app/pages/quality-assurance` | `Test Suites: 3 passed` · `Tests: 51 passed` |
| Folder tests, Node 26, on the bugfix branch (execute re-run) | same | 51/51 |
| Lint | `ng lint --quiet`, scoped to `pages/quality-assurance` | `All files pass linting.` |
| Build | `npm run build` | `Application bundle generation complete`, exit 0 |
| CI on `staging` | `reporting-tool-staging-ci` + Snyk, runs 49288164232 / 49288335284 | success (`f2196b984`, `f4495a681`) |

## 6. Requirement Coverage

| Clause | Test (`quality-assurance.component.spec.ts`) | Result |
|---|---|---|
| QSE-FR-1.S1 (+ BUT: no read-only text) | `:404` real `app-pr-select`, `it.each(['new','legacy'])`, `RolesService.readOnly = true`. Red on old code `Received: null` | PASS |
| QSE-FR-1.S2 (+ AND IT MUST: a new code on every pick) | `:644` SP06, then SP01 → 3 distinct codes | PASS |
| QSE-FR-2.S1 | `:498` (fixture mixes string and number ids, falsifier f) | PASS |
| QSE-FR-2.S2 (+ BUT: Guest-only not listed) | `:506`, `:517` | PASS |
| QSE-FR-2.S3 (+ AND IT MUST: fills on role arrival) | `:526` (bumps `rolesVersion` after render, falsifier e) | PASS |
| QSE-FR-2.S4 | `:548` | PASS |
| QSE-FR-2.S5 (+ BUT: no filter in legacy) | `:559` + `:404` legacy | PASS |
| QSE-FR-2.S6 | `:572` both modes | PASS |
| Design "Selection on recompute" | `:586`, `:599`, `:613` | PASS |
| QSE-NFR-1 (no shared-state write) | Diff review: only a test writes `readOnly`, on a TestBed instance | PASS |
| QSE-NFR-2 (no logging) | Diff review: no `console`/logger added | PASS |

AI Agent: no, so there is no eval gate.

## 7. Linting & Code Quality

Lint is clean. **4R advisory** (carried from `execution.md`, plus one new finding from the HITL):

| # | Lens | Finding |
|---|---|---|
| A-1 | Readability | The existing fixture gained `initiative_id`, which is outside Done's literal list. The join needs it, and no assertion was edited |
| A-2 | Reliability | The effect's first run happens before `getCurrentPhases()` resolves, so the first `sp-link` request fires a little earlier. It is not sent twice. Low risk |
| A-3 | Resilience | Dedupe treats a missing `initiative_id` as one key. Real lists carry the id |
| A-4 | UX (new, HITL screenshot) | Clicking the selector shows "Unsaved changes" from `field-card` (`field-card.component.ts:154-164`), although the QA page saves nothing. This is **pre-existing**: admins already saw it, and now non-admins see it too. Follow-up ticket, not this spec |

## 8. Design Conformance

| Decision | Result |
|---|---|
| DD-1 `[editable]="true"` in both modes | ✅ template |
| DD-2 page-side filter, numeric ids | ✅ `optionsSource()` |
| DD-3 fail closed | ✅ S3 test |
| DD-4 signal + constructor effect on `rolesVersion` under `untracked` | ✅ |
| DD-5 filter only in `new` | ✅ `if (this.qaSpEmbed !== 'new') return myInitiatives` |
| DD-6 dedupe | ✅ `uniqueByInitiative()` |

Design review (UI): n/a. No new UI; the control is the existing `app-pr-select` (design Document Control), so `impeccable-bridge` was not run.

Cross-document figures:
- The role ids 3–6 match P-7, DD-2 and the code constant.
- The budget's "~210 LOC" differs from the actual figure; this is recorded in `execution.md` as a tripwire and accepted.

## 9. Test Evidence Summary

| Evidence | Result |
|---|---|
| Automated | 51/51 in the folder. 6 falsifiers observed red and reverted |
| HITL, TEST, 2026-12-14 (Santiago) | Santiago gave his own user the same program roles (SP01, SP06, SP08, SP09). The screenshot shows an interactive dropdown listing exactly those 4 on `prtest.ciat.cgiar.org/quality-assurance`. Navigating between them works, and the user confirmed with "ok" that no "link expired" appeared |
| P-9 (Justin's real `role_by_user` rows) | **WARN, accepted risk.** It was not checked on Justin's account. If a program is missing after the PROD deploy, it is a data issue: run the `proposal.md` query on **PROD** |

## 10. Agent Guide / Constitution Impact

None. No module, boundary or public surface changed (`execution.md`). `.agents/` persona drift was fixed separately on `staging` (`f4495a681`).

## 11. Remediation

| # | Item | Owner | Blocking |
|---|---|---|---|
| R-1 | After PROD deploy: check Justin's list; if a program is missing, run the role query on **PROD** | Santiago | No |
| R-2 | Follow-up ticket: hide the "Unsaved changes" pill for selects outside result forms (A-4) | backlog | No |

## 12. Archive Readiness Recommendation

**Ready.** All tasks are `[x]`, there are 0 FAIL findings, and both WARNs are accepted with an owner. Next: `/akili-archive bugfix/qa-sp-select-entity-programs`.
