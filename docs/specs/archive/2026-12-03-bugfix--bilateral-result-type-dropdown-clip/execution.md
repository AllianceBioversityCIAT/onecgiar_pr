# Execution Log — Bilateral Result Type picker on short viewports

## 1. Document Control

| Field | Value |
|---|---|
| Spec | `bugfix/bilateral-result-type-dropdown-clip` · Lite · Bug Mode |
| Ticket | ITSM-1533 |
| Approval Mode | gated |
| Branch | `qa-development-2026-ss` (base `762e43c41`) |
| Leader | Claude Code, `claude-opus-5-5` (T1) |
| Implementer | `akili-implementer` wrapper (T2 `sonnet`) |
| Reviewer | `akili-reviewer` wrapper (T3 `opus`) |
| Created | 2026-12-03 |

Persona drift at start (`akili doctor --agents`, akili-specs v2.47.0): implementer and reviewer CURRENT; leader `primary-instructions` OUTDATED, tester `prove-behavior` OUTDATED. Spawning went ahead because the spawned roles were current. Reported to the user.

## 2. Task Execution History

### T-1 — Regression test + inline radio group for Result Type

| Field | Value |
|---|---|
| Final status | **PASS** |
| Date | 2026-12-03 |
| Attempts | 1 |
| Skills | `angular-developer`, `tailwind-design-system`, `impeccable-bridge` (engine step skipped, no `shape` round), `tdd`, all as listed in the task |
| Effort | medium |
| Review | `full`, conformance Reviewer run in lens checklist mode |

**Attempt 1**

- Files changed, all under `onecgiar-pr-client/src/app/pages/bilateral/components/bilateral-manual-create-form/`:

  | File | Lines changed |
  |---|---|
  | `bilateral-manual-create-form.component.html` | 43 |
  | `.scss` | 82 |
  | `.ts` | 21 |
  | `.spec.ts` | +75 |
  | `CLAUDE.md` | 3 |
  | **Total** | **+136 / −88** |

- **Red run**, as the Implementer quoted it: 5 failed and 29 passed. An earlier red came from setup (`ReferenceError: component is not defined`, because the describe block was misplaced), so it was discarded per the Disqualifier. The 5 failures:
  - R-1.1 renders radios: `expect(received).toHaveLength(expected)`, `Expected length: 4`, `Received length: 0`, `Received array:  []`
  - R-1.2 level switch: `Expected length: 3`, `Received length: 0`
  - R-1.1 click: `TypeError: Cannot read properties of undefined (reading 'click')` at `eight.click()`. No radio was rendered.
  - R-1.3 focus: `Expected: undefined`, `Received: <body>…`. `button.bmcf-select` was still rendered.
  - R-3 payload: `Expected: {"levelId": 4, "title": "Valid bilateral title", "typeId": 8}`, `Number of calls: 0`
- **Falsifier, executed:** deleting the focus line gave `Tests: 1 failed, 33 passed, 34 total` (the R-1.3 focus spec). The line was then restored.
  - Spec (c), the no-overlay guard, was already green on the old markup, because the closed dropdown never renders the overlay.
  - The `@if (showTypeDropdown())` falsifier was not executed. The Reviewer traced it: putting the gate back turns (a), (b), (d), (e) and (f) red.
- **Implementer verification**, all run from `onecgiar-pr-client/`:
  - Jest on the component dir: `Test Suites: 1 passed`, `Tests: 34 passed, 34 total`
  - `npx ng build`: OK. The only warning was the unrelated `pdfjs-dist` ESM notice.
  - `npx ng lint --quiet`: `All files pass linting.`
- **Consumers (P-4 grep after the fix, excluding specs):** 0 hits. The existing `onTypeSelected(...)` specs stay green.
- **Evidence re-run, by the Leader inline (non-author): VERIFIED.**
  - Jest: `Tests: 34 passed, 34 total`
  - Lint: `All files pass linting.`
  - `ng build`: `Application bundle generation complete. [44.405 seconds]`
