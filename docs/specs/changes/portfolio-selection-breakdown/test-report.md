# Test report — Portfolio overview: breakdown of the selected W3/Bilateral results (PSB)

> **Answer first:** **PASS.** Every scenario of PSB-R-1 to R-5 has automated evidence. The new page-level integration suite (19 tests, real service and real child components) passed, and so did the author tests from `/akili-execute`. No product defect was found. Two items stay open: the layout checks (160 px empty card, 390 / 1280 px, visible focus ring) need the PRTest browser check, and the whole-client Jest run has not finished on this host (killed for low memory).

## 1. Document Control

| Field | Value |
|---|---|
| Spec path | `changes/portfolio-selection-breakdown` |
| Ticket | INC-169538 |
| Date | 2026-11-30 |
| Branch | `qa-development-2026-ss` (uncommitted working tree) |
| Leader | Claude Code session, `claude-opus-5-5` (T1) |
| Tester | `akili-tester` wrapper, model overridden to `opus` (the Implementer wrapper is `sonnet`; author ≠ tester) |
| Status | PASS, pending the HITL check and the whole-client Jest run |

## 2. Summary

| Item | Value |
|---|---|
| Suites run | 1: frontend integration (Jest, page-level) |
| Testers spawned | 1, inline: none |
| New tests | 19 in `onecgiar-pr-client/src/app/pages/result-framework-reporting/pages/portfolio-overview/portfolio-selection-breakdown.integration.spec.ts` |
| Author tests cited, not rewritten | T-1 to T-7 specs (see §7) |
| Product bugs | 0 |
| Tester inner loop | 2 of 3 attempts: attempt 1 failed on a wrong import name (`PortfolioFilterBarComponent` → `FilterBarComponent`), a test defect |
| Leader decisions | One suite only. The author TDD tests already cover the units. The remaining risk was in how the real components work together on the page. Backend: none (client only). E2E (Cypress): not planned. The layout defect class has no jsdom gate, so the owner's PRTest browser check covers it instead (tasks.md §6). Skills: `angular-developer`. Effort: `medium`. |
| Lookup notes (Tester) | The Centers block test ids are `status-tile-<status id>`. The page's own status tiles use `status-tile-<slot key>`. Every Centers query is scoped to `[data-testid="portfolio-centers-block"]`. |

**Mocks in the new suite:** only the network edges. These are `ApiService` (page rows, dimensions map), `BilateralApiService` (Centers feed), `CentersService`, `PhasesService` (open P25 phase, id 36) and `Router`. Presses are real DOM `.click()` calls. Expected values are inline literals taken from `requirements.md`.

## 3. Backend Unit Tests

Not applicable. Client-only change: no server, payload or migration.

## 4. Frontend Unit Tests

The author tests from `/akili-execute` were written test-first, and each task's falsifier mutation turned red before it was reverted (`execution.md`).

| Command (from `onecgiar-pr-client/`) | Result |
|---|---|
| `npx jest src/app/pages/result-framework-reporting/pages/portfolio-overview --maxWorkers=1` (after T-7) | 25 suites, 744 tests passed |
| `npx jest results-list.component.spec.ts results-list.viewport.spec.ts --maxWorkers=2` (T-4) | 2 suites, 106 tests passed |
| `npx jest .../selection-breakdown .../portfolio-overview.component.spec.ts --maxWorkers=1` (after the T-7 advisory fixes) | 3 suites, 113 tests passed |
| `npx ng build` | exit 0 |
| `npx ng lint --quiet` | exit 0 |

## 5. Integration Tests

| Command | Result |
|---|---|
| `npx jest src/app/pages/result-framework-reporting/pages/portfolio-overview/portfolio-selection-breakdown.integration.spec.ts --silent --maxWorkers=1 --no-coverage` (Tester, then re-run by the Leader) | 1 suite, **19 passed / 19** |
| `npx ng lint --lint-file-patterns <file> --quiet` | All files pass linting |

## 6. E2E Tests

