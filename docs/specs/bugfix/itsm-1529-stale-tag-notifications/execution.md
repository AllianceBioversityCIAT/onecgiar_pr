# Execution — Stale "tagged" notifications after an untag

## Document Control

| Field | Value |
|---|---|
| Spec path | `bugfix/itsm-1529-stale-tag-notifications` |
| Approval Mode | `gated` (proposal Document Control) |
| Branch | `qa-development-2026-ss` (user decision 2026-12-02: "trabajala en esta misma rama mia local"). Supersedes the tasks.md pre-flight item "a new `bugfix/itsm-1529-stale-tag-notifications` from `qa-development-2026-ss`" |
| Leader | Claude Code, `opus` (T1) |
| Implementer / Reviewer | `.claude/agents/akili-implementer.md` (`sonnet`, T2) / `.claude/agents/akili-reviewer.md` (`opus`, T3). author ≠ auditor holds |
| Budget (design §1) | 5 tasks · ~1100 LOC · 6 review rounds |
| Started | 2026-12-02 |

## Pre-flight (2026-12-02)

- **In-flight spec conflict check:** `grep -rl "notification.service\|result-tagged-notification" docs/specs --include=tasks.md`, excluding `archive/` → this spec, plus `notifications/bilateral-contributor-tagging` (status `in-progress`, only `BCT-T-7` `[~]` left). BCT-T-7 is docs (`bilateral-result-summaries.en.md`) and manual gates only, and does not edit the notification module. No conflict.
- **Migration serialization:** T-2 and T-4 carry migrations; they run one at a time (T-3 and T-4 are serialized).
- **Persona drift (`akili doctor --agents`, akili-specs v2.47.0):** implementer and reviewer are current. Leader `primary-instructions` and tester `prove-behavior` are OUTDATED; tester `context-alignment` is CUSTOM-EDITED. The `AGENTS.md:270` Skill Map row `nestjs-expert` is RETIRED (replace it with `nestjs-feature` plus the official set). `.agents/` and `AGENTS.md` are shared files, so these are **pending for `staging`** (`akili doctor --agents --fix` there) and are not edited on this branch.
- **Kaizen:** `docs/specs/kaizen-log.md` does not exist, so there are no Active Lessons to carry.
- **Local Node:** v26.13.1. T-3's full-suite gate runs on Node 20 or in CI (see `bugfix/contribution-decision-authorization` execution.md).

## Task Execution History

### STN-T-1 — Regression tests at every read site and at the dedup — PASS

