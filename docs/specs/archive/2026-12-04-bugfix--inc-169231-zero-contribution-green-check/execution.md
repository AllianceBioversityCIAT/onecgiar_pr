# Execution — Zero contribution passes the green check

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/inc-169231-zero-contribution-green-check` |
| Approval Mode | gated |
| Branch | `qa-development-2026-ss` (base `9ec67b4f2`) |
| Started | 2026-11-24 |
| Persona drift | `akili doctor --agents`: leader `primary-instructions` OUTDATED (matched 2.36.0); implementer/reviewer CURRENT; tester `context-alignment` CUSTOM-EDITED. Not blocking — fix with `akili doctor --agents --fix` |

## Task Execution History

### ZCG-T-1 — Migration plus regression spec (red → green)

- **Final status:** PASS
- **Date:** 2026-11-24
- **Attempts:** 1
- **spawns:** implementer 26 calls, 142069 tokens, ended partial (Not Done / Assumptions: assumptions only, no owed item); reviewer not reported by host, ended complete

#### Attempt 1
- **Files changed** (under `onecgiar-pr-server/src/`):
  - `api/qa-catalog/definitions/sections/contributors-partners.ts` — line 353 comment: "requires a non-NULL value, 0 included (INC-169231)"
  - `migrations/1792100000000-TKG-TocKpiOptionalGreenCheck.ts` — `const` → `export const CONTRIBUTOR_PARTNER_WITH_GATE` (SQL untouched)
  - `migrations/1793600000000-ZCG-ZeroContributionGreenCheck.ts` (new) — throws at load unless the TKG anchor occurs exactly once; `up` = TKG body with `AND COALESCE(MAX(rit.contributing_indicator IS NOT NULL), 0) = 1 -- ZCG-ZERO`; `down` = TKG body with ` OR (result_type_id = 5 AND rit.contributing_indicator = 0)` appended unparenthesised (PROD body, P-1)
  - `api/results-framework-reporting/contributors-partners/contributor-partner-zero-contribution.migration.spec.ts` (new) — assertions (a), (b), (c)
  - `api/results-framework-reporting/contributors-partners/contributor-partner-green-check.migration.spec.ts` — `newestFunctionMigration()` → `tkgMigration()` pinned by `/^1792100000000-TKG-.*\.ts$/`; assertions unchanged (P-5, NFR-2)
- **Observed red** (new spec, before the migration existed; TKG export already in place, so no setup/require error):
  ```
  × (a) up() accepts any non-NULL contribution (0 included) ...
    expect(received).toMatch(expected)
    Expected pattern: /MAX\(rit\.contributing_indicator IS NOT NULL\)/
    Received string:  "CREATE FUNCTION `validation_contributor_partner_P25`(resultId BIGINT) ... COALESCE(MAX(rit.contributing_indicator > 0), 0) = 1 ..."
  √ (b) up() with its ZCG-ZERO line restored equals the TKG body
  × (c) down() recreates the PROD body ...
    expect(received).toBe(expected)   (expected carries "... = 1 OR (result_type_id = 5 AND rit.contributing_indicator = 0) ...")
  ```
  (b) green before the migration is expected (no ZCG-ZERO line → TKG equals itself).
- **Falsifiers** (applied, run, reverted; revert confirmed by diff): F1 `> 0` restored in `up` → (a) red on the IS NOT NULL pattern; F2 type-5 dropped from `down` → (c) red on `toBe(norm(prodBody))`; F3 `>= 2026`→`>= 2025` → (b) red on `toBe(norm(CONTRIBUTOR_PARTNER_WITH_GATE))`; F4 not run separately (`tsc` property; constant used as string via `.split`/`.replace`).
- **Implementer verification:** Jest (4 patterns, `--maxWorkers=2`) 81 passed / 1 failed; `tsc --noEmit` exit 0; `eslint` on 5 touched files exit 0.
- **Evidence re-run (Leader-inline):** VERIFIED — same Jest counts (3 suites pass, 1 fail: `qa-catalog.snapshot.spec.ts` "committed snapshot is current"); `tsc` exit 0; `eslint` exit 0. `git ls-files --eol` confirms `qa-catalog.snapshot.json` is `i/lf w/crlf`.
- **Reviewer verdict:** PASS — R-1, R-2, NFR-1, NFR-2, DD-1 met; anchor guard exact; `up` changes only the contribution line; `down` = PROD per P-1; TKG SQL untouched; TKG spec re-pinned with assertions unchanged; red is assertion-level (Disqualifier met).
- **ADVISORY (4R, non-gating):**
  - Reliability: the new spec's `newestFunctionMigration()` matches any migration whose text merely contains `validation_contributor_partner_P25` (a comment, or a `_P25_v2` name). A stricter `(CREATE|DROP) FUNCTION (IF EXISTS )?`name`` regex with a word boundary would close it.
  - Readability: the new spec's header still says "NEWEST migration"; note that a later redefinition must pin ZCG by name (the P-5 pattern).

#### Not Done / Assumptions (Implementer, verbatim in substance)
- The failing `qa-catalog.snapshot.spec.ts` test is an environment issue (CRLF working copy, autocrlf on; the test compares bytes). It fails without this change too (stash check), and all 28 tests pass on a temporary LF copy. It would pass on an LF checkout (CI).
- The exact whitespace of the PROD type-5 `OR` beyond design §1 is unknown; it is appended after a single space and the spec compares whitespace-normalised.
- Nothing committed; no DB touched.

Leader adjudication: assumptions only, no owed item and no blocker → not a continuation; task closable.

- **Requirements covered:** ZCG-R-1 (clause, NULL negative, all types), ZCG-R-2 (parity + `down`), ZCG-NFR-1, ZCG-NFR-2
- **Decisions made:** P-7 settled — catalog `content_hash` unchanged (`832519d5…780a90`, revision 36), no `catalog_version` bump. New spec locates the newest migration by function name (ZCG derives its body, so it has no literal `CREATE FUNCTION`).
- **Issues encountered:** pre-existing CRLF failure of `qa-catalog.snapshot.spec.ts` on this Windows checkout.
- **Final verification:** PASS (with the pre-existing environment failure noted above).
- **Running totals vs budget (T-1):** tasks 1/2 · LOC ≈ 165 added (new migration + spec 153, edits 12) vs ~130 expected → **over by ~35 (~27%)**, cause: the new spec is larger than estimated (3 assertions + helpers) · review rounds 1/2.

### ZCG-T-2 — Real-data check on TEST, then PROD (user-run) — [~] blocked (Pivot)

- **Step 0 (TEST, read-only, 2026-11-24):** newest migrations = 1793500000000 EVP (id 570), 1793400000000 RCF, 1793300000000 AddFarmerCountNature. ZCG not applied.
- **Step 1 (TEST, write, 2026-11-24 08:43 COT):** `bkp_zcg_cp_p25_20261124` created, 1,507 active 2026 results: green 151 · red 1,356 · NULL 0.
- Result code 31443 is a PROD result and does not exist on TEST (user). The INC case is checked on PROD only (step 4); on TEST the 0→1 evidence comes from the 2d breakdown.
- Pending: `migration:run` on TEST, then the 2a–2d diff.
- **Step 0b (TEST, read-only, 2026-11-24):** `SHOW CREATE FUNCTION` on TEST is NOT the TKG body and NOT the PROD body. It is the P2-4121 (LCG) body hand-applied 2026-11-23: TKG + Lead Center rule (`center_count_leading`, `-- P2-4121`) + aggregated type-5 clause `OR (result_type_id = 5 AND MAX(rit.contributing_indicator) = 0)`.

## Pivot Record: ZCG-T-2

- **Blocker:** premise P-1 holds for PROD only. Spec `bugfix/p2-4121-lead-center-green-check` (Draft, no tasks.md yet) redefines the same function from the same TKG base, and its body is already live by hand on TEST. ZCG-T-1's migration derives `up`/`down` from TKG, so:
  1. `migration:run` on TEST would drop the Lead Center rule. The before/after diff would then mix the ZCG change with LCG's removal (results with no Lead Center flip 0→1). That breaks ZCG-R-3, and the T-2 Disqualifier applies.
  2. Whichever of ZCG and LCG ships second, deriving from TKG, erases the other.
  3. ZCG `down` recreates PROD's verbatim type-5 clause (`rit.contributing_indicator` outside an aggregate). LCG-NFR-4 records that this body raised SQL Error 1055 for every result on TEST when created from a session with `ONLY_FULL_GROUP_BY` (2026-11-23). ZCG-NFR-1 (down = PROD verbatim) therefore carries a rollback risk.
- **Alternatives:**
  - A (recommended): LCG ships first. ZCG is rebased: it derives from the LCG body and swaps the whole contribution line, the aggregated type-5 clause included, for `IS NOT NULL`. `down` = the LCG body. Timestamp after LCG. The TEST diff becomes one clause, because TEST already runs the LCG body.
  - B: ZCG ships first (as implemented). LCG rebases on ZCG and drops its type-5 handling (LCG-NFR-2/4/5 go away). The TEST check is done by hand-editing the one clause on TEST's current body, not with `migration:run`.
  - C: merge both into one migration/spec.
- **Snapshot status:** `bkp_zcg_cp_p25_20261124` was taken against the LCG body on TEST. It stays valid for A, and for B when the clause is hand-edited on TEST.
- **Awaiting user decision.** No code or spec amended yet. `migration:run` on TEST is on hold.
- **User decision (2026-11-24):** no migration. The user applies the function by hand from SQL given in chat. Its base is the TEST body (P2-4121, QA-validated by María Camila on PRTest, Jira comment 45227, status To Be Deployed) with the contribution line, aggregated type-5 clause included, replaced by `AND COALESCE(MAX(rit.contributing_indicator IS NOT NULL), 0) = 1`. The same body later goes to PROD, which also delivers P2-4121. Open: the ZCG-T-1 migration files are uncommitted and would undo this if run; their fate is the user's call.
- **2026-11-24, at the user's request:** ZCG-T-1 migration files discarded. Removed the new migration and the new spec; restored the TKG migration (export) and the TKG spec (re-pin). Kept: the QA catalog comment at `contributors-partners.ts:353` ("non-NULL value, 0 included"), which is still true under the manual body. No other code change is needed (P-3: client and server already treat 0 as filled).
- **2026-11-24, ~15:05:** the user applied the manual body on TEST and PROD (user statement). This also puts P2-4121 in PROD. Reply sent to Nicoleta on Freshservice INC-169231, signed Santiago Sanchez Correa: 0 is accepted for every type, empty still pending, 31443 should now be complete. Ticket status left Open.
- **Still open for T-2:** the 2b–2d TEST diff (1→0 list) has not been run, and `validation_contributor_partner_P25(34799)` has not been confirmed = 1 in PROD.

### ZCG-T-2 closure (2026-12-04)

- **Step 4 — PASS.** `SELECT validation_contributor_partner_P25(34799);` → `1` (user-run, read-only, DBeaver screenshot 2026-12-04). Result 31443 now passes the green check.
- **Steps 1–3 (TEST diff) — superseded.** On 2026-12-02 `changes/qa-toc-aow-kpi-type-change` (QTA-T-2) re-created the same function on TEST and PROD from the live body, keeping the INC-169231 line (`archive/2026-12-03-changes--qa-toc-aow-kpi-type-change/sql/qta-green-check.apply-prod.sql:67`). A diff against `bkp_zcg_cp_p25_20261124` would now mix QTA and P2-4121 changes, which the T-2 Disqualifier rules out. Accepted by the user 2026-12-04. The backup table on TEST can be dropped by the user (`DROP TABLE bkp_zcg_cp_p25_20261124;`).
- **Durability:** the clause is in no migration (the team changes this function by hand, option B). Any future redefinition must start from the live `SHOW CREATE FUNCTION` body, as QTA did.
- **Open, not owned by this spec:** the QA-catalog comment at `onecgiar-pr-server/src/api/qa-catalog/definitions/sections/contributors-partners.ts:368` still says "requires a value > 0". The edit kept on 2026-11-24 was lost in a later merge. Comment only (no catalog hash or DB effect).
- **Task closed:** `[x]` 2026-12-04.
