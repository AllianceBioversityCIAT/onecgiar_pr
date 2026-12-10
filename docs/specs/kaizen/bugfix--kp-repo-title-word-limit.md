# Kaizen Entry — bugfix/kp-repo-title-word-limit

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/kp-repo-title-word-limit` |
| Date | 2026-12-10 |
| Branch | feature/itsm-2132-kp-title-word-limit |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 2 (in parallel) | tasks.md |
| Reviewer FAIL rework attempts | 0 | execution.md |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| PRODUCT_BUGs | 0 (no test-report.md, Lite) | — |
| Judgment-day severe findings | 0 | judgment.md (APPROVED) |
| Validation FAIL / WARN | 0 / 1 (R-1, accepted) | validation-report.md |
| Tasks closed under `REVIEW_WAIVED` (by flag) | 0 | execution.md |
| Tasks closed under `REVIEW_SKIPPED` (by task) | 0 | execution.md |
| Escaped defects (§3) | 0 | validation-report.md |
| Budget tripwire | fired: 177 LOC against about 60 (production 21 against ≈15; tests 150 against ≈45) | execution.md — KTW-T-1 running totals |

## Lessons

Clean run on the gating signals: no new lesson. The only waste signal (the tripwire) is a recurrence of `KZ-REH-1`, recorded as P1.

## Noted, not a lesson

- The first draft of a DOM-absence test (T-1 test 2) passed before the fix, so it proved nothing. The Implementer caught it because the red-before-fix step was mandatory. The spec's falsifier text already warned about the `revealValidationErrors()` call but not about the KP title branch not rendering. Below the lesson bar; it feeds recurrence for "absence assertions need a presence guard".
- One `AND IT MUST` clause (KTW-S-2, title-check-failed) shipped without a test while its sibling clauses had one. `tasks.md` mapped the scenario's clauses to tests only partially. Watch for recurrence in `/akili-specify` coverage tables.
- Node is not on the shell PATH on this machine, so `akili` and `npx` fail until `/c/Program Files/nodejs` is prepended. Environment friction only.

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-REH-1` (LOC budgets under-count) |
| Edit | Add source spec `bugfix/kp-repo-title-word-limit`. Production was 21 LOC against ≈15 planned (on estimate). Tests were 150 LOC against ≈45 (≈3.3×) for 9 test cases across 2 Angular forms. Each case needed a full fixture: a KP sync stub, the real template with `revealValidationErrors()`, and draining the auto-create promise chain. Same shape as ADN, ADS, COT and RDR: size test LOC from scenarios × harness setup, not from production LOC. This is another recurrence; raise severity to High if apply confirms ≥ 3 recurrences since the last standardization. |
| Severity | Medium |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | factual-sweep |
| Target | `AGENTS.md` (Skill Map, line ~270) |
| Edit | Replace the retired `nestjs-expert` row with `nestjs-feature` plus the official set (`nestjs`, `nestjs-auth`, `nestjs-data`, `nestjs-production`, `nestjs-testing`), per `akili doctor --agents` (akili-specs v2.47.0, 2026-12-10). |
| Severity | Low |
| Status | pending |

### P3

| Field | Value |
|---|---|
| Kind | guide-sync |
| Target | `.agents/leader.md`, `.agents/tester.md` |
| Edit | Run `akili doctor --agents --fix`. The leader `primary-instructions` section is OUTDATED (matched 2.36.0) and the tester `prove-behavior` section is OUTDATED (matched 2.34.1). Keep the CUSTOM-EDITED tester `context-alignment` as is. |
| Severity | Low |
| Status | pending |
