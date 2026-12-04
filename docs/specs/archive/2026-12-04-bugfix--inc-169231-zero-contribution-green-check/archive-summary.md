# Archive Summary — Zero contribution passes the green check

**Outcome:** delivered in PROD by a manual function change (no migration). Result 31443 passes. Validation PASS with 3 accepted WARN.

## 1. Document Control

| Field | Value |
|---|---|
| Ticket | Freshservice INC-169231 (Nicoleta Trifa), example result 31443 (id 34799) |
| Original Spec Path | `docs/specs/bugfix/inc-169231-zero-contribution-green-check/` |
| Archive Date | 2026-12-04 |
| Archived on branch | `qa-development-2026-ss` |
| Final Status | done |

## 2. Requirements Delivered

| ID | Status |
|---|---|
| ZCG-R-1 Zero is an answer, every type; NULL still fails | Delivered (PROD 2026-11-24, kept by QTA 2026-12-02) |
| ZCG-R-2 Nothing else changes | Delivered by procedure (W-3) |
| ZCG-R-3 No unexpected 1→0 | Not measured; superseded (W-1) |
| ZCG-NFR-1, ZCG-NFR-2 | Superseded (migration-only) |

## 3. Files Changed

None in the repository. The ZCG-T-1 migration and spec were discarded (Pivot). The live change is one clause of `validation_contributor_partner_P25`, applied by hand on TEST and PROD on 2026-11-24.

## 4. Test Evidence

PROD `validation_contributor_partner_P25(34799)`: `0` on 2026-11-24, `1` on 2026-12-04.

## 5. Validation Summary

PASS 3 · WARN 3 · FAIL 0 · superseded 3. See `validation-report.md`.

## 6. Accepted Warnings / Follow-Ups

| Item | Owner |
|---|---|
| Drop `bkp_zcg_cp_p25_20261124` on TEST | Santiago |
| Comment `contributors-partners.ts:368` "value > 0" (optional) | backlog |
| Close INC-169231 in Freshservice | Santiago |
| Q-2 (should a 0-contribution result still be listed in KPI "results reported"?) | Nicoleta, if she wants it |

## 7. Historical Notes

- The Pivot came from TEST carrying P2-4121 by hand. A TKG-derived migration would have erased P2-4121 on TEST and the hand fix in PROD. That made the team standardize manual function changes built from the live body (option B), later reused by QTA.
- The 2026-11-24 manual apply also put P2-4121 (Lead Center) into PROD.

## 8. Diagrams

None.
