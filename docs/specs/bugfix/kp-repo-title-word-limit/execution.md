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
