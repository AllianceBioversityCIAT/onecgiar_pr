# Kaizen Entry — bugfix/bilateral-result-type-dropdown-clip

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/bilateral-result-type-dropdown-clip` |
| Date | 2026-12-03 |
| Branch | qa-development-2026-ss (spec context; the apply-capable branch is `staging`) |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 2 (T-1 code, T-2 HITL browser evidence) | tasks.md |
| Reviewer FAIL rework attempts | 0 | execution.md |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| PRODUCT_BUGs | 0 | test-report.md |
| Judgment-day severe findings | n/a (none recorded) | design.md |
| Validation FAIL / WARN | 0 / 6. R-1 (spec wording) amended and R-2 (reduced motion) fixed at validate; R-3..R-6 accepted | validation-report.md §11 |
| Tasks closed under `REVIEW_WAIVED` | 0 | execution.md |
| Tasks closed under `REVIEW_SKIPPED` | 0 | execution.md |
| Escaped defects (§3) | 0 by definition, because no task carried `REVIEW_SKIPPED`. Note: R-2 escaped the T-1 Reviewer and was caught at validate | validation-report.md §7 |
| Budget tripwire | Fired at T-1: 224 LOC (+136/−88) vs ~120, with tests at +75. The user accepted ("continua") | execution.md — T-1 running totals |
| Environment detour | Local Node 26 crashed the server at boot (`SlowBuffer`). The user installed nvm-windows plus Node 20 through an admin account, then ran `icacls`. This took about 10 user round trips before T-2 could start | execution.md — T-2 Environment |

## Lessons

- **KZ-bugfix--bilateral-result-type-dropdown-clip-1 — A scenario clause asserted an observable effect of existing behavior ("the footer count drops by one") without checking the code that produces it.** (Product, Low)
  - Root cause:
    - `requirements.md` 1.1 described the footer count from intuition. But `missingFields()` only counts the title once a type is chosen, so "Result type" is swapped for "Result title" and the count stays the same.
    - That behavior was already pinned by an existing spec (l.90–95) and by the component `CLAUDE.md` trap ("El título solo aparece después de elegir tipo").
    - R-3 of the same document required that behavior to stay unchanged, so the two clauses contradicted each other.
  - Evidence:
    - test-report.md §7 (row "1.1 AND the footer count drops by one") and §8.
    - validation-report.md §6 and §11 R-1.
    - Browser T-2: the footer read "1 field left" before and after picking type 8.
  - Cost: one spec amendment at validate. There was no rework, because the code was right and the spec was wrong.
  - Close to `KZ-changes--portfolio-overview-revamp--w3-projects-section-1` (unverified premise in design), but this one sits in a requirements scenario and concerns a behavioral effect, not an artifact.
  - Standardization: → P1

## Noted, not a lesson

- **Recurrence of KZ-BOR-1 (hard UI rules not consulted by design):**
  - Design §4/§8 planned the option-card styles in SCSS, but the client's hard rule 19 is Tailwind-first.
  - It also specified a transition without `prefers-reduced-motion` (hard rule 6). The T-1 Reviewer passed both, and validate caught them as R-2 and R-3.
  - → P2 (digest-update).
- **Recurrence of KZ-bugfix--contribution-decision-authorization-1 (no Node pin):** the third occurrence, and the first one that blocked **booting** the server rather than only its test suite. Recovery needed an admin account, because nvm-windows installed into the admin profile and the files had to be made readable by the normal user with `icacls` (Users read). → P3 (digest-update).
- **Recurrence of KZ-changes--portfolio-overview-revamp--w3-projects-section-2 (test LOC under-estimated):** the T-1 budget of ~110 LOC did not count the 6 regression specs (+75), and `/akili-test` added another +99. → P4 (digest-update).
- **claude-in-chrome in DevTools responsive mode (DPR 2 emulation):** mouse and wheel coordinates landed in the wrong place, so wheel and scrollbar checks fell back to a human HITL. Keyboard events and `getBoundingClientRect` were reliable. This is friction only; watch for recurrence.
- **`git stash` / `pop` turned LF files into CRLF** (`core.autocrlf`). The pre-fix baseline needed a byte-level backup to restore the files cleanly. This is friction only.
- **Author ≠ auditor was partly thin:** the same Leader session gathered the T-2 evidence, wrote the `/akili-test` suite (the `akili-tester` wrapper shares `sonnet` with the Implementer, so it was disqualified), and ran validate. Mitigations: an independent Reviewer on T-2, a mutation check on the tests, and the caveat recorded in validation-report.md §1. Below the lesson bar.

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `docs/specs/general-setup/requirements.md` (scenario-writing guidance) |
| Edit | "A scenario clause that asserts an observable effect of behavior the spec keeps unchanged (a count, a list entry, a message) must cite the existing test or code line that produces it; otherwise state it as a premise to verify, never as a THEN/AND." |
| Severity | Low |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | KZ-BOR-1 |
| Edit | Add source `bugfix/bilateral-result-type-dropdown-clip`. design.md §4/§8 put new option-card styles in SCSS (hard rule 19, Tailwind-first) and a 150 ms transition with no `prefers-reduced-motion` (hard rule 6). The T-1 Reviewer passed both, and validate caught them (R-2 fixed, R-3 accepted). Keep severity High, and reinforce KZ-BOR-1's pending Skill Map and design-template citation fix. |
| Severity | High |
| Status | pending |

### P3

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | KZ-bugfix--contribution-decision-authorization-1 |
| Edit | Add source `bugfix/bilateral-result-type-dropdown-clip` as the third occurrence. Node v26.13.1 now blocks **server boot** (`buffer-equal-constant-time` → `SlowBuffer.prototype` undefined), not just the test suite, so every HITL browser task is blocked. Recovery used nvm-windows at `C:\nvm4w` (`nvm root C:\nvm4w\versions`, `nvm install 20`, `icacls … /grant *S-1-5-32-545:(OI)(CI)RX /T`) and prepended `C:\nvm4w\nodejs` to PATH in the agent shells. Raise severity to High, because it blocked a task and not only a gate. |
| Severity | High |
| Status | pending |

### P4

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | KZ-changes--portfolio-overview-revamp--w3-projects-section-2 |
| Edit | Add source `bugfix/bilateral-result-type-dropdown-clip`. A Lite UI bugfix measured 224 LOC against ~120, and the overrun was mostly regression specs (+75), which the task size estimate (~110) omitted. Keep severity Medium. |
| Severity | Medium |
| Status | pending |
