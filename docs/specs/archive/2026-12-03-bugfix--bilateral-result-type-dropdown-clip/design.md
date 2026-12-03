# Design — Bilateral Result Type picker on short viewports

## 1. Document Control

| Field | Value |
|---|---|
| Spec | `bugfix/bilateral-result-type-dropdown-clip` · Lite · Bug Mode |
| Ticket | ITSM-1533 |
| Requirements | `requirements.md` (BIL-RTC-R-1..3, NFR-1..2) |
| Verified at | `762e43c41` |
| Skills | `angular-developer`, `tailwind-design-system`, `impeccable-bridge` (UI route) |
| Status | approved (archived 2026-12-03) |

## 2. Executive Summary

Replace the custom Result Type dropdown with an **inline group of native radio inputs** styled as compact option cards, placed in the same scroll body. Nothing is absolutely positioned, there is no fixed overlay, and nothing needs to toggle. Selection logic (`onTypeSelected`) and the payload are unchanged.

## 3. Architecture Overview

A client-only change inside one standalone component, `bilateral-manual-create-form`. No service, route, API, server, or Fetcher change. Per the AGENTS.md §6 W3 rule, the PR states that the `/api/bilateral/*` payload is unchanged.

## 4. Extended Directory Structure

```text
onecgiar-pr-client/src/app/pages/bilateral/components/bilateral-manual-create-form/
  bilateral-manual-create-form.component.html   (modify: type field markup)
  bilateral-manual-create-form.component.scss   (modify: drop dropdown styles, add option-card styles)
  bilateral-manual-create-form.component.ts     (modify: drop dropdown state, focus first option)
  bilateral-manual-create-form.component.spec.ts (add regression tests)
  CLAUDE.md                                      (update Contrato line)
```

## 5. Data Model · 6. API Design · 7. Backend Module Design

n/a. No data, endpoint, or backend change (BIL-RTC-R-3).

## 8. Frontend / UX Component Architecture

| Element | Decision | Req |
|---|---|---|
| Container | `<fieldset id="bmcf-type-field">` with `<legend>` "Result Type *" (same `bmcf-label` look) | R-2 |
| Options | One `<label class="bmcf-type-option">` per type, each wrapping a visually hidden native `<input type="radio" name="bmcf-result-type">`. `checked` is bound to `resultTypeId() === type.id`; `(change)` calls `onTypeSelected(type.id)` | R-1, R-2 |
| Layout | CSS grid with 2 columns from 400 px wide, 1 column below. Gap 8 px. Option padding 10 × 12, font 14 px, so 4 options take about 2 rows (~100 px) | R-1, NFR-2 |
| States | Default: `--pr-border` 1 px, `--pr-surface-card`. Hover: `--pr-surface-subtle`. Checked: 2 px `--pr-color-primary-300` border + primary 6–12 % tint (mirrors `brls-card--selected`). Focus-visible: `--pr-focus-ring` via `:has(:focus-visible)` | R-2, NFR-1 |
| Invalid | When `showValidationErrors()` and no type is selected: legend asterisk stays, group border not changed (current field shows no invalid style either) | R-3 parity |
| Keyboard | Native radio group: Tab enters the group, arrows move and select, Space selects. No custom key handling | R-2 |

- **Page mode / environment:** existing product drawer, `ENV` = PRMS client with Tailwind v4 + tokens (`docs/ux-ui/design.md` §7). **Direction:** reuse the level-card language at a smaller scale. No new world, so no Impeccable `shape` round.

## 9. Shared Contracts

`create` output `BilateralManualCreatePayload` is unchanged. `RESULT_TYPES_BY_LEVEL` is read-only and unchanged.

## 10. Design Decisions

