# Judgment Day — design.md (ITSM-1927)

| Field | Value |
|---|---|
| Target | `design.md` (+ `requirements.md`, `proposal.md` as context), worktree `D:/PRMS/onecgiar_pr-1927` @ `13ae4b476` |
| Mode | judgment_day, blind dual review, read-only judges |
| Judges | A = opus, B = sonnet (author ≠ auditor: the author is a different session model) |
| Date | 2026-12-16 (both judges resumed once after a session restart; same frozen target) |
| Round | 1 of max 2 |

## Premise Ledger attack

Both judges re-read the cited lines and confirmed all 10 verified rows. P-5 (UNVERIFIED) was not refuted. Both found an FK on `result_id` (migration `1768572302006:11`, never dropped); InnoDB indexes an FK automatically. The row stays open until the planned `SHOW INDEX` on **TEST**. No citation fails to reproduce, and no triggered class is missing a row.

## Findings ledger

| ID | Severity | A | B | Status | Finding |
|---|---|---|---|---|---|
| JD-1 | warning | A-1 | J-2 | confirmed, info | The status-7 guard in the LEFT JOIN `ON` clause does not guarantee that the correlated sub-select runs only for rejected rows. The NFR's "evaluated only for status 7" is unproven. Put the guard inside the join value (`CASE WHEN r.status_id = 7 THEN (sub-select) END`) and add a ledger row settled by `EXPLAIN` on TEST |
| JD-2 | warning/suggestion | A-4 | J-3 | confirmed, info | The client `MdsExportRow.status_id?` is dead: the server never sends it. DD-7 ("status 7 or no `status_id`") gives MDS rows no stale-payload defence. Drop `status_id?` and check the `status` name for MDS, or state the limit; the CSV helper requires `status_id` |
| JD-3 | suggestion | A-3 | J-5a | confirmed, info | `'REJECTED'` is not a member of the `action` enum (entity `:13-18`, migration `1790500000000:58`). It is harmless in `IN (...)`, but S-3.1's legacy clause cannot be exercised on TEST data. Add a premise row |
| JD-4 | suggestion | A-5 | J-6 | confirmed, info | P-4's "only two writers" rests on a literal-assignment grep. It would miss entity copies (for example versioning) or raw SQL. The fallback is an empty cell (Low). Soften the claim |
| JD-5 | warning | — | J-4 | suspect (one judge), info | Spreading scope data in `exportRows` yields `undefined`, not `null`, for rows without the fields. RRX-R-3 says `null`; normalize with `?? null` and test it |
| JD-6 | suggestion | A-2 | — | suspect, info | The blast-radius line says "4 callers". The method has 2 direct callers (`results.service.ts:6161`, `mds-export.service.ts:117`); the other 2 are client consumers of the GET |
| JD-7 | suggestion | — | J-5b | suspect, info | The `rrh`/`rci` aliases and new output keys don't collide (both judges checked). Record this as a row |
| JD-8 | suggestion | — | J-8 | suspect, info | The `EXCEL_CELL_LIMIT` constant is duplicated. Follow-up: share it after ITSM-1987 lands |

Counts: confirmed severe **0** · confirmed info 4 · suspect 4 · contradictions 0.

## Verdict

No severe finding was confirmed by both judges, so no fix round runs. All findings are `info`; the owner decides whether to fold them into the design (an Adjust round).

JUDGMENT: APPROVED ✅

**Post-verdict Adjust (owner chose option 1, 2026-12-16):** JD-1..JD-7 folded into `design.md` (DD-1 CASE guard, DD-7 status name for MDS, `?? null` normalization, P-4 softened, P-12..P-15 added, P-15 verified from source). JD-8 stays a follow-up. This is an owner Adjust of info-level findings and was not re-judged.