- **Reviewer verdict: PASS.**
  - R-1, R-2, R-3, NFR-1 and NFR-2 conform, and design §8 and DD-1..DD-4 are followed line by line.
  - The tokens used are `--pr-border`, `--pr-surface-card`, `--pr-surface-subtle`, `--pr-color-primary-300` with an 8 % tint, and `--pr-focus-ring` (defined at `src/styles/colors.scss:321`). No colour is hard-coded.
  - The payload is unchanged, so the AGENTS.md §6 W3 rule is satisfied with a PR note. `ISSUES: none`.
- runtime events: none

**Not Done / Assumptions** (Implementer, verbatim):
- The `copy.form.selectResultType` string in `bilateral-manual-create.copy.ts` is now unused. I left it alone, as it is outside T-1's scope.
- I did not do browser or visual verification of the radio layout. Checking the 400 px breakpoint and the focus ring was not requested for T-1.
- Impeccable engine step skipped per the brief (no `shape` round, no consent prompt). Skill source and engine state were not probed or recorded.
- `ng build` wrote `dist/`. I did not check whether it is git-ignored.
- `W3/Bilateral`: UI-only change, the `create` payload is unchanged.
- No commit, as instructed.

*Leader adjudication:* these are assumptions only. Nothing is owed and nothing blocks, so no continuation was spawned. The Leader confirmed `dist/` is git-ignored (`git check-ignore dist`).

**ADVISORY (4R, not gating):**
- RISK/Reliability: spec (c), the overlay guard, was already green on the old markup and only catches an overlay that renders unconditionally. The radio-count specs already catch a gated popover.
- RESILIENCE (NFR-2): the 400 px breakpoint is a viewport `@media` query, not a check on the drawer's width. A narrow drawer on a wide viewport could cramp the 2 columns. Consider `@container`, or confirm the drawer width in T-2.
- READABILITY: `copy.form.selectResultType` is now unused and should be deleted in a follow-up. There is also a stray double blank line before the new `describe` in the spec.
- READABILITY: `focusFirstMissingField` still matches the literal `'Result type'` rather than `MISSING.resultType`. This predates the task and was left unchanged.

**Forward pointers → T-2:**
- (Reviewer) Jest cannot prove arrow-key selection or the visible focus ring (R-2 2.1), so T-2 must observe both.
- (Reviewer advisory) Record the drawer's actual width at each viewport, and whether the 2-column grid applies inside a drawer narrower than 400 px.

- spawns:
  - implementer: 31 calls, 179488 tokens, ended partial (assumptions only)
  - reviewer: 9 calls, 46961 tokens, ended complete
- Requirements covered: BIL-RTC-R-1 (1.1 logic, 1.2, 1.3), R-2 (semantics and native keyboard), R-3, NFR-1. The layout clauses of 1.1, NFR-2 and the visible 2.1 checks are deferred to T-2.
- Decisions made:
  - No execute-time spec edits.
  - No commit: AGENTS.md §6 says "Do not commit unless the user explicitly asks", and that rule takes precedence over Step 3 of the command.
- Issues encountered: the first red was a setup error, which was discarded and re-run.
- Final verification: green (Jest 34/34, build, lint).
- **Running totals vs budget** (`design.md` §12):

  | Measure | Actual | Budget |
  |---|---|---|
  | Tasks | 1 of 2 | 2 |
  | LOC | **224** (+136 / −88) | **~120** |
  | Review rounds | 1 | 1–2 |

  **Budget tripwire: LOC exceeded.** The overrun comes from the new regression specs (+75) and from the SCSS rewrite being larger than estimated (82 lines changed). Escalated to the user at the T-1 gate. **User answer (2026-12-03): "continua"**, read as accepting the overrun and continuing to T-2. No commit was requested, so none was made.

### T-2 — Rendered check at the reproduction viewport (HITL)