| ID | Decision | Why / rejected |
|---|---|---|
| DD-1 | Inline native radio group instead of a popover | At most 4 options, so a popover adds nothing. Native radios give single-choice semantics and keyboard support for free. Rejected: patching the popover (scroll-into-view + flip + click-outside), which stays fragile under the sticky footer; CDK/PrimeNG overlay, which brings z-index fights with the fixed drawer and is overkill |
| DD-2 | **Remove** `showTypeDropdown`, `toggleTypeDropdown`, `closeTypeDropdown`, `selectedTypeLabel`, the `.bmcf-dropdown-overlay` element, and the `.bmcf-select/.bmcf-dropdown/.bmcf-option` styles | Dead after DD-1. Leaving the overlay pattern is the root cause |
| DD-3 | In `focusFirstMissingField`, after scrolling `#bmcf-type-field` into view, focus the first radio input in it | Scenario 1.3. Today it only scrolls |
| DD-4 | `onTypeSelected` keeps its body, minus the `showTypeDropdown.set(false)` line. `resetTypeAndKpState` also drops that line | Keeps R-3 behavior (KP reset, validation reset, KP mode) |

### Reversion challenge (Step 2.3) — DD-2 removes delivered behavior

*What does removing the dropdown break?*
- Consumers of the removed symbols: only the component's own `.html/.scss/.ts` (see P-4). No Cypress selector exists.
- Losing the "selected label in a closed box" summary: the checked option card shows the selection, so nothing is lost.
- Height: 4 options at about 100 px replace a 44 px trigger, which is +56 px in the scroll body. That's acceptable because the body scrolls normally once the overlay is gone.
- **Outcome:** no unaddressed breakage.

## 11. Premise Ledger

Count: 6 verified · 0 UNVERIFIED.
Blast-radius triggers: `live-path` (user action: open drawer → select type), `consumer` (removes exported template hooks/selectors and component methods), `shared-state` (resultTypeId read by several template blocks).

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | Not already fixed on any branch | existence | `git log --all --oneline -- onecgiar-pr-client/src/app/pages/bilateral/components/bilateral-manual-create-form/` → latest `ebad5f26a` (P2-3941, unrelated). `git log --all -i --grep="result type dropdown\|bmcf-dropdown\|small screen"` → no hit for this component | 762e43c41 | Spec unnecessary (High) | — |
| P-2 | The drawer's manual step renders this component and its type dropdown | live-path | `bilateral-manual-create-drawer-host.component.html:104` mounts `<app-bilateral-manual-create-form>` when `selectedReportingWay()` is neither falsy nor `'ai'` → form `html:9` `@if (resultLevelId())` → `#bmcf-type-field` (`html:10`) → popover `html:22-35` | 762e43c41 | Wrong file targeted (High) | — |
| P-3 | Types per level are 3 (Outcome) / 4 (Output) | data-env | `pages/bilateral/shared/result-types-by-level.ts:2-14` | 762e43c41 | Grid sizing changes (Low) | — |
| P-4 | The removed symbols/selectors have no reader outside the component | consumer | `grep -rn "selectedTypeLabel\|bmcf-select\|bmcf-option\|bmcf-dropdown\|showTypeDropdown" src cypress` (from `onecgiar-pr-client/`) → hits only in the component's `.html` (9), `.scss` (4), `.ts` (6). `toggleTypeDropdown/closeTypeDropdown` outside the file → 0 | 762e43c41 | Other files must change (Low) | — |
| P-5 | `#bmcf-type-field` is the scroll target for the missing-type jump | consumer | `bilateral-manual-create-form.component.ts:356` | 762e43c41 | DD-3 target changes (Low). The id is kept on the fieldset | — |
| P-6 | `resultTypeId()` readers in the template (title reveal, KP section, type state) don't depend on the dropdown | shared-state | `html:42` `isKnowledgeProductType()` block, `html:161` `@if (resultTypeId())` title block, `ts:232-240` `onTypeSelected`, `ts:387-393` `resetTypeAndKpState`. In the template only the trigger and popover read `showTypeDropdown` (`html:17,20,22`) and the setters removed by DD-2/DD-4 | 762e43c41 | Title/KP reveal breaks (High) | — |

## 12. Budget (tripwire)

| Expected tasks | Expected LOC | Expected review rounds |
|---|---|---|
| 2 (fix + regression test; rendered check) | ~120 (≈ +60 / −60) | 1–2 |
