# Judgment Day — notifications-excel-export design

| Field | Value |
|---|---|
| Target | `design.md` (+ `requirements.md`, `proposal.md`) @ `60909b200` working tree, 2026-12-07 |
| Mode | judgment_day, round 0 (blind dual review) |
| Judges | A and B, `akili-reviewer` on `sonnet` (author ran on `opus`: author ≠ auditor), read-only, same prompt |
| State | **approved** — round 1 fixed J-1..J-4 (+ S-1..S-4, I-1..I-11); scoped re-judgment PASS from both judges |

## Frozen ledger

### Confirmed severe (both judges)

| ID | Judges | Finding | Evidence (as reported) |
|---|---|---|---|
| J-1 | A-1, A-2, B-1 | **P-11 contradicted.** The inbox receiver is `shared_inititiative_id` when `!is_map_to_toc` and `owner_initiative_id` when `is_map_to_toc`; `approving_inititiative_id` is not that side for every writer. `requester_initiative_id` is NULL for `primary` rows and for bilateral-created rows → DD-4 gives a swapped receiver and a blank sender | `share-result-request.service.ts:317-340, 1059-1074, 1595-1611, 2125-2141`; `results.service.ts:5091-5100`; `primary-program-request.service.ts:346-358, 836-837`; `bilateral.service.ts:1720-1728`; `bilateral-center.service.ts:2024` |
| J-2 | A-3, B-2 | Premise Ledger count line wrong: rows show 10 verified + 3 `UNVERIFIED` (High 2, Low 1), not 9 + 4 (High 2, Low 2) | design §3 rows |
| J-3 | A-4, B-3 | P-9 citation does not reproduce: `result.repository.ts:1703-1721` is a doc comment/scalar subquery, not the `lead_centers` CTE (CTEs at `:3310`, `:4197`) | `grep lead_centers result.repository.ts` |

### Confirmed, severity split (needs human decision)

| ID | Judges | Finding |
|---|---|---|
| J-4 | A-13 (warning), B-5 (severe) | `requirements.md` §4/§8 and `proposal.md` §10–11 still describe a server-built workbook and a **server** Jest header gate; DD-1 builds the workbook in the client from JSON. NFR wording ("< 6 MB", "returns") reads as file size |

### Suspect (one judge)

| ID | Judge | Severity | Finding |
|---|---|---|---|
| S-1 | B-4 | severe | Header row (html:25-52) is inside `@if (!isSettingsRoute)` (html:7) → button absent on Settings, contradicting NEX-R-1 "every tab" |
| S-2 | A-11 | warning | `done` excludes `primary` rows whose result is in preparation (`:1137-1141`) → "admin gets every request of every kind" conflicts with tab parity |
| S-3 | A-5 | warning | P-5 cites a comment; `ClarisaProject`/`ClarisaCenter`/`ClarisaInstitution` absent from `forFeature` — design lists only `ClarisaCenter` |
| S-4 | B-13 | suggestion | Button label/tooltip/toast should go through client i18n |

### Info (warnings/suggestions, both judges unless noted)

| ID | Judges | Finding |
|---|---|---|
| I-1 | A-9, B-6 | "≤ 4 id queries" wrong: 6 finds non-admin (3 buckets × 2 builders) unless buckets merged into one where-array per builder; admin must use only the received builder (the admin sent builder keeps `requested_by = me`) |
| I-2 | A-12, B-8 | Center-only users have no initiative role rows (`:1023-1027`) → empty export; persona "Center user" untestable; no premise row |
| I-3 | A-10, B-9 | P-1 range truncated (role-1 `done` at `:1124-1142`); `done` is an OR-array — needs its own premise row; `markAllSeen` never reads `done` |
| I-4 | A-7, B-10 | P-12 unresolved: `short_name`, `external_project_id`, `external_code` all candidates; A rates it High (headline column) |
| I-5 | A-17, B-7 | Proposal says 23 columns, centers last; R-3 has 24 with centers at #22 — record the pivot |
| I-6 | A-14, B-11 | No `@UseGuards`; auth is `JwtMiddleware` on `/api/(.*)` (401 is a middleware property); a real HTTP 400 needs a thrown `BadRequestException`, not the `returnErrorRes` envelope |
| I-7 | A-6, B-4 | P-10 route cites a doc; primary is `results.routes.ts:128-129` + empty `@Controller()` (confirmed true) |
| I-8 | A-15, B-12 | No premise row for the Lambda 6 MB payload; possible duplicate `results_by_projects` rows → dedupe by project id |
| I-9 | A-8 | Proposal/requirements cite `bilateral.service.ts:6041` / `bilateral-projects.service.ts` instead of the util |
| I-10 | A-16 | Sent tab is per-user (`requested_by`), not per-program — note in glossary |
| I-11 | B-12 | Funding-source string differs across queries (`W3/Bilateral` at `:1098` vs `W3/Bilaterals` at `:781`) |

## Premise status after judgment

| Row | A | B | Merged |
|---|---|---|---|
| P-1 | confirmed (range truncated) | confirmed (range defect) | confirmed — re-cite |
| P-2 | confirmed | confirmed | confirmed |
| P-3 | confirmed (objects only) | confirmed | confirmed |
| P-4 | confirmed | confirmed | confirmed |
| P-5 | partly (comment cite) | confirmed | confirmed — re-cite |
| P-6 | not re-run | confirmed | confirmed |
| P-7 | confirmed | confirmed | confirmed |
| P-8 | confirmed | confirmed | confirmed |
| P-9 | citation fails | contradicted as cited | **severe J-3** |
| P-10 | confirmed (route) | partly | confirmed — re-cite; S-1 open |
| P-11 | contradicted | contradicted | **severe J-1** |
| P-12 | ambiguous | not settled | open (I-4) |
| P-13 | open | open | open — HITL |

## Round 1 — correction and scoped re-judgment

| Step | Result |
|---|---|
| User decision | **Fix and Re-judge** (2026-12-07) |
| Fix delta | `design.md` rev 2 (Premise Ledger P-1..P-18, §6–§13); `requirements.md` §3, §4, §5, NEX-R-1, NEX-R-2, NEX-R-5, §7, §8, §10; `proposal.md` "Superseded in part" row |
| Judge A | J-1..J-4, S-1..S-4 resolved; I-3, I-4, I-8 partial; SCOPED VERDICT: PASS |
| Judge B | J-1..J-4, S-1..S-4 resolved; I-4, I-9 partial; SCOPED VERDICT: PASS |

### Fix-caused items (info — warnings, not auto-fixed)

| ID | Judges | Severity | Finding |
|---|---|---|---|
| N-1 | A, B | warning | DD-4 Center fallback fires only when the other side is NULL or equals the receiver: true for `primary` rows (`owner = shared = SP`), **not** for bilateral-created rows (`owner` set, `shared` = program, only `requester` NULL — `bilateral.service.ts:1720-1728`, `bilateral-center.service.ts:2020-2028`). Requirements glossary and the "Sender and receiver" scenario claim Center for bilateral-created rows |
| N-2 | A | warning | Lead-Center expression (`is_leading_result = 1 OR is_primary = 1`) can match several `results_center` rows → needs a single-row pick or one row per request breaks |
| N-3 | B | suggestion | P-15 covers only the fallback; the main sender rule (other side ≠ `requester` column) may differ from the manual export — widen P-15 to the whole rule |
| N-4 | A, B | suggestion | `requirements.md` §4 still cites `:1029-1110` (→ `1029-1143`); proposal residual "server-built"/"23 columns"/old resolver cites are historical under the supersession row |

JUDGMENT: APPROVED ✅
