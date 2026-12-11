# Execution — Selection breakdown by project owner Center (ITSM-2153, child 4)

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `changes/itsm-2153-portfolio-overview-adjustments/breakdown-w3-owner-center` |
| Leader | Claude Opus 5.5 (T1) · Implementer `akili-implementer` · Reviewer `akili-reviewer` |
| Started | 2026-12-11 |
| Approval mode | gated; owner said "1" (execute T-1 and T-2, then commit) on 2026-12-11 |

## 2. Task Execution History

### BOC-T-1 — Server: owner Center on each project of the dimensions map

**Attempt 1: PASS**
- Files: `result.repository.ts` (+3/−1) and spec (+13) · `results-framework-reporting.service.ts` (+29) and spec (+126/−3) · `dto/portfolio-result-dimensions.dto.ts` (+9/−1). ~180 LOC.
- Reds (Implementer, before the implementation; `4 failed, 1 passed`):
  - F6: `Expected substring: "cp.organization_code AS organization_code"`
  - A-1 fixture: `- "ownerCenterCode": "CENTER-03",`
  - F1–F3: `-     "CENTER-03",` `+     undefined,`
  - F4: `Expected value: {"acronym": "ILRI", "code": "CENTER-08", "name": "Livestock"}`
  - F5 passed at red time, because there was no `find` yet. The Reviewer judged it a valid A-7 guard: the describe resets `find`, and moving it above the guard reds `:2803`.
- Implementer verification: `Test Suites: 6 passed / Tests: 372 passed`; eslint exit 0; `nest build` OK.
- Evidence re-run (Leader, inline, non-author): **VERIFIED**. `Test Suites: 6 passed, 6 total` / `Tests: 372 passed, 372 total`. No file under `api/bilateral` in the diff.
- Reviewer (full): **STATUS: PASS**. A-1, A-6, A-7 and A-8 hold. Owner resolution uses the same inputs as `clarisa-projects.repository.ts:192-197` and `:1213`/`:1356`. GROUP BY stays one row per `cp.id`.
- Advisory: owner-only codes sit at the end of `centers`, and T-2 must sort them itself (A-4). A non-numeric org code becomes NaN and falls back to the alias, consistent with the projects block. There is one extra ~15-row `find` per call, accepted by design.
