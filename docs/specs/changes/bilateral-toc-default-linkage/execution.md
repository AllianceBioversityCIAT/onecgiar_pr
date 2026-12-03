# Execution Log — Bilateral ToC: "Keep default linkage" as the default

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/bilateral-toc-default-linkage` |
| Ticket | ITSM-1766 |
| Branch | `qa-development-2026-ss` (baseline `362f537db`) |
| Approval Mode | gated |
| Leader model | opus (T1) |
| Implementer / Reviewer | `akili-implementer` (T2) / `akili-reviewer` (T3) |
| Persona drift at start | `akili doctor --agents`: `leader.md` primary-instructions OUTDATED (2.36.0), `tester.md` prove-behavior OUTDATED (2.34.1); implementer and reviewer CURRENT. Not fixed on this branch (shared-file write discipline); pending for `staging` |

## Task Execution History

### BIL-TDL-T-1: Default the linkage to `project_default` on load (editable only)

- **Status:** PASS (Reviewer) + HITL editable check PASS. Closed `[x]` 2026-12-03. The NFR-1 PR line is still owed at PR time
- **Date:** 2026-12-03
- **Attempts:** 1
- **Skills / effort:** `angular-developer`, `tdd` · medium

#### Attempt 1

- **Files changed:**
  - `onecgiar-pr-client/src/app/pages/bilateral/components/section-toc/section-toc.component.ts`: in `loadTocState()`, `else { linkageMode.set(null) }` becomes `else if (!this.readOnly()) { applyProjectDefaultMode() } else { linkageMode.set(null) }`, plus an `@akili-spec` comment (+3 LOC)
  - `onecgiar-pr-client/src/app/pages/bilateral/components/section-toc/section-toc.component.spec.ts`: tests 9a–9d and the `emptyChoicesState` fixture in the BIL-TOC-T-7 block (+58 LOC)
- **Red run (baseline source):** `npx jest src/app/pages/bilateral/components/section-toc --silent --reporters=summary --no-coverage` gave `Tests: 1 failed, 123 passed, 124 total`. 9a failed on `expect(component.linkageMode()).toBe('project_default')` with `Expected: "project_default"` / `Received: null`, a behavioral failure and not a setup one. 9b, 9c and 9d were green at baseline (guards). The falsifier mutations for (b) and (c) were not executed; the Reviewer traced them by reading the code (see below).
- **Implementer verification:**
  - Jest: `Test Suites: 2 passed, 2 total`, `Tests: 124 passed, 124 total`
  - Lint: `npx ng lint --quiet` gave `All files pass linting.`
- **Evidence re-run (Leader inline, non-author):** VERIFIED. Jest gave `124 passed, 124 total`, and `npx ng lint --quiet` gave `All files pass linting.`
- **Reviewer verdict:** PASS (lens checklist). The only production change is the new `else if (!this.readOnly())` before the final else. It reuses `applyProjectDefaultMode()` (DD-1), read-only still reaches `linkageMode.set(null)` (DD-2), and the persisted, unplanned and custom branches are unchanged (DD-3).
  - The guard at L300 (`!plannedSelectionLocked && !linkageMode()`) is now skipped on the new path. This is harmless: `planned_result` is null there, and the `readPaDeferStorage` fallback only affects the P/A defer checkbox, which is not rendered when a project default exists (P-5).
  - Fresh mocks are created per test, so `toHaveBeenCalledTimes(1)` is a real count.
  - Mutation trace: dropping the `readOnly()` gate fails 9b, and widening the branch fails 9c and 9d.
  - No ADVISORY block (diff under 50 LOC of code).
- **runtime events:** none
- **spawns:** implementer 13 calls, 111543 tokens, ended partial (Not Done / Assumptions: assumptions only); reviewer 9 calls, 67402 tokens, ended complete

#### Not Done / Assumptions (Implementer, verbatim)

> - The task's `npx eslint <file> --quiet` command fails at once with "ESLint couldn't find an eslint.config.(js|mjs|cjs) file", because the client has no flat config. I ran `npx ng lint --quiet` for the whole client instead, which is the AGENTS.md lint command for this package.
> - The manual HITL check is left to the Leader, as stated in the task.
> - Nothing was committed. I did not touch the `bilateral-manual-create-form/*` changes from the other spec.

There are assumptions only and no owed Implementer item, so no continuation was spawned. The Reviewer accepted the lint substitution.

- **Requirements covered:** BIL-TDL-R-1, all three scenarios (9a editable + switch to custom, 9b read-only, 9c/9d existing choices). BIL-TDL-NFR-1: no API, DTO or payload change.
- **Decisions made:**
  - Accepted `npx ng lint --quiet` in place of the per-file `eslint` command, which cannot run (the client has no flat config). Spec text not amended; noted here for `/akili-archive`.
- **Issues encountered:** the task's verification command `npx eslint <file> --quiet` is not runnable in this client (no `eslint.config.*`).
- **Budget:** 1/1 tasks · ~3 production + ~58 test LOC (budget ~5 + ~50) · 1/1 review rounds. Within budget.
- **Open DoD items:**
  - The manual HITL check: `aria-pressed="true"` on `toc-default-yes-btn` and one `PATCH …/toc-mapping/:id` when opened editable; no PATCH when opened read-only.
  - The PR description line: "W3/Bilateral: client-only, `/api/bilateral/*` payload unchanged (server already accepts `project_default`)".
- **Final verification result:** automated checks green; manual check partly done (see below).

#### HITL manual check (Leader in Chrome, 2026-12-03, local stack on the TEST database, user's own session)

- **Candidate selection (read-only GETs, nothing opened):** `GET /api/bilateral/center/toc-state/:id` was run over the 41 IFPRI results in Editing (phase 36). Two have project-default nodes and no choice saved: result 9441 (id 11909, 3 nodes) and result 9467 (id 11935, 1 node).
- **Editable check on result 9441: PASS, with a timing correction.**
  - On opening Contributors & partners, `toc-default-yes-btn` has `aria-pressed="true"` and "Customize linkage" has `aria-pressed="false"`.
  - No `PATCH` is sent when the section loads. `saveTocMapping()` → `schedulePayload()` only stages the payload: the field becomes dirty and the page shows "Unsaved changes". Clicking the button does exactly the same, so this matches R-1 ("exactly as a click on that button saves it"). The task's HITL text, "a `PATCH` fires once" on open, was wrong about *when* the PATCH is sent.
  - After "Save draft", exactly one `PATCH /api/bilateral/center/toc-mapping/11909` returned 200. `toc-state` then gave `toc_linkage_mode: project_default`, `planned_result: true`, `toc_result_id: 7109` (the server resolves the default node).
- **Read-only check: not run.** The session user can edit both candidates, and a result that is already read-only (submitted or in review) already has a ToC choice saved, so it would not reach the new branch. Covered by Jest 9b, plus a second guard: `schedulePayload()` returns early when `isReadOnly()`.
- **Observed side effect, to tell the user:** opening an old result with no choice now shows "Unsaved changes" even if the user only looks at it.
- **User decision (2026-12-03):** "si ya probaste ya pasemos esto a mi rama y a performance-refactor ya mismo". The user accepts the editable check, the read-only case covered by Jest 9b, and the staged-save behavior, and asks to ship.
- **Execute-time spec edit:** `tasks.md` BIL-TDL-T-1 Verification, Manual (HITL) line. It now says the ToC field is staged on load and that "Save draft" or Next sends one PATCH, instead of a PATCH on open. This is a factual correction; R-1's meaning is unchanged ("exactly as a click"). Correction Closure grep for `PATCH` / `fires once` across the spec folder found no other site.
- **Task closed:** `[x]` on 2026-12-03.
