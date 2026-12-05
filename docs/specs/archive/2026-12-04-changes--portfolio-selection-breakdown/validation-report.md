# Validation Report — Portfolio overview: breakdown of the selected W3/Bilateral results (PSB)

## 1. Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/portfolio-selection-breakdown` |
| Ticket | INC-169538 (Freshservice, Nicoleta Trifa) |
| Validated on | 2026-12-04, branch `qa-development-2026-ss` |
| Validator | `/akili-validate`, T3 (opus); the implementer was sonnet and the tester was opus in a separate session |
| Inputs | proposal, requirements, design, tasks, execution, judgment, test-report |

## 2. Summary

**Verdict: PASS with 4 WARN. Archive-ready.** There is no FAIL. The code is on `origin/master`, so it is in production.

| Result | Count |
|---|---|
| PASS | 12 |
| WARN | 4 |
| FAIL / BLOCKED | 0 |

Code commits `4162b5e46` (PR 1), `938062578` (PR 2) and `02cdd58df` (PR 3) are on `origin/master`, `origin/staging`, `origin/performance-refactor` and `origin/qa-development-2026-ss`.

## 3. Task Completion

| Task | Status | Result |
|---|---|---|
| PSB-T-1 … PSB-T-7 | all `[x]`, PASS on attempt 1, 0 Reviewer FAIL | PASS |
| §6 Rollout: PRs, CI, HITL, ticket reply | checkboxes unticked. The code reached master, but the PRTest HITL check and the ticket reply are not recorded | WARN (W-1, W-4) |

The §3 "Definition of done" bullets are template checklists, not open tasks.

## 4. File Existence

| Expected (design §6) | Found |
|---|---|
| Origin dimension in filters, service, chips and detail filters | `filter-bar`, `detail-filters`, `results-detail(.rows)`, `centers-block` reference `'origin'`; `portfolio-overview.service.ts:569` `toggleFromW3Block` |
| Breakdown aggregate and component | `components/selection-breakdown/selection-breakdown.{aggregate,component}.ts` and `.html` |
| Copy | `internationalization/portfolio-overview.copy.ts` ("Submitted / Pending review") |
| Results Center comma status | `results-list.component.ts:404` `.split(',')` |
| Integration suite | `portfolio-selection-breakdown.integration.spec.ts` |

PASS.

## 5. Build Integrity

| Check | Result |
|---|---|
| `npx jest src/app/pages/result-framework-reporting/pages/portfolio-overview <results-list> --silent --reporters=summary --no-coverage --maxWorkers=2` (re-run 2026-12-04) | 29 suites, **871 passed / 871**: PASS |
| `npx ng lint --quiet` (re-run 2026-12-04) | All files pass linting: PASS |
| `npx ng build` | exit 0 at execute time (execution.md), not re-run |
| Whole-client Jest | Never completed locally (killed for low memory); the code reached master through CI | WARN (W-2) |

## 6. Requirement Coverage

Primary evidence: test-report.md §7. Every clause, including all `BUT` and `AND IT MUST` clauses, has a test.

| Requirement | Scenarios | Result |
|---|---|---|
| PSB-R-1 Origin global filter | 1.1–1.4 (incl. 1.2 BUT) | PASS |
| PSB-R-2 Centers block writes the selection | 2.1–2.5 (incl. 2.2 BUT, 2.3 BUT, 2.5 BUT / AND IT MUST) | PASS |
| PSB-R-3 "Submitted / Pending review" | label, 3.1 (+BUT) | PASS |
| PSB-R-4 Breakdown | 4.1–4.3, 4.5–4.7 PASS; 4.4 content PASS, the **≤ 160 px** cap not measured | PASS / WARN (W-1) |
| PSB-R-5 Nothing else moves | parity + "Not affected by: Origin" | PASS |
| NFR performance / a11y / i18n / security | no new request (integration), `aria-pressed`, copy file, route unchanged | PASS (visible focus ring is in W-1) |

No eval gate (`AI Agent` not set).

## 7. Linting & Code Quality

Lint is clean. 0 Reviewer FAIL in 7 tasks.

**4R advisory (does not affect the verdict):**
- Risk: P-12 (W3 `lead_center` equals the CLARISA acronym on real data) was never checked on real data. If it is false, Center entries render as non-clickable (they degrade safely, S-4.2) rather than producing wrong counts.
- The T-3 reviewer advisory (`centers-not-affected` testid used twice) is not recorded as fixed. Cosmetic.

## 8. Design Conformance

| Item | Result |
|---|---|
| DD / OD-1 decisions | Implemented as designed. Execute-time edits (prefixed chip label) are recorded and owner-approved (execution.md §3) |
| Budget | 7/7 tasks · ~2,000 LOC against ~1,250 (+60%) · 7/9 rounds. Overrun accepted by the owner | WARN (W-3) |
| Cross-document figures | The Premise Ledger "19 verified, 1 refuted" is consistent across tasks.md and design.md. Test-report counts (19 tests; 25 suites / 744) are consistent with today's re-run (29 suites with results-list) |
| Folder `CLAUDE.md` | `PO/CLAUDE.md` updated in T-5 with `Verified:` re-stamp (task criterion `[x]`) |

## 9. Test Evidence Summary

Test-first author tests with falsifier mutations (execution.md), plus a 19-test page-level integration suite (test-report §5). 0 PRODUCT_BUG.

## 10. Agent Guide / Constitution Impact

No `## Constitution Impact` notes. `PO/CLAUDE.md` was kept in sync in T-5. Pending on `staging` (execution.md): `akili doctor --agents --fix`.

## 11. Remediation

| ID | Severity | Finding | Action |
|---|---|---|---|
| W-1 | WARN | PRTest/PROD browser check never recorded: Nicoleta's path at 1280/390 px, empty card ≤ 160 px, visible focus ring, the `status=3,5` link, P-12 Center clickability | The owner runs it on PROD (the code is live). Failures go to a follow-up ticket |
| W-2 | WARN | Whole-client Jest not completed locally | Covered by CI on the merged PRs |
| W-3 | WARN | LOC +60% over budget (spec rewrites in T-3, copy and specs in T-7) | Accepted by the owner; kaizen recurrence |
| W-4 | WARN | INC-169538 reply to Nicoleta not recorded as sent (tasks.md §6) | Owner sends it: what changed, PSB-A-1/A-2, PSB-OQ-1 |

## 12. Archive Readiness Recommendation

**Archive-ready.** All tasks are `[x]`, there is no FAIL, and the WARNs are accepted or owned by the owner outside the repo.

```text
/akili-archive changes/portfolio-selection-breakdown
```
