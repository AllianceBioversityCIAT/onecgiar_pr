# Validation Report — Bilateral Result Type picker on short viewports

> **Update, 2026-12-03, after the user chose "fix all" (option 1):**
> - **R-1 resolved:** `requirements.md` 1.1 amended. The correction-closure sweep ran: forward, only `requirements.md:52` asserted the old value; backward, no `tasks.md` or `design.md` row cites the footer count; the `test-report.md` row was marked as amended.
> - **R-2 fixed:** `.bmcf-type-option { transition-duration: 1ms }` added to the reduced-motion block. Re-run: Jest 43/43, `ng build` complete, `ng lint` clean.
> - **R-3 to R-6 accepted** as recorded gaps by the user.
>
> **Final verdict: PASS, archive-ready.** The original findings below are kept as written.

**Verdict: PASS with warnings. 0 FAIL, 6 WARN.** The fix satisfies every functional requirement, and build, lint and tests are green. The warnings fall into three kinds:
- **One spec wording defect** (scenario 1.1), which needs the user's decision.
- **Two small constitution deviations**, each with a cheap fix.
- **Three evidence gaps:** 150 % zoom, 320 px, and the design detector.

**Archive-ready once the user has decided on R-1 below.** No code change is required for archive.

## 1. Document Control

| Field | Value |
|---|---|
| Spec | `bugfix/bilateral-result-type-dropdown-clip` · Lite · Bug Mode · ITSM-1533 |
| Date | 2026-12-03 |
| Code under audit | `85219797a` on `qa-development-2026-ss`, merged into `performance-refactor` as `0922dfed0` |
| Auditor | Claude Code `claude-opus-5-5`. The Implementer was `sonnet`, so author ≠ auditor holds for the code. **Caveat:** the same session (opus) gathered the T-2 evidence and wrote the `/akili-test` suite. Those artifacts were independently reviewed (T-2 Reviewer PASS) or mutation-checked, but this audit is not independent of them |
| Runtime | Node 20.20.2 |

## 2. Summary

| Area | Result |
|---|---|
| Task completion | ✅ PASS: 2 of 2 `[x]`, each with execution evidence and a Reviewer PASS |
| File existence | ✅ PASS: all 5 design §4 files modified, nothing unexpected |
| Build integrity | ✅ PASS: build, lint and Jest all green |
| Requirement coverage | ⚠️ WARN: all clauses implemented. Scenario 1.1 has one wrong clause (spec defect). The 150 % zoom and 320 px points are unmeasured |
| Code quality / constitution | ⚠️ WARN: reduced-motion gap; SCSS rather than Tailwind for the new styles |
| Design conformance | ✅ PASS: matches §8, DD-1..DD-4 and P-4..P-6 |
| Design review (impeccable) | ⚠️ WARN: Unevaluated, because the app was not running at validate time |
| Constitution impact | ✅ PASS: no new module. The component `CLAUDE.md` was updated and re-stamped |

## 3. Task Completion

| Task | Status | Evidence | Result |
|---|---|---|---|
| T-1 Regression test + inline radio group | `[x]` | `execution.md` T-1: red quoted, falsifier executed, Leader re-run VERIFIED, Reviewer PASS | ✅ PASS |
| T-2 Rendered check (HITL) | `[x]` | `execution.md` T-2: pre-fix baseline, rect tables for 3 viewports, 2 screenshots in `evidence/`, user "confirmado", Reviewer PASS | ✅ PASS |

## 4. File Existence

| Design §4 file | Expected | In `85219797a` | Result |
|---|---|---|---|
| `bilateral-manual-create-form.component.html` | modify | ✅ (43 lines changed) | PASS |
| `bilateral-manual-create-form.component.scss` | modify | ✅ (82 lines changed) | PASS |
| `bilateral-manual-create-form.component.ts` | modify | ✅ (21 lines changed) | PASS |
| `bilateral-manual-create-form.component.spec.ts` | modify | ✅ (+174) | PASS |
| `bilateral-manual-create-form/CLAUDE.md` | modify | ✅ (Contrato line added, `Verified` re-stamped) | PASS |

No file outside the design tree was changed, apart from the spec folder itself.

## 5. Build Integrity

All commands were run from `onecgiar-pr-client/` on Node 20.20.2.

