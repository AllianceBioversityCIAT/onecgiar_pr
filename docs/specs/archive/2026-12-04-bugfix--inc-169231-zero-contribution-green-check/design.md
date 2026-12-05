# Design — Zero contribution passes the green check

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/inc-169231-zero-contribution-green-check` |
| Depth | Lite · Bug Mode |
| Verified at | `9ec67b4f2` |
| Date | 2026-11-24 |

## 1. Summary

A new TypeORM migration redefines `validation_contributor_partner_P25`. Both of its bodies are derived from the TKG body (`1792100000000-TKG-TocKpiOptionalGreenCheck.ts`) by replacing the one contribution clause, so nothing else can drift:

| Body | Contribution clause |
|---|---|
| `up` (new) | "the tab has at least one non-NULL contribution" (`MAX(… IS NOT NULL)`), tagged with a `ZCG-ZERO` marker |
| `down` (PROD as of 2026-11-24) | the TKG clause plus the hand-applied `OR (result_type_id = 5 AND rit.contributing_indicator = 0)` |

## 1A. Premise Ledger

Count: 6 verified · 1 UNVERIFIED (High 0, Low 1).
Blast-radius triggers: `live-path` (a user action, the section green check), `shared-state` (a DB function read by more than one surface), `consumer` (a stored function contract and an exported migration constant).

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | The live PROD body equals the TKG body except for the type-5 `OR` on the contribution line | data-env | PROD `SHOW CREATE FUNCTION` (user, 2026-11-24) vs the TKG constant: `diff -w` shows a single semantic difference, at line 60; the other hunks are escape artefacts of the extraction (`` \` ``) | `9ec67b4f2` | DD-1 is wrong (deriving from TKG would drop PROD code) → High | — |
| P-2 | 31443 is red because of this clause | live-path | Section green check → `validation_contributor_partner_P25(34799)` → `ELSE` branch (`planned_result = 1`) → per-tab `MAX(contributing_indicator > 0)` = 0 for the stored 0; the type-5 `OR` does not fire (type 7). PROD query, 2026-11-24 | `9ec67b4f2` | The spec would not fix the ticket → High | — |
| P-3 | Every client and server sibling already treats 0 as filled | shared-state | `multiple-wps.component.ts:283-285` and `:136-137`; `multiple-wps-content.component.html:142-145`; `section-toc.component.ts:638` (`!= null`); `lab-report-form.component.ts:1310`; `contributors-and-partners.mapper.ts:218`; `results-toc-results.repository.ts:2746-2749` (clamp keeps 0) | `9ec67b4f2` | A client change joins the scope → Low | — |
| P-4 | Server readers of the function: the TKG regression spec (which picks the **newest** migration defining the function) plus comments only | consumer | `grep -rln "validation_contributor_partner_P25" onecgiar-pr-server/src onecgiar-pr-client/src onecgiar-pr-client/cypress` → 9 files: 4 migrations, `contributor-partner-green-check.migration.spec.ts`, and comments in `bilateral-projects.service.ts:95`, `qa-catalog/.../contributors-partners.ts:20,425,573,679`, `innovation-use.ts` and the client `rd-contributors-and-partners/CLAUDE.md` | `9ec67b4f2` | Another reader would need changes → Low | — |
| P-5 | The TKG spec's `newestFunctionMigration()` will pick the new file, so its assertions (b) and (c) (equality with the IRS body) go red | consumer | `contributor-partner-green-check.migration.spec.ts:20-31` (sorts by timestamp and takes the last), `:73-91` | `9ec67b4f2` | ZCG-T-1 would not need to re-pin that spec → Low | — |
| P-6 | The QA catalog comment says the function "requires a value > 0"; it is a comment, not catalog data | consumer | `qa-catalog/definitions/sections/contributors-partners.ts:353` | `9ec67b4f2` | A `catalog_version` bump joins the scope → Low | — |
| P-7 | Changing a comment in the catalog does not change its content hash (no `catalog_version` bump) | other | UNVERIFIED — confirm at source before relying on it | — | T-1 adds a catalog bump → Low | ZCG-T-1, first step: run the catalog content-hash spec after the comment edit |

## 2. Architecture

Only the database is touched, through one migration. No API, DTO, client or `/api/bilateral/*` change, so the W3 form ↔ API ↔ Fetcher rule does not apply (the PR states this).

## 3. Data Model / Migration

- New file `onecgiar-pr-server/src/migrations/1793600000000-ZCG-ZeroContributionGreenCheck.ts`. Its timestamp is greater than the newest one, `1793500000000-EVP`.
- `up`: drop the function, then create the ZCG body. `down`: drop it, then create the PROD body.
- The TKG constant `CONTRIBUTOR_PARTNER_WITH_GATE` becomes exported. That is a one-word change and does not touch the SQL TKG runs.
- The derivation refuses to build (throws at module load) unless the TKG anchor clause occurs exactly once, so a future edit to TKG cannot silently yield an unchanged body.

## 4. Testing Plan

- New Jest spec next to the TKG one (Jest ignores `src/migrations`). It asserts on the newest migration's text:
  - the `up` body has no `contributing_indicator > 0` and no `result_type_id = 5` clause, and has the `IS NOT NULL` clause;
  - `up` with its `ZCG-ZERO` line swapped back equals the TKG body;
  - `down` equals the TKG body plus the type-5 clause.
- The TKG spec is re-pinned to its own file (`1792100000000-TKG…`) instead of "newest". Its assertions keep their meaning (ZCG-NFR-2).
- Real-data check on TEST, run by the user (ZCG-T-2).

## 5. Design Decisions

### ZCG-DD-1: derive both bodies from the TKG constant, not from a pasted literal
Rejected alternative: pasting the full PROD body (about 170 lines) as a second literal. Two copies drift, and P-1 shows that PROD = TKG + one clause. Deriving keeps the diff to one line and makes parity testable.

### ZCG-DD-2: `MAX(contributing_indicator IS NOT NULL) = 1` for all types and all years (proposal option A)
A 0 adds nothing to any SUM, so loosening cannot inflate a figure. The 2025 phase is closed, and the change only turns red to green there.

### ZCG-DD-3: drop the hand-applied type-5 `OR` (a reversion — Step 2.3 challenge)
- **What does removing it break?** Because the `OR` is unparenthesised, a type-5 tab with 0 currently passes even with an invalid narrative or no `toc_result_id`. It also reads a non-aggregated `rit.contributing_indicator`, so MySQL picks an arbitrary row of the group. Under the new clause those tabs must also meet the narrative and ToC conditions, so a few CapDev results could go from green to red.
- **Answer in the design:** this is intended (the bypass was a bug), but it must not surprise anyone. ZCG-T-2 lists every 1→0 transition on TEST before PROD, and a non-empty list goes to the user before the PROD run (ZCG-R-3).

## 6. Budget (tripwire)

| Expected tasks | Expected LOC | Expected review rounds |
|---|---|---|
| 2 (1 code, 1 user-run DB check) | ~130 (migration ~35, new spec ~80, TKG spec re-pin ~5, catalog comment 1) | 2 |

## 7. Rollback

Run `migration:revert` (or apply the `down` body by hand). This restores exactly what PROD runs today.
