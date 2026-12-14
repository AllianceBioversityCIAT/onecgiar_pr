# `bugfix/qa-sp-select-entity-programs` — Tasks

## 1. Scope of this task list

- **Module / feature:** `pages/quality-assurance` (client). "Select Entity" becomes interactive for non-admins; in `new` mode the options are limited to program roles.
- **Linked spec:** `./requirements.md` + `./design.md` (verified at `ef9ea8c3d`; judgment `./judgment.md` APPROVED).
- **Owner:** client (`onecgiar-pr-client`). No server change.
- **Status:** QSE-T-1 done (PASS 2026-12-14); HITL check (§4) pending.
- **Budget (design):** 1 task · ~210 LOC · 1–2 review rounds.

## 2. Pre-flight checklist

- [x] `requirements.md` and `design.md` approved by the user, with judgment-day APPROVED.
- [x] Branch off `staging` (e.g. `bugfix/qa-sp-select-entity-programs`), not the current `bugfix/platform-report-pdf-key-leak`. Per memory, PRs go only `staging → master`, so commit to the bugfix branch and merge into `staging` as the team does.
- [x] Tree clean apart from this spec folder.

## 3. Task list

> **No task is `skip-eligible`.**

### `QSE-T-1` — Editable selector + new-mode role filter, red first `[x]`

- **Type:** `client` · **Estimate:** `S` · **Review:** `full`. This is the Bug Mode evidence task, and it adds an effect on a shared signal.
- **Description (test-first):**
  1. **Regression test (QSE-FR-1.S1), red first.** In `quality-assurance.component.spec.ts`, add a `describe` that renders the **real** `app-pr-select`:
     - `imports: [HttpClientTestingModule, CustomFieldsModule]`, with `NO_ERRORS_SCHEMA` kept for the other tags;
     - `TestBed.inject(RolesService).readOnly = true`;
     - non-admin, `qaSpEmbed = 'new'`.
     
     Assert that `app-pr-select .custom_select` exists and that the read-only text div does not. Run it on the unchanged code and record the red.
  2. **Options tests (QSE-FR-2).** With the existing mock harness (a mixed-role `rolesSE.roles.initiative` fixture), assert `component.entityOptions()` for:
     - S1: 4 program roles → 4 options, SP01 auto-selected, 1 `GET_QaSpLink('SP01')`;
     - S1 (`BUT`): no read-only branch (covered by step 1);
     - S2: SP02 is Guest-only → not listed;
     - S3: no `initiative` rows → `[]`, 0 code requests, placeholder rendered, iframe hidden. **AND IT MUST**: bumping `rolesVersion` with program rows fills the options and selects the first, with no reload;
     - S4: admin → `GET_AllInitiatives` list, `allInitiatives` kept;
     - S5: legacy → Guest program still listed, editable, `GET_QaSpLink` not called;
     - S6: Guest + Member on SP01 → listed once, in both modes;
     - recompute keeping a valid selection → no new code request;
     - recompute dropping the selected program while its iframe is shown → `loadIframe` path: iframe hidden, no code requested, and the pending request unsubscribed.
  3. **FR-1.S2:** pick SP06 → `GET_QaSpLink('SP06')`, new iframe src; pick SP01 → a third distinct code (never reused).
  4. **Implement:**
     - `[editable]="true"` and `[options]="entityOptions()"` in the template;
     - in the component: an exported role-id constant (3, 4, 5, 6), the `entityOptions` signal and one private rebuild method (admin / new-filtered / legacy, numeric `initiative_id` compare, dedupe by `initiative_id`, the selection rules from design §Frontend "Selection on recompute");
     - an effect created in the constructor or a field initializer that reads `rolesSE.rolesVersion` and runs the rebuild under `untracked`;
     - `GET_AllInitiatives` calls the rebuild.
  5. **Consumers:** the zoneless spec stub gains `@Input() editable`, and its mock gains `roles` with program rows and `rolesVersion`. Existing `component.spec.ts` non-admin fixtures gain `rolesSE.roles.initiative` rows (Member on SP01 and SP02) and `rolesVersion: 0`, so the existing expectations hold unchanged.
- **Scope:** `Design route: none — reuses the existing app-pr-select; no new UI, page mode unchanged (design Document Control)`. `Backend route: none — client only`.
- **Implements:**
  - QSE-FR-1: S1 incl. `BUT`, S2 incl. `AND IT MUST`;
  - QSE-FR-2: S1–S6 incl. the S2 `BUT`, the S3 `AND IT MUST` and the S5 `BUT`;
  - QSE-NFR-1 (no write to `rolesSE.readOnly` or the shared list; checked by diff review);
  - QSE-NFR-2 (no `console.*`/logger call added; checked by diff review).
- **Design refs:** DD-1..DD-6, §Frontend "Options" and "Selection on recompute", Premise Ledger P-1..P-12.
- **Files:**
  - `onecgiar-pr-client/src/app/pages/quality-assurance/quality-assurance.component.{ts,html,spec.ts}`;
  - `onecgiar-pr-client/src/app/pages/quality-assurance/quality-assurance.zoneless.spec.ts`;
  - `docs/specs/bugfix/qa-sp-select-entity-programs/execution.md`.