| Command | Result |
|---|---|
| `npx ng build` | ✅ `Application bundle generation complete. [61.006 seconds]` |
| `npx ng lint --quiet` | ✅ `All files pass linting.` (run at `/akili-test` on the same tree and not repeated; no code changed since) |
| `npx jest --silent --reporters=summary --no-coverage src/app/pages/bilateral` | ✅ `Test Suites: 69 passed, 69 total` · `Tests: 2870 passed, 2870 total` |

**Environment boot smoke:** done in T-2. Server :3400 and client :4200 booted and their health checks passed (Swagger 200, client 200).
- On Node 26 the server **fails** to boot: `SlowBuffer` was removed, and `buffer-equal-constant-time` (pulled in through `jwa`) still uses it.
- The infra contract's Node 20 requirement is therefore load-bearing. This is recorded as an environment note, not a spec issue.

## 6. Requirement Coverage

Primary evidence: `test-report.md` (43/43, no `PRODUCT_BUG`), cross-checked clause by clause.

| Requirement | Clause | Owner task | Code | Test evidence | Result |
|---|---|---|---|---|---|
| R-1 1.1 | THEN all 4 output types rendered | T-1 | `html:10-27` `@for` over `availableResultTypes()` | T-1 (a) | ✅ PASS |
| R-1 1.1 | THEN each scrolls into view, not behind the footer | T-2 | no popover; native body scroll | T-2 rects: all ≤ footer.top at 644, 843 and 360 | ✅ PASS |
| R-1 1.1 | AND clicking makes it the selected type | T-1 | `(change)="onTypeSelected(type.id)"` | T-1 (b), new #7 | ✅ PASS |
| R-1 1.1 | AND **the footer count drops by one** | T-1 | unchanged `missingFields()` | Existing spec l.90–95 shows the count stays 1 ("Result type" → "Result title"). Browser: "1 field left" before and after type 8 | ⚠️ **WARN: spec defect.** The clause contradicts R-3 and OQ-3, under which the title only counts after a type is chosen. See Remediation R-1 |
| R-1 1.1 | BUT no dropdown | T-1 | trigger and listbox removed | new #6 (mutation-checked) | ✅ PASS |
| R-1 1.1 | BUT no full-viewport element intercepting clicks or the scrollbar | T-1 · T-2 | overlay removed (DD-2) | T-1 (c); T-2 `elementFromPoint` → `bmcf-scroll`; user HITL | ✅ PASS |
| R-1 1.1 | AND IT MUST work for Outcome (3) | T-1 | same `@for` | T-1 (a), new #7, T-2 Outcome rects | ✅ PASS |
| R-1 1.2 | Level change clears the selection | T-1 | `resetTypeAndKpState` | T-1 (d) | ✅ PASS |
| R-1 1.3 | Missing-field jump scrolls and focuses the first option | T-1 | `ts:339-343` | T-1 (e), new #1 (footer click), new #2 (boundary) | ✅ PASS |
| R-2 | Single-choice group, label "Result Type *", readable selected state | T-1 | `fieldset` / `legend` / native radios | new #3, #4, #5 | ✅ PASS |
| R-2 2.1 | Keyboard selection, visible selected style and focus ring | T-1 · T-2 | native radios; `:has(:focus-visible)` with `--pr-focus-ring` | T-2 real ArrowRight and computed styles | ✅ PASS |
| R-3 | Payload, `missingFields()`, `canCreate()`, title reveal, KP section | T-1 | `onTypeSelected` body kept (DD-4) | T-1 (f), new #8, #9, existing suite | ✅ PASS |
| NFR-1 | Existing tokens, level-card style, no new dependency | T-1 | `--pr-border`, `--pr-surface-card`, `--pr-color-primary-300`, `--pr-focus-ring` | T-1 Reviewer, T-2 computed styles | ✅ PASS |
| NFR-2 | Wraps and stays readable **from 320 px** | T-1 · T-2 | 1 column below 400 px | 360 × 640 measured; **320 not measured** | ⚠️ WARN (evidence gap) |
| Proposal §13 | Success criterion: **150 % zoom on 1366 × 768** | — | — | **Not measured.** This is about 910 × 512 CSS px, shorter than the 644 reproduction | ⚠️ WARN (evidence gap) |

Coverage at clause granularity: every scenario and every BUT / AND IT MUST clause is owned by T-1 or T-2. No orphan clause was found.

## 7. Linting & Code Quality

Lint is clean. Constitution checks:

