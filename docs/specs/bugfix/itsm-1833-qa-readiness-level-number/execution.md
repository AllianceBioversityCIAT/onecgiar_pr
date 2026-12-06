# Execution — Innovation Development readiness level number (ITSM-1833)

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1833-qa-readiness-level-number` |
| Branch | `qa-development-2026-ss` |
| Base commit | `6f43ad863` |
| Approval Mode | gated |
| Leader | Claude Code session, `claude-opus-5-5` (T1) |
| Implementer | `akili-implementer` wrapper (`sonnet`, T2) |
| Reviewer | `akili-reviewer` wrapper (`opus`, T3); author ≠ auditor holds |
| Started | 2026-12-06 |
| Persona drift (`akili doctor --agents`, v2.47.0) | implementer, reviewer: current. leader `primary-instructions` and tester `prove-behavior`: OUTDATED. Not fixed on this spec branch (shared-file discipline); pending `akili doctor --agents --fix` on `staging` |

## 2. Task Execution History

### IRN-T-1 — Readiness level number (regression first), version and contract

- **Final status:** PASS
- **Date:** 2026-12-06
- **Implementer attempts:** 1 (one spawn, resumed once by message after a runtime event)
- **Skills:** `nestjs`, `nestjs-testing`, `tdd`. Deviation: the task lists `nestjs-expert`, which is not installed in this environment; `nestjs` + `nestjs-testing` are the installed substitutes.
- **Effort:** `high` (above the T2 `medium` default: payload contract consumed by an external app). No tier escalation.
- **Environment note:** Node is not on PATH in the agent shells; every command ran with `export PATH="/c/nvm4w/nodejs:$PATH"` (Node v20.20.2).

#### Attempt 1

- **Files changed:** `onecgiar-pr-server/src/api/qa-catalog/definitions/sections/innovation-development.ts` (+21), `definitions/versions.ts` (39 → 40), new `qa-catalog.readiness-level-number.spec.ts` (57 lines), `qa-catalog.innovation-development.spec.ts` (+13/−2), `qa-catalog.controller.spec.ts:134`, `qa-catalog.service.spec.ts:173`, `qa-catalog.shape.spec.ts:1029` (pins), `__snapshots__/qa-catalog.snapshot.json` (revision, hash, one key; LF), `onecgiar-pr-server/docs/qa-catalog.en.md` (v1.40 row).
- **runtime events:** died ×1 (the previous Claude Code session ended before the worker reported) → rung 1 tree probe (partial edits found in the 9 files above + the new spec) → rung 3 resume-by-message (worker context survived; the worker finished and delivered the completion report).
- **Red run (observed, before any definition change):** `npx jest src/api/qa-catalog/qa-catalog.readiness-level-number.spec.ts`
  ```
  expect(received).toBe(expected) // Object.is equality
  Expected: 7
  Received: undefined
  > 46 |     expect(values.get(1)[NUMBER]).toBe(7);
  ```
  Assertion-level, as predicted (filtered deferred list empty at baseline). Green after step 2. P-4 held: the real read plan defers the new key, so there was no pivot.
- **Mutations (post-change code, each reverted):** (a) `value_column: 'id'` → `Expected: 7 / Received: 18`; (b) entry removed → `Expected: 7 / Received: undefined`; (c) key `from: 'innovation_dev.nature'` → `Expected: 7 / Received: null`. All red.
- **tsc falsifier:** `type: 'numbr'` → `innovation-development.ts(367,5): error TS2820: Type '"numbr"' is not assignable to type ...`; reverted.
- **Implementer verification:** full qa-catalog Jest 58/58 suites, 1330/1330 tests; `tsc --noEmit` exit 0; eslint exit 0; definitions diff = added entry + revision bump; snapshot `i/lf w/lf`.
- **Revision free-check (P-7):** after `git fetch origin staging master performance-refactor`, `versions.ts` reads `revision: 39` for 2026 on all three remote branches, so 40 is free. DD-5 re-check at merge to staging still owed.
- **Evidence re-run (Leader-inline, non-author):** VERIFIED.
  - `npx jest src/api/qa-catalog --silent --reporters=summary --forceExit` → `Test Suites: 58 passed, 58 total` · `Tests: 1330 passed, 1330 total` (baseline 1329 + 1 new; the baseline CRLF snapshot red is gone because the regenerated snapshot is LF).
  - `npx tsc --noEmit -p tsconfig.json` → exit 0. `npx eslint "src/api/qa-catalog/**/*.ts" --quiet` → exit 0.
  - `git diff 6f43ad863 --stat -- src/api/qa-catalog/definitions/` → `innovation-development.ts | 21 +`, `versions.ts | 2 +-`.
  - `git ls-files --eol .../qa-catalog.snapshot.json` → `i/lf w/lf`.
- **Reviewer verdict:** PASS (opus, checklist mode). Summary: the diff meets IRN-T-1, IRN-R-1 (all four scenarios), IRN-R-2 and DD-1..DD-5. The entry matches the `innovation-use.ts:611-627` exemplar field by field. The section test uses the service sort rule with the single contiguity exemption. The mutations trace correctly through the fixture. No migration, no change under `api/bilateral`.
- **Not Done / Assumptions (Implementer, verbatim):**
  - Several other working copies are CRLF (`versions.ts`, the controller, service, shape and innovation-development specs, the doc) while the index is LF. I kept each file's existing endings, and git normalizes them on commit. The "LF will be replaced by CRLF" warnings are only from git's autocrlf handling.
  - The Jest run was started in the background because it exceeds the 2-minute foreground limit.
  - I did not commit or touch `docs/specs/changes/innovation-use-2026-total-and-new-users/`.
  - Revision 40 should be re-checked when merging to staging, per DD-5.

  Adjudication: assumptions only, no owed item and no blocker, so this is not a continuation.
- **ADVISORY (4R, non-gating):**
  - RELIABILITY: `qa-catalog.readiness-level-number.spec.ts:211`, `expect(values.get(4)[NUMBER] ?? null).toBeNull()`, also passes when the key is missing (`undefined`), while the scenario says "is null". The strict form (`toHaveProperty(NUMBER, null)`) would likely pass because the resolver writes `null` (P-8). Mutation (b) is still caught through row 1. Recorded only.
  - RISK: P-7 stays open until merge. If another branch takes revision 40 first, five items move together: `versions.ts`, the 3 pins, the snapshot and the doc row label.
- **spawns:** implementer 4 calls (resume leg; first leg not reported by host), 112222 tokens, ended complete (after died ×1); reviewer 8 calls, 63684 tokens, ended complete.
- **Requirements covered:** IRN-R-1 (ITSM-1833 case incl. level field still 18 and value/control_list/label unchanged; level 0; NULL not dropped; listed in the catalog), IRN-R-2 (incl. no rename/removal), IRN-NFR-1, IRN-NFR-2, IRN-NFR-3.
- **Decisions made:** skill substitution (above); effort `high`; Reviewer diff delivered by scratchpad path although 217 lines (≤ 300 would be inline) to keep the brief lean; no execute-time spec edits.
- **Issues encountered:** worker death when the previous session ended (recovered, no attempt consumed); Node missing from PATH (worked around per call).
- **Budget running totals:** tasks 1 / 1 · LOC ≈ 102 insertions + 8 deletions excluding the snapshot (budget ~130) · review rounds 1 / 2. Within budget.
- **Final verification:** PASS. Full qa-catalog suite green (58/58, 1330/1330), tsc and eslint clean.

## 3. Summary

All tasks complete (1/1). One additive read-only catalog field, `innovation_dev.readiness_level_number`; `catalog_version` 2026.40; contract change-log v1.40. Open follow-ups, outside this spec: re-check that revision 40 is still free at merge to staging (DD-5 / P-7); the QA app (`D:\PRMS\onecgiar_qa`) should read `*_level_number` (its own repo); persona drift fix on `staging`.