| Field | Value |
|---|---|
| Final status | **PASS** |
| Date | 2026-12-03 |
| Attempts | 1 |
| Executed by | Leader inline via `claude-in-chrome`. Evidence only; no code was written |
| Review | `checklist`. A Reviewer was owed: the checks include a human judgment, and override (c) applies because the task produces derived evidence |

**Environment**
- Pre-check: the local Node was v26.13.1, and the server crashed at boot. The cause is `buffer-equal-constant-time`, which uses `SlowBuffer`, removed in recent Node; it is pulled in through `jwa`.
- The user installed nvm-windows and Node 20.20.2 at `C:\nvm4w\versions`, then granted the Users group read access with `icacls`. This was needed because the admin profile is a different account.
- Server on :3400 and client on :4200, both on Node 20.20.2 (`/c/nvm4w/nodejs` prepended to PATH). The user logged in themselves.
- Chrome DevTools responsive mode: DPR 2 emulated, browser zoom 100 %. `document.fonts.status` was `"loaded"` on every probe.
- Data: IFPRI, project N-300053, "Complete the Form Manually".

**Probe**
1. Set `.bmcf-scroll.scrollTop = 0`.
2. Record each option's rect at rest.
3. Call `scrollIntoView({block:'nearest'})` on each option and record the rects again.
4. Find the element over the scrollbar with `document.elementFromPoint(scroll.right − 4, scroll mid-y)`.

**Baseline (red), on the pre-fix build**
- How it was obtained: the T-1 component files were backed up to the scratchpad and moved aside with a scoped `git stash`. Afterwards they were restored byte-identical from the backup; the stash pop only differed in CRLF line endings.
- At **1106 × 644**, scroll body 329–580, footer top 580. Options at rest:

  | Option | Rect at rest |
  |---|---|
  | Capacity Sharing | 584–625 |
  | Knowledge Product | 625–666 |
  | Innovation Development | 666–707 |
  | Other Output | 707–748 |

  **All 4 have `bottom > footer.top`.** The element over the scrollbar is **`bmcf-dropdown-overlay`**, and the overlay is present.
- At 1106 × 690 (footer 626): the same rects, so 3 of 4 options are below the footer, and the overlay again covers the scrollbar.

**Post-fix**

| Viewport | Level | Radios | Overlay | Over scrollbar | Grid | Rects after scrollIntoView | Footer top | All visible |
|---|---|---|---|---|---|---|---|---|
| 1106 × 644 | Output | 4 | no | `bmcf-scroll` | `353.5px 353.5px` | 532–575, 532–575, 537–580, 537–580 | 580 | ✅ |
| 1106 × 644 | Outcome | 3 (none checked after the level switch) | no | `bmcf-scroll` | 2 col | 532–575, 532–575, 537–580 | 580 | ✅ |
| 1106 × 843 | Output | 4 | no | `bmcf-scroll` | 2 col | at rest already 532–575, 532–575, 583–626, 583–626 | 779 | ✅ without scrolling |
| 360 × 640 | Output | 4 | no | `bmcf-scroll` | `327px` (1 col) | 504–547 each, x 13–340 | 547 | ✅ no text overflow, no horizontal page scroll |

- At 1106 × 644 at rest, 2 of the 4 Output options sit below the fold (583–626 against footer 580). Body scrolling now reaches them.
- **Declared deviation, 900 → 843:** DevTools reported `innerHeight` 843 rather than 900. A taller viewport only gives the scroll body more room, and at 843 every option already fits at rest, so the 900 case follows. The Reviewer accepted this.
- **Keyboard (R-2 2.1, forward pointer 1):**
  - Focus on the first radio, in a `<fieldset>` with legend "Result Type *". A real ArrowRight then gives checked `[false,true,false,false]` with focus on "Knowledge Product".
  - Focus ring: box-shadow `rgba(107,70,229,0.28) 0 0 0 3px`.
  - Selected style: `2px solid rgb(107,70,229)` with an 8 % tint.
  - The footer reads "2 fields left" because Knowledge Product (type 6) also needs a handle. This is existing behavior.
