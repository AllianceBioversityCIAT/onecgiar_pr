# Validation Report — Bilateral ToC: "Keep default linkage" as the default

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/bilateral-toc-default-linkage` |
| Ticket | ITSM-1766 |
| Validated on | 2026-12-04, branch `qa-development-2026-ss` (HEAD contains `33a94b155`) |
| Validator | `/akili-validate`, T3 (opus), a separate session from the implementer |
| Inputs | `requirements.md`, `design.md`, `tasks.md`, `execution.md` (no `proposal.md`, no `test-report.md`, because the spec is Lite) |

## 2. Summary

**Verdict: PASS with 3 WARN. Ready to archive.** There are no FAIL or BLOCKED findings.

| Result | Count |
|---|---|
| PASS | 11 |
| WARN | 3 (W-1 spec doc status, W-2 lint command in the task, W-3 read-only manual check covered only by Jest) |
| FAIL | 0 |
| BLOCKED | 0 |

Where the code has landed: `33a94b155` is in `qa-development-2026-ss`, `performance-refactor` and `staging` (merge `6fbcf2308`). It is **not in `master`** yet. Its last merge was #818, which predates this change. The NFR-1 PR line is still owed on the next staging → master PR.

## 3. Task Completion

| Task | Status | Evidence | Result |
|---|---|---|---|
| BIL-TDL-T-1 | `[x]` | `execution.md`: Reviewer PASS, the red run recorded, the Leader re-ran the evidence, HITL editable check on result 9441 | PASS |

## 4. File Existence

| File (per design / tasks) | Expected | Found | Result |
|---|---|---|---|
| `section-toc.component.ts` | modified, else-branch only | +3 LOC at L292-296 (`else if (!this.readOnly())` → `applyProjectDefaultMode()`) | PASS |
| `section-toc.component.spec.ts` | modified, BIL-TOC-T-7 block | +58 LOC: the `emptyChoicesState` fixture and tests 9a–9d | PASS |
| Server / DTO / Fetcher / payload doc | untouched | `git show --stat 33a94b155`: no server path | PASS |

## 5. Build Integrity

| Check | Command | Result |
|---|---|---|
| Unit tests | `npx jest src/app/pages/bilateral/components/section-toc --silent --reporters=summary --no-coverage` | `Test Suites: 2 passed`, `Tests: 124 passed, 124 total`: PASS |
| Lint | `npx ng lint --quiet` | `All files pass linting.`: PASS |
| Build | not run. No template or type change (the requirements gate table says `ng build` is not needed) | n/a |

## 6. Requirement Coverage

| Clause | Owner | Code | Test | Result |
|---|---|---|---|---|
| R-1 Editable: preselected, detail hidden, saved once with the click payload | T-1 (a) | `loadTocState()` → `applyProjectDefaultMode()` (DD-1, the same method as the click) | 9a: `linkageMode = project_default`, `showDetailForm = false`, `saveTocMapping` ×1 with `{project_default, planned_result: true}`; HITL 9441 | PASS |
| R-1 `AND IT MUST` still switch to Customize | T-1 (a) | `onModeChange` unchanged | 9a: `onModeChange('custom')` → `custom` | PASS |
| R-1 Read-only `BUT` must NOT write | T-1 (b) | the `readOnly()` gate (DD-2), plus `schedulePayload()` returning early when `isReadOnly()` | 9b: `linkageMode` null, `saveTocMapping` not called | PASS (see W-3) |
| R-1 Existing choices `BUT` must NOT overwrite: persisted mode | T-1 (c) | the first branch is untouched | 9c | PASS |
| R-1 Existing choices: `planned_result = false` | T-1 (c) | the unplanned branch is untouched | 9d | PASS |
| R-1 Existing choices: saved custom data, no mode | T-1 (c) | the custom-derivation branch is untouched and precedes the new branch | pre-existing test 5 (`toc_result_id`/`indicator_id` set → `custom`) | PASS (advisory A-1) |
| NFR-1 No `/api/bilateral/*` change | T-1 DoD | no server diff; the payload equals the existing click save (P-4) | — | PASS. The PR line is still owed (§11) |

The eval gate does not apply (`AI Agent: no`).

## 7. Linting & Code Quality

The production diff is 3 lines and reuses an existing method. There is no new state, API, or template.

**4R advisory (does not affect the verdict):**

| ID | Lens | Note |
|---|---|---|
| A-1 | reliability | Test 5 covers the "saved custom data" branch but does not assert `saveTocMapping` was not called. The branch order makes the call impossible, and the Reviewer's mutation trace covered widening. A one-line `not.toHaveBeenCalled()` there would pin it explicitly. |
| A-2 | risk (UX) | Opening an old result with no choice now shows "Unsaved changes" even if the user only views it. The user accepted this on 2026-12-03 (`execution.md`). It may draw support questions, so mention it in the ticket reply. |
| A-3 | reliability | `loadTocState()` re-runs if `initiativeId` changes and stages the default again. This is harmless: staging is idempotent, and after a save the persisted mode takes the first branch. |

## 8. Design Conformance

| Item | Result |
|---|---|
| DD-1 reuse `applyProjectDefaultMode()` | PASS |
| DD-2 gate on `readOnly()` | PASS |
| DD-3 only the "nothing chosen" branch touched | PASS (L276-291 identical to the baseline) |
| Premise Ledger P-1…P-5 | The Reviewer verified them at `362f537db`. P-3/P-5 (the L300 guard is skipped on the new path) are consistent with the code |
| Budget | 1/1 tasks, ~3 + 58 LOC against ~5 + ~50, 1/1 rounds. Within budget |
| Cross-document figures | "Count: 5 verified" matches the 5 ledger rows. The execution LOC matches the diff. `tasks.md` says "three tests", which became four (9a–9d) because (c) has two cases. Cosmetic, no correction needed |
| Execute-time drift | The HITL timing correction (the PATCH fires on Save draft or Next, not on open) is recorded in `execution.md` and applied in `tasks.md`. R-1's meaning is unchanged |

## 9. Test Evidence Summary

| Kind | Evidence |
|---|---|
| Red → green | 9a red at the baseline (`Expected "project_default" / Received null`), green after the fix |
| Guards | 9b/9c/9d green before and after. Mutation: dropping the gate fails 9b; widening the branch fails 9c/9d (traced by the Reviewer) |
| Manual | HITL on TEST result 9441: `aria-pressed="true"` on `toc-default-yes-btn`, staged as "Unsaved changes", one `PATCH …/toc-mapping/11909` 200 on Save draft, `toc-state` then `project_default` |

## 10. Agent Guide / Constitution Impact

No `## Constitution Impact` notes. The `section-toc/` and `pages/bilateral/` folders have no `CLAUDE.md`, so the folder-docs convention does not apply. Pending from `execution.md`: persona drift (`leader.md`, `tester.md` OUTDATED) is recorded for `staging`, not this branch.

## 11. Remediation

| ID | Severity | Finding | Action |
|---|---|---|---|
| W-1 | WARN | `requirements.md` and `design.md` still say `Status: draft` | `/akili-archive` sets the final status |
| W-2 | WARN | The task's `npx eslint <file>` cannot run (the client has no flat config). `ng lint` was used instead | Kaizen item: use `npx ng lint --quiet` in client task templates |
| W-3 | WARN | Read-only was not checked by hand (no read-only result with no choice exists) | Accepted by the user 2026-12-03; covered by Jest 9b plus the `schedulePayload()` guard |
| — | owed | NFR-1 / AGENTS.md §6 PR line on the staging → master PR: "W3/Bilateral: client-only, `/api/bilateral/*` payload unchanged (server already accepts `project_default`)" | At PR time |

## 12. Archive Readiness Recommendation

**Archive-ready.** All tasks are `[x]`, there are no FAILs, and every WARN is accepted or assigned to archive or kaizen.

```text
/akili-archive changes/bilateral-toc-default-linkage
```
