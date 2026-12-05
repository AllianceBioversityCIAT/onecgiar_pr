# Tasks — Bilateral Result Type picker on short viewports

| Field | Value |
|---|---|
| Spec | `bugfix/bilateral-result-type-dropdown-clip` · Lite · Bug Mode · ITSM-1533 |
| Budget | 2 tasks · ~120 LOC · 1–2 review rounds (`design.md` §12) |
| PR strategy | One change set. It reaches `staging` by merge, with no PR into `staging`, and ships in the `staging` → `master` release PR. That PR's body says: "UI-only, `/api/bilateral/*` payload unchanged (AGENTS.md §6)" |

## T-1 — Regression test + inline radio group for Result Type

| Field | Value |
|---|---|
| Status | [x] |
| Size | S (~110 LOC) |
| Depends on | — |
| Requirements | BIL-RTC-R-1 (1.1, 1.2, 1.3 incl. BUT/MUST), R-2 (2.1), R-3, NFR-1, NFR-2 |
| Design | §8, DD-1..DD-4, P-4..P-6 |
| Skills | `angular-developer`, `tailwind-design-system`, `impeccable-bridge`, `tdd` |
| Review | `full`. Removes delivered behavior (DD-2) and changes an a11y contract |

**Scope**
1. **Red first.** Add specs to `bilateral-manual-create-form.component.spec.ts`:
   - (a) After `onLevelSelected(4)` + `detectChanges`, the DOM under `#bmcf-type-field` has 4 `input[type=radio][name=bmcf-result-type]` with the labels from `RESULT_TYPES_BY_LEVEL[4]`, without any toggle call. With level 3, it has 3.
   - (b) Clicking the radio for id 8 sets `resultTypeId()` to 8, its input is `checked`, and `missingFields()` no longer contains "Result type".
   - (c) No element with class `bmcf-dropdown-overlay` exists at any point (BUT clause).
   - (d) Switching the level to 3 clears `resultTypeId()` and renders 3 unchecked radios (1.2).
   - (e) `focusFirstMissingField()` with no type selected focuses the first radio (1.3).
   - (f) Clicking create after picking a type and title emits `{ levelId, typeId, title }` unchanged (R-3).
   - Run them and quote the red.
2. **Fix** per design §8 and DD-1..DD-4: `<fieldset id="bmcf-type-field">` + `<legend>`, native radios wrapped in `.bmcf-type-option` labels, a grid with 1 column under 400 px and 2 from 400 px. Remove `showTypeDropdown`, `toggleTypeDropdown`, `closeTypeDropdown`, `selectedTypeLabel`, the overlay element, and the `.bmcf-select/.bmcf-dropdown/.bmcf-option` styles. Focus the first radio in `focusFirstMissingField`.
3. Update `bilateral-manual-create-form/CLAUDE.md` "Contrato" with one line about the inline radio group.

- **Design route:** `ENV` existing PRMS drawer · lead `impeccable-bridge` (no `shape` round, reuses level-card language) · `platform: web` · tokens from `docs/ux-ui/design.md` §7.

**Verification**
- `npx jest --silent --reporters=summary --no-coverage src/app/pages/bilateral/components/bilateral-manual-create-form` → green
- `npx ng build` → green (compile gate for template bindings)
- `npx ng lint --quiet` → clean

| Field | Value |
|---|---|
| Falsifier | Reintroduce the `@if (showTypeDropdown())` gate around the options, or re-add the overlay element. Specs (a)/(c) go red. Drop the focus call: (e) goes red |
| Red run | predicted — greenfield artifact (observed in T-1): (a) finds 0 radios on the current dropdown markup. Quote the actual red verbatim in `execution.md` |
| Disqualifier | A red caused by setup errors (missing provider, template compile error) rather than the radio-count/overlay assertion is not a red. Fix the setup and re-run |
| Consumers | P-4 grep (`selectedTypeLabel\|bmcf-select\|bmcf-option\|bmcf-dropdown\|showTypeDropdown` over `src` + `cypress`): only this component's own files. The existing spec calls `onTypeSelected(...)` at lines 80–297, and those must stay green |

**Done:** red quoted, then green. Build + lint pass. Existing component specs still pass. Jest cannot prove the layout; T-2 covers that.

## T-2 — Rendered check at the reproduction viewport (HITL)

| Field | Value |
|---|---|
| Status | [x] |
| Size | XS (no code) |
| Depends on | T-1 |
| Requirements | BIL-RTC-R-1 scenario 1.1 (layout clause), NFR-2 |
| Design | §8 Layout |
| Skills | `claude-in-chrome` (or manual DevTools) |
| Review | `checklist`. Evidence-only task |

**Scope:** `npm start`, open the drawer for project N-300053 (IFPRI), Set up manually.
- Measure at **1106 × 644** and **1106 × 900**, effective CSS px at 100 % zoom, with Material Icons + Inter loaded. Then measure at **360 × 640**.
- For each: select Output, then for each `.bmcf-type-option` call `scrollIntoView({block:'nearest'})`.
- Read `getBoundingClientRect()` and compare it with the `.bmcf-scroll` rect and the `.bmcf-footer` rect.
- Baseline first: run the same probe on the pre-fix build at 1106 × 644 and record that option rects fall below `footer.top`.

| Field | Value |
|---|---|
| Falsifier | Pre-fix baseline: at least one option rect has `bottom > footer.top` (or isn't reachable). Post-fix: every option has `top ≥ scroll.top` and `bottom ≤ footer.top` after scrollIntoView. A wheel or scrollbar scroll on the body moves it (no overlay) |
| Red run | Baseline measurement on the pre-fix build, quoted in `execution.md` (the user's 1106 × 644 screenshot already shows it) |
| Disqualifier | A measurement taken with fonts not loaded, or at browser zoom ≠ 100 % without stating it, is not evidence |
| Consumers | none |

**Done:** a table of rects for both viewports plus a 1106 × 644 screenshot attached in `execution.md`. A human confirms at the HITL pause.

## Coverage

| Clause | Task |
|---|---|
| R-1 1.1 THEN all types rendered / selectable | T-1 (a, b) · T-2 (visible, not behind footer) |
| R-1 1.1 BUT no dropdown, no full-viewport overlay | T-1 (a, c) · T-2 (scroll works) |
| R-1 1.1 AND IT MUST Outcome 3 types | T-1 (a) |
| R-1 1.2 level change clears | T-1 (d) |
| R-1 1.3 missing-field jump + focus | T-1 (e) |
| R-2 2.1 keyboard + selected style | T-1 (native radios; selected style visual in T-2) |
| R-3 payload / missingFields unchanged | T-1 (b, f) + existing specs |
| NFR-1 tokens · NFR-2 wrap | T-1 review · T-2 (360 px) |
