# Judgment Day — design.md (ITSM-1842)

| Field | Value |
|---|---|
| Target | `design.md` (+ `requirements.md`, `proposal.md`) at `d7ed0f2d8`, worktree `onecgiar_pr-itsm-1842` |
| Mode | Two blind read-only judges (Sonnet; author Opus), 2026-12-09 |
| Round | 1 (no fix round needed) |
| Confirmed severe | 0 |
| Suspect (one judge) | 0 |
| Contradictions | 0 |
| INFO (warnings/suggestions) | 9 merged rows |

Both judges confirmed the approach: the gated `LEFT JOIN clarisa_center` + `COALESCE(cp.organization_code, cc_alias.institutionId)` meets SC-1..3, causes no duplicates (distinct acronyms, distinct codes, `code` PK), param order is right in all three queries, `${env.DB_NAME}.` only in query 2 is correct, and the merge/dedup in `results-framework-reporting.service.ts:1620-1632` is unaffected.

## INFO ledger (merged, not auto-fixed)

| ID | Judges | Severity | Finding | Disposition |
|---|---|---|---|---|
| I-1 | A J-1, B J-4 | WARNING | String tests can't catch a dropped `IS NULL` guard or a swapped `COALESCE` order; TEST check covers only SC-1 | Folded into design §10 / tasks: exact-substring asserts + TEST check for SC-2, SC-3, row counts on all 3 queries |
| I-2 | A J-2, B J-6 | WARNING/SUGG | P-6 vs. comment `bilateral-projects.service.ts:85-87` (146 NULL / 145 CIAT, other environment) | P-6 reworded: PROD GROUP BY returned a single group (CIAT 145) → 145 NULL total in PROD |
| I-3 | A J-3, B J-7 | WARNING/SUGG | Collation/case: SQL `=` under `_ci` vs. exact TS key lookup | Row P-10 added: same as precedent `result.repository.ts:4314/4537`; intentional |
| I-4 | A J-4, B J-5 | WARNING | Citation line drift (P-2 `:1410`, `:583`; P-4 `:24-28`; P-8 `:400-403`) | Corrected |
| I-5 | A J-5, B J-3 | SUGG/WARNING | `clarisa_center` `institutionId` NULL / `is_active` unfiltered; "~15 rows" unverified | Row P-11 added; "~15" dropped |
| I-6 | A J-6, B J-2 | SUGG/WARNING | `projectOwnerCenter` lock reads `owner_center_institution_id`, absent from by-program rows → unchanged by this fix | Row P-12 added (confirmed, not a regression); PR text states it |
| I-7 | B J-1 | WARNING | P-7 misses consumers `lab-report-form.component.ts:1045`, `entity-aow.service.ts:340` | Added to P-7 (store rows, read no `organization_*`) |
| I-8 | A J-7 | SUGG | Dedup step as consumer | Added to P-7 |
| I-9 | B J-8 | SUGG | Param order needs a row; no `?` in SQL comments | Row P-9 added; note for implementer |

JUDGMENT: APPROVED ✅
