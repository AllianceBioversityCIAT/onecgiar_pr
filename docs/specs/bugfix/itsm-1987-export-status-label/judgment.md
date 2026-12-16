# Judgment Day — design.md (bugfix/itsm-1987-export-status-label)

| Field | Value |
|---|---|
| Target | `design.md` (+ `requirements.md`, `proposal.md`), code at `13ae4b476` |
| Date | 2026-12-16 |
| Judges | 2 blind, read-only, `akili-reviewer` on `sonnet` (author model: opus — author ≠ auditor) |
| Round | 1 of 2 (no fix round needed) |
| Skills passed | `angular-developer`; guides `AGENTS.md`, portfolio-overview `CLAUDE.md` |

## Result

| Bucket | Count | IDs |
|---|---|---|
| Confirmed severe (both judges) | **0** | — |
| Suspect (one judge, severe) | 1 | B-1 |
| Contradictions between judges | 0 | — |
| Info (warning / suggestion) | 9 merged | see ledger |

## Frozen ledger

| ID | Judges | Severity | Finding | Architect disposition |
|---|---|---|---|---|
| JD-1 (B-1) | B only (A confirmed P-7) | suspect severe | P-7 wording "asserts no `Submitted`" reads as a claim that a spec asserts the absence of the string; there is no such assertion (0 hits) | **Wording defect, not a false premise**: intent was "asserts no `Submitted` text". Settled by single re-run: `Grep "Submitted"` over `results-detail/*.spec.ts` → 0 hits (both judges). Reword P-7 |
| JD-2 (A-1, B-4) | both | warning | Id/name conflict unspecified: `status_id '3'` + name `Pending Review` → override fires; `status_id 5` + name `Approved` → bucket `approved`, no override. A real fixture has the first mix: `portfolio-overview.component.spec.ts:83` | Specify precedence = **mirror the bucket** (name or id → Pending review, only inside `submitted`); add scenario + test rows |
| JD-3 (A-2, B-4) | both | warning | No premise row for `status_id?: number \| string` (`portfolio-overview.service.ts:46`); string `'5'` fixtures exist (`portfolio-selection-breakdown.integration.spec.ts:68-71`) | Add P-11; add `'5'` to the test table |
| JD-4 (A-4, B-2) | both | warning | P-10 citation cites only a column list; repo-wide grep finds no P25 view definition; legacy PDF function `1684500357181-BasicDataInfoFunctPDF.ts:57-61` has no status-5 case | Keep `UNVERIFIED`; rewrite citation with the grep as run |
| JD-5 (A-3, B-7 note) | both | warning | P-9 chain endpoint → `result.repository.ts:606` not traced | Trace the method or mark partial |
| JD-6 (A-5, B-9) | both | suggestion | Count line "9 verified" overstates (P-8 history, P-9 partial) | Recount |
| JD-7 (B-3) | B | warning | Filter/chip label `Submitted / Pending review` (`portfolio-overview.copy.ts:76`, `portfolio-filters.ts:86, 252`) deliberately differs from the row label; no row says so | Add P-12 so a reviewer does not "align" them |
| JD-8 (B-8) | B | suggestion | DD-3 inline consumer list shorter than P-6 | Point DD-3 to P-6 |
| JD-9 (A-6, B-5) | both | suggestion | Sort-order claim holds (E < P < Q) but untested | Optional sort assertion in T-1 |

## Premise Ledger verdicts (merged)

P-1..P-6 confirmed by both · P-7 confirmed (A) / wording (B) → JD-1 · P-8 not re-run (git history, both) · P-9 partial (both) · P-10 not refuted (both).

## Terminal

No severe finding was confirmed by both judges, so no fix round ran. Info rows JD-1..JD-9 are applied as a user-approved **Adjust** of the design. They are not a judgment fix round.

**JUDGMENT: APPROVED ✅**
