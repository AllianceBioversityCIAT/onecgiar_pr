# Tasks — Bilateral ToC: "Keep default linkage" as the default

## 1. Scope

- **Module / feature:** bilateral / ToC default linkage (ITSM-1766)
- **Linked spec:** `requirements.md` + `design.md` (this folder)
- **Status:** done (2026-12-03)
- **Branch:** `qa-development-2026-ss`. The uncommitted `bilateral-manual-create-form/*` changes in the working tree belong to another spec. Don't stage or touch them.

## 2. Task list

### [x] BIL-TDL-T-1: Default the linkage to `project_default` on load (editable only)

- **Type:** client + tests
- **Implements:** BIL-TDL-R-1 (all three scenarios, including the `BUT` and `AND IT MUST` clauses), BIL-TDL-NFR-1
- **Design refs:** DD-1, DD-2, DD-3; Premise Ledger P-1…P-5
- **Files:** `onecgiar-pr-client/src/app/pages/bilateral/components/section-toc/section-toc.component.ts` (the `loadTocState()` else-branch at L292-294 only), `section-toc.component.spec.ts` (the `SectionTocComponent default linkage integration (BIL-TOC-T-7)` block)
- **Depends on:** none
- **Estimate:** S
- **Review:** checklist. Two branches, one reused method, behavior fully pinned by Jest.
- **Skills:** `angular-developer`, `tdd`
- **Scope:**
  1. Write the tests first (red), in the BIL-TOC-T-7 block, using `await (component as any).loadTocState()` as tests 5 and 6 do:
     - (a) editable, project default with nodes, all state null → `linkageMode() === 'project_default'`, `showDetailForm() === false`, `saveTocMapping` called exactly once with `{ toc_linkage_mode: 'project_default', planned_result: true }`; then `onModeChange('custom')` → `linkageMode() === 'custom'` (the `AND IT MUST` clause);
     - (b) same state with `fixture.componentRef.setInput('readOnly', true)` → `linkageMode()` is `null` and `saveTocMapping` is not called (the `BUT` clause);
     - (c) existing-choices guard: persisted `toc_linkage_mode: 'custom'`, and `planned_result: false` → mode unchanged from today (`'custom'` and `null` respectively), and `saveTocMapping` is not called (the `BUT` clause).
  2. In the L292-294 else-branch: when the section is editable, call `applyProjectDefaultMode()`; when it is read-only, keep `linkageMode.set(null)`. No other line changes.
- **Falsifier:** (a) goes red if the branch keeps `linkageMode.set(null)`; (b) goes red if the `readOnly()` gate is dropped (a save fires); (c) goes red if the change is moved above the persisted/unplanned branches.
- **Red run (observed at baseline, 362f537db, temporary probe since reverted):** `Expected: "project_default"` / `Received: null`, `Tests: 1 failed, 107 skipped`.
- **Disqualifier:** a red caused by setup (a missing provider, a template error, or an unresolved promise) instead of the `linkageMode`/`saveTocMapping` assertion isn't a red. Also, if (b) passes before the fix, it proves nothing alone: it must stay green after the fix while (a) turns green.
- **Consumers:** `grep -rn "loadTocState\|linkageMode" onecgiar-pr-client/src onecgiar-pr-client/cypress --include=*.ts` → `section-toc.component.spec.ts` (BIL-TOC-T-7 tests 3-6+) and `bilateral-auto-save.service.spec.ts` (the service only, not affected). No E2E pins it. All existing tests in `section-toc.component.spec.ts` stay green.
- **Verification:**
  - `npx jest src/app/pages/bilateral/components/section-toc --silent --reporters=summary --no-coverage` → all green
  - `npx eslint src/app/pages/bilateral/components/section-toc/section-toc.component.ts --quiet` → clean
  - Manual (HITL): open a bilateral result whose lead project has a default linkage and no ToC choice → "Keep default linkage" is pressed (`aria-pressed="true"` on `toc-default-yes-btn`) and the ToC field is staged as dirty ("Unsaved changes"), exactly as a click on that button stages it; "Save draft" (or Next) then sends exactly one `PATCH …/toc-mapping/:id`. Read-only → nothing is staged, no PATCH. (Corrected 2026-12-03 at the HITL check: `saveTocMapping()` stages through `schedulePayload()`; it does not PATCH on load.)
- **Definition of done:** the three tests are red before step 2 and green after; the full spec file is green; lint is clean; the manual check is recorded in `execution.md`; the PR description states "W3/Bilateral: client-only, `/api/bilateral/*` payload unchanged (server already accepts `project_default`)".

## 3. Coverage closure

| Clause | Owner |
|---|---|
| R-1 Editable: preselected + saved once | T-1 (a) |
| R-1 `AND IT MUST` still switch to Customize | T-1 (a) |
| R-1 Read-only `BUT` must NOT write | T-1 (b) |
| R-1 Existing choices `BUT` must NOT overwrite | T-1 (c) |
| NFR-1 No API change, stated in the PR | T-1 DoD |
