# Judgment Day — design of `bugfix/platform-report-pdf-key-leak`

| Field | Value |
|---|---|
| Target | `design.md` (+ `requirements.md`, `proposal.md`) as of 2026-12-11, pre-`tasks.md` |
| Mode | judgment_day, AKILI `/akili-specify` Step 2.5 Review Design |
| Judges | A, B: blind, read-only, `akili-reviewer` on sonnet (author ≠ auditor; author opus) |
| Skills passed | nestjs-expert, error-handling-patterns |
| Round | 1 |

## Frozen ledger

### Confirmed by both judges

| ID | Severity | Judges | Defect | Settled by parent re-run |
|---|---|---|---|---|
| C-1 | **severe** | A-3, B-4 | No premise row for what a failed `send` rejects with. The design's helper would read a string `status`. | Confirmed. `node_modules/@nestjs/microservices/exceptions/base-rpc-exception-filter.js:14-28`: non-`RpcException` → `throwError(() => ({ status: 'error', message }))`. `UnauthorizedException` (`microservice.intercetor.ts:69`) and `Error` (`pdf.service.ts:120`) are not `RpcException`. |
| C-2 | **severe** | A-5, B-2 | "One log line" is false. The outer catch calls `returnErrorRes({ error, debug: true })`, which logs again via its own `Logger`, so a spy on the service logger misses it. | Confirmed: `service.ts:345-347`, `error.utils.ts:9-11`. |
| C-3 | severe (B-3) / finding (A-6) | A-6, B-3 | PLAT-R-3 is worded for the whole flow, but P25 rejections and the outer catch still log or echo raw RPC errors. `console.log('P25 queue response:', response)` stays at `service.ts:316`. | Confirmed: `service.ts:316,345-347`. Severity split between the judges. |
| C-4 | finding | A-4, B-5 | No mechanism or premise for telling a timeout apart from other errors (504 vs 502). | rxjs `TimeoutError` class; `service.ts:15` imports only `firstValueFrom`. |
| C-5 | finding | A-1, B-7 | Off-by-one cite: legacy `emit` is at `service.ts:339-342`, not `:338-341`. | Confirmed. Controller ranges: the judges disagree. Re-read shows `@Get('/result/:code')` at `:10` and `@Get('/ipsr/:code')` at `:27` (design said `:26`). |
| C-6 | finding | A-2, B-6 | P-4 is counted as verified, but it rests on a user screenshot plus a curl that a judge cannot re-run, and it bounds completion time only, not duration. | Accept: P-4 is reclassified as secondary evidence (it bounds generation below ~60 s). |
| C-7 | finding/info | A-11, B-9 | The budget counts a review round for the manual task T-3. | Accept. |
| C-8 | finding | A-8, B-8 | Deletion leaves the `axios` import and the `ValidationResponse` interface unused (lint), and `MS_FM_URL` is still in `.env` and deploy config. | `service.ts:11,482`; `.env` (files-only, value not read). |

### Suspect (one judge) — parent settlement

| ID | Judge | Claim | Settlement |
|---|---|---|---|
| S-1 | B-1 (severe) | `serverless.yaml` gives Lambda `timeout: 30`, so a 120 s bound would never fire. | Partly holds. `serverless.yaml:36` `timeout: 30` was re-read. The PROD stack trace (`1|reporting-server … /opt/onecgiar_pr/onecgiar-pr-server/…`, pm2 format) shows PROD runs on a host process, not Lambda. `docs/infrastructure.md:82` lists the primary runtime as an open item. Action: add a runtime premise row and lower the bound below the smallest observed cut (60 s). |
| S-2 | A-9 | A Slack outage after upload would turn into a 502. | **Refuted.** `reports-microservice/src/domain/notifications/notifications.service.ts:26-69` catches and logs; it never rethrows. |
| S-3 | A-7 | "Any other throw is not axios" has no evidence. | Accept as a finding: the outer catch goes through the same allowlist sanitizer (folded into C-3's fix). |
| S-4 | B-10 | The reply is not checked as an `https://` URL. | Accept (cheap guard). |
| INFO | A-10, A-12, A-13, B-11, B-12 | HTTP stays 200 with `status` in the body; P-6 reproduces; `send` now surfaces auth failures as 502; the test plan must list its cases. | Fold into the doc edits. |

## Proposed round-1 correction (pending user approval)

C-1, C-2, C-3 (plus C-4..C-8, S-1, S-3, S-4 as doc edits):

1. One sanitizer is applied in the **outer catch** to every error in the method (legacy, P25, other):
   - It allowlists a numeric `status` (otherwise it uses the branch default: 504 for `TimeoutError`, 502 for an RPC or empty reply, 500 for anything else).
   - It uses a fixed client message, and the remote message is only logged after redaction.
   - It calls `returnErrorRes` with `debug: false`, so there is exactly one log line per failure.
2. `console.log` at `:316` is replaced by a redacted `_logger.verbose` (URL presence only).
3. PLAT-R-3 is restated as "no logged argument or returned object carries credentials/headers/config/request", with one sanitized log line.
4. Premise rows are added: RPC rejection shape (C-1), `TimeoutError` (C-4), PROD runtime (S-1). Cites fixed (C-5); P-4 downgraded (C-6). The bound is lowered to 55 s.
5. Budget recount; removal of `axios`/`ValidationResponse`; `MS_FM_URL` cleanup recorded as an ops follow-up.

Status: round-1 correction approved by Santiago (Fix and Re-judge), applied 2026-12-11.

## Scoped re-judgment (round 1)

Both judges: **Resolved 11/11, fix-caused severe 0.**

Fix-caused non-severe items (both judges, so corroborated; they stay `info` per the skill and are **carried into `tasks.md` as scope and tests**, not re-judged):

| ID | Judges | Item | Carried as |
|---|---|---|---|
| I-1 | RA-8, RB-12 | The sanitizer has no origin marker: the RPC 502 vs "anything else" 500 split, and the numeric passthrough of remote messages | Each `send` await rethrows a tagged internal error (`source: remote`, fixed text). Numeric passthrough applies only to untagged internal throws |
| I-2 | RA-9, RB-13 | "Redacted" is undefined | Replace the configured key values with `***`, collapse whitespace and CR/LF, cap `message` and `code` at 200; test with the key and `\n` inside `message`/`code` |
| I-3 | RA-10, RB-14 | Stack logging contradicts the one-line rule | Drop stack logging |
| I-4 | RA-11, RB-15 | The P25 no-URL 500 forwards the remote `description` | Fixed client text; `description` is logged redacted |
| I-5 | RA-11, RB-16 | Numeric status has no range check | Allow only integers 400–599 |
| I-6 | RA-12, RB-10, RB-17, RB-4, RB-11 | Test gaps | Add: plain `Error` → 500; `EmptyError` → 502; non-string reply; P25 no-URL; IPSR enum in L1; P2 asserts the `verbose` arg |
| I-7 | RA-4, RB-6, RB-9 | Doc notes | P25 stays without timeout (out of scope); 55 s is a deliberate cap under the generator's own 300 s; P-12 is added to requirements §9 |

JUDGMENT: APPROVED ✅ (round 1; info items I-1..I-7 carried into tasks.md)
