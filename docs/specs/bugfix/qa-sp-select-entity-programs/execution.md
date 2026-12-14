# Execution — `bugfix/qa-sp-select-entity-programs`

## Document Control

| Field | Value |
|---|---|
| Spec | `bugfix/qa-sp-select-entity-programs` · Lite · Bug Mode · **gated** |
| Branch | `bugfix/qa-sp-select-entity-programs`, cut from `origin/staging` `bab2b75f0` on 2026-12-14 (upstream unset so it cannot be pushed to `staging` by accident) |
| Leader | Claude Code session, Opus 5.5 (T1) |
| Implementer | `akili-implementer` wrapper (T2) |
| Reviewer | `akili-reviewer` wrapper (T3, read-only) |
| Persona drift | `akili doctor --agents` (2026-12-14): implementer and reviewer **current**; `leader.md` `primary-instructions` and `tester.md` `prove-behavior` **OUTDATED**. Not fixed here: `.agents/` must not be edited on a spec branch. Pending item: run `akili doctor --agents --fix` on `staging` |
| Environment | `node` is not on this host's shell PATH. It was used from `C:\Program Files\nodejs\node.exe` (v26.13.1) |

## Task Execution History

### QSE-T-1 — Editable selector + new-mode role filter, red first

| Field | Value |
|---|---|
| Final status | **PASS** |
| Date | 2026-12-14 |
| Attempts | 1 |
| Skills | `angular-developer`, `tdd` (as listed in the task, no deviation) |
| Effort | Implementer `high` instead of the T2 default `medium`. Reason: a signal effect on a shared signal under zoneless change detection, plus six falsifiers that each need a non-inert fixture |
| Spawns | Implementer: 31 calls, 167,561 tokens, ended complete. Reviewer: 20 calls, 114,530 tokens, ended complete |

#### Attempt 1

**Files changed** (all under `onecgiar-pr-client/src/app/pages/quality-assurance/`; `git diff --stat`: 4 files, +401 / −12):

- `quality-assurance.component.ts` (≈67 lines changed)
  - exported `QA_SP_PROGRAM_ROLE_IDS = [3, 4, 5, 6]`;
  - `entityOptions` signal;
  - a constructor `effect` that reads `rolesSE.rolesVersion` and runs the rebuild under `untracked`;
  - `rebuildEntityOptions()` with `optionsSource()` and `uniqueByInitiative()`;
  - `GET_AllInitiatives` now calls the rebuild; `allInitiatives` is kept.
- `quality-assurance.component.html` (+2 / −1): `[options]="entityOptions()"` and `[editable]="true"`.
- `quality-assurance.component.spec.ts` (+330)
  - existing fixtures gain `initiative_id`, `roles.initiative` rows and `rolesVersion: 0`;
  - a new real-`app-pr-select` describe, run in `new` and `legacy`;
  - a new "QSE entity options" describe covering S1–S6, the recompute cases and FR-1.S2.
- `quality-assurance.zoneless.spec.ts` (+13): the stub gains `@Input() editable`; the mock gains `roles` and `rolesVersion`.

**Step-1 red, on unchanged code** (real `CustomFieldsModule`, `RolesService.readOnly = true`, non-admin, `new`): `expect(received).not.toBeNull()  Received: null` at `expect(el().querySelector('app-pr-select .custom_select')).not.toBeNull()` (1 failed). This re-observes design P-1, and the green after the fix re-observes P-2 (judgment I-5).

