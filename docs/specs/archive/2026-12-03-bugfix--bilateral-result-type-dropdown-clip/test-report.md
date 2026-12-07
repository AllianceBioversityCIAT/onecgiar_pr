# Test Report — Bilateral Result Type picker on short viewports

**Overall: PASS.** The Jest suite passes **43 / 43**: 34 tests from T-1 and earlier, plus **9 new** tests added in this run. Lint is clean. No `PRODUCT_BUG` was found.

One **spec wording defect** was found. Scenario 1.1 says the footer count "drops by one". It does not, and that is by design under R-3. It goes to `/akili-validate` as an amendment proposal (§8).

## 1. Document Control

| Field | Value |
|---|---|
| Spec | `bugfix/bilateral-result-type-dropdown-clip` · Lite · Bug Mode |
| Ticket | ITSM-1533 |
| Date | 2026-12-03 |
| Branch / base | `qa-development-2026-ss` / `762e43c41`, uncommitted working tree |
| Leader | Claude Code, `claude-opus-5-5` |
| Runtime | Node 20.20.2 (`C:\nvm4w\nodejs`) |

## 2. Summary

| Item | Value |
|---|---|
| Suites | 1, the frontend unit suite (Jest). No backend, integration or E2E suite applies, because the change is client-only (design §3) |
| Testers spawned | **0. The suite was run inline by the Leader.** Two rules decided this. First, the Deployment Rule: Lite depth with a single suite. Second, the Tester model rule: the `akili-tester` wrapper is bound to `sonnet`, the same model as the `akili-implementer` that wrote the code, so it is disqualified (author ≠ tester). The Leader model (`opus`) is not an Implementer model, so inline authoring is allowed |
| Author TDD tests | 6 specs from T-1 (red to green) are **cited, not rewritten** (§4) |
| New tests | 9, in `describe('Result Type radio group — test suite (ITSM-1533)')` |
| Mutation check | Template mutated (selected-style binding removed, plus a popup `<button aria-haspopup>` added inside the fieldset) → **2 failed, 41 passed**: the two targeted tests. Template restored byte-identical, then 43 / 43 |
| Skills | `angular-developer` and `tdd` patterns, applied inline. The `impeccable-bridge` detector suite was **not run** (§9) |
| Persona drift | `.agents/tester.md` → `prove-behavior` OUTDATED. Not used, because no Tester was spawned. Fix with `akili doctor --agents --fix` |

## 3. Backend Unit Tests

n/a. There is no server change (design §5–7, BIL-RTC-R-3).

## 4. Frontend Unit Tests

**Command:** `npx jest --silent --reporters=summary --no-coverage src/app/pages/bilateral/components/bilateral-manual-create-form`, run from `onecgiar-pr-client/`.

**Result:** `Test Suites: 1 passed, 1 total` · `Tests: 43 passed, 43 total`

**Lint:** `npx ng lint --quiet` → `All files pass linting.`

File: `onecgiar-pr-client/src/app/pages/bilateral/components/bilateral-manual-create-form/bilateral-manual-create-form.component.spec.ts`

### 4.1 T-1 author tests (cited)

| Test | Proves |
|---|---|
| R-1.1: renders every type of the level as a radio without any toggle | 4 Output / 3 Outcome radios, labels from `RESULT_TYPES_BY_LEVEL`, with no toggle needed |
| R-1.1: clicking a radio selects the type and clears the missing "Result type" | Selection by click, `checked`, and the `missingFields()` entry removed |
| R-1.1 (BUT): no click-outside overlay element exists at any point | No `.bmcf-dropdown-overlay` element |
| R-1.2: switching level clears the type and renders unchecked radios | The level change resets the selection |
| R-1.3: focusFirstMissingField focuses the first radio | Focus on the first radio (calls the method directly) |
| R-3: create payload is unchanged after picking a type through the radio group | `{ levelId: 4, typeId: 8, title }` |

### 4.2 New tests (this run)

| # | Test | Requirement |
|---|---|---|
| 1 | Clicking the footer "field left" button focuses the first type radio | R-1 1.3, the WHEN clause, tested end to end through the real button |
| 2 | Once a type is chosen, the footer jump targets the title, not the type group | R-1 1.3, the GIVEN "no type is selected" boundary |
| 3 | Exposes a fieldset whose legend reads "Result Type *" | R-2, the group plus its visible label |
| 4 | Every radio has a programmatic label equal to its type, and all share one name | R-2, single-choice semantics and accessible name |
| 5 | The selected state follows component state: only one checked, with the selected style on it | R-2, a selected state readable by assistive tech, plus the selected style |
| 6 | The type field contains no popup trigger, listbox or dropdown | R-1 1.1 **BUT** "must NOT require opening a dropdown" |
| 7 | Outcome types are selectable by click just like Output | R-1 1.1 **AND IT MUST** (Outcome, 3 types) |
| 8 | The title field appears only after a type is picked through the radio group | R-3, the title reveal |
| 9 | Picking Knowledge Product through the radio group reveals the KP section | R-3, KP section for type 6 |

## 5. Integration Tests

n/a. There is no API or cross-module change, and the `create` payload is unchanged.

## 6. E2E Tests

