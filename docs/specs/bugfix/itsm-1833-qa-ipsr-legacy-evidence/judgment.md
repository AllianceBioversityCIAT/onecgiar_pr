# Judgment Day — design.md (bugfix/itsm-1833-qa-ipsr-legacy-evidence)

| Field | Value |
|---|---|
| Target | `design.md` (draft) vs `requirements.md`, `proposal.md`, code at `14813b23d` |
| Mode | judgment_day · blind dual · read-only |
| Judges | A = sonnet, B = opus (author = opus 5.5) |
| Round | 1 (findings frozen; awaiting owner decision on correction) |
| Skill resolution | judgment-day (references not packaged → contract from SKILL.md); ledger persisted here |

## Frozen ledger

| ID | Sev | Judges | Finding | Fix |
|---|---|---|---|---|
| JD-1 | **SEVERE (confirmed)** | A J-1, B J-1/J-2 | P-3 and P-7 citations do not reproduce at 14813b23d: `guarded(readValues)` is `:145-153`, `readValues` `:220-239`, `project(normalize())` `:155-169` (call `:160`), counting wrapper `:112-117`. Same wrong lines in proposal §4. Substance holds | Re-cite in design P-3/P-7 and proposal §4 |
| JD-2 | WARNING (both) | A J-2, B J-3 | P-4 "only these 3 files": 4 files (definition `read-plan.ts:84` + 3 users); "row holds the PK" uncited (`planColumns` always selects `plan.primaryKey`; PK = relation `value_column`) | Reword + cite |
| JD-3 | WARNING (both) | A J-4, B J-5 | Core with several active core rows: the fill is per **list** (union), not per element as LEV-R-1 says; DD-6 rationale inconsistent; OQ-2 has no premise row. The form loads only ONE core row (`findOne`, step-three.service ~:486-497) | Align with the form: use the lowest-PK active core row; state the core rule per list; add premise row for OQ-2 (settled read-only at HITL) |
| JD-4 | WARNING (both) | A J-5, B J-8 | `description`: trimming/whitespace undefined; form keeps value verbatim (`?? null`); "mirrors line by line" overstated | Decide: stored value as is, `null` when null/empty/whitespace-only; add test; drop "line by line" |
| JD-5 | WARNING (both) | A J-6, B J-6 | Missing premise rows: `fields` = narrowed `toRead` (`:133-143`); `field_keys` cannot name a subfield (400) so complementary always carries its evidence subfields; objects not copied before the step (shared-state); PK selected / `entityTableKeys` PK; non-IPSR ids get `own[coreKey]=[]` but cannot match package rows | Add rows; add mixed-batch test |
| JD-6 | SUGGESTION (both) | A J-9, B J-10 | Raw throw loses `fields=` in the 500 log; other stages use `readStage` | Wrap the query in `readStage` |
| JD-7 | SUGGESTION (both) | A J-11, B J-12a | Change-log row must say values change without a version bump (contract doc `:25`, precedent 2026.38); "v1.38" → "2026.38" | Word the change-log row; fix label |
| JD-8 | suspect (B only) | B J-4 | P-5 core citation `:388` is the no-result fallback; normal `[]` comes from `resolveGroup` `:291-292` | Re-cite |
| JD-9 | suspect (B only) | B J-7 | Design says requirements "approved", requirements say "draft" | Set requirements Status approved 2026-12-09 |
| JD-10 | suspect (B only) | B J-12b-e | `nestjs-expert` not an available skill (use `nestjs` / `nestjs-testing`); stale cite `:1030-1050` in `ipsr-step-3.ts:43` and `pending-catalog.ts:35` `LEGACY_STEP3_EVIDENCE_REASON` (asserted verbatim by a spec); `:305` → `:303`; pending-catalog `:190-191` → `:189-192` | Correct cites; REASON string left unchanged (out of scope, would move a spec assertion) — note only |
| JD-11 | suspect (A only) | A J-7 | P-9 settlement circular: a fixture built from user-stated data cannot settle it | P-9 settled only by read-only TEST/PROD query at HITL; fixture exercises logic only |
| JD-12 | suspect (A only) | A J-3 | P-8 vs proposal consumer lists differ; golden-bindings/snapshot not listed (checked unaffected) | Add as "checked, unaffected" |
| JD-13 | info (A only) | A J-10 | Form "empty" vs feed "empty" differ when a link row's evidence is inactive/other type → fallback may fire where the form shows items | Record as accepted divergence |
| JD-14 | info (B only) | B J-9, J-11 | Legacy Link item has `file_url: null` while a new-row Link item exports `file_url = link`; query uses all batch ids | Mention in doc note; state reliance |

Counts: confirmed severe 1 · confirmed warning 4 · confirmed suggestion 2 · suspect 5 · info 2 · contradictions 0.

## Round 1 correction

Owner chose **Fix and Re-judge** (2026-12-09). Applied inline by the orchestrator to `design.md` (r2), `requirements.md` and `proposal.md`: JD-1..JD-14.

## Scoped re-judgment (round 1)

| Judge | Result |
|---|---|
| A (sonnet) | 14/14 resolved (JD-10 partial); new: R-1 WARNING proposal OQ-2 contradicts DD-6, R-2 SUGGESTION stale `:1030-1050` comment cite |
| B (opus) | 12/14 resolved, JD-3/JD-10 partial; new: R-1 SEVERE (citation `pending-catalog.ts:35` → `:33-34`), R-2 WARNING proposal OQ-2 (same as A R-1), R-3 SUGGESTION `evidenceSteps :175-191`, R-4 WARNING golden-bindings reason did not reproduce |

Merged: confirmed severe **0**. Confirmed warning 1 (OQ-2 wording, A R-1 = B R-2). Suspect 1 severe (B R-1, citation off by two lines), 1 warning (B R-4). Suggestions 2.

Editorial corrections applied after re-judgment (citation/wording only, no design change; **not re-judged**): OQ-2 reworded to point at P-10 / LEV-DD-6; REASON cite `:33-34`; P-8 golden-bindings reason re-derived (`details()` at `:76`, 0 IPSR hits); `evidenceSteps` `:175-191`; §4 now states the comment-only cite correction `:1030-1050` → `:1072-1091`.

## Terminal

No severe finding confirmed by both judges remains after round 1.

JUDGMENT: APPROVED ✅ — with post-approval editorial corrections listed above (citations and wording, not re-judged).
