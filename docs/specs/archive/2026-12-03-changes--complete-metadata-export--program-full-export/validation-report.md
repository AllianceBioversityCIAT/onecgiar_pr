# Validation Report — Full-metadata export from the Science Program results page

> **Verdict (re-validation, 2026-12-03): PASS with warnings. Ready to archive.**
> - **F-1 is resolved by PFE-T-4.** On the dev DB, a 2026-filtered export of the 138 results that have both a 2025 and a 2026 version used to produce 276 view rows; it now produces exactly 138, all from Reporting 2026.
> - There are 0 FAILs and 5 WARNs. The user accepted all of them on 2026-12-03: 3 manual or design checks were deferred to dev after deploy, and 2 are minor.
> - The first validation's FAIL is kept below as history, marked resolved.

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/complete-metadata-export/program-full-export` |
| Ticket | ITSM-1739 |
| Date | 2026-12-03 |
| Code under audit | First pass: `a23ca902e` + `e7e051516`. Re-validation adds PFE-T-4: `d675dc642` + `48472125a` on `qa-development-2026-ss`, which are `2e6b2eafc` + `d4da6de00` on `performance-refactor` |
| Auditor | Claude Code `opus` (T3). The Implementers were `akili-implementer` (`sonnet`), so author ≠ auditor |
| Inputs | `proposal.md`, `requirements.md`, `design.md`, `tasks.md`, `execution.md`. There is no `test-report.md`: the task-level evidence is in `execution.md` |
| AI Agent | no, so there is no eval gate |

## 2. Summary

| Area | Result |
|---|---|
| Task completion | PASS: 4/4 `[x]`, each with a Reviewer PASS. PFE-T-4 was added at the first validation |
| File existence | PASS |
| Build integrity | PASS (re-run after PFE-T-4) |
| Requirement coverage | PASS. F-1 is resolved; the 2 manual WARNs are deferred to dev |
| Code quality | PASS, with advisories |
| Design conformance | PASS after 3 doc corrections; design review WARN (W-3) |
| Test evidence | PASS for the automated checks; the manual checks are owed (W-1, W-2) |
| Constitution impact | none |

## 3. Task Completion

| Task | Status | Evidence | Result |
|---|---|---|---|
| PFE-T-1: server `resultIds` | `[x]` | Reds and 3 falsifiers; dev DB: 3 ids → 2 rows, `[]` → 7,039; 2 Reviewer lenses PASS | PASS |
| PFE-T-2: catalog extraction | `[x]` | Golden captured before the move (91 / 57); stub red; 2 falsifiers; full client Jest 716/716 | PASS |
| PFE-T-3: SP Export menu | `[x]` | Attempt 1 FAIL on setup-only reds; attempt 2 added 6 mutation reds; Reviewer PASS; P-8b owner-confirmed | PASS |
| PFE-T-4: keep only requested P25 versions (F-1) | `[x]` | Attempt 1 FAIL: the filter sat after the empty check, which made an RMQ poison message reachable (`results/CLAUDE.md` §6). Attempt 2 filters before the empty check, so the job fails with the ACKed "No rows were returned…" message. Red and falsifier quoted; Reviewer PASS | PASS |

The budget tripwire fired: about 1,100 LOC against about 330. The user accepted it on 2026-12-03 (`execution.md`).

## 4. File Existence

| File | Expected (design §1, tasks) | Result |
|---|---|---|
| `onecgiar-pr-server/src/api/results/dto/basic-report-filters.dto.ts` | M | PASS |
| `.../dto/basic-report-result-ids.util.ts` | not listed | PASS. The Reviewer ruled it a conformant narrowing ("the same check", design §5) |
| `.../results.service.ts`, `result.repository.ts`, `services/reporting-full-metadata-export.service.ts` + specs | M | PASS |
| `.../dto/reporting-metadata-export-job.payload.ts` | verify only | PASS (unchanged; the full DTO travels in the payload) |
| `onecgiar-pr-client/.../results-list/export/p25-export-columns.ts`, `.spec.ts`, `.golden.json` | new | PASS |
| `.../results-list-filters.component.ts` / `.spec.ts` | M | PASS (`const P25_` → 0) |
| `.../programme-results/programme-results.component.{ts,html,spec.ts}` + `CLAUDE.md` | M | PASS. The folder doc was re-stamped (client CLAUDE.md §10) |

## 5. Build Integrity

All of these were run by the auditor on 2026-12-03 with Node 20.

| Command | Result |
|---|---|
| Server `npx tsc --noEmit -p tsconfig.json` | exit 0 |
| Server eslint on the 8 changed files | exit 0 |
| `npm run migration:check` | "No pending migrations found", so PFE-N-1 holds |
| `git diff --name-only cdd77d9e5 HEAD -- onecgiar-pr-server/src/api/bilateral` | 0 files, so `/api/bilateral/*` is unchanged |
| Client `ng lint` on `programme-results/`, `results-list/export/`, `results-list-filters/` | All files pass |
| Client `npx ng build` | exit 0 |
| Full server Jest (from execution) | 1 failed, 422 passed. The failure is the pre-existing `qa-catalog.snapshot.spec.ts:430` |
| Full client Jest (from execution, run alone) | 716/716 suites, 15,776 tests |

## 6. Requirement Coverage

Coverage is checked clause by clause.

| Clause | Owner | Evidence | Result |
|---|---|---|---|
| R-1 menu with two items | T-3 | The template and the role test | PASS |
| S-1.1: CSV identical | T-3 | The existing `exportCsv()` specs are unchanged and green | PASS |
| S-1.1 BUT: no server call | T-3 | Clicking the CSV item calls `exportCsv`, and the POST spy is not called | PASS |
| S-1.2: Enter/Space, arrows, Escape returns focus | T-3 | The ArrowDown/Escape test, mutation (f) red, Home/End/Tab in the code | PASS. The real focus order is still owed as a manual check (W-2) |
| S-1.2 AND IT MUST: menu role and expanded state | T-3 | Mutations (e) and (e2) were red | PASS |
| S-2.1: the ids of the rows on screen | T-3 | The 5-row fixture (3 visible); falsifier A (`rows()`) was red | PASS |
| S-2.1 AND: the Excel has exactly those results | T-1, T-3, T-4 | Request side: the ids of the filtered rows. File side: `_fillRowsForP25` keeps only view rows whose `results_id` is requested. New Jest case: basic id 2, view ids 1 and 2 with the same code, so only id 2 is written | PASS (F-1 resolved). The real-file row count is still owed (W-1) |
| S-2.1 BUT: no program results hidden by a filter | T-1, T-3, T-4 | First pass: FAIL. The view is read by `result_code`, and 138 codes on dev have both a 2025 and a 2026 row. **Re-validation (auditor, dev DB):** requesting all 138 Reporting 2026 versions, the view returns 276 rows by code, and the new filter keeps **138, all Reporting 2026**. Sibling REL-T-2 case 2 now asserts the unmatched row is absent | PASS (F-1 resolved) |
| S-2.2: W3 included | T-3 | The fixture has a W3 row inside the 3 sent ids | PASS |
| S-2.3: toast, busy state, no double queue | T-3 | Falsifier B (Subject) red; success toast | PASS. The busy state shows on the trigger (spinner and `aria-busy`) because the menu closes on pick; the item is also `aria-busy` when reopened. Accepted per the P-7 pattern |
| S-2.4: error toast, usable again | T-3 | Mutation (b) red | PASS |
| R-3: reason as tooltip and to screen readers | T-3 | `title` plus an inline reason inside the menuitem (part of its accessible name) | PASS |
| S-3.1: mixed phases disabled, BUT CSV enabled | T-3 | Guard test; falsifier C red | PASS |
| Loading: disabled, no reason | T-3 | Mutation (a) red; `requirements.md` §6 table, verbatim | PASS |
| S-3.2: partial means only loaded rows plus the toast line | T-3 | Mutation (c) red | PASS |
| S-4.1: restricts rows | T-1 | Repository test; dev DB 3 → 2 | PASS |
| S-4.1 AND IT MUST: active and version rules still apply | T-1 | AND-joined after `r.is_active`; the inactive 12666 returned nothing | PASS |
| S-4.2: 400 on bad input or more than 5,000 | T-1 | Normalizer and enqueue tests; falsifiers B and C | PASS |
| S-4.2 BUT: empty or absent behaves as today | T-1 | Guarded by `resultIds?.length`; dev DB `[]` → 7,039 rows | PASS |
| PFE-N-1: no migration, bilateral unchanged | all | §5 above. The PR text must state it | PASS (PR line owed, W-4) |
| PFE-N-2: bound parameters | T-1 | Falsifier A (interpolation) red; security lens PASS | PASS |
| PFE-N-3: existing tokens, bilateral pattern, keyboard | T-3 | The P-7 side-by-side in `execution.md`; no hex | PASS. The visual check is still owed (W-3) |
| PFE-N-4: coverage gates | all | Not measured locally; every new branch has tests; CI enforces | WARN (W-5) |

## 7. Linting & Code Quality

Lint is clean (§5). The 4R findings below are **advisory**, carried from `execution.md` and from this audit.

| Lens | Finding |
|---|---|
| Resilience | The RMQ consumer's `isValidationError` list does not cover the new `resultIds` 400 messages. A hand-published bad payload would be nack-requeued in a loop. Both T-1 reviewers raised it |
| Reliability | Nest validation errors put an array in `err.error.message`, so the SP toast falls back to generic text and hides the reason (for example, more than 5,000 ids) |
| Readability | The partial toast says "loaded" where "shown" is meant, because N is the filtered count. It conforms to the S-3.2 wording |
| Resilience | There is no client-side 5,000 pre-check. The server's 400 becomes an error toast |
| Risk | A row with no `phaseYear` counts as non-P25, so P25 rows plus one such row show the mixed reason |
| Reliability | The exported catalog constants can be mutated. `readonly` / `as const` typing is a candidate |
| Risk | Duplicate ids are not de-duplicated, and they count toward the 5,000 cap |
| Readability | The `whereOf` test helper relies on `lastIndexOf('WHERE')` |

## 8. Design Conformance

| Check | Result |
|---|---|
| PFE-DD-1: send ids | PASS |
| PFE-DD-2: shared catalog | PASS. The golden test proves the drawer is unchanged |
| PFE-DD-3: P25 = 2025–2030 | PASS. P-8b was owner-confirmed |
| PFE-DD-4: bilateral menu reused | PASS. The side-by-side is in `execution.md`, and each deviation follows a client hard rule |
| PFE-DD-5: CSV becomes a menu | PASS. The CSV specs are unchanged and the `:422` text was updated |
| §5: validation in the normalizer and at enqueue | PASS |
| §6.3: state, toasts and `PrToastService` | PASS |
| Proposal intent: screen = file, W3 included, email delivery | PASS (F-1 resolved by PFE-T-4) |
| **Cross-document figure check** | **Corrected.** Design §1A said "12 verified, 1 UNVERIFIED", but the table lists 13 verified premises (P-1 to P-13) plus P-8b. It now says 13, and records that P-8b was settled during execution. A forward grep of `12 verified` found only that line, and nothing cites the count |
| §6.1 wording | **Corrected.** It said "four lists … and one function"; the module ships the four lists plus the `s7` prefix map, `expandP25Columns` and `defaultP25ExportColumns`. The design text now matches. `tasks.md:55` ("one function under a golden test") describes the review scope, so it is still true and was left unchanged |
| P-8b ledger row | Updated from UNVERIFIED to owner-confirmed, citing `execution.md` |

### Design Review (UI)

| Item | Value |
|---|---|
| Direction | Reuse: the shipped bilateral Export menu (design Document Control, PFE-DD-4). There is no new visual direction |
| `impeccable-bridge` skill source / engine | Not run in this validation. The app was not running locally, and the screen is an existing surface with a copied pattern |
| Detector scan matrix | `Unevaluated (no running app; engine not invoked)` |
| Evidence available | The markup, role and token side-by-side against P-7 (`execution.md`); hard rules 1, 4, 6, 8, 20 and 21 were checked by the Reviewer |
| Gate | **WARN (W-3):** there was no live visual or first-visit check. It is owed at the dev pass, at 1280 px and 1024 px |

## 9. Test Evidence Summary

| Layer | Evidence | Result |
|---|---|---|
| Server Jest | 344/344 in the targeted suites (Leader re-run); full run green except the pre-existing failure | PASS |
| Dev DB | 3 ids → 2 rows; `[]` → 7,039. Re-validation: 138 requested 2026 versions → 276 view rows by code → 138 kept, all Reporting 2026 | PASS |
| Client Jest | Catalog golden; SP 152/152; full run 716/716 | PASS |
| Mutation reds | T-1 A–C, T-2 ×2, T-3 A–C and (a)–(f) | PASS |
| Manual dev export (row count = page count, Lead Center present) | Not run | WARN (W-1), accepted, deferred to dev |
| Manual keyboard pass and visual check at 1280/1024 | Not run | WARN (W-2, W-3) |

## 10. Agent Guide / Constitution Impact

There are no `## Constitution Impact` blocks. The new client folder `results-list/export/` has no guide, and the Reviewer confirmed no folder `CLAUDE.md` is needed. The `programme-results/CLAUDE.md` was updated in the task commit. No sync is pending.

## 11. Remediation

| ID | Finding | Level | Recommendation |
|---|---|---|---|
| **F-1** | The P25 path pulled the other phase's version of every exported result code (138 codes on dev), so the Excel could hold rows hidden by the page's phase filter. This broke S-2.1 AND/BUT. **Resolved** by PFE-T-4 (`d675dc642`), re-verified on the dev DB (276 → 138 rows, all from the requested phase) | ~~FAIL~~ **resolved** | **Fix (recommended):** in `_fillRowsForP25`, keep only view rows whose `results_id` is in the basic rows. The `leadCenterByResultsId` map from the sibling spec already holds those ids. Add a server Jest case with two view rows sharing a code, only one requested, and only that one written. About 10 LOC plus a test, as a new task PFE-T-4 that you approve. It also fixes the same pre-existing over-inclusion in the Results Center P25 export (sibling design G-2). **Alternative:** accept the risk and document it. That is not recommended, because it contradicts the spec's core promise (screen = file) |
| W-1 | The manual dev export was not run | WARN, accepted (user, 2026-12-03) | After deploy: export from a 2026-filtered SP page and compare the Excel rows with the page count, then check Lead Center |
| W-2 | The manual keyboard pass was not run | WARN, accepted | Do it with W-1 |
| W-3 | The UI design gate was not run live | WARN, accepted | Visual check at 1280 / 1024 px with W-1 |
| W-4 | The PR line for PFE-N-1 | WARN | The PR description must state that `/api/bilateral/*` is unchanged |
| W-5 | Coverage was not measured locally | WARN | CI enforces it |
| — | Design figure count, §6.1 wording, P-8b row | fixed | Corrected in this validation |

## 12. Archive Readiness Recommendation

**Ready to archive (re-validation, 2026-12-03).**
- All 4 tasks are `[x]` with a Reviewer PASS, and F-1 is resolved and re-verified on real data.
- W-1 to W-3 (the real export, the keyboard pass, the visual check at 1280/1024) were **accepted by the user and deferred to dev after deploy**. W-4 (the PR line) and W-5 (coverage in CI) stay as follow-ups.
- Pending for the archive's kaizen entry: the archived `lead-center` design REL-DD-2 still says "Unmatched → `''`", but unmatched view rows are now dropped. Apply the correction on `staging`; do not edit the archive from this branch.

Re-validation checks, run by the auditor:
- Server tsc: exit 0.
- eslint on the two changed files: exit 0.
- `src/api/results` Jest: 139 suites, 2,883 tests.
- `git diff e7e051516 HEAD -- onecgiar-pr-client`: empty, so the client is unchanged since the first pass.
- DB check: 276 → 138 rows.

```text
/akili-archive changes/complete-metadata-export/program-full-export
```
