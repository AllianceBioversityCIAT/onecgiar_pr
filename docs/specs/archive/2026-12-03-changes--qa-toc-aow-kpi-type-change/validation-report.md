# Validation Report — ToC data for QA: AoW, mandatory KPI question, ToC kept on a type change

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `docs/specs/changes/qa-toc-aow-kpi-type-change` |
| Validated at | `762e43c41` (branch `qa-development-2026-ss`, aligned with `staging`) |
| Date | 2026-12-03 |
| Validator | `/akili-validate`, Claude Code `opus` (T3). Implementer was `sonnet` (author ≠ auditor holds) |
| Inputs | `proposal.md`, `requirements.md`, `design.md`, `tasks.md`, `execution.md`, `sql/*`. No `test-report.md` (coverage verified directly) |

## 2. Summary

**Verdict: PASS with warnings. 0 FAIL, 7 WARN (2 fixed the same day: WARN-4, WARN-5), 0 BLOCKED.**

| Area | Result |
|---|---|
| Tasks (5) | PASS: all `[x]` with evidence |
| Requirement coverage (17 clauses) | PASS: every scenario and BUT / AND IT MUST clause has a test or a recorded HITL check |
| Build integrity | PASS, with one Windows-only false red (WARN-7) |
| Design conformance | PASS. Doc drift after the P2-4121 amendment (WARN-4) |
| Release state | WARN: code is in `staging`, not in `master`/PROD. The SQL is already on PROD (WARN-2) |

The code does what the spec asks. Everything open is documentation, release or a downstream action.

## 3. Task Completion

| Task | Status | Evidence | Result |
|---|---|---|---|
| QTA-T-1 AoW subfield | `[x]` | red, 3 falsifiers, Reviewer PASS, commit `be8ab5f5e` | PASS. Done criterion "PR note: QA must add `aow` and re-sync 39" still `[ ]` → WARN-3 |
| QTA-T-2 green-check SQL | `[x]` | TEST copy `wrong_flips = 0`, `diffs = fixed = 24`; APPLY on TEST and PROD, VERIFY `1/1/1/0`, `SHOW CREATE FUNCTION` identical | PASS |
| QTA-T-3 KPI required (catalog + form) | `[x]` | reds quoted, falsifiers, Reviewer PASS, commit `a306d3742` | PASS |
| QTA-T-4 keep ToC on same-level change | `[x]` | red on the assertion, Reviewer PASS, commit `5687257c8`, manual check on #10197 | PASS |
| QTA-T-5 change-type warning | `[x]` | red, 2 falsifiers, Reviewer PASS, commit `6b8e94a74`, screenshots | PASS |

## 4. File Existence

| Expected (design §4) | Present at HEAD | Result |
|---|---|---|
| `aow` in `tocMappingSubfields()`, `control_list: 'toc_work_packages'` | `contributors-partners.ts:245-250` | PASS |
| Revision 39 | `versions.ts:9` | PASS |
| `toc.planned_result` `required_when` | `contributors-partners.ts` (T-3) | PASS |
| P25 block removed | `grep isP25Portfolio\|P25_PORTFOLIO delete-recover-data.service.ts` → 0 hits | PASS |
| Client `[required]="!isAvisaInitiative()"` | `rd-contributors-and-partners.component.html:48` | PASS |
| Modal warning | `change-result-type-modal.component.html:54-55` | PASS |
| `sql/qta-green-check.sql`, `.test-copy.sql` | present | PASS |
| `sql/qta-green-check.apply-prod.sql` | present, but not listed in design §4 or the T-2 Files line | WARN-4 |
| No migration file, TKG migration untouched | confirmed in execution (`git diff 63250661f~1` empty) | PASS |

## 5. Build Integrity

| Gate | Command | Result |
|---|---|---|
| Server tests | `npx jest src/api/qa-catalog src/api/delete-recover-data` | 58/60 suites, 1330/1331 tests. Two failing suites, neither a defect (rows below) |
| ↳ `qa-catalog.module.spec.ts` | — | Pre-existing: Node 26 vs `@nestjs/jwt` (`buffer-equal-constant-time`). Infrastructure §6 asks for Node 20 |
| ↳ `qa-catalog.snapshot.spec.ts` "committed snapshot is current" | — | **False red on Windows**: `core.autocrlf=true` checks out the snapshot as CRLF (`i/lf w/crlf`). Content equals HEAD byte for byte once CR is removed. Re-run with the LF file: **28/28 PASS**. CI on Linux is unaffected → WARN-7 |
| Server type-check | `npx tsc --noEmit -p tsconfig.json` | exit 0 |
| Server lint | `npx eslint "src/api/qa-catalog/**/*.ts" "src/api/delete-recover-data/**/*.ts" --quiet` | exit 0 |
| Client tests | `npx jest …/rd-contributors-and-partners …/change-result-type-modal` | 15/15 suites, 437/437 tests |
| Client lint | `npx ng lint --quiet` | "All files pass linting." |
| Migrations | `migration:check:ci` | N/A: option B, no migration (requirements §7) |
| CI (`staging`) | lint, Jest, SonarCloud | Not confirmed in the spec (`gh` unavailable here) → WARN-1 |

