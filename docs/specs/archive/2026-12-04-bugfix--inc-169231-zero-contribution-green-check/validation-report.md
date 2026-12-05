# Validation Report — Zero contribution passes the green check

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/inc-169231-zero-contribution-green-check` |
| Ticket | Freshservice INC-169231 (Nicoleta Trifa) |
| Validated on | 2026-12-04, branch `qa-development-2026-ss` |
| Depth | Lite · Bug Mode. A conformance check against live-DB evidence; no code ships from this spec |

## 2. Summary

**Verdict: PASS with 3 WARN. Ready to archive.** The fix is live in PROD and the INC case passes. The delivery changed from a migration to a manual SQL body (Pivot, user decision 2026-11-24), so the migration-only clauses are superseded, not failed.

| Result | Count |
|---|---|
| PASS | 3 |
| WARN | 3 |
| FAIL / BLOCKED | 0 |
| Superseded by Pivot | 3 (ZCG-R-2 migration form, NFR-1, NFR-2) |

## 3. Task Completion

| Task | Status | Result |
|---|---|---|
| ZCG-T-1 | `[x]`. Reviewer PASS, then the migration files were discarded at the user's request (Pivot) | PASS (superseded delivery) |
| ZCG-T-2 | `[x]` 2026-12-04. Step 4 PASS; steps 1–3 superseded | WARN (W-1) |

## 4. File Existence

No repository file is expected: the migration and its spec were removed (execution.md, Pivot). `git grep "ZCG-Zero"` finds nothing. The QA-catalog comment that should have stayed was lost in a later merge (W-2).

## 5. Build Integrity

n/a. No code change on the branch.

## 6. Requirement Coverage

| Clause | Evidence | Result |
|---|---|---|
| R-1 THEN: the INC case passes | PROD `validation_contributor_partner_P25(34799)` → `1` (user-run, 2026-12-04) | PASS |
| R-1 AND IT MUST: every type, type 5 included | Live body clause `COALESCE(MAX(rit.contributing_indicator IS NOT NULL), 0) = 1 -- INC-169231 (0 counts as an answer, any type)`, with no type-5 special case (`archive/2026-12-03-changes--qa-toc-aow-kpi-type-change/sql/qta-green-check.apply-prod.sql:67`) | PASS |
| R-1 BUT: NULL must NOT pass | Same clause: `IS NOT NULL` yields 0 for a NULL value; `COALESCE(..., 0)` handles no row | PASS |
| R-2: nothing else changes | Manual body = TEST/P2-4121 body with only the contribution line swapped (execution.md, user decision). QTA later re-applied it with only its own `QTA-GATE` lines | WARN (W-3) |
| R-3: no unexpected 1→0 | The TEST diff was not run; QTA's own HITL run on 2026-12-02 compared the full function before/after on TEST | WARN (W-1) |
| NFR-1 (`down` = PROD) / NFR-2 (TKG spec) | Migration-only; superseded by the Pivot | Superseded |

## 7. Linting & Code Quality

n/a (no code). **Advisory (4R, risk):** the INC-169231 clause lives in no migration. Any future redefinition built from a repo migration would erase it. QTA hit exactly this on 2026-12-02 and caught it at HITL.

## 8. Design Conformance

Design DD-1/DD-2 (migration derived from TKG) were replaced by the Pivot (manual body from the live function). This is recorded in execution.md `## Pivot Record: ZCG-T-2` with the user decision. Accepted drift.

## 9. Test Evidence Summary

| Kind | Evidence |
|---|---|
| Red | PROD 2026-11-24: function `0` for 34799, contribution `0` |
| Green | PROD 2026-12-04: function `1` for 34799 |
| Automated | The ZCG-T-1 Jest spec (red → green) was discarded with the migration |

## 10. Agent Guide / Constitution Impact

None.

## 11. Remediation

| ID | Severity | Finding | Action |
|---|---|---|---|
| W-1 | WARN | The R-3 TEST diff was not run and can no longer be attributed (QTA changed the same function) | Accepted by the user 2026-12-04. Drop `bkp_zcg_cp_p25_20261124` on TEST |
| W-2 | WARN | `contributors-partners.ts:368` comment still says "value > 0" | Optional one-line comment fix; no runtime or catalog-hash effect |
| W-3 | WARN | R-2 parity is backed by the documented manual procedure, not by a text diff | Accepted (option B is the team's standard for this function) |

## 12. Archive Readiness Recommendation

**Archive-ready.** All tasks are `[x]`, there are no FAILs, and the WARNs are accepted.