- **Date:** 2026-12-02 · **Final status:** PASS (attempt 1 of 3) · **Effort:** high (Leader choice: seam tests whose red must come from the right assertion)
- **Skills:** `tdd`, `nestjs-testing` (as listed in the task; no deviation)
- **Requirements covered:** STN-R-1, R-2, R-4, R-8 (seam level); AC-1, 3, 6, 13 (seam level)
- **Attempt 1**
  - Files changed: `onecgiar-pr-server/src/api/notification/notification.service.spec.ts` (+174, 6 cases), `onecgiar-pr-server/src/api/notification/services/result-tagged-notification.service.spec.ts` (+23, 1 case plus `import { FindOperator } from 'typeorm'`). No production file.
  - Baseline (Falsifier): `grep -rc "results_center_id\|result_by_project_id" src/api/notification/` → 0 in all 17 files, before any edit.
  - Red run, `npx jest src/api/notification --silent=false -t "STN"` (in each case the presence assertion runs first and passes):
    | Site | Presence assertion (passes) | Red, verbatim |
    |---|---|---|
    | 1 history `find` | `history` `toHaveLength(1)` | `Expected path: "results_center_id"` / `Received path: []` |
    | 2 pending `find` | `toHaveLength(1)` | `Expected path: "results_center_id"` / `Received path: []` |
    | 3 `countPendingUpdates` | result-scoped `count` `toHaveLength(1)` | `Expected path: "results_center_id"` / `Received path: []` |
    | 4 pop-up `find` | `toHaveLength(1)` | `Expected path: "results_center_id"` / `Received path: []` |
    | 5 recent activity base query | `baseQb.where`, `baseQb.getMany` called | `Expected substring: "results_center_id"` / `Received string: "notification.notification_level = :levelId AND result.is_active = :resultActive AND notification.target_user = :userId"` |
    | 6 global feed `MAX()` subquery | `maxQb.select('MAX(notification.notification_id)', 'notification_id')`, `maxQb.getRawMany`, `baseQb.getMany` called | `Expected substring: "results_center_id"` / `Received string: "notification.notification_level = :levelId AND notification.result_id IS NOT NULL"` (captured from the `MAX()` builder, DD-6/JD-8) |
    | Dedup `getAlreadyNotifiedUserIds` | `notificationRepo.find` `toHaveBeenCalledTimes(1)` | `Expected path: "results_center_id"` / `Received path: []` |
  - Summary run: `npx jest src/api/notification --silent --reporters=summary` → `Tests: 7 failed, 194 passed, 201 total` (the 7 are the STN cases; every existing test green; no `toEqual` pin edited). `Test Suites: 3 failed, 1 passed, 4 total`.
  - eslint `--quiet` on both spec files: clean.
  - Evidence re-run (Leader inline, non-author): **VERIFIED**. Same summary counts and the same 7 red lines. `npx jest src/api/notification/notification.module.spec.ts` alone → `TypeError: Cannot read properties of undefined (reading 'prototype')` at the `@nestjs/jwt` import (via `jwa` → `buffer-equal-constant-time`), `Tests: 0 total`: a Node v26 import failure, independent of this diff.
  - Reviewer (`opus`): **PASS**. Each case hits the P-13 site (checked against `notification.service.ts`); presence assertion before the red one; site 6 reads only the `MAX()` builder; no pin or production change; compiles today; a one-column or relation-filter predicate cannot turn a case green.
- **Presence-assertion limit (DoD):** these cases prove the predicate is wired into each query, not that the SQL hides rows, because TypeORM is mocked. The behaviour proof is STN-T-3's local DB check and Falsifier 3, and STN-T-5 on PRTest.
- **Not Done / Assumptions (Implementer, verbatim summary):** no owed items and no blocker. The cases use column names and `FindOperator` type `'raw'` only. Site 3 selects the result-scoped `count` by its `not` type operator. Site 6 runs through `getRecentResultActivity` with `InitiativeByUser` → `[]`. The dedup case calls the private method via `(service as any)`. Sites 5 and 6 read SQL from `where`/`andWhere` only, which matches design §2 ("the same two conditions as `andWhere` clauses").
- **ADVISORY (Reviewer, never gating):**
  - RELIABILITY: `makeBuilder` has no `setParameter(s)`/`orWhere`/`leftJoin`/`subQuery`/`getQuery`, and site 6 expects exactly two `createQueryBuilder` calls in order. If T-3 builds the EXISTS through another builder or `Brackets`, sites 5/6 fail with a TypeError instead of on the assertion. T-3 should keep plain `andWhere(sql, params)` strings (design §2) or extend the mock in the same commit. **Carried into the STN-T-3 brief.**
  - RISK: these cases check only the operator type and column names, not the "exists AND is_active" logic. That is covered by T-3 Falsifier 3 and the local DB check. **Carried into the STN-T-3 brief.**
  - READABILITY: the dedup case reaches a private method through `(service as any)`.
- **Decisions:** the Reviewer got the 222-line diff as a scratchpad file path rather than inline (within the 300-line inline band). This was a Leader economy choice and does not change what was reviewed.
- **Issues:** the working tree also holds changes from another session (`onecgiar-pr-client/.../bilateral-results-list.component.spec.ts`, untracked `bilateral-results-list.mds-export.spec.ts`). They were not touched and are not in this commit.
- **spawns:** implementer 17 calls, 120041 tokens, ended complete; reviewer 14 calls, 73117 tokens, ended complete
- **Running totals vs budget:** tasks 1/5 · LOC 197/~1100 · review rounds 1/6. Within budget.
