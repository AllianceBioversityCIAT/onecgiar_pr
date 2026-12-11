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

### BOC-T-2 — Client: aggregate by owner Center, non-clickable entries, copy and docs

**Attempt 1: FAIL**
- Files (`onecgiar-pr-client/src/app/`): interface (+2) · `selection-breakdown.aggregate.ts`, `.component.ts`, `.component.html` · `portfolio-overview.copy.ts` (+3/−3) · folder `CLAUDE.md` · rewritten specs: aggregate, component, `portfolio-selection-breakdown.integration.spec.ts`. Client diff: +269/−154.
- Reds (throwaway spec against the old aggregate): F1 `- "AAA",` / `+ "BBB",`; F3 `- "AAA",` / `+ "No lead Center",`.
- Implementer verification: Jest `28 passed / 814 passed`; `ng lint` "All files pass linting."; `npm run build` OK.
- Evidence re-run (Leader, non-author): **VERIFIED**. `Test Suites: 28 passed, 28 total` / `Tests: 814 passed, 814 total`.
- Reviewer (full): **STATUS: FAIL**. Verbatim issue:
  > 1. `portfolio-overview/CLAUDE.md:73` ("Owner Center rule" bullet) says "Supersedes PSB S-4.2 (clickable Centers) and S-4.3 (lead-vs-filter note)." It omits S-4.1 (Center counts sum to the W3 rows) and S-4.5 (Center counts render while the map loads), and names S-4.3 where the spec says PSB-DD-7. A later agent could restore either, breaking S-1.5 and S-1.2. Violated: requirements.md §9 via design §7 A-5. Remediation: "Supersedes, for the Center list only, PSB-S-4.1 (Center sum = W3 rows), S-4.2 (clickable Centers), S-4.5 (Center counts while the map loads) and the PSB-DD-7 lead-vs-filter note; the project and P/A lists keep them."
- Advisory:
  - In the integration fixture, lead and owner are the same on every W3 row, so the page suite cannot tell owner bucketing from lead bucketing.
  - F7 tests only case-different acronyms; no exact duplicate is run.
  - Stale header wording remains in `component.ts:4`, the component spec header and the integration spec header.
- Deviations accepted by the Reviewer:
  - The shared-label check is case-insensitive, consistent with `byLabel`.
  - A blank acronym falls back to the code, which design §4 specifies.
  - The "sums to total" check is now P/A only, per §9.

**Attempt 2: PASS** (effort high)
- Delta:
  - `CLAUDE.md:73` now uses the §9 wording.
  - The integration fixture row 2 has lead CIAT with project 102 owned by IRRI, so lead bucketing would give CIAT 2 and fail.
  - New F7 exact-duplicate case (`DUP (C-1)` / `DUP (C-2)`).
  - Header comments refreshed.
  - Client diff is now +297/−156.
- Implementer verification: Jest `28 passed / 815 passed`; `ng lint` clean. The build was not re-run because only comments, docs and specs changed; attempt 1's build covers the same production code.
- Evidence re-run (Leader, non-author): **VERIFIED**. `Test Suites: 28 passed, 28 total` / `Tests: 815 passed, 815 total`.
- Reviewer (scoped re-audit): **STATUS: PASS**.
  - The CLAUDE.md line matches §9.
  - Row 2 tells owner from lead bucketing.
  - Project and P/A assertions were re-traced on the new fixture and are unchanged in meaning.
  - F7 is correct against `aggregate.ts:139-147`.
- Status: code done. The task stays `[~]` until the joint HITL on prtest (spot-check 3 projects).

**Running totals vs budget**

| Measure | After T-2 | Budget | Tripwire |
|---|---|---|---|
| Tasks | 2 of 2 | 2 | 3 |
| LOC | **~633** (T-1 ~180, T-2 +297/−156) | ~350 | ~550: **exceeded by ~83**, mostly rewritten pinned specs; escalated to the owner |
| Review rounds | 3 (T-1 1, T-2 2) | 2 | 4 |

**Gate decision (owner, in chat, 2026-12-11):** "1". Accept the LOC overrun (~633 vs ~550), commit BOC-T-2, then wait for the P4 PROD query output before specifying child 3. Not auto-approved.

### BOC-T-2 — Joint HITL on prtest (2026-12-11, Leader in Chrome, owner's request)

- Same build as the child 2 HITL (b016e9442).
- The block shows the note "W3/Bilateral results are counted under the Center that owns each linked project. A result linked to projects of two Centers counts under both." and the heading "By project owner Center".
- Center entries: 10 visible `breakdown-row`, 0 buttons (S-2.1). Show all (14).
- Owner spot-check: filter on one project; the count under that project's owner equals the project's result count, and the owner matches the projects block:

  | Project | Breakdown | Projects block owner |
  |---|---|---|
  | A-AG10156 | AfricaRice 62 (project count 62) | AfricaRice |
  | B-A1080 | Bioversity (Alliance) 44 | Bioversity (Alliance) |
  | C-A171 | CIAT (Alliance) 3 | CIAT (Alliance) |

  The other Centers listed are owners of other projects the same results also link to (S-1.2).
- Result: **PASS**. BOC-T-2 closed `[x]`.