| Check | Source | Finding | Result |
|---|---|---|---|
| No hard-coded hex; tokens only | client `CLAUDE.md` hard rule 8 | Only `var(--pr-*)` and `color-mix` of a token | ✅ PASS |
| Visible focus ring | hard rule 4 | `--pr-focus-ring` via `:has(:focus-visible)` | ✅ PASS |
| **Respect `prefers-reduced-motion`** | hard rule 6 | New `.bmcf-type-option { transition: … 150ms }` is **not** in the component's `@media (prefers-reduced-motion: reduce)` block (`scss:217`). The level selector shares the same gap, which predates this change | ⚠️ WARN. Fix: one line (Remediation R-2) |
| **Tailwind-first for new styling** | hard rule 19 | Option-card styles were added as new SCSS classes (`.bmcf-type-*`), not utilities. Design §4 planned "add option-card styles" in SCSS, so the spec approved it, but the constitution prefers utilities. Net SCSS is roughly flat, since the removed dropdown block was SCSS too | ⚠️ WARN (approved in spec; follow-up or accept) |
| Never a bare native `<input>` | client `CLAUDE.md` §5 | The radios are native but **visually hidden**: the visible control is a token-styled card, so no OS-native look leaks. DD-1 records the rationale (native single-choice and keyboard semantics) | ✅ PASS with note. Record in `DESIGN-DEVIATIONS.md` if the team wants it formal |
| Violet only on navigation and actions | hard rule 7 | The selected card uses a primary border with an 8 % tint, mirroring the existing `brls-card--selected` in the same drawer. The selection control is an action, so the drawer stays consistent | ✅ PASS (advisory) |
| Strings via copy or i18n | client `CLAUDE.md` | Legend from `copy.form.resultTypeLabel`; labels from `RESULT_TYPES_BY_LEVEL` | ✅ PASS |
| `px` type sizes, not rem | hard rule 20 | 14 px in SCSS | ✅ PASS |

**4R advisory, not gating** (carried over from `execution.md` and this sweep):
- **Readability:** `copy.form.selectResultType` is now unused and should be deleted in a follow-up. `focusFirstMissingField` matches the literal `'Result type'` rather than `MISSING.resultType`; this predates the change.
- **Reliability:** T-1 spec (c), the overlay guard, was green on the old markup. New #6 is now the effective guard.
- **Resilience:** the 400 px breakpoint is a viewport `@media` query. T-2 measured the drawer at 759 px wide at 1106 and at full width at 360, so no mismatch was observed. `@container` is an option if the drawer width ever changes.
- **Risk:** none found. No API, auth or data surface changed.

### Design Review (impeccable-bridge)

| Item | Value |
|---|---|
| Skill source | `vendored` (`.agents/skills/impeccable`, `.agents/skills/impeccable-bridge`) |
| Engine state | **Not probed.** The dev servers were stopped at the user's request before validate |
| Detector scan matrix | `Unevaluated (app not running at validate time)` |
| Critique / audit | Not run with Impeccable. In its place: T-2 real-browser measurements and screenshots, the T-1 Reviewer token check, and the constitution checks above |
| First-visit pass | n/a. This is a drawer form step (Operate), not a landing screen. The user's manual check at about 644 px is recorded |
| Gate | ⚠️ **WARN**: the detector rows are Unevaluated, so the gate cannot be PASS |

## 8. Design Conformance

| Design item | Implementation | Result |
|---|---|---|
| §8 container: `<fieldset id="bmcf-type-field">` + `<legend>` | ✅ `html:10-11` | PASS |
| §8 options: `label.bmcf-type-option` wrapping a hidden native radio `name="bmcf-result-type"`, `[checked]`, `(change)` | ✅ `html:14-21` | PASS |
| §8 layout: 1 column under 400 px, 2 from 400 px, 8 px gap, 10 × 12 padding, 14 px | ✅ in the SCSS. T-2 measured grid widths of 353.5 px × 2 and 327 px | PASS |
| §8 states: default, hover, checked (2 px primary with 6–12 % tint), focus-visible | ✅ checked uses an 8 % tint; focus uses `--pr-focus-ring` | PASS |
| §8 invalid: parity, no new invalid style | ✅ | PASS |
| DD-1 inline native radio group | ✅ | PASS |
| DD-2 removals (7 symbols, overlay, 3 style families) | ✅ P-4 grep → 0 hits | PASS |
| DD-3 focus the first radio | ✅ `ts:342` | PASS |
| DD-4 `onTypeSelected` / `resetTypeAndKpState` keep their bodies | ✅ only the `showTypeDropdown.set(false)` lines were removed | PASS |
| Proposal intent, scope and non-goals | ✅ no header compaction, sibling dropdowns untouched, no payload change | PASS |
| W3/Bilateral rule (AGENTS.md §6) | ✅ UI-only, payload unchanged. The commit body states it, and the release PR must too | PASS |

