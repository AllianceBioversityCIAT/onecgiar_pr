# Validation Report — Lead Center in the Results Center Excel exports

> **Verdict: PASS with warnings. Ready to archive.**
> - All 3 tasks are done, and every requirement, scenario and `BUT` / `AND IT MUST` clause has evidence.
> - The builds, type checks, lint and migration check are clean.
> - There are 0 FAIL findings.
> - There are 5 WARNs. The user accepted all of them on 2026-12-03, or each has a follow-up.

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/complete-metadata-export/lead-center` |
| Ticket | ITSM-1739 |
| Date | 2026-12-03 |
| Branch | `qa-development-2026-ss` (changes not committed) |
| Auditor | Claude Code `opus`, T3. The Implementers ran on the `akili-implementer` wrapper (`sonnet`), so author ≠ auditor |
| Inputs | `proposal.md`, `requirements.md`, `design.md`, `tasks.md`, `execution.md`. There is no `test-report.md`: no `/akili-test` run was required, and the task-level evidence is in `execution.md` |
| Approval Mode | gated |

## 2. Summary

| Area | Result |
|---|---|
| Task completion | PASS. 3/3 tasks `[x]`, each with a Reviewer PASS |
| File existence | PASS |
| Build integrity | PASS |
| Requirement coverage | PASS. 4/4 FR, with 2 NFR WARNs (REL-N-4 evidence goes in the PR text; REL-N-5 was not measured) |
| Code quality | PASS, with 4R advisories |
| Design conformance | PASS. 1 figure correction was applied |
| Test evidence | PASS, with 2 WARNs (manual Excel check; Cypress) |
| Constitution impact | None |

## 3. Task Completion

| Task | Status | Evidence in `execution.md` | Result |
|---|---|---|---|
| REL-T-1: `lead_center` in the basic report query | `[x]` | DB gate on the `.env` DB: 6070 → ICARDA, 347 → CIMMYT, 17 → NULL; 583 = 583 rows; DB falsifier red; Reviewer PASS | PASS |
| REL-T-2: P25 merge by `results_id` and the header label | `[x]` | Cases 1 and 2 observed red then green; `result_code` falsifier red; Reviewer PASS | PASS |
| REL-T-3: summary column and picker `lead_center` | `[x]` | 4 cases observed red then green; 2 falsifiers red; Reviewer PASS, upholding the Leader's case-4 ruling | PASS |

The budget tripwire was exceeded: ~361 LOC against ~140, with production code ~36 against ~31. The user accepted the overrun on 2026-12-03, and `execution.md` records it.

## 4. File Existence

| File (design §2.1, tasks) | Change | Result |
|---|---|---|
| `onecgiar-pr-server/src/api/results/result.repository.ts` | M (+18) | PASS |
| `onecgiar-pr-server/src/api/results/result.repository.spec.ts` | M (+22) | PASS |
| `onecgiar-pr-server/src/api/results/services/reporting-full-metadata-export.service.ts` | M (+13/−1) | PASS |
| `.../reporting-full-metadata-export.service.spec.ts` | M (+163) | PASS |
| `onecgiar-pr-client/.../results-list-filters/results-list-filters.component.ts` | M (+4/−2) | PASS |
| `.../results-list-filters.component.spec.ts` | M (+140) | PASS |
| No new module, entity, migration or view (design §3) | none | PASS |

`git status` shows no stray file: the scratch `zz_before_tmp.repository.ts` was removed.

## 5. Build Integrity

All of these were run by the auditor on 2026-12-03 with Node 20.20.2.

| Command | Result |
|---|---|
| `npx tsc --noEmit -p tsconfig.json` (server) | exit 0 |
| `npx eslint <4 changed server files> --quiet` | exit 0 |
| `npm run migration:check` (server, `.env` DB) | `No pending migrations found` (518 executed), so REL-N-1 holds |
| `npx ng lint --quiet --lint-file-patterns "<results-list-filters>/*.ts"` | `All files pass linting.` |
| `npx ng build` (client) | exit 0 |
| Full server Jest, from execution | `1 failed, 422 passed` suites. The failure, `qa-catalog.snapshot.spec.ts:430`, is **pre-existing**: it fails identically at HEAD |
| Full client Jest, from execution | 715/715 suites, 15756 tests |

Environment boot smoke: not run. The local stack was down, and the behaviour was proven on the DB and in Jest. See WARN W-3.

## 6. Requirement Coverage

Coverage is checked clause by clause.

| Requirement / clause | Owner task | Evidence | Result |
|---|---|---|---|
| REL-R-1: column right after `Center(s)` | T-3 | Case 1: index = `centers` + 1. The falsifier (appended at the end) gives `Received: 28` | PASS |
| S-1.1: `is_leading_result`-only lead shows the acronym | T-1 | DB: 6070 → ICARDA (flag check: ICARDA L=1, P=0) | PASS |
| S-1.1 AND IT MUST: name when the acronym is blank | T-1 | The SQL `COALESCE(NULLIF(TRIM(acronym),''), name)` is identical to P2-3458. No live row exists: 0 blank-acronym `clarisa_center` rows in the dev DB | WARN (W-4) |
| S-1.2: `is_primary` lead | T-1 | DB: 347 → CIMMYT | PASS |
| S-1.3: no lead gives an empty cell | T-1 | DB: 17 → NULL | PASS |
| S-1.3 BUT: never a non-lead center | T-1 | DB: 6070's non-lead IWMI is not picked. In the auditor's P24 cross-check, all 8 sampled rows match a recomputation from `results_center` | PASS |
| S-1.3 AND: exactly one row | T-1 | P25: 583 = 583 rows, 583 distinct codes. Auditor run on P24 (version 30): 296 rows, 296 distinct `results_id` | PASS |
| REL-R-2 / S-2.1: P25 selected column is filled | T-2 | Case 1 gives each row its own lead (CIP / IRRI) | PASS |
| S-2.1 BUT: never another result or version | T-2 | Case 2 (unmatched → `''`). The `result_code` falsifier is red | PASS |
| S-2.2: not selected means no column | T-2 | Case 3 | PASS |
| REL-R-3 / S-3.1: legacy (P24) column | T-1, T-2 | Sheet side: T-2 case 4 (header and value `CIP`). Data side: the auditor's run on `Reporting 2024` (version 30) has 87/296 rows with a lead, and the 5 sampled rows with a lead match their flagged center (Bioversity, CIP, IITA…) | PASS |
| REL-R-4 / S-4.1 THEN: listed and checked | T-3 | Cases 2 and 3 | PASS |
| S-4.1 BUT: no `Result Lead` | T-3 | Case 2. The falsifier is red | PASS |
| S-4.1 AND IT MUST: no column the export cannot fill | T-3 | Case 4 runs on the expanded export list against the 99 `SHOW COLUMNS` columns (design Appendix A). The falsifier is red on `result_lead` | PASS |
| REL-N-1: no migration or view change | all | `migration:check` is clean, and there is no DDL in the diff | PASS |
| REL-N-2: no extra query per result | T-2 | The map is built from the `validRows` already loaded (Reviewer) | PASS |
| REL-N-3: one definition, same as P2-3458 | T-1 | Clause-for-clause match with `result.repository.ts:1702-1714` (Reviewer) | PASS |
| REL-N-4: `/api/bilateral/*` unchanged | T-1 | `getResultDataForBasicReport` has 2 callers, both outside bilateral. The PR text still has to say so | WARN (W-5) |
| REL-N-5: coverage gates | all | Not measured locally. The change is additive and every new branch has tests. CI enforces the gate | WARN (W-5) |

There is no eval gate, because `AI Agent: no`.

## 7. Linting & Code Quality

Spec conformance is clean. The 4R findings below are **advisory**: they come from the Reviewers and from this audit, and none of them is a spec violation.

| Lens | Finding | Source |
|---|---|---|
| Reliability | The lead rule's `LIMIT 1` has no `ORDER BY`, so the pick is non-deterministic when a result has more than one lead-flagged center. **Measured:** 1 active result in `Reporting 2024` (version 30) and 0 in `Reporting 2025` (version 34) on the dev DB. It is the same as P2-3458. Fix it at both sites together, under a follow-up ticket | T-1 Reviewer + audit |
| Readability | The lead rule now exists as text in 5 places (4 in `result.repository.ts`, 1 in `aow-bilateral.repository.ts`). A shared SQL fragment would enforce REL-N-3 | T-1 Reviewer |
| Reliability | REL-T-2 case 3 sends `{}`, not an explicit `selectedColumns` without `lead_center`. Case 2 does not assert `job.status === 'completed'` | T-2 Reviewer |
| Risk | `get/reporting/list` gains an additive field. The IPSR Excel uses fixed `wscols`, so it is unaffected (P-8) | T-1 Reviewer |
| Readability | The `P25_EXCEL_COLUMN_HEADER_LABELS` entry is not pinned by any test, because the helper gives the same text. The Reviewer ruled a note enough | T-2 Implementer |

## 8. Design Conformance

| Check | Result |
|---|---|
| REL-DD-1: scalar subquery after `centers`, own aliases | PASS |
| REL-DD-2: merge by `results_id`, unmatched → `''` | PASS |
| REL-DD-3: explicit header label | PASS |
| REL-DD-4: `result_lead` → `lead_center`, no persisted state (P-9) | PASS |
| §6 Frontend plan: no template, style or token change | PASS. Diff confirmed |
| Proposal intent and non-goals (no view change, no bilateral change, no other "complete metadata" fields) | PASS |
| **Cross-document figure check** | **Corrected.** Design §1A said "Count: 8 verified, 1 UNVERIFIED", but its own table holds 9 verified premises (P-1 to P-9) plus P-1b. It now says **9 verified**. Correction closure: a forward grep of `8 verified` over the spec folder found only that line. A backward search found no document citing the count. The sibling `program-full-export` has its own count and is out of scope |
| Execute-time spec edit | design Appendix A (the P-1 column snapshot) adds evidence only. The Reviewer confirmed P-1 and P-5 to P-7 are unchanged |
| Stale reference | design Document Control lists the `nestjs-expert` skill, which `akili doctor` now reports as RETIRED. It is informational only and goes to the kaizen backlog |
| Premise P-1b (the PROD view has no `result_lead`) | **UNVERIFIED, accepted by the user on 2026-12-03** (W-1). Only the wording of the ticket reply depends on it |

## 9. Test Evidence Summary

| Layer | Evidence | Result |
|---|---|---|
| SQL on the dev DB | T-1 gate (P25 version 34), re-run by the Leader. Auditor cross-check on P24 (version 30) | PASS |
| Server Jest | Repository presence test, plus 4 export cases (2 observed red). Consumer suites 314/314 | PASS |
| Client Jest | 4 component cases (3 observed red, and case 4 red with `result_lead` present). 105/105 | PASS |
| Cypress `results-list.cy.ts` | Not run: the local stack was down | WARN (W-3) |
| Real Excel files (manual) | Not done. The user deferred it to dev after deploy | WARN (W-2) |

## 10. Agent Guide / Constitution Impact

There are no `## Constitution Impact` blocks. No module was created or reshaped, and no public surface beyond one additive response field changed. No guide sync is needed.

Separately, `akili doctor --agents` reports these outside this spec, to be fixed on `staging`:
- The leader and tester personas are outdated.
- The Skill Map still lists `nestjs-expert`.

## 11. Remediation

| ID | Finding | Level | Disposition |
|---|---|---|---|
| W-1 | P-1b: the PROD view's columns are unverified | WARN | Accepted by the user. The ITSM-1739 reply says "always came out empty on TEST/dev" |
| W-2 | The two real Excel files were not opened | WARN | Accepted by the user. Follow-up: download both files (P25 and one earlier phase) on dev after deploy, before replying on ITSM-1739 |
| W-3 | Cypress `results-list.cy.ts` was not run | WARN | Run it with the W-2 check. No Cypress test pins the export columns (tasks.md, T-3 Consumers) |
| W-4 | The blank-acronym fallback has no live row | WARN | Accepted: no such row exists in the dev DB, and the SQL is identical to the P2-3458 rule |
| W-5 | REL-N-4 needs the PR line; REL-N-5 coverage was not measured locally | WARN | The PR description must state "`/api/bilateral/*` unchanged". CI enforces coverage |
| — | Design §1A premise count | fixed | Corrected 8 → 9 in this validation |

There are 0 FAIL findings and no follow-up tasks inside this spec. These advisories go to the kaizen and ticket backlog:
- `LIMIT 1` with no `ORDER BY`.
- The lead rule duplicated in 5 places.
- The test estimate for export changes.

## 12. Archive Readiness Recommendation

**Ready to archive.** Every task is `[x]` with a Reviewer PASS. There are no FAIL findings, and every WARN has been accepted by the user or has a named follow-up. The spec drift (Appendix A and the premise count) is reflected in the documents.

Before release, still to do:
- Commit, which the user has not yet asked for.
- A PR description that states the bilateral payloads are unchanged.
- The dev download check (W-2 and W-3) before the ITSM-1739 reply.

```text
/akili-archive changes/complete-metadata-export/lead-center
```