**Falsifiers.** Each was applied alone after implementation, gave the red below (quoted from the Implementer's report), then was reverted. The `git diff --stat` after the runs equals the stat before the mutations.

| # | Mutation | Red |
|---|---|---|
| (a) | Remove `[editable]="true"` | 2 failed (new + legacy): `expect(received).not.toBeNull()  Received: null` at `.custom_select` |
| (b) | Raw list in `new` mode | 4 failed. S2 "a Guest-only program is not listed": `expect(received).toEqual(expected)  - Expected - 0  + Received + 2` at `expect(codes()).toEqual(['SP01', 'SP06'])`, so SP02 is listed. The S2 single-program test, S3 and "selects first remaining" also failed. The Implementer's first (b) mutation only removed the legacy early return, which is the (c) mutation; it was corrected and re-run, and this row is the corrected run |
| (c) | Filter applied in legacy too | 1 failed. S5: `- Expected - 3  + Received + 0` at `expect(codes()).toEqual(['SP01','SP02','SP06','SP09'])` |
| (d) | Dedupe removed | 2 failed. S6 new and S6 legacy: `- Expected - 0  + Received + 1` at `expect(codes()).toEqual(['SP01','SP02'])` |
| (e) | The effect still reads `rolesVersion` but no longer runs `untracked(rebuild)` | 4 failed. S3 AND IT MUST: `- Expected - 4  + Received + 1` at `expect(codes()).toEqual(['SP01','SP02'])` after the post-render `rolesVersion` bump. The Reviewer ruled this behaviourally equivalent to "remove the effect" |
| (f) | Numeric coercion removed from the id compare | 4 failed. S1: `- Expected - 2  + Received + 0` at `expect(codes()).toEqual(['SP01','SP02','SP06','SP09'])` (roles hold `'1'` and `'6'`, the list holds numbers) |

**Implementer verification:**

- `node node_modules/jest/bin/jest.js --silent --no-coverage --maxWorkers=2 src/app/pages/quality-assurance` → `Test Suites: 3 passed, 3 total`, `Tests: 51 passed, 51 total`.
- `ng lint --quiet`, scoped to `src/app/pages/quality-assurance/**/*.{ts,html}` → `All files pass linting.`
- `npm run build` → green.

**Evidence re-run** (Leader-inline, non-author): **VERIFIED**. Same commands, same results:

- Jest: 3/3 suites, 51/51 tests;
- scoped lint: `All files pass linting.`;
- `npm run build`: `Application bundle generation complete. [51.813 seconds]`, exit 0.

**Reviewer verdict:** `STATUS: PASS`. Every cited scenario is met: QSE-FR-1.S1 (incl. BUT), FR-1.S2 (incl. AND IT MUST), FR-2.S1–S6 (incl. the S2 BUT, the S3 AND IT MUST and the S5 BUT), QSE-NFR-1 and NFR-2, DD-1..DD-6 and design §Frontend "Selection on recompute". What it checked:

- the pending request is unsubscribed (`pending.observed` false);
- the placeholder renders;
- the third code is distinct (`Set` size 3);
- real-select editability holds in legacy, with no stub fallback;
- the effect is created in the constructor and reads only `rolesVersion`;
- admin dedupe is safe (`results-api.service.ts:671` maps `initiative_id = id`);
- no write to `rolesSE.readOnly` or the shared list, and no new logging.

**Runtime events:** none.

**ADVISORY** (Reviewer, 4R; recorded only, no rework):

1. **Readability/Risk.** The `initiative_id` added to the existing `initiatives` fixture is outside Done's literal list (`roles` / `rolesVersion` / `editable`). The step-5 join needs it (design P-4), and no existing `expect` was edited.
2. **Reliability.** The effect's first run happens on the first change detection, before `getCurrentPhases()` resolves. The first non-admin `GET_QaSpLink` therefore fires earlier than the old phases-gated path. The later `GET_AllInitiatives` rebuild keeps the selection, so there is no double request. Low risk.
3. **Resilience.** `uniqueByInitiative` treats a missing `initiative_id` as one shared key. Real lists carry the id (P-4, and the client map for admins). A fallback to `official_code` would make it fail-safe.
4. **Risk.** P-9 (Justin's real roles) is checkable only at the HITL step on TEST, by design (requirements §8).

**Implementer `Not Done / Assumptions`** (verbatim; assumptions only, nothing owed, so no continuation):

> - When the options are empty and `official_code` is already null, the rebuild skips `loadIframe()` (nothing to clear). When a selection exists, it nulls it and calls `loadIframe()` as the design says.
> - Dedupe keys on `initiative_id` only, with no fallback to `official_code`; real lists always carry it. That is why the existing `initiatives` fixture gained `initiative_id`, which the role join needs anyway.
> - The `legacy` editable check lives in the real-select describe, which runs `new` and `legacy`. It is not a stub-input assertion.
> - Nothing is owed. P-9 (Justin's role rows) stays for the HITL check.

The Reviewer confirmed the first assumption: no request or error state can exist without a code, so nothing live is left uncleared.

**Requirements covered:** QSE-FR-1 (S1, S2), QSE-FR-2 (S1–S6), QSE-NFR-1, QSE-NFR-2.

**Decisions made:**

- Effort set to `high` (reason above).
- Lint was scoped to the touched folder instead of the repo-wide run, as the brief allowed.
- No execute-time spec edits.

**Issues encountered:**

- `node` is missing from PATH (worked around).
- The Implementer's first (b) mutation was the wrong mutation; it was corrected before reporting.
- Lookup note: the Implementer did not read `docs/trd/trd.md` or `docs/ux-ui/design.md`, because the brief said none.

**Running totals vs budget (tripwire):**

| | Budget | Actual |
|---|---|---|
| Tasks | 1 | 1 |
| LOC | ~210 (≈40 prod, ≈170 tests) | **+401 / −12** (≈68 prod, ≈343 tests) |
| Review rounds | 1–2 | 1 |

**⚠ Budget tripwire fired on LOC (~2× the budget).** Cause: the tests. The task lists 11 scenario and recompute checks, plus a real-select describe run in both modes, plus the fixtures the six falsifiers need to stay non-inert. That exceeds the ≈170-line estimate. The production code is ≈68 lines against ≈40, from the two helper methods and the doc comments. Escalated to the user at the continue gate; this was not auto-approved.

**Final verification:** green (Jest 51/51, lint, build). The HITL check (tasks §4) is still open.

**Constitution impact:** none. No module was created, no boundary moved, and no public surface changed outside the page.
