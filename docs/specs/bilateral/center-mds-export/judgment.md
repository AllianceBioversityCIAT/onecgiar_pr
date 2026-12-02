# Judgment Day — `bilateral/center-mds-export` design

| Field | Value |
|---|---|
| Target | `design.md` (with `requirements.md`, `proposal.md`) at `537f19204`, as written 2026-12-01 |
| Mode | judgment_day · two blind read-only judges (Sonnet; author was Opus) |
| Round | 1 (judging) — awaiting the user's approval for the round-1 fix |
| State | open |

## Ledger re-check (both judges)

All rows were confirmed except these:
- P-6: labels confirmed, line cites drift by 2–12 lines; the annual-updating group is missing (S-1).
- P-13: partly confirmed (columns exist), partly refuted (ToC names live in DB_TOC; ToC is multi-row; Innovation Use investment is multi-row in `non_pooled_proyect_budget`).
- P-14: still open.

## Confirmed (both judges)

| ID | Sev | Finding | Judges |
|---|---|---|---|
| C-1 | severe | The list is **multi-phase**: `selectedPhaseIds[]` triggers one request per phase, `forkJoin`ed (`bilateral-results-list.component.ts:~783-802`). The body has a single `versionId`, so the intersection drops rows from the other phases. This breaks CME-R-2. The `phase` column and the `<PHASE>` file-name token have no source | A J-5 · B J-1 |
| C-2 | severe | The column catalog is enumerated nowhere: R-3/R-4 point to the design, and the design defers to T-1. Conditional, dynamic and multi-value fields are unresolved (KP MELIA branches by portfolio, ToC level and ToC result label, Innovation Use current use, Capacity Sharing 4 counts, Short title declared only when invalid) | A J-2, J-4 · B J-3, J-4 |
| C-3 | severe | The count line says "11 verified", but the ledger has 12 verified rows | A J-1 · B J-8 |
| C-4 | warning | The query bound "≤ 6 + ≤ 5" contradicts §7's own list. Restate it as "bounded, independent of N" | A J-9 · B J-8 |
| C-5 | warning | There is no global `ValidationPipe`; the DTO enforces nothing unless `@Body(new ValidationPipe({...}))` is set per route | A J-8 · B J-7 |
| C-6 | warning | Requirements §2/§4/§8 still say the server returns the file and name a server workbook-header test, but DD-2 builds the file on the client | A J-10 · B J-5 |
| C-7 | warning | `includeProjectTagging` comes from the client, which never sends it today, and can widen the rows. The center must be resolved once and the resolved code reused for authz and row scoping. Resolution by alias or ambiguous acronym is undefined | A J-6, J-13 · B J-6 |
| C-8 | warning | `/bilateral/:acronym` is guarded only by `CheckLoginGuard` (`routing-data.ts:~133`), so non-center users see the list but get 403 on export. The menu visibility for them is unspecified | A J-7 · B J-9 |
| C-9 | warning | No behavior is defined above the 2000-id cap | A J-12 · B J-7 |
| C-10 | warning | Premises have no row: the ToC names need `DB_TOC` (cross-DB, keyed by phase); the phase-name source (`version.phase_name`) has no row; `getTocState` picks `[0]` with no ORDER BY | A J-11 · B J-4 |

## Suspects (one judge), settled by the architect with one re-run

| ID | Finding | Re-run | Verdict |
|---|---|---|---|
| S-1 | Annual-updating declares MDS under `general-info` ('Annual update', 'Reason for discontinuation', 'Merge/split target'), but P-6 omits it | `bilateral-annual-updating.component.ts:330-342` → `setSectionFields('general-info', items, 'annual-updating')` | **Confirmed**, severe (premise incomplete) |
| S-2 | "Every query uses `IN (:ids)` with `version_id` and `is_active`" is false for the child tables | `grep -c version_id` on the entity files of `evidence`, `result_country`, `result_region` and `results_center`: 0 in each | **Confirmed**, severe (the query would fail) |
| S-3 | Role column: a null `is_leading_result` means contributor only for `source='Result'` (`bilateral-result-filter.ts:87-90`) | not re-run | info |
| S-4 | Empty-scope disabling must use the same signal as the export (`totalCount()` counts groups) | not re-run | info |
| S-5 | Casing: 'Lead Contact Person' | — | info |

## Info (suggestions)
- No route collision.
- `excludedCount` is only logged.
- 404-before-403 lets a caller tell which centers exist (minor).
- The proposal is superseded on GET→POST and on "same permission as list".

## Round 1 — fix delta (applied 2026-12-01, approved by Santi: "Fix and re-judge")

| Finding | Fix |
|---|---|
| C-1 | Body takes `versionIds[]`. Row scoping runs per version (DD-4). Added the Phase column (`version.phase_name`, P-17) and a `multi-phase` file-name token (R-7). New premise P-13 |
| C-2 | Catalog enumerated in design §8.2 (key, header, sheet, shape). Conditional fields are always a column. Fixed headers for dynamic labels. Capacity Sharing split into 4 count columns. ToC rows: all owner-initiative mappings, in id order |
| C-3 | Count line recomputed from the rows (17 + 3) |
| C-4 | The query bound restated as "bounded by the catalog, not N" |
| C-5 | Route `ValidationPipe` specified (§6) |
| C-6 | Requirements §2/§4/§8 re-pointed to client workbook tests + server row tests |
| C-7 | `includeProjectTagging` removed (the server passes `false`). The center is resolved once with the list's own rule; that code is used for authz and scoping; ambiguous → 400 |
| C-8 | MDS option hidden when `!canManageW3()` (P-14). Santi chose "hide" |
| C-9 | Cap raised to 5,000 with a disabled state and tooltip (R-7). `versionIds` ≤ 10 |
| C-10 | P-16 (DB_TOC is cross-schema on the same connection), P-17 (phase name), the ToC multi-row rule |
| S-1 | Annual update group added (P-6, §8.2, R-3). Santi chose "include" |
| S-2 | Version filter on `result` only; `is_active` per table (P-15, §5) |
| Info | Role rule (S-3), `0` kept as `0` (R-5), casing (S-5), `excludedCount` info toast |

## Round 1 — scoped re-judgment

| Judge | Ledger findings | New defects | Verdict |
|---|---|---|---|
| A | 12 of 12 FIXED | 0 severe · 7 warnings | ISSUES (0 severe) |
| B | 12 of 12 FIXED | 0 severe · 4 warnings, 2 suggestions | ISSUES (0 severe) |

Warnings both judges confirmed:
- `canManageW3` is looser than the server rule (A R-2, B R-1)
- the capacity-sharing headers are an exception (A R-4, B R-2)
- the identity order differs between R-3 and §8.2 (A R-6, B R-3)
- the P-6 cites drifted (A R-1, B R-5)

Single-judge warnings:
- P-17 cites (A R-3)
- 404/400 in the diagram (A R-5)
- version per result id (B R-4)

These are recorded as info. The architect applied the text-only ones after approval: P-14 wording, the §8.2 exception note, the R-3 order, P-17, the diagram, and the P-6 ranges. B R-4 (one version per `result.id`) is handed to CME-T-1's column map.

JUDGMENT: APPROVED ✅
