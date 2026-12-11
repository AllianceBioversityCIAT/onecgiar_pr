# Archive Summary — bugfix/platform-report-pdf-key-leak

**Outcome:** P22 result PDFs work again in PROD, and the File Management API key no longer reaches logs or responses. The code shipped to PROD inside release PR #821. The spec was closed on user decision with the TEST/log checks deferred.

## Document Control

| Field | Value |
|---|---|
| Original Spec Path | `docs/specs/bugfix/platform-report-pdf-key-leak/` |
| Archive Date | 2026-12-11 |
| Final Status | Delivered, closed with deferred follow-ups (user decision 2026-12-11) |
| Branch | `bugfix/platform-report-pdf-key-leak` (fix commit c12578e0a) |
| Merged into | `staging` 792b332f0 · `performance-refactor` cfc369ccc · `master` via release PR #821 |
| Validation | `/akili-validate` not run; `test-report.md` absent — both accepted by the user |

## Requirements Delivered

| ID | Status | Evidence |
|---|---|---|
| PLAT-R-1 Legacy PDF without File Management | ✅ results · ⚠️ IPSR not provable | Unit L1 (result + IPSR); PROD: results 46 and 19634 (phase 4) render. IPSR blocked by a separate DB bug (below) |
| PLAT-R-2 Bounded wait and clear failure | ✅ | Unit L2–L6; PROD IPSR failure shows the warning state, not "Sorry!" |
| PLAT-R-3 No credentials in logs or responses | ✅ in tests · ⏳ PROD log grep deferred | Unit L4, L4b, P1, P3 with deep scan + exactly-1 error line |
| PLAT-NFR-1..3 | ✅ | 55 s named constant; response shape unchanged; no bilateral / migration change |

## Files Changed

| File | Change |
|---|---|
| `onecgiar-pr-server/src/api/platform-report/platform-report.service.ts` | Legacy `send` + timeout, `sendRemote` tagging, one sanitizer, P25 log trimmed; `fetchPDF`, `generatePdf`, `axios`, `ValidationResponse` deleted |
| `onecgiar-pr-server/src/api/platform-report/platform-report.constants.ts` | `LEGACY_PDF_REPLY_TIMEOUT_MS = 55_000` |
| `onecgiar-pr-server/src/api/platform-report/platform-report.service.spec.ts` | New regression gate (13 cases + 3 helper self-tests) |

LOC ≈ 652 (451 spec + 201 service/constants) against a ~260 budget, raised to ~550 and then accepted by the user.

## Test Evidence

| Gate | Result |
|---|---|
| T-1 red run (unchanged service) | 17 red assertions / 4 green (O1 baseline + helpers) |
| T-2 module suite | 5 suites / 43 tests green (Leader re-run VERIFIED) |
| `tsc --noEmit`, eslint | clean |
| Falsifiers | (b) raw log → L4 red · (c) `emit` → L1 red · range check → O3 red · no `timeout` → L2 red (jest timeout) · `send<number>` → tsc red |
| PROD manual check | Result PDFs ✅ (1.6 s API round trip); IPSR ❌ for an unrelated reason |

## Reviews

| Task | Verdicts |
|---|---|
| PLAT-T-1 | FAIL (2 weak assertions) → PASS on attempt 2 |
| PLAT-T-2 | PASS (security lens) + PASS (reliability lens), attempt 1 |
| PLAT-T-3 | Checklist; closed by user decision with deferred items |

## Accepted Warnings and Follow-Ups

| # | Follow-up | Owner |
|---|---|---|
| 1 | Grep the PROD reporting-server log (18:59–19:05 UTC, 2026-12-11) for `X-API-Key` / `config:` | Santiago / Cristian |
| 2 | Rotate the FM API key (R1) and purge old logs (R3) | Cristian |
| 3 | PROD DB lacks `prdb.reportIPSRPathwaysByCode` → every IPSR PDF fails (separate bug) | new spec |
| 4 | 400–599 internal passthrough exposes a DB function name on a public endpoint; harden `returnErrorRes` server-wide (proposal option C) + unredacted logs in `getContributorsExtras` / `onModuleInit` | follow-up spec |
| 5 | P25 has no reply timeout (deliberate per DD-4) | follow-up |
| 6 | Settle P-5 (proxy < 55 s) and P-12 (pm2 vs Lambda) | Cristian |
| 7 | Remove `MS_FM_URL` from `.env` / deploy config; repair FM | ops |

## Historical Notes

- The fix reached `master` before its TEST check: the staging merge (15:08Z) landed while release PR #821 was open, and #821 merged at 15:29Z. The PROD check then stood in for the TEST check.
- Persona drift was unchecked (`akili doctor` could not run: node not on the shell PATH).

## Diagrams

None — the spec has no `diagrams/` folder and made no baseline diagram slot stale.
