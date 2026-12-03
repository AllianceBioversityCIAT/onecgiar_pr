# Requirements — Bilateral Result Type picker on short viewports

## 1. Document Control

| Field | Value |
|---|---|
| Module | `bilateral` · manual create drawer form |
| Ticket | ITSM-1533 |
| Type | Bug |
| Deliverable | software |
| AI Agent | no |
| Depth | Lite · **Bug Mode** |
| Approval Mode | gated |
| Source | `proposal.md` (approved 2026-12-03, Option A) |
| Status | approved (archived 2026-12-03) |

## 2. Executive Summary

On a short viewport (reproduced at 1106 × 644), the Result Type dropdown opens behind the sticky footer, and the full-screen click-catcher swallows the scrollbar. Because of that, the submitter can't pick a type. The fix makes every type for the chosen level visible and selectable inline, with nothing that can be clipped and nothing that blocks scrolling.

## 3. Glossary

| Term | Meaning |
|---|---|
| Drawer | "Set up bilateral result" side panel (`app-bilateral-create-drawer`) |
| Scroll body | The form's scrollable area between the drawer header and the sticky footer |
| Footer | Sticky bar holding "N field(s) left…" and **Create and continue** |

## 4. System Context & Scope

- Today the type control is a downward-only absolute popover inside the scroll body (`bilateral-manual-create-form.component.scss:39-54`). A full-viewport fixed overlay closes it on any click (`.html:22`, `.scss:33-37`).
- Types per level come from `RESULT_TYPES_BY_LEVEL`: 3 for Outcome, 4 for Output (`pages/bilateral/shared/result-types-by-level.ts:2-14`).
- **In scope:** the Result Type control in `bilateral-manual-create-form`, plus a regression test.
- **Out of scope:** compacting the drawer header (proposal OQ-2, follow-up); the sibling dropdowns in `bilateral-project-selector` and `bilateral-sp-selector`; server, payload, Fetcher.

## 5. Personas

| Persona | Change |
|---|---|
| Result submitter (W3/Bilateral, center staff) | Can select a Result Type on a small laptop screen or with browser zoom |

## 6. Functional Requirements

### BIL-RTC-R-1: Every result type is reachable and selectable at any supported viewport

The form SHALL show every result type for the selected level as directly selectable options. No toggle or popover is needed, and no overlay covers the scroll body.

#### Scenario 1.1: Reproduction case (regression)
- GIVEN the manual create drawer on a 1106 × 644 viewport
- WHEN the submitter selects **Output**
- THEN all 4 output types are rendered, and each can be scrolled into view inside the scroll body with no part hidden behind the footer once scrolled
- AND clicking one makes it the selected type, and "Result type" leaves the footer's missing-field list (amended 2026-12-03 at `/akili-validate`, R-1: the count itself does not drop, because the title only counts once a type is chosen, per R-3)
- BUT it must NOT require opening a dropdown, and it must NOT render any full-viewport element that intercepts clicks or the scroll body's scrollbar
- AND IT MUST work the same for **Outcome** (3 types)

#### Scenario 1.2: Level change
- GIVEN a type is selected under Output
- WHEN the submitter switches to Outcome
- THEN the Outcome types replace the Output types, and the previous selection is cleared (current behavior kept)

#### Scenario 1.3: Missing-field jump
- GIVEN no type is selected
- WHEN the submitter clicks "1 field left before you can create"
- THEN the Result Type field scrolls into view and the first option receives focus

### BIL-RTC-R-2: Accessible selection

The type options SHALL be exposed as a single-choice group with a visible label "Result Type *" and a selected state that assistive tech can read.

#### Scenario 2.1: Keyboard
- GIVEN focus is on the type group
- WHEN the submitter uses arrow keys / Tab and Space or Enter
- THEN a type is selected without a mouse
- AND the selected option shows a visible selected style and a focus ring

### BIL-RTC-R-3: Contract unchanged

The `create` output SHALL keep emitting `{ levelId, typeId, title, handle? }` with the same ids. `missingFields()`, `canCreate()`, the title reveal after a type is chosen, and the KP section for type 6 SHALL behave as before.

## 7. Non-Functional Requirements

| ID | Requirement |
|---|---|
| BIL-RTC-NFR-1 | Uses existing design tokens (`--pr-color-primary-300`, `--pr-border`, `--pr-surface-*`) and matches the level-card style. No new dependency |
| BIL-RTC-NFR-2 | Options wrap and stay readable from 320 px wide up |

## 8. Defect Classes → Gate

| Defect class | Gate |
|---|---|
| Options not rendered or not selectable (logic) | Client Jest component test (regression, red on current code) |
| Contract / missing-field regressions | Existing + new Jest assertions on `create` emit and `missingFields()` |
| Type errors in template/TS | `npx ng build` (stricter than Jest) |
| **Layout/clipping** (options behind the footer, popover clipped) | No geometry in jsdom. **Substitute:** real-browser rendered measurement at 1106 × 644 and 1106 × 900 (bounding rect of each option vs scroll body and footer after `scrollIntoView`), run at the HITL pause by the dev or via `claude-in-chrome`, with a screenshot attached |
| A11y semantics | Jest assertions on `role`/`aria-checked`. Screen-reader announcement is an **accepted risk** (manual spot check only) |

## 9. Requirement ID Index

| ID | Title | Scenarios |
|---|---|---|
| BIL-RTC-R-1 | Every type reachable/selectable | 1.1, 1.2, 1.3 |
| BIL-RTC-R-2 | Accessible selection | 2.1 |
| BIL-RTC-R-3 | Contract unchanged | — (asserted in tests) |
| BIL-RTC-NFR-1/2 | Tokens, wrap | visual check |
