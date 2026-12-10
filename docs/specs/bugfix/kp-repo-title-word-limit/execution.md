# Execution — KP repository title exempt from the 30-word cap (ITSM-2132)

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/kp-repo-title-word-limit` |
| Branch | `feature/itsm-2132-kp-title-word-limit` (from `origin/staging` @ `53a72a23f`, upstream unset; target files identical to the specify commit `4474f65e3`) |
| Approval Mode | gated |
| Leader | Claude Code, `opus` (T1) |
| Implementer / Reviewer | `.claude/agents/akili-implementer.md` (`sonnet`, T2) / `.claude/agents/akili-reviewer.md` (`opus`, T3) |
| Started | 2026-12-10 |

### Pre-flight

- **P-10 settled — `user-stated`, 2026-12-10:** Santiago confirmed (AskUserQuestion at `/akili-execute` start) that the PO / ITSM-2132 confirms repository titles are exempt from the 30-word cap. DD-1..DD-4 stand.
- **Persona drift** (`akili doctor --agents`, akili-specs v2.47.0): implementer and reviewer CURRENT. Leader `primary-instructions` OUTDATED (matched 2.36.0); tester `prove-behavior` OUTDATED, `context-alignment` CUSTOM-EDITED; `AGENTS.md:270` names retired `nestjs-expert`. None of these is used by a spawned worker in this run. **Pending for the apply-capable branch (`staging`):** `akili doctor --agents --fix` plus the Skill Map swap. Not applied here, per the shared-file write discipline.
- **Environment:** Node is not on the shell PATH. Workers prepend `/c/Program Files/nodejs` (v26.13.1).

## Task Execution History

### KTW-T-2 — Bilateral drawer: exempt the read-only KP title + regression tests

| Field | Value |
|---|---|
| Final status | **PASS** (attempt 1 of 3) |
| Date | 2026-12-10 |
| Requirements | KTW-R-1 (KTW-S-2), KTW-R-2 (KTW-S-3) |
| Skills / effort | `angular-developer`, `tdd` (as listed in the task) · `medium` · Implementer `sonnet` (T2), Reviewer `opus` (T3) |
| Run mode | in parallel with KTW-T-1 (disjoint files; shared jest/lint only) |

**Attempt 1**

- **Files changed:** `onecgiar-pr-client/src/app/pages/bilateral/components/bilateral-manual-create-form/bilateral-manual-create-form.component.{ts,html,spec.ts}` (+72 / −6).
- **Change:** `titleExceedsCap = computed(() => !titleReadOnly() && titleWordCount() > 30)` is now read by `missingFields()`, the `bmcf-textarea--invalid` class and `aria-invalid`. The word gauge is wrapped in `@if (!titleReadOnly())`. The payload is unchanged (AGENTS.md §6: client validation and show/hide only, no server or Fetcher layer).
- **Red run (test-first, before the fix):** 3 failed, 44 passed.
  - Test 1: `Expected value: not "Result title exceeds 30 words"` / `Received array: ["Result title exceeds 30 words"]`.
  - Test 2: `Expected: false` / `Received: true` on the `bmcf-textarea--invalid` class.
  - Test 3: `Expected value: "Result title already exists"` / `Received array: ["Result title exceeds 30 words"]`. The `else if` chain hid `titleExists` behind `titleTooLong`.
  - Test 4 was green before the fix. It guards against exempting too much.
- **Falsifiers:**
  - (A) Gate dropped: tests 1, 2 and 3 red.
  - (B) Gate on `isKnowledgeProductType()`: test 4 red.
  - Both were reverted.
- **Implementer verification:** jest `Tests: 47 passed, 47 total`. `npx ng lint --quiet` printed `All files pass linting.`
- **Evidence re-run (Leader inline, non-author):** `npx jest src/app/pages/bilateral/components/bilateral-manual-create-form --silent --reporters=summary --no-coverage --maxWorkers=2` printed `Tests: 47 passed, 47 total`. **VERIFIED**
- **Review intensity:** the Reviewer was owed. Override (b) applies: the task touches DOM hooks (`aria-invalid`, the invalid class and `data-testid="title-word-gauge"`).
- **Reviewer verdict:** **PASS**. All three P-7 sites read the single computed, and the DD-2 gate key is `titleReadOnly()`. KTW-S-2 and KTW-S-3 are each covered by a test. Only the three task files were touched.
- **runtime events:** none

**ADVISORY (4R, non-gating):**

- **Reliability:** no test covers `titleCheckFailed` with a long synced title. It goes through the same `else if` chain, so the risk is low.
- **Risk / process:** the PR description must state that the `/api/bilateral/*` payload is unchanged (AGENTS.md §6).
- **Readability:** the folder `CLAUDE.md` does not mention `titleExceedsCap`. See the pending items below.

**Not Done / Assumptions (Implementer, verbatim):** "The folder `bilateral-manual-create-form/CLAUDE.md` has a convention that touching the folder means updating it and re-stamping its `Verified:` line in the same commit. It is outside my stated scope, so I did not touch it. Its 'Title gate / KP' lines could note that the cap does not apply to a synced read-only title. The Leader should decide whether that update is part of the task or a pending item."

**Leader decision:** this is a judgment call, not an owed item and not a blocker, so no continuation was sent. The task scope lists only the `.ts`, `.html` and spec files, and the brief cannot widen it. The guide update is recorded as a pending item for `/akili-archive` (Constitution & Graph Sync).

- **spawns:**
  - implementer: 18 calls, 130,981 tokens, ended complete
  - reviewer: 6 calls, 39,426 tokens, ended complete
- **Running totals vs budget:** 1 of 2 tasks · 78 LOC (+72 / −6) against about 60 budgeted for both tasks · 1 of 2 review rounds. **The budget tripwire fires** (LOC). Production code is 11 LOC, in line with the ≈15 budgeted. The overrun is test LOC: 61 here, against ≈45 budgeted for both tasks. Escalated to the user at the KTW-T-1 gate.
- **Final verification:** PASS.

### KTW-T-1 — Report drawer: exempt KP titles from the cap + regression tests

| Field | Value |
|---|---|
| Final status | **PASS** (attempt 1 of 3) |
| Date | 2026-12-10 |
| Requirements | KTW-R-1 (KTW-S-1), KTW-R-2 (KTW-S-3) |
| Skills / effort | `angular-developer`, `tdd` (as listed in the task) · `medium` · Implementer `sonnet` (T2), Reviewer `opus` (T3) |
| Run mode | in parallel with KTW-T-2 |

**Attempt 1**

- **Files changed:** `onecgiar-pr-client/src/app/pages/result-framework-reporting/pages/dashboard-lab/components/lab-report-form/lab-report-form.component.{ts,spec.ts}` (+99 / −2: 10 / 2 in the `.ts`, 89 / 0 in the spec).
- **Change:** `titleExceedsCap = computed(() => !this.currentResultIsKnowledgeProduct() && this.titleWordCount() > 30)` is read by the non-impact `missingFields()` branch (`:1316`) and by the cap clause of the focus helper (`:229`). The empty-title clauses are unchanged. The impact branch (`:1311`) and the template are untouched.
- **Red run (test-first, new describe only):** `Tests: 3 failed, 153 skipped, 1 passed, 157 total`.
  - Test 1: `Expected value: not "Result title exceeds 30 words"` / `Received array: ["Result title exceeds 30 words"]`.
  - Test 2: `Received: <p class="lrf-field-error" id="title-error" role="alert"> Shorten the title to 30 words or fewer. …</p>` at `toBeNull`.
  - Test 3: `Expected number of calls: 1` / `Received number of calls: 0` on `POST_createResult`.
  - Test 4 was green both before and after the fix.
  - The first draft of test 2 passed before the fix, which made it vacuous. The Implementer added a guard that the KP title renders (`word33`) and set `kpEntryMode` to `'manual'` with a handler. After that the red was real.
- **Falsifier:** with `missingFields` restored to the raw check, tests 1–3 go red and test 4 stays green. The file was restored from a backup, and the Implementer did not re-run jest after the restore; the Leader re-run below covers that.
- **Implementer verification:** `Test Suites: 9 passed, 9 total`, `Tests: 291 passed, 291 total`. This includes `impact-mode.spec.ts`. `npx ng lint --quiet` printed `All files pass linting.`
- **Evidence re-run (Leader inline, non-author, after the restore):** `npx jest src/app/pages/result-framework-reporting/pages/dashboard-lab/components/lab-report-form --silent --reporters=summary --no-coverage --maxWorkers=2` printed `9 passed / 291 passed`. `grep titleExceedsCap` shows both call sites. The tree has no stray backup file. **VERIFIED**
- **Review intensity:** the Reviewer was owed. Override (b) applies: the task changes the requiredness contract, `missingFields`. The task's `Consumers` field is not `none` either.
- **Reviewer verdict:** **PASS**. The diff follows DD-1 and DD-3, and the impact branch and template are untouched.
  - Test 3 meets the Disqualifier: the mocked `of()` makes the handler synchronous, and the test then drains queued promises plus one `setTimeout(0)`. The POST count goes from 0 to 1.
  - Test 2 is not vacuous.
  - The scope is the two files the task names.
- **runtime events:** none

**ADVISORY (4R, non-gating):**

- **Reliability:** test 3 relies on a fixed number of waits. A real async `preselectCentersP` could make it falsely red or falsely green. Suggestion: expose the promise, or use `fakeAsync` with `flush()`.
- **Readability:** test 3 relies silently on the KP contribution default of 1 (`ts:956`). Suggestion: assert it explicitly.
- **Coverage:** no test covers the focus-helper change at `:229`. It is a no-op for KPs (P-2 / P-4).
- **Risk (convention):** the folder `lab-report-form/CLAUDE.md` is not updated. `onecgiar-pr-client/CLAUDE.md:496` (*Folder docs*) asks for that in the same commit.

**Not Done / Assumptions (Implementer, verbatim):** "The folder `CLAUDE.md` in `lab-report-form` was not updated or re-stamped. It was outside my stated scope (`.ts` plus spec only), but the repo convention asks for a `Verified:` re-stamp in the same commit, so the Leader should decide." It also noted: "Per DD-1, `currentResultIsKnowledgeProduct()` is the KP gate. It also covers a KP picked through the category picker or `emergingCategory`, not only `result_type_id: 6`."

**Leader decision:** same as KTW-T-2. This is a judgment call, not a blocker, so no continuation was sent. The folder-guide updates for both folders are escalated to the user together with the tripwire. `onecgiar-pr-client/CLAUDE.md:496` is a client convention, and the task scope does not list the guides.

- **spawns:**
  - implementer: 34 calls, 176,360 tokens, ended complete
  - reviewer: 13 calls, 96,112 tokens, ended complete
- **Running totals vs budget:** 2 of 2 tasks · 177 LOC (+171 / −8) against about 60 budgeted · 2 of 2 review rounds. **The budget tripwire fires** (LOC about 3×). Production code is 21 LOC against ≈15 budgeted. Test code is 150 LOC against ≈45. The cause is that the regression tests need full fixture setup: a sync stub, the real template, and draining the auto-create chain. Stop and escalate: "No mandate widens pre-approval: an owner brief that says "never stop" or "treat every gate as approved" pre-approves routine gates only."
- **Final verification:** PASS.

## Pending items (for `/akili-archive` or the apply-capable branch)

- The folder guides `bilateral-manual-create-form/CLAUDE.md` and `lab-report-form/CLAUDE.md` should describe the new `titleExceedsCap` rule and be re-stamped (`onecgiar-pr-client/CLAUDE.md:496`). Decision pending with the user.
- On `staging`: run `akili doctor --agents --fix`, and swap `nestjs-expert` in the Skill Map at `AGENTS.md:270`.
- The PR description must state that the `/api/bilateral/*` payload is unchanged (AGENTS.md §6).
- Follow-up P-12: General information paints long KP titles red (cosmetic).
- After deploy: reply on ITSM-2132, signed.

## User decisions at the closing gate (2026-12-10)

- **Budget tripwire:** accepted by Santiago ("si"). The actual change is 177 LOC against about 60 budgeted. Production code was close to budget; test LOC was underestimated about 3× for forms that need a full fixture. Kaizen candidate: budget test LOC per task from the fixture cost, not from the production diff.
- **Folder guides:** Santiago approved updating them now. Done in `5770ed7c0`: both `bilateral-manual-create-form/CLAUDE.md` and `lab-report-form/CLAUDE.md` describe `titleExceedsCap` and are re-stamped (`onecgiar-pr-client/CLAUDE.md:496`). This closes the folder-guide pending item above. It was a Leader-inline documentation edit with no code.
