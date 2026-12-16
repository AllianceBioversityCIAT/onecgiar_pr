# Validation Report — Rejection justification in the Center results exports (ITSM-1927)

> **Verdict: PASS with 4 WARN, archive-ready.** All 3 tasks are complete, and every MUST scenario has code and test evidence. The behaviour was verified end to end on **TEST**, twice. No FAIL. The 4 WARNs are accepted residual risk or doc wording; none blocks archive.

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/itsm-1927-rejection-rationale-export` |
| Validated at | `167777820` (branch `feature/itsm-1927-rejection-rationale-export`); code range `13ae4b476..a8996d38b` |
| Date | 2026-12-16 |
| Auditor | Claude Code, Opus 5.5 (T3). Implementer was Sonnet (T2): author ≠ auditor |
| Inputs | proposal, requirements, design, judgment, tasks, execution. No `test-report.md` (`/akili-test` not run; the TDD evidence in `execution.md` is used instead) |
| Deployed to | TEST via `performance-refactor` `992ec638a` |

## 2. Summary

| Area | Result |
|---|---|
| Task completion | PASS (3/3 `[x]`, each with a Reviewer PASS and evidence) |
| File existence | PASS (15/15 files in design §4 present, nothing extra) |
| Build integrity | PASS (server: tests, eslint, tsc; client: tests, lint, build) |
| Requirement coverage | PASS. 2 WARN (unexercised edge evidence: S-2.2 "opens without repair", S-3.1 two-rejection case) |
| Code quality | PASS. 4R advisories listed |
| Design conformance | PASS. 2 WARN (an NFR/design claim is stronger than the evidence; budget overrun accepted) |
| Constitution impact | PASS (no module or boundary change; folder `CLAUDE.md` updated in-task) |

## 3. Task Completion

| Task | Status | Closing record | Evidence |
|---|---|---|---|
| T-1 Server SQL + MDS pass-through | `[x]` PASS | Reviewer PASS (1 attempt) | 3 falsifiers red→green. TEST: P-5 index, P-13 plan, 278=278 rows, dialog match on 10210 |
| T-2 Helper + CSV columns | `[x]` PASS | Reviewer PASS (1 attempt) | 4 falsifiers red→green. (d) amended at execute (`ng build` excludes specs) |
| T-3 MDS workbook columns | `[x]` PASS | Reviewer FAIL → PASS (rework: test-name scenario tags only) | 3 falsifiers red→green. TEST: MDS = CSV on 10210, 6/6 rejected filled, 0 leaks |

## 4. File Existence

All 15 files that design §4 names are changed. The new helper and its spec are `A`dded. No file outside the list was touched: 391 insertions, 18 deletions.

## 5. Build Integrity

Run on `167777820`, 2026-12-16, Node 20 (`C:\nvm4w\nodejs`).

| Gate | Command | Result |
|---|---|---|
| Server tests | `npx jest src/api/results/result.repository.spec.ts src/api/results/mds-export src/api/results/results.service.spec.ts src/api/results/results.controller.spec.ts --silent --reporters=summary --forceExit --maxWorkers=2` | **PASS**: 5 suites, 235/235 |
| Server lint | `npx eslint "src/api/results/**/*.ts" --quiet` | **PASS**: exit 0 |
| Server type-check | `npx tsc -p tsconfig.json --noEmit` | **PASS**: exit 0 |
| Client tests | `npx jest src/app/pages/bilateral --silent --reporters=summary --no-coverage --maxWorkers=2` | **PASS**: 71 suites, 2927/2927 |
| Client lint | `npx ng lint --quiet` | **PASS**: exit 0 |
| Client build | `npx ng build` | **PASS**: "Application bundle generation complete" |
| Merged `staging` (`d94ee91df`) | touched specs + `tsc -p tsconfig.app.json` | **PASS**: server 159/159, client 164/164, tsc 0 |

Per the lean-verification policy, the full server and client suites run in CI.

## 6. Requirement Coverage

| Clause | Task | Code | Test | Live (TEST) | Result |
|---|---|---|---|---|---|
| RRX-S-1.1 rejected row, header ends with 3 columns | T-2 | `exportCsv` + `rejectionExportCells` | component spec (Blob text) | CSV header + 10210 row | PASS |
| RRX-S-1.2 empty when not rejected; **BUT never an older comment** | T-1 + T-2 | SQL CASE guard (status 7) + client gate `Number(status_id) === 7` | repo SQL-shape test; status-6 row `"","",""`; falsifiers (c)/(a) | 0 non-rejected rows with cells (MDS, 159 rows) | PASS |
| RRX-S-1.3 present when picker hides columns; **AND IT MUST escape** | T-2 | append independent of `visibleColumns()`, same `escape` | hidden-columns + quote/newline tests; falsifiers (b)/(c) | — | PASS |
| RRX-S-2.1 Summary after Status; non-rejected empty | T-3 | catalog + `MDS_IDENTITY_KEYS` + `isRejectedStatusName` | header fixture; Rejected / Approved tests | headers after Status; 10210 = CSV | PASS |
| RRX-S-2.2 truncate at 32,767; file opens without repair | T-3 | `EXCEL_CELL_LIMIT` slice | 40,000 → 32,767 read from the built cell | no over-long comment exists on TEST | **WARN** (W-1) |
| RRX-S-3.1 newest wins; **AND IT MUST accept `REJECTED`** | T-1 | sub-select copied from `rejectionsSql` | SQL-shape test (`IN ('REJECT','REJECTED')`, `ORDER BY created_at DESC, id DESC LIMIT 1`) | dialog match on 10210 (single-rejection case not confirmed) | **WARN** (W-2) |
| RRX-S-3.2 rows/order unchanged; **BUT no N+1** | T-1 | 1:1 join on `rrh.id` | "never on result_id" test; no new `?` | 278 = 278 distinct; one SQL statement | PASS |
| RRX-S-3.3 null SP → `Rejected by` empty | T-1 + T-2 | `LEFT JOIN rci`; `scienceProgramLabel` | null-SP helper test | 9626, 9743 have comment+date, SP null | PASS |
| RRX-R-3 `null` otherwise | T-1 | `?? null` ×4 | `toBeNull()` ×4; falsifier (b) | — | PASS |

AI Agent: no, so there is no eval gate.

## 7. Linting & Code Quality

- **Lint:** server eslint and client `ng lint`: see §5.
- **Security:** no new logging of comments or ids. The endpoint guards are unchanged, and no new bound parameter was added (P-7). PASS.
- **4R advisories** (they never gate; carried from `execution.md` plus this audit):

| Lens | Finding | Source |
|---|---|---|
| Readability | The SQL comment in `result.repository.ts:4473` says the sub-select "runs only" for rejected rows. EXPLAIN cannot show that; suggest "is intended to run only" | T-1 Reviewer; still open |
| Reliability | `{ ...row, ...scope }` lets the scope keys overwrite repository keys. That is safe today, but a future `MDS_VALUE_KEYS` key with the same name would be silently overwritten | T-1 Reviewer |
| Reliability | The `exportedLines()` test helper reads `mock.calls[0]`; `.at(-1)` would be more robust | T-2 Reviewer |
| Risk | The CSV `escape` does not neutralize a leading `=`, `+`, `-` or `@` (CSV formula injection, CWE-1236). The rejection comment is free text written by reviewers. This is **pre-existing**: it applies equally to titles and descriptions. The MDS (exceljs) writes plain strings, so the MDS is not affected | this audit |
| Readability | `cellValue` calls the helper 3× per row. Harmless at the 5,000-row cap | T-3 Reviewer |

## 8. Design Conformance

| Item | Result |
|---|---|
| DD-1 1:1 join on `rrh.id = CASE WHEN status_id = 7 THEN (sub-select) END` | PASS (code + TEST plan: `eq_ref` PRIMARY, `h2` `ref` on the `result_id` FK) |
| DD-2 exact copy of the PRE rule | PASS (Reviewer compared it with `rejectionsSql`) |
| DD-3 MDS fields from `collectScope` | PASS (first-seen rule and `roleOf` unchanged) |
| DD-4 one pure helper for both writers | PASS (`cellValue` and `exportCsv` both call `rejectionExportCells`) |
| DD-5 CSV export-only, always appended | PASS (`BILATERAL_COLUMNS`, picker and storage key untouched) |
| DD-6 identity keys after Status | PASS (server `MDS_VALUE_KEYS` pin untouched) |
| DD-7 client gates: CSV by `status_id`, MDS by status name | PASS (P-15 settled live: `Rejected`) |
| Not `/api/bilateral/*`; Fetcher untouched (AGENTS.md §6) | PASS. The release PR note is still owed (§11) |
| **W-3** NFR Performance + design §7 say the sub-select is "only reached for rejected rows". The TEST EXPLAIN proves an index seek of about 2 rows per row, not that the CASE skips the sub-select | **WARN**: claim stronger than evidence; impact bounded |
| **W-4** Budget: design said ~170 LOC (~60 production); actual is 391 (~140 production), with 4 review rounds as budgeted | **WARN**: accepted by Santiago at the T-1 gate |
| Cross-document figures | The requirement figures (32,767; 3 columns; status 7) are consistent across requirements, design and tasks. The design §10 budget figure is superseded by actuals recorded in `execution.md` (W-4) |
| Proposal intent and scope | PASS. Non-goals held: the on-screen table, the full history and the Portfolio export are unchanged |

## 9. Test Evidence Summary

| Layer | Evidence |
|---|---|
| Server Jest | repository SQL-shape (5 new), MDS service (3 new); consumer suites green |
| Client Jest | helper (5), CSV via Blob text (4), workbook cells/headers/truncation (3 + header fixture) |
| Falsifiers | 10 mutations observed red against post-change code, then reverted (T-1 a–c, T-2 a–d, T-3 a–c) |
| TEST HITL | `SHOW INDEX`; `EXPLAIN` (CENTER-02 / v36); row count 278=278; dialog match on 10210; CSV + MDS capture after the deploy (16:01Z) and again after the restart |
| Merged-tree check | `performance-refactor` + this branch: server 159/159, client 164/164, `tsc` exit 0 |

## 10. Agent Guide / Constitution Impact

No `## Constitution Impact` blocks: no module was created or reshaped. `bilateral-results-list/CLAUDE.md` was updated in-task (CSV export-only paragraph, MDS Summary columns, `Verified` stamp), and it matches the code. The CodeGraph is not initialized in this worktree, so no re-index is pending.

## 11. Remediation

| # | Finding | Severity | Recommended action | Owner / when |
|---|---|---|---|---|
| W-1 | S-2.2 "opens without repair" not observed live | WARN | Accept. The cell length is proven in Jest; a repair only happens above 32,767 characters. Optional: open a workbook with a long comment once | accept |
| W-2 | S-3.1 two-rejection case not observed live | WARN | Optional **TEST** query below; otherwise accept (the rule is identical to the shipped PRE rule) | Santiago, optional |
| W-3 | NFR/design claim "only reached for status-7 rows" not proven | WARN | Soften the wording in `requirements.md` §7, `design.md` §7 and the SQL comment to "intended to", at `/akili-archive` | archive |
| W-4 | LOC budget overrun | WARN | Accepted. Record as a kaizen sizing lesson (tests ≈ 2× production for SQL-shape + Blob specs) | archive (kaizen) |
| — | Release PR note owed (AGENTS.md §6) | process | Put the note from `tasks.md` → PR strategy in the next `staging → master` release PR | release |

Optional W-2 check, on **TEST**:

```sql
-- TEST: rejected results with 2+ REJECT records, and whether the newest one is what the list returns
SELECT h.result_id, COUNT(*) AS rejects,
       SUBSTRING_INDEX(GROUP_CONCAT(h.comment ORDER BY h.created_at DESC, h.id DESC SEPARATOR '\n'), '\n', 1) AS newest_comment
FROM result_review_history h
JOIN result r ON r.id = h.result_id AND r.status_id = 7 AND r.is_active = 1
WHERE h.action IN ('REJECT', 'REJECTED')
GROUP BY h.result_id
HAVING COUNT(*) > 1
LIMIT 10;
```

## 12. Archive Readiness Recommendation

**Ready to archive.** All tasks are `[x]` and there are no FAILs. The 4 WARNs are accepted or have an archive-time action (W-3 wording, W-4 kaizen). Next:

```text
/akili-archive changes/itsm-1927-rejection-rationale-export
```

Status as of this report:
- **Merged to `staging`** on Santiago's OK as `d94ee91df` (no PR into `staging`).
- **Release PR #825** (staging→master) now carries an ITSM-1927 section with the §6 note.
- **Cristian** has been asked to review and deploy; Santiago sends that message himself.

Still owed: reply on ITSM-1927 after the PROD deploy.
