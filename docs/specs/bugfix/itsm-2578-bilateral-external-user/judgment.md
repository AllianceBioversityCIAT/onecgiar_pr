# Judgment Day — design.md (ITSM-2578)

| Field | Value |
|---|---|
| Target | `design.md` + `requirements.md` + `proposal.md`, code at `1cd006938` |
| Date | 2026-12-21 |
| Judges | 2 blind read-only `akili-reviewer` on `sonnet` (author: `opus`) |
| Skills passed | `nestjs-expert`, `tdd` |
| Round | 1 (no fix round needed) |

## Result

| Counter | Value |
|---|---|
| Confirmed severe (both judges) | 0 |
| Suspect (one judge, severe) | 0 |
| Contradictions | 0 |
| INFO (warning / suggestion) | 7 merged |

## Premise Ledger re-run

P-1..P-5, P-9 confirmed by both judges (P-1, P-5 with 1-2 line drift). P-6 confirmed by Judge B on the checked-out microservice tree, `not re-run` on `origin/main`; Judge A `not re-run`. P-7, P-8 stay UNVERIFIED (not refutable from source). P-10 `not re-run` by both (no git access).

## INFO ledger (applied by the author, not a fix round)

| ID | Source | Finding | Action |
|---|---|---|---|
| I-1 | A J-1, B J-1 | P-1 cites `:119-124`; branch is `:120-124` | Fixed in design + requirements |
| I-2 | A J-1, B P-5 | P-5 cites `:131-133`; catch is `:133-135` | Fixed in design, requirements, proposal |
| I-3 | A J-6, B J-2 | Admin-path gate cited mock lines `:649/:667`; assertions `:653/:671` check only `toHaveBeenCalled` | Requirements §7 now requires an explicit `emailConfig` assertion |
| I-4 | B J-3 | Logging M only inside `Error.message` lands in the stack argument | DD-4 + SC-6: M goes in the first `logger.error` argument |
| I-5 | A J-3 | `name: ""` is DTO-rejected over HTTP; whitespace-only is the reachable case | SC-4, FR-2 context, proposal sibling row reworded; P-12 added |
| I-6 | A J-4, B J-4 | Trimming changes stored names (incl. CGIAR); `.trim()` on non-string | DD-3: no trimming; blank test only, non-string → `(no name)` |
| I-7 | A J-5/J-7, B J-5 | Missing rows: no flow assumes Cognito for externals; existing email in log | P-11 added; DD-4 states pre-existing email text is out of scope |

JUDGMENT: APPROVED ✅
