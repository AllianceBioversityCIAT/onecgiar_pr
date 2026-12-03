# Proposal — Bilateral "Result Type" picker unusable on short/narrow viewports

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/bilateral-result-type-dropdown-clip` |
| Slug | `bilateral-result-type-dropdown-clip` — derived from free-text argument |
| Type | Bug |
| Deliverable | software |
| Approval Mode | gated |
| Stack (detected) | Angular 21 (`onecgiar-pr-client/package.json`) → `angular-developer`, `tailwind-design-system`, `spartan` (from the AGENTS.md Skill Map; `stack-detection.md` not run) |
| Requirement source | **ITSM-1533** (Pascale, Jira Service desk) + its screenshot, pasted in session 2026-12-03. Ticket ID goes in commit messages: `🐛 fix(bilateral) [ITSM-1533]: …` |
| Created | 2026-12-03 |
| W3/Bilateral rule (AGENTS.md §6) | UI-only change. `/api/bilateral/*` payload **unchanged** — say so in the PR description |

## 2. Intent

A W3/Bilateral submitter on a small screen must be able to pick the Result Type in the **Set up bilateral result** drawer and reach **Create and continue**.

## 3. Problem / Current Behavior

- On a small viewport the Result Type list opens **below** the trigger and is cut off by the sticky footer; only the first option is half-visible (screenshot).
- The list is an absolutely positioned `<ul class="bmcf-dropdown">` with `max-height: 240px`, always opening downward (`bilateral-manual-create-form.component.scss:39-54`). There is no flip-up or auto-scroll on open.
- It sits inside the scroll body `.bmcf-scroll` (`overflow-y-auto`), and the footer `.bmcf-footer` is a sibling below it (`bilateral-manual-create-form.component.html:2,262`). So the list can only be seen by scrolling `.bmcf-scroll`.
- While open, a full-screen `position: fixed` overlay `.bmcf-dropdown-overlay` (`z-index: 150`) covers everything and closes the list on click (`html:22`, `scss:33-37`). The user can't drag the scrollbar without closing it. Whether mouse-wheel or touch scrolling passes through the fixed overlay: `UNVERIFIED — confirm at source before relying on it` (T-1 browser repro).
- The drawer header (project summary + description + SP card) and the level cards use most of the height before the type field is shown (screenshot). That leaves a small scroll area.

## 4. Proposed Outcome

All result types for the chosen level are visible and selectable at any viewport ≥ 320 × 568, with no hidden popover and no blocking overlay. Keyboard and screen-reader users can select a type.

## 5. Scope

- `bilateral-manual-create-form` component: the Result Type control (template, SCSS, TS, spec).
- A regression test for the new control.

## 6. Non-Goals

- Collapsing the drawer header on short viewports (could be a follow-up if Pascale still lacks room).
- The sibling dropdowns in `bilateral-project-selector` and `bilateral-sp-selector`. They use the same overlay pattern but nobody has reported a problem; they are listed in Blast Radius only.
- Any change to result levels/types, payload, server, or Fetcher.

## 7. Affected Users, Systems, And Specs

| Item | Impact |
|---|---|
| W3/Bilateral submitters (center staff) | Can create results on laptops with small screens or browser zoom |
| `pages/bilateral/components/bilateral-manual-create-form/*` | Modified |
| `pages/bilateral/components/bilateral-manual-create-form/CLAUDE.md` | Update the "Contrato" line to describe the new control |
| `/api/bilateral/*`, Fetcher | None |

## 8. Visual Reference

- Source: None (screenshot of the bug only, pasted in session)
- Notes: the recommended control reuses the existing level-card / option styling, so no mockup is needed.

## 9. Bug Diagnosis

### Observed Symptom
Reporter's words (ITSM-1533, paraphrased): she can't select the result type in the manual bilat form. The dropdown is hidden by the info message saying she is one field away from creating ("1 field left before you can create", the footer), and the arrow on the right that should scroll down doesn't work.

Her screenshot shows the drawer on a short laptop viewport. The type list opens under the sticky footer, and only the first option is half-visible. "The arrow to the right" is the scroll body's scrollbar arrow.

### Reproduction Steps (reproduced 2026-12-03, Chrome DevTools Responsive **1106 × 644**, IFPRI, project N-300053)
1. Center page → Reporting → a project → Create → Set up manually.
2. Pick **Outcome** or **Output**, then open **Result Type** (the chevron turns to `expand_less`).
3. Expected: all types for the level are reachable. Actual: **no option is visible at all**. The trigger sits right on top of the sticky footer, so the whole list renders behind "1 field left before you can create". The scrollbar can't be used without closing the list.

Height budget at 644 px (screenshot): the drawer title, project card, SP card and "Back to create options" use about 290 px. The footer uses about 65 px. That leaves about 250 px of scroll body, and the level cards plus the Result Type label and trigger fill all of it.

### Root Cause (confirmed: code reading + browser reproduction)
The custom dropdown is a downward-only absolute popover inside a short `overflow-y:auto` body, with a sticky footer below it. A full-viewport fixed click-catcher covers the body and closes the popover on any click. When the body is shorter than trigger + 240 px, the options land outside the visible area. The only way to reach them is scrolling the body. The reporter tried exactly that with the scrollbar arrow, and it "does not work". This matches the code: the scrollbar sits under the fixed `.bmcf-dropdown-overlay` (`z-index: 150`), so her click lands on the overlay, which closes the list (`html:22`) instead of scrolling. The report and the 1106 × 644 reproduction both confirm the mechanism. Files: `bilateral-manual-create-form.component.html:11-35`, `.scss:33-54`.

### Blast Radius

| Check | Recorded as | Result |
|---|---|---|
| **Already fixed?** | `git log --all --oneline -- onecgiar-pr-client/src/app/pages/bilateral/components/bilateral-manual-create-form/` (latest `ebad5f26a` P2-3941, unrelated). `git log --all -i --grep="result type dropdown\|bmcf-dropdown\|small screen"` found only other components (`061387f14`, `c4294293b`, `280c87f95`, …) | Not fixed. Proceed |
| **Live path?** | `bilateral-manual-create-drawer-host.component.html:104` renders `<app-bilateral-manual-create-form>` when `selectedReportingWay() === 'manual'` → `bmcf-scroll` → `#bmcf-type-field` → `.bmcf-dropdown` | On the path the screenshot shows |
| **Siblings on the same state** | `grep -rln dropdown-overlay` → `bilateral-project-selector.component.html`, `bilateral-sp-selector.component.html` (same fixed-overlay pattern) | Not reported. Out of scope, noted for later |
| **Downstream consumers** | `RESULT_TYPES_BY_LEVEL` is read only by this component (`grep` over `*.ts` without specs). The spec file has no tests for `toggleTypeDropdown`/`showTypeDropdown` | No other consumers. The payload `{ levelId, typeId, title, handle? }` doesn't change |

### Fix Strategy
Logic and template change with a11y impact → `/akili-specify` (Lite) in **Bug Mode**, with a regression test.

## 10. Approach Options

| Option | What | Pros | Cons |
|---|---|---|---|
| **A. Inline option list (radiogroup)** | Replace the dropdown with an always-visible list of 3–4 selectable rows or chips (`role="radiogroup"`) under "Result Type", styled like the level cards | No popover, so nothing can clip. One click fewer. Fits any width (wraps). Deletes the overlay. Matches the level selector above | Takes about 150–200 px of vertical space, which is fine in a scroll body |
| B. Keep dropdown, patch it | On open, `scrollIntoView` the list; flip upward when space is short; replace the fixed overlay with a document click-outside listener | Smallest visual change | Still fragile under the sticky footer. Flip math plus listeners to maintain |
| C. Overlay library | Spartan/CDK popover or `p-select` with `appendTo="body"` and auto-flip | Robust positioning | Adds a dependency in this form. The popover sits above a fixed drawer (z-index juggling). Overkill for 4 options |

## 11. Recommended Approach

**Option A.** There are at most 4 options per level (`shared/result-types-by-level.ts`), so a dropdown adds little. An inline radiogroup removes the root cause instead of working around it. It's the smallest safe change: one component, `resultTypeId`/`onTypeSelected` are reused, `showTypeDropdown`/overlay are deleted, and the payload is unchanged.

## 12. Risks, Dependencies, And Open Questions

- **OQ-1 (resolved):** the trigger is viewport **height**, not width. Reproduced at 1106 × 644. Regression viewport for tests and validation: **1106 × 644**.
- **OQ-2:** At 644 px the drawer header uses about 45 % of the height. Option A fixes selection without touching it: the user scrolls the body normally, since there is no overlay. Compacting the header on short viewports (for example `@media (max-height: 720px)`: clamp the summary to 1 line, hide the description behind "Read more") would improve the experience but is **not needed for the fix**. Recommended as a follow-up unless the owner wants it bundled.
- Risk: Cypress/e2e selectors that click `.bmcf-select` would break. Grep for `bmcf-select` / `bmcf-option` in `cypress/` during specify.
- `missingFields()` / `focusFirstMissingField()` must still focus the new control (`#bmcf-type-field`), per the component's CLAUDE.md trap list.

## 13. Success Criteria

- At **1106 × 644** (the reproduction size), 320 × 568, and 150 % zoom on a 1366 × 768 screen, every type for both levels is visible and selectable, and Create becomes enabled once the title is filled.
- Arrow keys / Tab + Space select a type. Screen readers announce a radiogroup with the selected state.
- Regression test: after a level is selected, all types for that level render without any toggle, and clicking one sets `resultTypeId`.
- Client Jest and lint green. PR states that the `/api/bilateral/*` payload is unchanged.

## 14. Next Step

```text
/akili-specify bugfix/bilateral-result-type-dropdown-clip   (Bug Mode, Lite)
```
