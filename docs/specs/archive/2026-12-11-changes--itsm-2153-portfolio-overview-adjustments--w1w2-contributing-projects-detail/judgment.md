# Judgment Day — w1w2-contributing-projects-detail (design review)

| Field | Value |
|---|---|
| Target | `requirements.md` + `design.md` of this folder, repo at `28a7308ff` (spec files uncommitted) |
| Mode | `/akili-specify` Step 2.5 — Review Design |
| Judges | 2 blind read-only judges (A, B), model `sonnet` (author `opus`: author ≠ auditor) |
| Round | 1 |
| Date | 2026-12-10 |

## Premise Ledger attack

Both judges reproduced at source:
- **P-1..P-4 and P-8:** reproduced by both judges.
- **P-5:** counts match.
- **P-6:** B counts **14** files, not 13 (the controller spec is missing). A did not re-run it.
- **P-7, P-9:** partly or not re-run.
- **P-10 (UNVERIFIED):** not refuted; stays on the HITL check.

No contradicted premise and no non-reproducing citation. One depended-on premise has no row: the cardinality of the lead P/A join (J-3).

## Merged findings

Severe confirmed by both: **0**. Severe suspect: **0**. Contradictions: **0**.

| ID | Sev | Judges | Finding | Proposed fix |
|---|---|---|---|---|
| J-1 | warning | A-1, B-1 | §10.1 names only `repository.spec.ts:147`. The predicate change also breaks `:152` (status_id count 4→5), `:158` (`?` count 12→13) and the params `toEqual` (`:87-88`). Adding name columns breaks the mapping `toEqual` (`:182`). The test at `:145-153` ("applies no status filter to the W1/W2 probe") inverts its meaning | List every spec edit in T-1. Rewrite and retitle the test |
| J-2 | warning | A-2, B-1 | Stale "no status filter" prose: `controller.ts:359` (`@ApiOperation`), the repository bind-order docblock (`repository.ts:82-84`), and the client help copy. None is mapped to a file or task | Add them to §4 and assign them to T-1 and T-3 |
| J-3 | warning | A-4, B-2 | The W1/W2 results read does not say what 0 or 2 lead rows, or duplicate project links, do. That can inflate S-4.1 rows or drop a result | LEFT JOIN for the lead, with one lead per result (`MIN` sub-select), and `DISTINCT` on (project, result). Fixtures for duplicate links and no lead. Add a premise row |
| J-4 | warning | A-7, B-3 | S-2.1 says "exactly N projects", but the design caps the panel at 50 with "Show all (N)" | Requirements gain the cap: the heading shows N, the panel shows 50, "Show all" reveals N. Add a scenario and a test id |
| J-5 | warning | A-5, B-5 | `resultUrl(code, versionId, origin)` needs an origin and a version, and their source is unstated. `statusName` can be null. `resolveProjectOwnerCenter` returns `{code, institutionId}` with no acronym | §9: builders take `{versionId (from response), origin (window.location.origin)}`; `statusName: string \| null` with a fallback; acronym through `centerIndex` as `service.ts:1200-1206` |
| J-6 | warning | A-3 | Adding the two TEXT columns to `getPortfolioProjectFacts` makes every page load pay for project names (against NFR-4) | Read code and name in the list-only query for the mapped ids. The facts row stays as is |
| J-7 | warning | B-4 | P-6 says 13 files; the grep gives 14 (`controller.spec.ts`) | Fix P-6 and DD-3; the controller spec goes in §4 |
| J-8 | suggestion | A-6 | No test pins "list W1/W2 project set = `totals.w1w2Contributors`". A project with `hasW1w2` and empty results is possible | A service test on the same fixture. Rule: such a project still appears, with an empty results list |
| J-9 | suggestion | B-7 | DD-3 states "about 1,000" as fact. The Retry copy is not listed. The controller guard assertions are not tied to a task. Budget margin is thin | Reword DD-3. List the copy keys. T-1 asserts the roles and guard metadata. Re-size the budget |
| J-10 | suggestion | A-8, B-6 | Existing specs select `[data-testid=projects-kpi-w1w2] [data-testid=projects-kpi-value]`. Turning the card into a button keeps them only if the id stays on the same element | Say so in §8 |

## Round 1 outcome

No severe finding confirmed.

The owner chose **Fix and Re-judge**. J-1..J-10 were applied to `design.md` (§3, §4, §5, §7, §8, §9, DD-3, §10.1, Premise Ledger P-6/P-7 and new P-11/P-12, budget) and `requirements.md` (S-2.1 reworded, new S-2.6, NFR-7 wording). The architect re-ran the P-6 grep (14 files) and read the cited spec lines before writing them.

## Scoped re-judgment 1 (fix delta)

Both judges marked J-1..J-6 and J-8..J-10 resolved. A also marked J-2 "partly", which led to JR-2. J-7 is not resolved because of JR-1.

| ID | Sev | Judges | Finding | Resolution (fix round 2) |
|---|---|---|---|---|
| JR-1 | **severe** (fix-caused) | JR-A-1, JR-B-1 | The J-7 edit corrupted `design.md`. A `sed` pattern with `\|` acted as alternation and pasted the P-6 row into the §3 Repository row and into P-1 and P-3. P-6 kept a stale "13 files" tail | §3 Repository row, P-1 and P-3 restored to their pre-fix text. P-6 rewritten as one row: 14 files, the grep pipes escaped, no "13". No other file was touched by that command |
| JR-2 | warning | JR-A-2 | `portfolio-bilateral-projects.dto.ts:21` `@ApiProperty` also says "(no status filter)" | Added to §4 and §10.1 1b (T-1) |
| JR-3 | suggestion | JR-A-3, JR-B-2 | §8 test-id list lacks `projects-list-show-all` | Added |
| JR-4 | suggestion | JR-B-3 | requirements §8 has no gate for S-2.6 | Row added: client Jest with a 51-project fixture |

## Scoped re-judgment 2 (final)

Both judges marked JR-1..JR-4 resolved, with 0 severe and 0 warning findings. The suggestions were cosmetic: P-10 was out of order and the body cited the judge-internal id "JR-A-2". Both were applied after the verdict and are not re-judged; they change no content.

JUDGMENT: APPROVED ✅ (round 1 + two scoped re-judgments; the fix-caused severe JR-1 was repaired in fix round 2 and confirmed resolved by both judges)
