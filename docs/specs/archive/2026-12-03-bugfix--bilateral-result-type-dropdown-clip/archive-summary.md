# Archive Summary — Bilateral Result Type picker on short viewports

**Outcome: delivered and validated (PASS).** On short viewports, every Result Type is now selectable inline, with no dropdown and no overlay. The `/api/bilateral/*` payload is unchanged.

## 1. Document Control

| Field | Value |
|---|---|
| Ticket | ITSM-1533 (reported by Pascale) |
| Depth | Lite · Bug Mode · gated |
| Branch | `qa-development-2026-ss`, merged into `performance-refactor` |
| Commits | `85219797a` (fix, tests, spec) · `40da8eb5c` (reduced-motion fix, test and validation reports) |

## 2. Original Spec Path

`docs/specs/bugfix/bilateral-result-type-dropdown-clip/`

## 3. Archive Date

2026-12-03

## 4. Final Status

| Task | Status |
|---|---|
| T-1 Regression test + inline radio group | ✅ PASS, 1 attempt |
| T-2 Rendered check at the reproduction viewport (HITL) | ✅ PASS, 1 attempt |
| `/akili-test` | ✅ PASS, 43/43 |
| `/akili-validate` | ✅ PASS (6 WARN: 2 resolved, 4 accepted) |

## 5. Requirements Delivered

| ID | Delivered |
|---|---|
| BIL-RTC-R-1 | Every type for the level renders inline, with no dropdown and no overlay. A level change clears the selection. The missing-field jump focuses the first option |
| BIL-RTC-R-2 | Native `fieldset`, `legend` and radio group. Keyboard selection, a focus ring and a selected style |
| BIL-RTC-R-3 | Payload, `missingFields()`, `canCreate()`, the title reveal and the KP section are unchanged |
| NFR-1 / NFR-2 | Tokens only. 1 column below 400 px and 2 columns from 400 px (verified at 360; 320 accepted as a gap) |

## 6. Files Changed Summary

All under `onecgiar-pr-client/src/app/pages/bilateral/components/bilateral-manual-create-form/`:

| File | Change |
|---|---|
| `.component.html` | Dropdown trigger, listbox and overlay replaced by `<fieldset id="bmcf-type-field">` with native radios |
| `.component.scss` | Dropdown styles removed. Option-card grid and states added, plus reduced motion |
| `.component.ts` | `showTypeDropdown`, `toggleTypeDropdown`, `closeTypeDropdown` and `selectedTypeLabel` removed. `focusFirstMissingField` focuses the first radio |
| `.component.spec.ts` | +15 specs (6 from T-1, 9 from `/akili-test`) |
| `CLAUDE.md` | Contrato line added, `Verified` re-stamped |

## 7. Test Evidence Summary

| Evidence | Result |
|---|---|
| T-1 red, then green | 5 failed on the radio assertions, then green. Focus falsifier executed |
| T-2 browser | Pre-fix at 1106 × 644: all 4 options sat behind the footer and the overlay covered the scrollbar. Post-fix: all options reachable at 644, 843 and 360. User confirmed by hand |
| `/akili-test` | 43/43, mutation-checked |
| Validate re-run | Bilateral folder 2870/2870 · `ng build` green · lint clean |

## 8. Validation Summary

**PASS.** R-1 amended (scenario 1.1 wording) and R-2 fixed (reduced motion). R-3 (SCSS rather than Tailwind), R-4 (150 % zoom), R-5 (320 px) and R-6 (Impeccable detector) were accepted by the user.

## 9. Accepted Warnings Or Follow-Ups

- Delete the now-unused `copy.form.selectResultType` in `bilateral-manual-create.copy.ts`.
- Optional: run the T-2 probe at about 910 × 512 (150 % zoom) and at 320 × 640.
- Optional: move the option-card styles to Tailwind utilities.
- Out of scope, noted in the proposal: the sibling dropdowns in `bilateral-project-selector` and `bilateral-sp-selector` use the same fixed-overlay pattern. Also out of scope: compacting the drawer header on short viewports.
- Release: merge into `staging`, then the `staging` → `master` PR, whose body must say "UI-only, `/api/bilateral/*` payload unchanged (AGENTS.md §6)". Then reply on ITSM-1533.

## 10. Historical Notes

- The local server needs Node 20; Node 26 crashes at boot. nvm-windows is now set up at `C:\nvm4w`.
- The T-1 budget tripwire fired (224 vs ~120 LOC) and the user accepted it.
- Kaizen entry: `docs/specs/kaizen/bugfix--bilateral-result-type-dropdown-clip.md`, with 1 lesson and 4 pending items.

## 11. Diagrams

None. The spec has no `diagrams/` folder and no baseline diagram slot.
