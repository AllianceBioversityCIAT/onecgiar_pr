# Judgment Day: design `changes/qa-results-is-replicated`

| Field | Value |
|---|---|
| Target | `design.md` against `requirements.md` and `proposal.md`, at `b206be7ab` plus uncommitted spec files |
| Judges | Two blind, read-only judges (`akili-reviewer`, sonnet; the author model is opus) |
| Round | 1 |

## Frozen ledger (round 1)

| ID | Status | Severity | Finding |
|---|---|---|---|
| J-1 | **confirmed (both)** | severe | The consumer sweep misses `qa-results.service.spec.ts:135-141`, an exact-shape `toEqual` on `res.items[0]`. The `row()` stub (`:21-37`, `FakeRow extends EligibleResultRow`) must gain `is_replicated`, and that pin must gain the key. P-5 and § 5 call the repository spec the only allowed assertion edit |
| J-2 | **confirmed (both)** | severe | `npm run build` cannot see spec drift: `tsconfig.build.json:3` excludes `**/*spec.ts`. ts-jest type-checks the specs (`package.json:152-154`, no `isolatedModules`/`diagnostics`). So the stub edit is required, and "only if the build asks" is wrong. The ledger has no row for this premise |
| J-3 | confirmed (both) | warning | DD-1 says `Number(raw) === 1` handles a Buffer. It does not (`NaN` gives `false`). The driver-return premise has no row. The column is `type: 'boolean'` (tinyint(1)), and raw queries return number `0`/`1`. No `typeCast` was found in `src` |
| J-4 | confirmed (both) | warning | The P-2 citation shows the SELECT. The alias definition is `qa-results.repository.ts:294` (`FROM result r`) |
| J-5 | confirmed (both) | warning | The P-6 commit `a5045fd2` was not re-run (no git tool). The working-tree lines reproduce |
| J-6 | info | suggestion | The repository-spec stubs should carry `1`/`0` so that the select-to-map path is exercised |
| J-7 | info | suggestion | Name the doc edit sites (`qa-catalog.en.md:394-402` example, `:414-418` table). DD-2 could also cite v1.40 (`:873`) as the contrasting bumped case |
| J-8 | info | suggestion | The LOC test estimate rises slightly with J-1 |

Contradictions: none. Suspect (single judge): none.

## Round 1 correction (approved by Santi: "Fix and Re-judge")

Fixed in `design.md`: J-1 (P-5 b/c, § 5 shape pins and stub), J-2 (P-8, § 5 compile row), J-3 (DD-1 wording, P-7), J-4 (P-2 cites `:294`), J-5 (P-6 re-run by the architect with `git show a5045fd2:server/src/ingestion/reporting-results-feed.client.ts`, lines 191-204 match). J-6 and J-7 were applied as well.

## Round 2: scoped re-judgment

| ID | Judge A | Judge B |
|---|---|---|
| J-1 | resolved | resolved |
| J-2 | resolved | resolved |
| J-3 | resolved | resolved |
| J-4 | resolved | resolved |
| J-5 | resolved on the working tree; the commit was not re-run (no git tool). The architect's `git show` above settles it | same |

New findings: none severe, none warning. Suggestions (info), all applied after round 2:
- Reword design § 1 to "two exact-shape pins plus one fixture stub" (A).
- Requirements § 3: the type-drift gate also names jest (A, B).
- Requirements § 3: "three stored values (plus a defensive `"0"`)" (B).
- P-7 names the DataSource config file checked (`src/config/orm.config.ts:8`) (B).

JUDGMENT: APPROVED ✅
