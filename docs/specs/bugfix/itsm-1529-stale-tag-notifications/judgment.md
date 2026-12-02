# Judgment Day — `design.md` (ITSM-1529 C)

| Field | Value |
|---|---|
| Target | `design.md` md5 `5b64abee…`, `requirements.md` `176fa14d…`, `proposal.md` `d12973a7…` @ `2f4684832` |
| Mode | judgment_day; two blind read-only judges (`akili-reviewer` on `sonnet`; design authored on `opus`, so author ≠ auditor) |
| Round | 2 (final) |
| Status | **closed — APPROVED** (2026-12-02) |

## Verdicts

| Judge | Severe | Warning | Suggestion |
|---|---|---|---|
| A | 2 | 5 | 3 |
| B | 0 | 5 | 2 |

## Frozen ledger

| ID | Severity | Judges | Finding | Status |
|---|---|---|---|---|
| JD-1 | **severe** | A (J-1, J-2); **architect re-run confirms** | **P-6 is false.** `results_center` has a hard delete: `ResultsCenterRepository.fisicalDelete` runs `delete rc from results_center rc where rc.result_id = ?` (`results-centers.repository.ts:89-90`). The caller is `DELETE_knowledge_product` (`delete-recover-data.service.ts:795+`). Re-run as `grep -rniE "delete\s+\w+\s+from\s+(results_center\|results_by_projects)\|delete\s+from\s+(results_center\|results_by_projects)" src --include=*.ts`, excluding specs and migrations → 1 hit, `results-centers.repository.ts:90`. With DD-1's `ON DELETE SET NULL`, a deleted link turns its rows "unbound, therefore visible", so STN-R-1 is unmet on that path. P-6's impact was wrongly rated Low | confirmed (re-run); fix proposed |
| JD-2 | warning | A (J-3), B (J-1) | The `find` form of the predicate is unspecified. A relation filter inner-joins and drops NULL-link rows. It needs one `Raw` key per link column, and that has no premise row | both: fix (spec text) |
| JD-3 | warning | A (J-4), B (J-3) | P-13 omits three unfiltered reads: the emit-time `findOne` (`notification.service.ts:170`, socket payload), `updateReadStatus` (`:748`) and `updateAllReadStatus` (`:788`, which marks hidden rows read and returns them). Mark them deliberately unfiltered, or filter the returned list of `updateAllReadStatus` | both: fix (spec text plus a decision) |
| JD-4 | warning | A (J-5), B (J-5) | P-17 misses the fallback shape `project <id>` (`result-tagged-notification.service.ts:139-140, 233-234`). P-19 is supported at the code level (`shortName` → column `short_name`) and stays `UNVERIFIED` on data | both: fix |
| JD-5 | warning | A (J-7), B (J-6) | Duplicate active link rows (P-5) leave a new row unbound, which breaks STN-R-5's "MUST be bound" with no log. The caller count "4" in DD-3 is unreconciled | both: fix |
| JD-6 | warning | A (J-6) | The matcher's equality rules are unspecified: it must be case-insensitive and trimmed, equality only, never substring. Parentheses inside a project name can break the `(<owner>)` parse | suspect (one judge): fold in, it is low cost |
| JD-7 | warning | B (J-4) | The DB type of `results_center.id` is unknown: it is a legacy table with no CREATE TABLE in `src/migrations`. A signed/unsigned mismatch would fail the FK at deploy | suspect; moot if JD-1's fix drops the FKs |
| JD-8 | warning | B (J-2) | DD-6 should say the predicate goes into the `MAX()` subquery (which has no link join), and that the copy in the base query is defensive only | suspect: fold in |
| JD-9 | suggestion | A (J-8) | Migration B should commit in batches per result, not in one transaction | info: fold in |
| JD-10 | suggestion | A (J-9), B (§f) | Add an `EXPLAIN` of `attention-counts` on PRTest to STN-T-5 | info: fold in |
| JD-11 | suggestion | A (J-10) | A user in two tagged Centers gets one row naming the first. After an untag of that first Center they see nothing for the second, which is still active. This is consistent with dedup per user; record it as an accepted edge | info: record |
| JD-12 | suggestion | A, B (J-7) | `tasks.md` is missing | info: Phase 3 creates it |

**No contradictions between the judges.** No count mismatches: 22 premises, 3 `UNVERIFIED`, 8 callers, 9 shapes, 14 ACs and 1100 LOC all agree. The "four readers" in requirements and the "six sites" in the design reconcile as endpoints versus query sites.

## Proposed round-1 correction (bounded to the items above)

- **JD-1 (severe).** Drop the database FK constraints and keep the two indexed nullable columns. Visibility becomes "column NULL → visible; column set → visible only if a link row with that id **exists and** is active". A hard-deleted link then hides its rows, and the row is still stored (STN-R-1 "BUT it must NOT be deleted").
  - Rejected: `ON DELETE CASCADE`, because it deletes rows and so violates STN-R-1.
  - Rejected: keeping `SET NULL`, because the rows reappear.
  - Re-rate P-6 to High with the corrected citation, and add a row for the physical-delete path.
  - This also removes JD-7.
- **JD-2.** The predicate's `find` form is one `Raw` key per link column. Add a premise row, settled in STN-T-1.
- **JD-3.** P-13 lists the three sites as deliberately unfiltered for reads. `updateAllReadStatus` keeps flipping hidden rows to read (harmless; documented). Its **returned list** is not shown as a feed, so no filter is added.
- **JD-4, JD-5, JD-6, JD-8, JD-9, JD-10, JD-11.** Spec-text additions as described in each row. JD-5: bind the lowest active `id` and log a warning count when there are duplicates.

## Round log

| Step | Result |
|---|---|
| Round-1 decision | The user chose "Fix and re-judge" (2026-12-02) |
| Round-1 fix | Applied JD-1..JD-11 to `design.md` and `requirements.md` (design md5 `ab6f0ad8…`, requirements `c619d25e…`) |
| Re-judgment 1 | A: NOT RESOLVED. B: NOT RESOLVED. Both found JD-1..JD-11 resolved but reported fix-caused defects. **D-1:** the ledger count line was wrong (both). **D-2:** DD-3 still said "exactly one" (both). D-3: the dedup gains two `Raw` keys, not one. D-4: the entity relation and index names had no premise. D-5: STN-R-8 omitted deleted links. §8: the index wording was loose |
| Round-2 fix (final) | D-1..D-5 and §8 applied. P-23 marked `UNVERIFIED`; P-26 added; count 26 · 21 · 5 (design md5 `1cf9724e…`, requirements `055221ae…`) |
| Re-judgment 2 | **A: RESOLVED. B: RESOLVED.** Info only (Low, non-blocking): P-5's "If false" wording; requirements §7 Performance said "one indexed join"; STN-R-2 said only "inactive"; rows P-23..P-26 sit out of numeric order |
| Post-approval info edits | Applied the three wording items (§7 Performance, STN-R-2, P-5). The row order is left as is. No behaviour changed (design md5 `6fb7c859…`, requirements `8aeb2b75…`) |

**Counts:** confirmed severe 1 (JD-1, settled by an architect re-run); suspect 3 (JD-6, JD-7, JD-8, folded in); contradictions 0; info 4. Correction work units: 2. Scoped re-judgments: 2.

Skill resolution: `akili-reviewer` judges on `sonnet` (the design was authored on `opus`); no project-specific review skills.

JUDGMENT: APPROVED ✅
