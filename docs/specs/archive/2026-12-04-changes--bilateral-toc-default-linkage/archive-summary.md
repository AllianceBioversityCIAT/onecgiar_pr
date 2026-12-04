# Archive Summary — Bilateral ToC: "Keep default linkage" as the default

**Outcome:** delivered and validated (PASS, 3 accepted WARN). It is client-only and live in `staging`, but not in `master` yet.

## 1. Document Control

| Field | Value |
|---|---|
| Ticket | ITSM-1766 (Pascale Sabbagh, IFPRI) |
| Original Spec Path | `docs/specs/changes/bilateral-toc-default-linkage/` |
| Archive Date | 2026-12-04 |
| Archived on branch | `qa-development-2026-ss` |
| Final Status | done |
| Extends | `archive/2026-09-18-bilateral--toc-default-linkage` |

## 2. Requirements Delivered

| ID | What | Status |
|---|---|---|
| BIL-TDL-R-1 | "Keep default linkage" is preselected and saved when the lead project has a default and no choice exists (editable only); read-only writes nothing; existing choices are untouched | Delivered |
| BIL-TDL-NFR-1 | No `/api/bilateral/*` contract change | Delivered. The PR line is still owed on staging → master |

## 3. Files Changed

| File | Change |
|---|---|
| `onecgiar-pr-client/.../section-toc/section-toc.component.ts` | +3 LOC: an `else if (!this.readOnly())` → `applyProjectDefaultMode()` branch in `loadTocState()` |
| `onecgiar-pr-client/.../section-toc/section-toc.component.spec.ts` | +58 LOC: tests 9a–9d and the `emptyChoicesState` fixture |

Commit `33a94b155`. It is in `qa-development-2026-ss`, `performance-refactor` and `staging` (`6fbcf2308`).

## 4. Test Evidence

| Kind | Result |
|---|---|
| Jest (section-toc) | 124/124 passed, re-run at validation on 2026-12-04 |
| Lint | `npx ng lint --quiet`: all files pass |
| Red → green | 9a failed at the baseline and passed after the fix; guards 9b–9d green throughout |
| HITL | TEST result 9441: the button is pressed, the default is staged, and one PATCH 200 is sent on Save draft |

## 5. Validation Summary

PASS: 11 · WARN: 3 · FAIL: 0 · BLOCKED: 0. See `validation-report.md`.

## 6. Accepted Warnings / Follow-Ups

| Item | Owner / where |
|---|---|
| W-1 doc status `draft` | Fixed at archive (`done`) |
| W-2 `npx eslint <file>` cannot run in the client | Kaizen `digest-update` (recurrence) |
| W-3 read-only not checked by hand | Accepted by the user 2026-12-03 (Jest 9b) |
| PR line "W3/Bilateral: client-only, `/api/bilateral/*` payload unchanged (server already accepts `project_default`)" | Next staging → master PR |
| Ticket reply, including the "Unsaved changes" on first view side effect | Santiago, after the master release |

## 7. Historical Notes

- The task's HITL text first said a PATCH fires on open. In fact `saveTocMapping()` only stages through `schedulePayload()`, and the PATCH is sent on Save draft or Next. This was corrected in `tasks.md` at execution time.
- The user chose "selected **and saved**" over "shown only" (DD-1). A side effect follows: an old result with no choice gets `project_default` the first time it is saved in edit mode.

## 8. Diagrams

None. The spec has no `diagrams/` folder or diagram slot.