**Cross-document figure check:**

| Figure | Where | Check | Result |
|---|---|---|---|
| 3 Outcome / 4 Output types | requirements §4, design P-3 | Matches `RESULT_TYPES_BY_LEVEL` and the T-2 DOM | ✅ |
| "4 options take about 2 rows (~100 px)" | design §8 / §10 | Measured 43 + 8 + 43 = 94 px | ✅ |
| "about 150–200 px" for Option A | proposal §10 | An estimate for a generic inline list, superseded by the design's 2-column grid (about 100 px) | ✅ (proposal estimate, not a claim) |
| Budget ~120 LOC | design §12 | Actual +136 / −88 = 224 for T-1. The overrun was escalated at the T-1 gate and accepted ("continua") | ✅ recorded |
| **"the footer count drops by one"** | requirements 1.1 | Contradicted by R-3 "title reveal … SHALL behave as before" and the component `CLAUDE.md` trap "the title only appears after picking a type" | ⚠️ see R-1 |

**Document hygiene:** `requirements.md` and `design.md` still read `Status: draft`, although both were approved and executed. ⚠️ WARN (cosmetic). Set them to `approved` at archive.

## 9. Test Evidence Summary

| Source | Evidence |
|---|---|
| T-1 | 6 red → green specs. Valid red: 5 failed / 29 passed on the radio assertions. Focus falsifier executed |
| T-2 | Pre-fix baseline red at 1106 × 644: all 4 options below footer.top 580, overlay over the scrollbar. Post-fix: all options visible at 644, 843 and 360. Keyboard verified, user HITL "confirmado" |
| `/akili-test` | +9 specs, 43/43, mutation check: 2 targeted tests red, then restored |
| Validate re-run | 2870/2870 across the bilateral folder, build green |

## 10. Agent Guide / Constitution Impact

No `## Constitution Impact` block in `execution.md`, and none needed: no module was created or reshaped. The component `CLAUDE.md` "Contrato" line was added and its `Verified` line re-stamped in the same commit, per the client convention. ✅ PASS.

## 11. Remediation

| # | Finding | Severity | Recommended action |
|---|---|---|---|
| R-1 | Scenario 1.1 clause "the footer count drops by one" is wrong by design | WARN (spec defect) | **Amend `requirements.md` 1.1** to: "AND clicking one makes it the selected type, and 'Result type' leaves the footer's missing-field list". Needs user approval. Run the correction-closure grep over the spec folder |
| R-2 | New 150 ms transition ignores `prefers-reduced-motion` | WARN | Add `.bmcf-type-option` to the existing reduced-motion block with `transition-duration: 1ms` (1 line) |
| R-3 | New styles in SCSS rather than Tailwind utilities | WARN | Accept, since it is approved in design §4 and the component is legacy SCSS. Or open a follow-up to move them to utilities |
| R-4 | 150 % zoom on 1366 × 768 (about 910 × 512) not measured | WARN (evidence gap) | Run the T-2 probe at about 910 × 512 with the dev server up, or accept it: the mechanism is identical and 644 already scrolls correctly |
| R-5 | NFR-2 at 320 px not measured | WARN (evidence gap) | Run the probe at 320 × 640, or accept: 1 column with margin at 360 |
| R-6 | Impeccable detector not run | WARN | Run the bridge's Step 0 and detector with the app up, or accept with the T-2 evidence |
| — | **Outcome:** R-1 amended, R-2 fixed, R-3 to R-6 accepted by the user (2026-12-03) | — | — |
| — | `Status: draft` in requirements and design | cosmetic | Set to `approved` at `/akili-archive` |
| — | Unused `copy.form.selectResultType` | advisory | Follow-up deletion |

## 12. Archive Readiness Recommendation

**Ready for `/akili-archive` once R-1 is decided.** Approve the amendment, or keep the clause with a note. All tasks are `[x]`, there are no FAIL findings, and every key scenario has test or browser evidence.
- R-2 is a recommended one-line fix before the staging merge.
- R-3 to R-6 can be accepted as recorded gaps.

```text
/akili-archive bugfix/bilateral-result-type-dropdown-clip
```
