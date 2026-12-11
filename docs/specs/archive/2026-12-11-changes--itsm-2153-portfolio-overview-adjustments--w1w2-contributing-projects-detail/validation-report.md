# Validation Report — Projects behind the W3/Bilateral KPIs (ITSM-2153, child 2)

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail` |
| Validated | 2026-12-11, at HEAD `d67c5bb50` (branch `feature/itsm-2153-contribution-requests-export`) |
| Validator | Claude Opus 5.5 (T3). The Implementers were `akili-implementer` (T2), so author ≠ auditor |
| Inputs | `requirements.md`, `design.md`, `tasks.md`, `execution.md`, `judgment.md`; no `test-report.md` |
| AI Agent / Deliverable | no / software |

## 2. Summary

**Verdict: PASS WITH WARNINGS. Archive-ready.**

| Area | Result |
|---|---|
| Tasks | PASS: WCP-T-1..T-3 are `[x]`, each with a Reviewer PASS, a non-author re-run and recorded reds |
| Build integrity | PASS |
| Requirement coverage | PASS: WCP-R-1..R-4 and NFR-1..7 each have a gate; the HITL on prtest confirmed same N, timing and keyboard |
| Design conformance | PASS with 2 documented deviations (WARN) |
| Open WARNs | 5 |

## 3. Task Completion

| Task | Status | Attempts | Evidence |
|---|---|---|---|
| WCP-T-1 Server rule, reads, endpoint | PASS `[x]` | 1 | Falsifier 1 red observed at baseline; 261 tests; eslint and build clean |
| WCP-T-2 Client API, types, builders | PASS `[x]` | 2 | Attempt 1 FAIL (S-4.1 hyperlink had to be on the code cell), fixed and verified with a real-exceljs read-back |
| WCP-T-3 Client UI | PASS `[x]` | 2 | Attempt 1 FAIL (falsifier 3 could not catch stale rows); attempt 2 mutation-traced M1–M3. HITL on prtest 2026-12-11 PASS |

## 4. File Existence

All files named in the tasks exist, in commits `88b941169`, `65619c33c` and `00f945f96` (19 code files, +1,687/−28):
- **Server:** `clarisa-projects.repository.ts` + spec; `results-framework-reporting.{service,controller}.ts` + specs; `dto/portfolio-bilateral-project-list.dto.ts` (new); `dto/portfolio-bilateral-projects.dto.ts`.
- **Client:** `portfolio-bilateral-projects.interface.ts`, `results-api.service.ts` + spec, `export-tables.service.sheets.spec.ts`, `projects-block/projects.list.ts` + spec (new), `projects-block.component.{ts,html,spec.ts}`, `portfolio-overview.copy.ts`, folder `CLAUDE.md`.

No file under `api/bilateral` changed (0 in the diff).

## 5. Build Integrity

| Check | Result |
|---|---|
| Server Jest (validator, HEAD): `clarisa-projects.repository\|results-framework-reporting.(service\|controller)` | PASS: `4 passed / 264 passed` |
| Client Jest (validator, HEAD): `projects-block\|projects.(list\|charts\|format)\|results-api.service\|export-tables` | PASS: `7 passed / 497 passed` |
| Lint and build | PASS. Server eslint and `nest build` passed in T-1; client `ng lint` and `npm run build` passed in T-3 (production tree unchanged since); CI run 48789958892 green on `performance-refactor` |
| Deployed check | prtest build of 2026-12-11 13:27 GMT |

## 6. Requirement Coverage

| Requirement | Scenarios and clauses | Result | Evidence |
|---|---|---|---|
| WCP-R-1 Discontinued rule | S-1.1 (not counted, not listed), S-1.2 (· BUT must NOT show the Discontinued result) | PASS | T-1 F1 (SQL and params, red at baseline) and F3 (list = totals); results read uses the same predicate |
| WCP-R-2 Open a KPI as a list | S-2.1 (N rows · fallbacks · AND IT MUST same N), S-2.2, S-2.3 (· AND IT MUST `aria-expanded`), S-2.4 (· BUT no stale rows), S-2.5, S-2.6 (50 + Show all · BUT export never capped) | PASS | T-1 F3/F5; T-2 F4; T-3 F1–F5. HITL: 991/991, 136/136, 14/14, `aria-expanded` toggling, Show all |
| WCP-R-3 Scope | S-3.1 (portfolio-wide · caption), S-3.2 (· BUT no phase-A rows under B) | PASS | T-3 F3/F3b/F3c with deferred responses and mutation trace |
| WCP-R-4 Export | S-4.1 (pair rows · code cell hyperlink), S-4.2, S-4.3 (name · busy · BUT no second file) | PASS | T-2 F2/F3/F5/F6 and the real-exceljs case; T-3 F6 (`aria-busy`, disabled). HITL: the W1/W2 file had 20 pair rows for 14 projects, and the code cells were links |
| NFR-1 admin guard | — | PASS | Controller spec reads `@Roles` and `ValidRoleGuard` metadata (T-1 F7) |
| NFR-2 copy | — | PASS | All strings in `portfolio-overview.copy.ts` |
| NFR-3 no logging | — | PASS | 0 `console.` in the block's non-spec files; server logs only the error code |
| NFR-4 first paint | — | PASS | T-3 F1: 0 list calls until a KPI opens |
| NFR-5 bilateral unchanged | — | PASS | Diff check |
| NFR-6 coverage | — | PASS | CI coverage gate green |
| NFR-7 speed (P-10) | — | PASS | prtest: the mapped list (991) opened in 417 ms; the export built in 165 ms (W1/W2) |

## 7. Linting & Code Quality

Lint is clean. **Advisory (4R, carried from `execution.md`):**
- **T-1:**
  - The spec's count regex lost its escaped dot.
  - `ORDER BY rbp.project_id` sorts by id, which is harmless because the service regroups.
  - A null project code sorts first.
  - The lead code `MIN(official_code)` is not trimmed (it matches the facts query).
- **T-2:**
  - The header keys could be typed strictly.
  - The `Link` column repeats the hyperlink that is already on the code cell.
- **T-3:**
  - A mutation that removes only the `'cancel'` emit survives, because the version guard hides it; the stale request would not be aborted.
  - Some M3 reds are TypeErrors rather than assertions.
  - `afterEach` uses `http.match` instead of `verify()`.
  - The chevron is drawn with CSS borders instead of `lucideChevronDown`.

## 8. Design Conformance

| Item | Result | Note |
|---|---|---|
| DD-1..DD-7 (endpoint, shared mapped helper, DISTINCT read, lazy fetch with per-version cache, 50 + Show all, export pattern) | PASS | Implemented as designed |
| Design §4 listed "toggle aria labels" as copy keys | WARN (documented deviation) | Not added: the card content is the accessible name, and an `aria-label` would hide the figures. Accepted by the Reviewer; recorded in `execution.md` |
| WCP-R-4 says "each open KPI list SHALL offer" an export | WARN (documented deviation) | The button shows only when the list is ready and N > 0, as in child 1. For N = 0 there is nothing to export. Recorded in `execution.md` |
| Execute-time spec edit (`r.status_id` count 5 → 6) | PASS | Recorded and carried to the Reviewers |

**Cross-document figures:**
- Requirements NFR-7 said "~1,000 projects, UNVERIFIED". TEST shows 991 mapped, which is consistent.
- The proposal's "35" is the PROD figure seen by the reporter. TEST shows 14 after the Discontinued rule. Different environments, and both are stated as such in the ticket reply ("may be slightly lower").
- No contradiction across the documents.

**Proposal alignment:** P3 ("where are the details?") is answered for all three KPIs (OQ-4 default). R-1 is applied.

**Design review (UI):**
- `impeccable-bridge` was not run in this validation, so detector rows are unevaluated (engine not run).
- The UI reuses the block's card and the child-1 export look, with tokens only (no hex), as T-3's Reviewer checked.
- Checked on prtest: 1280 px layout and keyboard.
- Not checked: the 390 px first visit. Design gate: **WARN (unverified at 390 px)**.

## 9. Test Evidence Summary

| Kind | Evidence |
|---|---|
| Server unit | 264 green at HEAD (4 suites), including the Discontinued SQL falsifier and the same-fixture list = totals |
| Client unit/component | 497 green at HEAD (7 suites), including deferred-response stale-row tests with mutation traces |
| Real-library | exceljs read-back of the W1/W2 hyperlink cell |
| Manual (HITL, prtest 2026-12-11) | Same N on all 3 KPIs, 417 ms mapped list, W1/W2 xlsx read in-page, Enter opens the panel. The 3 files the owner later uploaded were checked: 991, 136 and 20/14 rows, with Yes counts 136/14 equal to the KPIs |
| Not run | 390 px |

## 10. Agent Guide / Constitution Impact

- The folder `portfolio-overview/CLAUDE.md` "W3/Bilateral projects" section was updated and re-stamped in T-3, so it is not stale.
- No `## Constitution Impact` note.
- The new admin endpoint `GET portfolio/bilateral-projects/list` is documented in Swagger (`@ApiOperation`). No TRD change is required, because it is a read under an existing module.

## 11. Remediation

| # | Level | Item | Action |
|---|---|---|---|
| W-1 | WARN | 390 px not checked | Phone-width pass later |
| W-2 | WARN | No toggle `aria-label` (design §4) | Accept; the deviation is better for accessibility |
| W-3 | WARN | Export hidden for an empty list (WCP-R-4 wording) | Accept; it matches child 1 |
| W-4 | WARN | Budget overrun: ~1,714 LOC against the ~1,500 tripwire | Accepted by the owner 2026-12-11 |
| W-5 | WARN | Release steps: staging → master PR (`/api/bilateral/*` unchanged), PROD deploy, confirm the new PROD W1/W2 value | Release on 2026-12-12 |

No FAIL.

## 12. Archive Readiness Recommendation

**Ready to archive.** All tasks are `[x]`, there is no FAIL, and the WARNs are accepted or are release steps.

```text
/akili-archive changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail
```