- **Drawer width (forward pointer 2):** 759 px at 1106 wide and full width (359 px) at 360. The `@media` breakpoint at 400 px matches the drawer width in practice; no case of a narrow drawer on a wide viewport was found.
- **Wheel and scrollbar:** automation could not drive them reliably, because mouse coordinates are scaled by the emulated frame. **HITL: the user tested by hand at the short viewport (≈ 644 px) and replied "confirmado"** (2026-12-03). With wheel scrolling and dragging the scrollbar or its arrow, the form scrolls, nothing closes, and all 4 options are visible and clickable.
- Screenshots: `evidence/t2-postfix-1106x644.jpg` (at rest, 2 columns, no overlay) and `evidence/t2-postfix-360x640.jpg` (1 column, all 4 visible).

**Evidence re-run:** VERIFIED. The independent Reviewer read the raw probe output and both screenshots, and the user confirmed by hand.

**Reviewer verdict: PASS.**
- Baseline falsifier: both halves hold. The options are clipped, and the scrollbar is covered.
- Post-fix falsifier: met for Output and Outcome. There is no overlay, and the scrollbar belongs to the body.
- Disqualifier: not triggered. Fonts were loaded, zoom 100 % and CSS px were stated, and DPR 2 does not change CSS-px rects.
- runtime events: none

**ADVISORY (4R, not gating):**
- Record the 900 → 843 substitution as a declared deviation. Done above.
- Record the exact height the user tested by hand. Recorded as ≈ 644.
- NFR-2 says "from 320 px wide up", but only 360 was measured. The 1-column grid at 327 px leaves margin. **Accepted gap**; probe 320 × 640 at `/akili-validate` if wanted.
- A second 1106 × 644 screenshot after scrolling would make the screenshot artifact stand on its own.

**Other notes**
- spawns: reviewer: 8 calls, 33822 tokens, ended complete
- Requirements covered: BIL-RTC-R-1 1.1 (layout clause, BUT clause on the scrollbar, AND clause for Outcome) and 1.2, R-2 2.1 (visible), NFR-1 (tokens observed), NFR-2 (360; 320 is an accepted gap).
- Decisions made:
  - The evidence was gathered by the Leader inline, because the task is browser HITL and writes no code. Author ≠ auditor was kept through the Reviewer and the human confirmation.
  - No spec edits.
- Issues encountered:
  - The Node 26 incompatibility; see Environment.
  - Mouse coordinates are unreliable in DevTools responsive mode.
  - The orphaned Node 26 client process (PID 30448, started by this session) was stopped.
  - **Unattributed working-tree changes:** `onecgiar-pr-client/src/app/pages/.../section-toc/section-toc.component.ts` and `section-toc.component.spec.ts` appeared modified during the run. They were not made by this spec and were left untouched.
- Final verification: PASS.
- **Running totals vs budget:**

  | Measure | Actual | Budget |
  |---|---|---|
  | Tasks | 2 of 2 | 2 |
  | LOC | 224 (overrun accepted by the user at T-1) | ~120 |
  | Review rounds | 2 | 1–2 |

## 3. Summary

Both tasks PASS on the first attempt.
- The Result Type dropdown was replaced by an inline native radio group (fieldset and legend, 2 columns from 400 px). The full-viewport overlay is gone, and "N fields left" now focuses the first option.
- The baseline at 1106 × 644 showed all options behind the footer and the scrollbar covered by the overlay. After the fix, every option is reachable at 1106 × 644, 1106 × 843 and 360 × 640, and the user confirmed it by hand.
- The `/api/bilateral/*` payload is unchanged. The PR body must say: "UI-only, `/api/bilateral/*` payload unchanged (AGENTS.md §6)".

**Open items:**
- Commit. The user has not asked for one yet.
- `/akili-test` and `/akili-validate`. Optionally probe 320 × 640 there.
- Follow-up: delete the unused `copy.form.selectResultType`.
- Persona drift on the leader and tester (`akili doctor --agents --fix`).
- Stop the local dev servers when done.