## 6. Requirement Coverage

| Clause | Owner | Evidence | Result |
|---|---|---|---|
| S-1.1 incl. AND IT MUST both entries | T-1 | `qa-catalog.aow-values.spec.ts`, resolver spec; falsifier 3 | PASS |
| S-1.2 | T-1 | value test on level-2 fixture | PASS |
| S-1.3 | T-1 | null value test; P-3 confirmed (140/140 EOI `wp_id` NULL) | PASS |
| S-1.3b incl. BUT (no other-year fallback, no entry failure) | T-1 | resolver red/falsifier 1 (`WP-A`/`WP-E` → null) | PASS |
| S-1.4 incl. AND IT MUST additive | T-1 | snapshot diff = revision + hash + 2 `aow` keys only | PASS |
| S-2.1 | T-2 | TEST runtime: 11648 → 0, UI shows no green check (9180) | PASS |
| S-2.1b incl. BUT | T-2 | TEST-copy comparison (NULL rows with complete ToC flip 1 → 0) | PASS |
| S-2.2 incl. BUT | T-2 | `wrong_flips = 0`; 11384 (Yes) stays 1 and green in UI | PASS |
| S-2.3 function bypass | T-2 | comparison (b): 7 type-9 rows unchanged | PASS |
| S-2.3 AND IT MUST NOT (catalog type 9) | T-3 | catalog spec + falsifier 3 | PASS |
| S-2.4 incl. BUT AVISA | T-3 | rendered-input tests, 2 falsifiers | PASS |
| S-2.5 incl. AND IT MUST NOT | T-2 | script has no DML; P-11 holds on PROD (0 AVISA 2026 results) | PASS |
| S-3.1 incl. BUT | T-4 | regression spec, red on `not.toHaveBeenCalled` | PASS |
| S-3.2 | T-4 | regression spec | PASS |
| S-3.3 | T-4 | manual on #10197: HLO kept, KPI empty, not green | PASS |
| S-4.1 / S-4.2 incl. AND + BUT | T-5 | rendered-element tests, screenshots | PASS |
| R-4 state table (4 rows) | T-5 | 4 rendered cases | PASS |

The proposal's Visual Reference: none (copy-only UI). The design's one recorded proposal deviation (AoW null by `wp_id`, not by level) is explained in design Document Control.

## 7. Linting & Code Quality

Lint clean on both packages (§5). 4R advisories (not spec violations), carried from `execution.md` and this sweep:

| # | Lens | Note |
|---|---|---|
| A-1 | reliability | Labels without `phaseYear` tie on `toc_id` (order-dependent). Only spec callers reach it; production always passes the year |
| A-2 | risk | KP sync (`results-knowledge-products.service.ts:1117`) now keeps the ToC on a same-level change. Intended (DD-3), but no test covers it |
| A-3 | reliability | "Current type → no warning" relies on the disabled chip, not on an explicit guard in `tocWarning` |
| A-4 | risk | "Cannot be submitted" (S-2.1) is enforced client-side only: the server has no green-check gate for non-IPSR submit (pre-existing) |
| A-5 | resilience | The function reads the first active ToC row with `LIMIT 1`, no `ORDER BY` (pre-existing). DROP + CREATE is not atomic |
| A-6 | risk | The repo migrations do not match PROD for `validation_contributor_partner_P25`. Any future change starts from `sql/qta-green-check.apply-prod.sql` |
| A-7 | housekeeping | Test result #10197 ("QTA T-4 test delete me") is still in TEST |

## 8. Design Conformance

Implementation matches design §7.1–§8 and QTA-DD-1…DD-5. Execute-time edits (P-18 refuted → key `toc_id`; option B; P2-4121) are recorded in `execution.md`.

**Cross-document figure check (findings → WARN-4):**