- **Depends on:** — · **Blocks:** HITL check.
- **Settle first:** P-9 is not settled by code; it is settled at the HITL check below. No other row is `UNVERIFIED`.
- **Falsifier:**
  - (a) Remove `[editable]="true"` → the step-1 regression test goes red on `.custom_select` = `null`.
  - (b) Drop the role filter (return the raw list in `new` mode) → S2 goes red (SP02 listed). The fixture **must** mix roles on different programs: an all-Member fixture reads the same with and without the filter (inert).
  - (c) Apply the filter in legacy too → S5 goes red.
  - (d) Remove the dedupe → S6 goes red (the fixture must hold 2 rows for SP01).
  - (e) Remove the `rolesVersion` effect → the S3 `AND IT MUST` goes red. The test must bump `rolesVersion` **after** the first render, never set the roles before `ngOnInit`.
  - (f) Compare ids with `===` while the fixture holds string `initiative_id` in roles and numeric ids in the list → S1 goes red. The fixture must mix the types.
- **Red run:**
  - (a) **Observed at `ef9ea8c3d`** (temporary probe, same harness): `expect(el.querySelector('app-pr-select .custom_select')).not.toBeNull()` → `Received: null` (1 failed). With `[editable]="true"` added: 1 passed. Reverted, `git status` clean.
  - (b)–(f): `predicted — greenfield artifact (observed in QSE-T-1)`. `entityOptions` does not exist at specify time. Each mutation's red is observed after implementation, by applying it and quoting the failure text verbatim in `execution.md` before the task closes.
- **Disqualifier:**
  - A red from a DI or setup error, an unmatched template tag, a `TypeError` or a timeout is **not** a red: fix the harness and re-run.
  - If (b)–(f) stay green under their mutation, the fixture is inert: fix the fixture, never the assertion.
  - If the real `CustomFieldsModule` cannot be compiled in the Jest harness, **stop and escalate (Pivot)**. Do not fall back to a stub-input assertion, because that would prove the binding, not the rendering.
- **Consumers:** `quality-assurance.component.spec.ts` (`:39` mock `rolesSE`, `:41` list fixture, `:94-102` admin and `allInitiatives`, `:116-122` empty list, `:233-290` legacy block) · `quality-assurance.zoneless.spec.ts` (`:21-37` stub, mock at `:52+`). No `*.cy.ts` and no other `src` file reads the select, `allInitiatives` or `entityOptions` (design P-8).
- **Verification:**
  - `npx jest --silent --no-coverage --maxWorkers=2 src/app/pages/quality-assurance` (from `onecgiar-pr-client`; on this Windows host run `node node_modules/jest/bin/jest.js …` if `npx` is not on PATH);
  - `npx ng lint --quiet`;
  - `npm run build`: compile gate for templates. Falsifier: bind `[editable]` on the zoneless stub without declaring the input → build or test red.
- **Done:**
  - [x] Regression test red on unchanged code (quote it), then green.
  - [x] Falsifiers (a)–(f) applied one at a time after implementation, each red quoted in `execution.md`, then reverted.
  - [x] Folder specs all green with 0 existing assertions edited, apart from fixtures gaining `roles` / `rolesVersion` / `editable`.
  - [x] Lint and build green.
  - [x] Diff touches only the files listed. No write to `rolesSE.readOnly` and no new log line.
- **Skills:** `angular-developer`, `tdd`.

## 4. HITL check (after QSE-T-1, before closing)

Santiago, on **TEST** (`qaSpEmbed = 'new'`), with Justin Dela Rueda's account or a non-admin user with ≥2 program roles:

1. "Select Entity" is a dropdown listing exactly the user's program-role programs (Justin: SP01, SP02, SP06, SP09).
2. Picking each one loads QA with "SPxx · …" in its header. Switching back and forth 3+ times shows no "link expired".
3. If one of Justin's programs is missing, run on **TEST** (then **PROD**) the `role_by_user` query from `proposal.md` §Root Cause. A missing or inactive row settles P-9 as a data issue, not a code issue.

## 5. Traceability

| Requirement / clause | Task |
|---|---|
| QSE-FR-1.S1 (+ BUT) | QSE-T-1 step 1 |
| QSE-FR-1.S2 (+ AND IT MUST) | QSE-T-1 step 3 |
| QSE-FR-2.S1 | QSE-T-1 step 2 |
| QSE-FR-2.S2 (+ BUT) | QSE-T-1 step 2 |
| QSE-FR-2.S3 (+ AND IT MUST) | QSE-T-1 step 2 |
| QSE-FR-2.S4 | QSE-T-1 step 2 |
| QSE-FR-2.S5 (+ BUT) | QSE-T-1 step 2 |
| QSE-FR-2.S6 | QSE-T-1 step 2 |
| QSE-NFR-1, QSE-NFR-2 | QSE-T-1 Done (diff review) |
| Real-session visual, P-9 | §4 HITL check |
