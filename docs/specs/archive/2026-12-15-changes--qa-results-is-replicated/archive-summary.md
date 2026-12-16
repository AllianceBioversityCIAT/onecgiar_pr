# Archive Summary — `is_replicated` on the QA results feed list item

## Document Control

| Field | Value |
|---|---|
| Original Spec Path | `docs/specs/changes/qa-results-is-replicated/` |
| Archive Path | `docs/specs/archive/2026-12-15-changes--qa-results-is-replicated/` |
| Archive Date | 2026-12-15 |
| Branch | `feat/qa-results-is-replicated` (commits `5ea26865b` code, `3d50930b2` validation) |
| Final Status | **Delivered, validation PASS (1 process WARN accepted)** |
| Consumer | `onecgiar_qa` `changes/result-origin-new-updated` (QA-11) |

## Requirements Delivered

| ID | Delivered |
|---|---|
| QRI-R-1 | Every `GET /api/qa/results` item carries `is_replicated` as a boolean (`1` → `true`; `0`/`NULL` → `false`; always present) |
| QRI-R-2 | Nothing else in the response changed; `details` untouched |
| QRI-R-3 | Contract doc `qa-catalog.en.md` v1.42: table row, example, change-log ("additive only, `catalog_version` unchanged", stays 2026.40) |

## Files Changed

| File | Change |
|---|---|
| `onecgiar-pr-server/src/api/qa-catalog/qa-results.repository.ts` | Select `r.is_replicated`; map with `Number(raw) === 1`; `EligibleResultRow.is_replicated: boolean` |
| `…/qa-results.repository.spec.ts` | New mapping test (`1`/`0`/`null`/`"0"`) + SQL assertion; shape pin gains the key |
| `…/qa-results.service.spec.ts` | `row()` stub and `items[0]` pin gain the key |
| `onecgiar-pr-server/docs/qa-catalog.en.md` | v1.42 |

## Test Evidence

- The red run and 3 falsifiers were observed (execution.md T-1).
- qa-results suites 104/104 pass. Full backend lint and tests are green on Linux CI (run 49447024427).
- TEST: `false` on 10206–10209 (QA load). `true` on 8674 with a forced `is_replicated = 1`, read back from `prtest-back` `/api/qa/results`.

## Validation Summary

PASS. WARN-1 (live `true`) closed on 2026-12-15. WARN-2 (`npm run lint` runs `--fix`) is accepted and goes to kaizen P1.

## Accepted Warnings Or Follow-Ups

| Item | Owner | Blocking? |
|---|---|---|
| Merge `feat/qa-results-is-replicated` into `staging`, then into the next release PR staging → master | Santi | No (release path) |
| PRTEST DB: 8674 (id 11142) and 10188 (id 12656) still hold a forced `is_replicated = 1`. **Santi: revert not required (dummy data).** 8674 is kept for QA's timeline 58 round-2 load | — | No |
| QA end-to-end round-2 check (timeline 58, 18:00 Bogotá 2026-12-15) | QA session | No (QA's own evidence) |
| Optional PROD spot-check with a really replicated result after release | Santi | No |
| Kaizen P1 apply on `staging` | apply pass | No |

## Historical Notes

- A prior Implementer died without reporting. Its diff was audited and continued (rung 4).
- Attempt 1 failed review because `npm run lint --fix` removed an unrelated comment. Attempt 2 restored it.
- The branch upstream pointed at `origin/staging`. The push went to its own remote branch to avoid a direct staging push.

## Diagrams

None. This was an API-only change with no diagram slot.
