# Judgment Day — `design.md` (changes/qa-toc-aow-kpi-type-change)

| Field | Value |
|---|---|
| Target | `design.md` (draft) + `requirements.md`, checkout `f0b1f2da5` |
| Mode | judgment_day, `/akili-specify` Step 2.5 **Review Design** |
| Judges | A, B: blind, read-only, model `sonnet` (author: `opus`) |
| Round | 1 (frozen ledger below) |
| Status | closed: approved after round-1 fix + scoped re-judgment |

## Frozen ledger

| ID | Judges | Severity | Finding | Architect re-run |
|---|---|---|---|---|
| JD-1 | A-1 + B-2 | **severe (confirmed)** | P-10 is false as written. The migration spec picks the "newest" migration by the regex `CREATE FUNCTION \`validation_contributor_partner_P25\`` on file text. An import-only migration has no such literal, so the spec keeps testing TKG, stays green, and the new migration has no gate | `contributor-partner-green-check.migration.spec.ts:20-31`: confirmed |
| JD-2 | B-1 (A-7 b/c partial) | severe (suspect, one judge) | The catalog consumer set is incomplete. `label-sources.spec.ts:61-62` pins 55 lists (would become 56). `:213-219` pins the ToC source list. `qa-catalog.contributors-partners.spec.ts:190, :309` pin the subfield-key order of both ToC entries | re-run: confirmed |
| JD-3 | B-3 | severe (suspect, one judge) | The label source's `sql` citation (`toc-results.repository.ts:549-550,567-569`) does not contain `acronym`/`name`. `label-sources.spec.ts:256-265` requires every `columns` entry in the cited lines | re-run: confirmed (test asserts `\bcolumn\b` per column) |
| JD-4 | A-3 + B-6 | warning (both) | Restoring the pre-TKG body blocks NULL only when no complete ToC row exists. NULL with a complete row (HLO, indicator, contribution) **passes**, so QTA-R-2 "SHALL have to be answered" does not hold for that shape | — (both judges agree; design decision needed) |
| JD-5 | A-2 + B-7 | warning (B) / severe (A) | P-11 framing. V2-created results (`results.service.ts:3355-3389`) save `planned_result: false`, AVISA included, so new AVISA rows are FALSE, not NULL. The FALSE branch already needs a narrative (existing behavior). NULL AVISA rows from legacy/carry-forward paths are not ruled out | — (P-11 stays UNVERIFIED; reframe) |
| JD-6 | B-5 | warning | Reuse `LEVEL_ASKED_TYPES` (`contributors-partners.ts:217-226`, "every type except impact", already used at `:237`) instead of a new enum-derived list | re-run: confirmed |
| JD-7 | B-4 | warning | `toc_work_packages` primary key `id` and column `name` have no row (no entity). Needs a read-only `DESCRIBE` in T1 | — |
| JD-8 | A-4 | warning | The year filter is feasible: `read-plan.ts:28-31` `eq` op. The lookup resolver has the qualifier precedent (`lookup.resolver.ts:219-229`). Add a row | — |
| JD-9 | B-8 | warning | P-16: the stricter function changes green-check status for W3 results with NULL; whether any `/api/bilateral/*` payload exposes it is unproven | — |
| JD-10 | B-10 | suggestion | Legacy `results-validation-module.repository.ts:274-296` (`tocValidation`) reads `planned_result IS NULL`. Does it apply to 2026? | — |
| JD-11 | A-5, A-6, B-9 | suggestion | P-7 wording; P-15 call site is `:738`, path `src/toc/toc-results/`; Document Control says requirements "approved" while `requirements.md` reads `draft` | — |

**Counts:** confirmed severe 1 · suspect severe 2 (both architect-confirmed by re-run) · contradictions 0 (JD-5 severity differs, the facts agree) · info 8.

## Round 1 correction

User decision (2026-12-01): **Fix and Re-judge**, and JD-4 → strict NULL gate (`QTA-GATE`). Fixed in `design.md` / `requirements.md`: JD-1 … JD-11. That covers the three severe findings, plus the warnings and suggestions folded in at the user's request. New premises P-17 … P-21 were added; S-2.1b was added.

## Scoped re-judgment (frozen ledger + fix delta)

| Judge | JD-1 … JD-11 | New findings | Verdict |
|---|---|---|---|
| A | all resolved | N-1 (P-17 cited `:309`, which pins `science_programs`, not `toc_entries`); N-2 (`required-follows-form.spec.ts` missing from §4); N-3 suggestion (keep the old phase-year assertion) | PASS |
| B | all resolved | N-1 (same as A); N-2 ("asserted by sorting" wording in §7.2) | PASS |

N-1 (both judges), both N-2s and N-3 are minor wording/citation fixes, applied after the re-judgment: the P-17 citation, a new §4 row, the §7.2 wording, and spec tests (d)/(e). They change no decision.

**Counts:** confirmed severe 1 (fixed) · suspect severe 2 (architect-confirmed, fixed) · contradictions 0 · info 8 (fixed) · re-judgment new defects 3 minor (fixed).

JUDGMENT: APPROVED ✅
