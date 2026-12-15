# Proposal: send `is_replicated` in the QA results feed list

| Field | Value |
|---|---|
| Type | Change |
| Deliverable | software |
| Spec Path | `changes/qa-results-is-replicated` |
| Slug | `qa-results-is-replicated`, derived from the request |
| Stack (detected) | NestJS + TypeORM (`onecgiar-pr-server/package.json`) → nestjs-feature, nestjs, nestjs-data, nestjs-testing · Angular (`onecgiar-pr-client/package.json`) → angular-developer (not touched) |
| Approval Mode | gated |
| Proposal approved | Santi, 2026-12-14 ("si apruebo sigamos con el specify") |
| Source | QA platform: MG (Excel log and group chat, 2026-12-14) wants each QA result shown as new or update. Yeck asked for the field in Slack on 2026-12-14. Santi approved the QA consumer proposal on 2026-12-14 (`onecgiar_qa` `changes/result-origin-new-updated`, commit `79e2b955`). No Jira ticket yet |
| Owner | Santi |
| Branch | `feat/qa-results-is-replicated`, from `origin/staging`, in worktree `D:\PRMS\onecgiar_pr-replicated` |
| Depends on | none. The QA consumer depends on this change |
| Parallel-safe | yes: touches only the QA results feed list and its contract doc |

## 1. Intent

Add one field, `is_replicated`, to each item of `GET /api/qa/results`. QA stores it when it loads a result and shows each result as **new** or **update**.

## 2. Problem / Current Behavior

| # | Today | Source |
|---|---|---|
| C1 | `result.is_replicated` is a nullable boolean with default `false` | `onecgiar-pr-server/src/api/results/entities/result.entity.ts:472-478` |
| C2 | A result copied from an earlier phase gets `true`: the copy query selects `true as is_replicated` | `onecgiar-pr-server/src/api/results/result.repository.ts:144` |
| C3 | The original back-fill set it for every result whose `result_code` already had a row in an earlier version of the same module | `onecgiar-pr-server/src/migrations/1694634071188-setIsReplicated.ts:7-11` |
| C4 | PRMS already counts replicated against new results across every result type in the bilateral overview | `onecgiar-pr-server/src/api/results/results.service.ts:1979-1984` |
| C5 | The QA list query selects `result_id`, `result_code`, `result_type_id`, program and `submitted_epoch` only | `onecgiar-pr-server/src/api/qa-catalog/qa-results.repository.ts:114-145` |
| C6 | The list item type has five fields and no `is_replicated` | `onecgiar-pr-server/src/api/qa-catalog/qa-results.repository.ts:58-65` |
| C7 | The contract documents the five item fields. Its latest version is v1.41 | `onecgiar-pr-server/docs/qa-catalog.en.md:414-418`, change log |
| C8 | The catalog has `general.is_replicated` only for innovation development, innovation use and innovation packages, from 2026, so the details call does not cover every type | `onecgiar-pr-server/src/api/qa-catalog/definitions/sections/general-information.ts:95,356-368`; `shared.ts:40` |

## 3. Proposed Outcome

Each `items[]` entry of `GET /api/qa/results` carries `is_replicated: boolean`. It is `true` when the result is an update of a result from an earlier phase, and `false` otherwise. A stored `NULL` is sent as `false`.

## 4. Scope

- `qa-results.repository.ts` `findPage`: select `r.is_replicated` and map it to a boolean.
- `EligibleResultRow` and the response DTO: add `is_replicated: boolean`.
- `docs/qa-catalog.en.md`: add a row to the `items[]` table, an example value, and a v1.42 change-log entry marked "additive only, `catalog_version` unchanged".
- Tests: a repository test for `true`, `false` and `NULL` (sent as `false`), and a test that the existing fields and order are unchanged.

## 5. Non-Goals

- Any change to `POST /api/qa/results/details`, to the catalog keys, or to `catalog_version`.
- Any change to how PRMS sets `is_replicated`.
- Filtering the feed by `is_replicated`. QA filters on its side.
- Any client change.

## 6. Affected Users, Systems, And Specs

| Who / what | Effect |
|---|---|
| QA platform (CLARISA-key consumer of `GET /api/qa/results`) | Gets one more field. It ignores unknown fields today, so nothing breaks |
| `api/qa-catalog/qa-results.repository.ts`, its DTO, its tests | Changed |
| `docs/qa-catalog.en.md` | v1.42 |
| Specs | `quality-assurance/qa-results-feed` (QRF-R-5: list item) |

## 7. Visual Reference

- Source: None.
- Notes: API-only change.

## 8. Requirement Delta Preview

### ADDED Requirements

- Every `GET /api/qa/results` item carries `is_replicated` (boolean). It is never `null`.

### MODIFIED Requirements

- QRF-R-5, list item: six fields instead of five. Order, paging, filters and breakdown are unchanged.

### REMOVED Requirements

- None.

## 9. Approach Options

| Option | For | Against |
|---|---|---|
| **A. Field on the list item (recommended)** | One column in an existing query. Known before `details`. Covers every type | Contract bump |
| B. Extend `general.is_replicated` to every type in the catalog | Uses `details` | Changes catalog keys and `catalog_version`. QA would still need the value at load to filter it in SQL |

## 10. Recommended Approach

**Option A.** It is one selected column and one documented field, and the change is additive only (ADR-004).

## 11. Risks, Dependencies, And Open Questions

| # | Item | Proposal |
|---|---|---|
| R1 | `NULL` rows | Send them as `false`. C1 sets `false` as the default, so `NULL` should be rare |
| Q1 | Does `true` mean "update" for every result type in 2026? C2 to C4 say yes, because every result copied from the previous phase gets `true` | Santi spot-checks one replicated and one new result per type in TEST before the merge |
| Q2 | Jira ticket? | Santi adds one if it exists |

## 12. Success Criteria

- `GET /api/qa/results` returns `is_replicated` for every item. A replicated result shows `true` and a new result shows `false`.
- Order, paging, `total` and `breakdown` are identical to before. The existing QRF tests pass without edits.
- The contract doc is at v1.42, with the field documented.

## 13. Next Step

```text
/akili-specify changes/qa-results-is-replicated
```

Lite depth is enough: one query, one DTO field, one doc row.
