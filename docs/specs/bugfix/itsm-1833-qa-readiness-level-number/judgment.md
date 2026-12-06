# Judgment Day — design.md (ITSM-1833)

| Field | Value |
|---|---|
| Target | `design.md` + `requirements.md` + `proposal.md` at base `6f43ad863` |
| Mode | Two blind read-only judges (Sonnet; design authored on Opus), identical scope |
| Date | 2026-12-06 |
| Round | 1 (no fix round needed) |

## Premise Ledger re-run (both judges)

| Row | Judge A | Judge B |
|---|---|---|
| P-1, P-2, P-4, P-5, P-6 | confirmed | confirmed |
| P-3 | not re-run (DB); consistent with `ipsr-step-3.ts:29` | not re-run; same |
| P-7 | not refuted (`origin/staging` revision 39 at `be8ab5f5e`) | not refuted |

Missing premises both judges checked and found true: duplicate `order` accepted (no order-uniqueness rule in `shape-validator.ts`; DB unique index is `(key, parent_key)` only); service tie-break by key places the new key after `readiness_level`; resolver returns null for a NULL key and `0` for level 0; lookup `from` passes `checkLookupKey`.

## Findings

| ID | Severity | Judges | Finding | Status |
|---|---|---|---|---|
| J-1 | warning | A + B | Ledger count "6 verified" counts P-3, which has no repo commit | info |
| J-2 | warning | A + B | No ledger row for the resolver's NULL / level-0 handling and the sort tie-break DD-2/DD-3 rely on | info |
| J-3 | warning | A + B | DD-4 must filter the real read plan's `deferred` list (not a throwing `field()` helper) so the baseline red is assertion-level; assert `run.calls` length 1 | info |
| J-4 | warning | B | Change-log row label: the doc ends at v1.38 (no row for 2026.39 from `be8ab5f5e`); verified `grep "**v1." docs/qa-catalog.en.md` → v1.36, v1.37, v1.38 | info |
| J-5 | suggestion | A + B | DD-3 test should sort by `order` then `key` (matching the service) instead of relying on array position | info |
| J-6 | warning | A | List the generic `CATALOG_FIELDS` enumerators (display-rules, required-follows-form, completeness, description-provenance) as "unaffected" in P-5 | info |
| J-7 | suggestion | B | Assert the NULL-id result is present with `readiness_level_number` null (IRN-R-1 "not dropped") | info |
| J-8 | suggestion | B | Doc measured-count table (`qa-catalog.en.md` ~312-316) not updated; state the choice | info |

Confirmed severe: 0 · Suspect: 0 · Contradictions: 0 · Info: 8.

JUDGMENT: APPROVED ✅