No Cypress spec was added. The critical layout journey was verified in a real browser in **T-2** (see `execution.md` → T-2).
- Rect measurements were taken at 1106 × 644, 1106 × 843 and 360 × 640, with a pre-fix baseline at 1106 × 644.
- Selection with the arrow keys and the focus ring were observed.
- The wheel and scrollbar were confirmed by the user by hand.
- Screenshots: `evidence/t2-postfix-1106x644.jpg` and `evidence/t2-postfix-360x640.jpg`.

## 7. Coverage & Traceability

| Requirement | Scenario / clause | Test type | Test or command | Result | Gap or notes |
|---|---|---|---|---|---|
| BIL-RTC-R-1 | 1.1 THEN every type rendered | Unit | T-1 "renders every type…" | ✅ | — |
| BIL-RTC-R-1 | 1.1 THEN visible, not hidden behind the footer once scrolled | Browser (manual / probe) | T-2 rect probe | ✅ | jsdom has no layout, so this is covered by T-2 only |
| BIL-RTC-R-1 | 1.1 AND clicking makes it selected | Unit | T-1 "clicking a radio…" | ✅ | — |
| BIL-RTC-R-1 | 1.1 AND the footer count drops by one | Unit | existing "lists missing fields…" (spec l.90) | ✅ (clause amended at validate, R-1) | The count stays at 1 ("Result type" → "Result title"), because the title only counts after a type is chosen (R-3 and OQ-3). See §8 |
| BIL-RTC-R-1 | 1.1 BUT no dropdown | Unit | New #6 | ✅ | Mutation-checked |
| BIL-RTC-R-1 | 1.1 BUT no full-viewport overlay intercepting the scrollbar | Unit + Browser | T-1 overlay test · T-2 `elementFromPoint` = `bmcf-scroll` | ✅ | — |
| BIL-RTC-R-1 | 1.1 AND IT MUST Outcome (3) | Unit | T-1 "renders…" (count) · New #7 (select) | ✅ | — |
| BIL-RTC-R-1 | 1.2 level change clears | Unit | T-1 "switching level…" | ✅ | — |
| BIL-RTC-R-1 | 1.3 missing-field jump focuses the first option | Unit | New #1 (footer click) · T-1 (method) · New #2 (boundary) | ✅ | "Scrolls into view" is called but not measurable in jsdom; T-2 covers the layout |
| BIL-RTC-R-2 | Single-choice group, label "Result Type *", selected state readable | Unit | New #3, #4, #5 | ✅ | Screen-reader announcement is an **accepted risk** (requirements §8) |
| BIL-RTC-R-2 | 2.1 keyboard: arrows / Space select | Browser | T-2: a real ArrowRight checks the next radio | ✅ | jsdom does not implement native radio arrow-key behavior |
| BIL-RTC-R-2 | 2.1 visible selected style + focus ring | Unit + Browser | New #5 (class) · T-2 computed styles | ✅ | — |
| BIL-RTC-R-3 | Payload unchanged | Unit | T-1 R-3 + existing "emits create payload…" | ✅ | — |
| BIL-RTC-R-3 | `missingFields()` / `canCreate()` unchanged | Unit | Existing specs (l.90–150), still green | ✅ | — |
| BIL-RTC-R-3 | Title reveal after type | Unit | New #8 | ✅ | — |
| BIL-RTC-R-3 | KP section for type 6 | Unit | New #9 + existing KP suite | ✅ | — |
| BIL-RTC-NFR-1 | Tokens, level-card style | Review + Browser | T-1 Reviewer token check · T-2 computed styles | ✅ | — |
| BIL-RTC-NFR-2 | Wraps and stays readable from 320 px | Browser | T-2 at 360 × 640 (1 column, no overflow) | ⚠️ partial | **320 px not measured.** Accepted gap; see §9 |

## 8. Remediation

| Finding | Severity | Action |
|---|---|---|
| Scenario 1.1 "AND … the footer count drops by one" contradicts the behavior R-3 requires to stay unchanged. The title is only counted after a type is chosen, so picking a type swaps "Result type" for "Result title" and the count stays the same. In the browser, the footer reads "1 field left" before and after picking type 8 | Spec defect, not a product bug | **Amendment proposal for `/akili-validate`:** change the clause to "AND clicking one makes it the selected type, and 'Result type' leaves the footer's missing-field list". This needs user approval. The code does not change |

No product defects were found.

## 9. Accepted Gaps

| Gap | Reason | Mitigation |
|---|---|---|
| Layout and clipping in unit tests | jsdom has no layout engine | Covered by the T-2 real-browser rect probe and the human confirmation |
| Native arrow-key selection in unit tests | jsdom does not implement radio-group keyboard navigation | Observed in T-2 with a real key event |
| Screen-reader announcement | Accepted risk in requirements §8 | Native `fieldset`, `legend` and radio semantics are asserted (New #3–#5) |
| NFR-2 at exactly 320 px | Only 360 × 640 was measured. The 1-column grid at 327 px of 359 px leaves margin | Optional 320 × 640 probe at `/akili-validate` |
| `impeccable-bridge` design-detector suite | Not run, because the engine state was not probed this session (T-1 also skipped the engine step) | Recorded as **Unevaluated**. `/akili-validate` can run the bridge's Step 0 if the UI gate wants it |
| No Cypress E2E spec | A bug fix inside one component. The critical journey was verified by hand in T-2 | Can be added if this area regresses again |