| Site | Says | Should say (per `sql/qta-green-check.sql:24, 387-388`) |
|---|---|---|
| `requirements.md:212` | VERIFY `has_qta=1, has_inc=1, has_tkg=0` | add `has_p2=1` |
| `design.md:117` | same | add `has_p2=1` |
| `design.md:201`, `tasks.md:228` | after ROLLBACK `has_qta=0, has_inc=1, has_tkg=1` | add `has_p2=0` |
| `design.md` §4, `tasks.md` T-2 Files | one script | also `sql/qta-green-check.apply-prod.sql` (the file actually run on PROD) |
| `tasks.md:10` | Status `not-started` | `done` |
| `tasks.md:17-18` | pre-flight `[~]` / `[ ]` | done in `execution.md` Pre-flight and T-1/T-2 first steps |
| `tasks.md:222` | "One PR into `staging`" | team flow: merge to `staging`, PR `staging` → `master` (#818) |
| `execution.md:34, 169, 196` | T-4/T-5/T-2 "HITL pending → `[~]`" | closed later in the same file (:253-281); add a closing line |

**Scope (WARN-5):** P2-4121 (Lead Center required for 2026+, type 9 included) went to PROD inside this spec's script by user decision (2026-12-02). It is not in `requirements.md`. The separate, untracked spec `bugfix/p2-4121-lead-center-green-check/requirements.md:12` still says "PROD not applied" and plans a migration (LCG-T-1), which contradicts option B. The ROLLBACK block also removes P2-4121, so the two rules can no longer be rolled back independently.

## 9. Test Evidence Summary

| Test | Type | Status |
|---|---|---|
| QTA-TEST-1 catalog (S-1.x) | unit server | green (re-run here) |
| QTA-TEST-2 | superseded by option B | — |
| QTA-TEST-3 green check runtime | manual SQL on TEST + PROD | recorded in `execution.md:228-281` |
| QTA-TEST-4 catalog + form (S-2.3, S-2.4) | unit server + client | green (re-run here) |
| QTA-TEST-5 type change (S-3.1, S-3.2) | regression unit | green (re-run here) |
| QTA-TEST-6 modal (S-4.x) | unit client | green (re-run here) |

The green-check rule has no automated gate (accepted in requirements §7).

## 10. Agent Guide / Constitution Impact

`execution.md` has no `## Constitution Impact` section, and no module boundary or public surface moved. One pending item for `staging`, from pre-flight: `akili doctor --agents --fix` (persona drift). `/akili-archive` should also note A-6 (repo ≠ PROD for the function) in the TRD's QA-catalog / green-check section.

## 11. Remediation

| ID | Severity | Action | Owner |
|---|---|---|---|
| WARN-1 | WARN | Confirm CI green on `staging` (lint, Jest both packages, SonarCloud) and tick Rollout §7 | user |
| WARN-2 | WARN | Merge #818 and deploy. Until then PROD blocks NULL in the green check while the PROD form does not mark the question required (the mismatch seen on TEST, `execution.md:257`) | user |
| WARN-3 | WARN | Tell the QA app team: add the `SUBFIELD_LABELS.aow` label and re-sync catalog 2026.39. Tick T-1's last done criterion | user |
| WARN-4 | **FIXED 2026-12-03** | Doc drift in §8 fixed: `has_p2` in VERIFY/ROLLBACK (requirements, design, tasks), `apply-prod.sql` + `test-copy.sql` listed, tasks status and pre-flight, rollout wording (merge to `staging`, #818), closure entry in `execution.md`. Correction-closure grep: no superseded value left | agent |
| WARN-5 | **FIXED 2026-12-03** | Scope note on P2-4121 added to `requirements.md` §4. `bugfix/p2-4121-lead-center-green-check/requirements.md`: status says LCG-R-1 is on PROD via QTA-T-2, NFR-1…5 superseded (option B; INC-169231 replaced the type-5 clause). Checked: the shipped body meets LCG S-1.1, S-1.3 (rule before the `no_applicable_partner` shortcut, independent of the lead-partner toggle). **Still open there: LCG-R-2** (catalog `contributors.lead_center` `required_confirmed`) | agent |
| WARN-6 | WARN | No automated gate for the DB function; repo ≠ PROD (A-6). Accepted risk, carry to the kaizen entry | archive |
| WARN-7 | WARN | Local-only: add `.gitattributes` `*.snapshot.json text eol=lf` (or `*.json`) so the snapshot spec passes on Windows checkouts. Separate change | follow-up |

## 12. Archive Readiness Recommendation

**Ready to archive.** WARN-4 and WARN-5 were fixed on 2026-12-03. WARN-1, WARN-2 and WARN-3 are release follow-ups that the kaizen entry should track; they do not block archive. WARN-6 and WARN-7 are accepted risk and a separate follow-up.

```text
/akili-archive changes/qa-toc-aow-kpi-type-change
```