Not run. No Cypress test pins these hooks (P-14: 0 hits). The critical journey (Nicoleta's path) is proven at page level in §5. Its visual and layout side is the PRTest HITL check (§9).

## 7. Coverage & Traceability

| Requirement | Scenario | Test Type | Test File or Command | Result | Gap or Notes |
|---|---|---|---|---|---|
| PSB-R-1 | 1.1 | Integration + unit | integration › "S-1.1"; `portfolio-filters.spec.ts`, service spec | PASS | Filtered total = deck "New" (7). The deck, status segments, typology and Results detail all agree. The chip reads "Origin" / "New". URL `origin=new`. |
| PSB-R-1 | 1.2 (+BUT) | Integration + unit | integration › "S-1.2", "S-1.2 BUT"; filters spec | PASS | The URL restores origin, status and funding and writes them back. `origin=foo` is dropped. |
| PSB-R-1 | 1.3 | Integration + unit | integration › "S-1.3"; filters spec falsifier (e) | PASS | New + Replicated = no narrowing |
| PSB-R-1 | 1.4 | Unit (author) | page spec "Centers block wiring" (e); filters spec `resultsCenterLinkable`; Centers spec (g) | PASS (cited) | — |
| PSB-R-2 | 2.1 | Integration (DOM) + unit | integration › "S-2.1 Nicoleta"; page spec (a) | PASS | One `selection.set` per press. Strip shows 3 chips. Results detail ids [1, 2, 3]. New, tile 3 and tile 5 pressed. The breakdown agrees. |
| PSB-R-2 | 2.2 (+BUT) | Integration (DOM) + unit | integration › "S-2.2"; Centers spec (b), (c) | PASS | Tiles keep every status count. With origin = New they become the New counts, while the card still shows Replicated. |
| PSB-R-2 | 2.3 (+BUT) | Integration (DOM) + unit | integration › "S-2.3"; page spec (c); Centers spec (d) | PASS | Clear keeps Program, Project, Center, Typology and the Funding added by OD-1 |
| PSB-R-2 | 2.4 | Integration + unit | integration › "S-2.4"; Centers spec (a) | PASS | A status set from the top bar presses tiles 3 and 5 |
| PSB-R-2 | 2.5 (+BUT, AND IT MUST) | Integration (DOM) + unit | integration › "S-2.5"; service spec falsifiers (c), (d) | PASS | One write. Turning a value off never changes Funding. |
| PSB-R-3 | Option / chip label | Integration + unit | integration › "S-2.1" (chip "Submitted / Pending review"); filters spec; detail-filters spec | PASS | — |
| PSB-R-3 | 3.1 (+BUT) | Unit (author) | page spec "Centers block wiring" (d) `status: '3,5'`; results-list "?status= as a comma list" | PASS (cited) | The single-id link is unchanged (existing `status: '2'` spec green) |
| PSB-R-4 | 4.1 (AND IT MUST) | Integration + unit | integration › "S-4.1 AND IT MUST"; aggregate spec | PASS | Center and P/A sums = W3 rows (3 of 4). W1/W2 excluded. |
| PSB-R-4 | 4.2 (+BUT) | Integration (DOM) + unit | integration › two "S-4.2" tests; component spec (a), (b) | PASS | Center, P/A and Project clicks toggle the page filter. Empty buckets are plain rows. |
| PSB-R-4 | 4.3 | Integration + unit | integration › "S-4.3"; component spec | PASS | The note text is present. The contribution behaviour is proven by the CIAT click: Results detail [1, 2]. |
| PSB-R-4 | 4.4 | Integration + unit | integration › "S-4.4"; component spec (c) | PASS | Title plus one line only. **The 160 px cap is HITL.** |
| PSB-R-4 | 4.5 (+BUT) | Integration + unit | integration › two "S-4.5" tests; aggregate spec; component spec (e) | PASS | Loading shows the loading line. Error shows "Unavailable". Center and P/A counts still render. |
| PSB-R-4 | 4.6 | Integration + unit | integration › "S-4.6"; aggregate spec (count order ≠ A→Z) | PASS | — |
| PSB-R-4 | 4.7 | Unit (author) | component spec (d) | PASS (cited) | — |
| PSB-R-4 | Placement before Results detail | Unit (author) | page spec "Selection breakdown wiring" (f) | PASS (cited) | — |
| PSB-R-5 | No filter → figures unchanged | Integration + unit | integration › "no filter"; service spec parity; Centers parity cases | PASS | — |
| PSB-R-5 | "Not affected by: Origin" hints | Unit (author) | `portfolio-filters.spec.ts:511-513`; `centers-block.component.spec.ts:837` | PASS (cited) | — |
| NFR | Performance: no new request | Integration | integration › "NFR performance" | PASS | No extra request on load or on interaction. A relative proof: no pre-change count was recorded. |
| NFR | Accessibility | Unit (author) | component spec (`aria-pressed`, focus-ring class, `aria-expanded`); Centers spec (e) `aria-disabled` | PASS | The visible focus ring is HITL |

**Negative and strict clauses mapped:** S-1.2 BUT, S-2.2 BUT, S-2.3 BUT, S-2.5 BUT / AND IT MUST, S-3.1 BUT, S-4.1 AND IT MUST, S-4.2 BUT and S-4.5 BUT all have a test (table above).

## 8. Remediation

No failure to fix. Before the commits:

1. Run the whole-client Jest with `--maxWorkers=1` once host memory allows. The run was killed three times by Claude Code for low system memory (other sessions' processes). Expected result: only the 3 known unrelated suites fail (`general-interceptor`, `impact-level-info`, `quality-assurance`). CI runs it again on the PRs.

## 9. Accepted Gaps

| Gap | Why not automated | How it closes |
|---|---|---|
| Empty breakdown card ≤ 160 px (S-4.4) | jsdom has no layout | PRTest: `getBoundingClientRect().height` with Funding = W1/W2 |
| 390 px / 1280 px layout of the breakdown and Centers block | jsdom has no layout | PRTest screenshots under `evidence/` |
| Visible focus ring; disabled look of Centers controls | Visual only | PRTest, keyboard Tab |
| `status=3,5` opening Results Center on statuses 3 and 5 in a real browser | Cross-page navigation, covered by unit tests on both sides | PRTest click on the strip link |
| P-12: W3 `lead_center` equals the CLARISA acronym on real data | Needs real data | PRTest: CIAT / IRRI entries are clickable. If not, they degrade to non-clickable (S-4.2) |
| Whole-client Jest | Host memory | §8 step 1, or CI |
