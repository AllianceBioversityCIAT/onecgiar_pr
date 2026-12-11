# Design — Platform report PDF: legacy flow by request/reply, redacted errors

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/platform-report-pdf-key-leak` |
| Depth | Lite (Bug Mode) |
| Approval Mode | gated |
| Requirements | `requirements.md` (PLAT-R-1..3, PLAT-NFR-1..3) |
| Skills | `nestjs-expert`, `error-handling-patterns`, `tdd` |
| Backend route | lead `nestjs-expert`; error contract per `error-handling-patterns` |
| Review | Judgment Day round 1 → fixes C-1..C-8, S-1, S-3, S-4 applied (`judgment.md`) |

## 1. Summary

Everything lives in `onecgiar-pr-server/src/api/platform-report/` (`platform-report.service.ts`, `platform-report.constants.ts`) plus a new `platform-report.service.spec.ts`.

1. **Legacy branch (non-P25)** replaces `client.emit` + `fetchPDF` with `client.send` on the same `pdf.generate` pattern, bounded by `LEGACY_PDF_REPLY_TIMEOUT_MS` = 55 000. It mirrors the P25 branch. A reply that is not a string starting with `https://` is a failure.
2. **One sanitizer in the method's outer catch** handles every error of `getFullResultReportByResultCode`: legacy, P25 and any other step. It produces exactly one redacted log line and one sanitized `returnErrorDto`, and calls `returnErrorRes` with `debug: false`.
3. The P25 reply log (`console.log('P25 queue response:', response)`) becomes a redacted `_logger.verbose` that states only whether a URL came back.
4. `fetchPDF`, `generatePdf`, the then-unused `axios` import and the `ValidationResponse` interface are **deleted**.

## 1A. Premise Ledger

Count: 12 premises — 8 verified, 1 secondary, 3 UNVERIFIED (1 High, 2 Low).
Blast-radius triggers fired:
- `live-path`: user action "open result/IPSR PDF"; branch point is portfolio P25 vs not.
- `shared-state`: the `REPORT_SERVICE` ClientProxy and the method's outer catch serve both branches.
- `consumer`: the response shape of `/result/:code` and `/ipsr/:code`, plus the removed exported methods and the env var.

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | The user action reaches the legacy branch for P22 phases. Dispatch chain: `GET /result/:code` (`platform-report.controller.ts:10-25`) or `GET /ipsr/:code` (`:27-42`) → `getFullResultReportByResultCode` → `isP25Portfolio(portfolioAcronym)` false (`platform-report.service.ts:293`) → `client.emit(PDF_GENERATE)` (`:339-342`) → `fetchPDF` (`:343`). The PROD stack trace quotes `service.ts:343` and `controller.ts:18`. | live-path | file:line as listed; PROD log 2026-12-11 13:26:55 | e8470fa7a | DD-1 targets the wrong code (High) | — |
| P-2 | The reports microservice `pdf.generate` handler serves both `send` and `emit`. On success it returns the S3 URL as a plain string, after `PutObjectCommand` resolves. | existence | `one-cgiar-microservices/reports-microservice/src/domain/api/pdf/pdf.controller.ts:45-49`; `pdf.service.ts:84-108` (`return fileUrl`); `AuthInterceptor` reads `data.apiKey` (`microservice.intercetor.ts:29-30`), which `legacyInfo` carries (`service.ts:337`) | fff8650 (`main-reports`) | DD-1 does not work; fall back to redaction only (High) | — |
| P-3 | PROD runs that same handler. | data-env | UNVERIFIED — confirm at source before relying on it | — | DD-1 gets no URL; the endpoint returns a sanitized 502 instead of the PDF (High) | PLAT-T-3 TEST manual check; Cristian for PROD |
| P-4 | Legacy generation finishes well under the bound. The S3 object for result 46 has Last-Modified 13:30:48 GMT, and Slack shows completions at 13:30:29Z and 13:30:47Z. This bounds the duration below about 60 s only; the start time is unknown. | data-env | **secondary**: user Slack screenshot plus `curl -sI https://microservice-reports.s3.amazonaws.com/PRMS-Result-46_P22_20261211_1530.pdf` run 2026-12-11 13:49Z by the architect (not reproducible by judges) | — | The bound needs raising (Low) | PLAT-T-3 records the observed duration on TEST |
| P-5 | No proxy in front of the reporting API cuts requests below 55 s. | data-env | UNVERIFIED — confirm at source before relying on it | — | Slow generations surface as proxy errors instead of a 504 (Low) | Cristian (HITL) |
| P-6 | `fetchPDF`, `generatePdf` and `MS_FM_URL` have no other code use. `MS_FM_URL` also appears in local `onecgiar-pr-server/.env` (files-only grep; value not read). Command: `grep -rn "fetchPDF\|generatePdf\|file-management/validation\|MS_FM_URL" src test ../onecgiar-pr-client/src ../onecgiar-pr-client/cypress --include=*.ts \| grep -v platform-report.service.ts`, run from `onecgiar-pr-server/` → 0 hits; judges A and B re-ran it repo-wide → service plus docs plus `.env` only | consumer | as listed | e8470fa7a | Deletion in DD-3 breaks a caller (High) | — |
| P-7 | The client reads `resp.pdf` and treats `resp.response.error` as the warning state; the HTTP status is not inspected. | consumer | `onecgiar-pr-client/src/app/pages/pdf-reports/pdf-reports.component.ts:44-53` | e8470fa7a | The error shape needs a client change (Low) | — |
| P-8 | `REPORT_SERVICE` is read only by this service; both branches and the outer catch live in one method. | shared-state | `grep -rn "REPORT_SERVICE" src --include=*.ts` → `platform-report.module.ts:22`, `platform-report.service.ts:42`; P25 `send` `:309-314`, legacy `emit` `:339-342`, outer catch `:345-347` | e8470fa7a | Another reader needs review (Low) | — |
| P-9 | The service has no spec today. | existence | `grep -rln "PlatformReportService" src test --include=*.spec.ts` → `platform-report.controller.spec.ts` only | e8470fa7a | The new spec merges into an existing one (Low) | — |
| P-10 | A failed `send` rejects with a plain object `{ status: 'error', message }`, not an `Error`. The microservice throws `UnauthorizedException` and `Error`, neither an `RpcException`, so Nest's filter maps them to that shape with message `'Internal server error'`. | other | `onecgiar-pr-server/node_modules/@nestjs/microservices/exceptions/base-rpc-exception-filter.js:14-28`; `microservice.intercetor.ts:69,107`; `pdf.service.ts:120` | e8470fa7a | The sanitizer mis-reads status (High; covered by DD-4's numeric allowlist) | — |
| P-11 | rxjs `timeout()` errors with a `TimeoutError` instance, which is distinct from the RPC rejection object (that object has no `name`). | other | rxjs `^7.8.1` (`onecgiar-pr-server/package.json`), `TimeoutError` exported from `rxjs` | e8470fa7a | 504 is misrouted as 502 (Low) | PLAT-T-1 red run asserts 504 with a real `TimeoutError` |
| P-12 | PROD runs the server as a pm2 host process, so the Lambda `timeout: 30` in `serverless.yaml:36` does not apply there. | data-env | PROD stack frames `1\|reporting-server … /opt/onecgiar_pr/onecgiar-pr-server/…` (secondary, user screenshot); `docs/infrastructure.md:82` lists the primary runtime as open. UNVERIFIED — confirm at source before relying on it | — | On Lambda the cut is about 29 s: generations above that fail as gateway errors, and the 55 s bound never fires (Low, since generations bound under 60 s) | Cristian (HITL) |

## 2. Architecture Overview

- **Before:** server → RMQ `emit` → generator → S3; then server → FM (polls S3) → URL. FM is down, so the request fails.
- **After:** server → RMQ `send` (`pdf.generate`) → generator → S3 → reply with the URL → `{ pdf, fileName }`. FM is out of the result-PDF path. P25 success is untouched.

## 3–4. Data Model / API Surface

- No entity, migration or CLARISA change.
- `/result/:code` and `/ipsr/:code` keep their shapes: success `{ pdf, fileName }`; failure `returnErrorDto` `{ status, message, response: { error: true } }` with `status` in the body and HTTP 200 (P-7).
- No bilateral contract change (AGENTS §6: not a W3 form, payload unchanged).

## 5. Server Workflow / Business Rules

| Case | Body `status` | Client `message` (fixed) |
|---|---|---|
| Legacy reply is a string starting with `https://` | success → `{ pdf: reply, fileName }` | — |
| Legacy reply empty, non-string, or not `https://` | 502 | "The PDF could not be generated. Please try again later." |
| `send` rejects (RPC shape, auth failure surfaced by `send`, any object) — legacy or P25 | 502 | same fixed text |
| `TimeoutError` (checked first, by `instanceof`) | 504 | "The PDF took too long to generate. Please try again later." |
| P25 reply without `data.url` (existing check) | 500, as today | existing text |
| Error already carrying a **numeric** `status` (procedure 404/500 at `:120-126`, the P25 500 above) | that status | its own `message` if it is a string; these are internal, not remote |
| Anything else | 500 | "INTERNAL_SERVER_ERROR" |

Under `emit`, auth failures were silent. Under `send` they surface as a 502, which is intended (judges A-13/B-11).

## 7. Security

- **Sanitizer (DD-4):** lives in the outer catch.
  - It reads only: `instanceof TimeoutError`, a numeric `status`, a string `message`, a string `code`.
  - It never reads or forwards `config`, `request`, `headers`, `response` or `data`.
  - The remote message is truncated (200 chars) and logged only. The client gets the fixed text from §5.
- It passes `returnErrorRes` a fresh object `{ status, message, response: { error: true } }` with `debug: false`, so the handler neither logs it again nor echoes a transport `response` (`error.utils.ts:9-15`).
- Key rotation is manual (proposal R1).

## 9. Observability

- **Exactly one** `error` line per failure:
  `PDF generation failed result=<code> phase=<phase> flow=<legacy|p25> file=<fileName> bucket=<bucket> status=<s> code=<c> <redacted message>`.
  When the failure happens before `fileName` exists, those fields read `n/a`.
- Success: `log` for a URL received, and the P25 reply `verbose` with URL presence only.

## 10. Testing Plan

New `platform-report.service.spec.ts`, using `Test.createTestingModule`:
- Mocks: repositories, `Version` repo, and `REPORT_SERVICE` (`send`/`emit`/`connect` as jest fns, with deferred observables). `HandlersError` is the real class.
- Global spies: `Logger.prototype.error/warn/log/verbose`, `console.log`, `console.error`.

| Case | Expect |
|---|---|
| L1 legacy success, with `axios.post` spied | `{ pdf, fileName }`; `send` called with `pdf.generate` and the same payload keys; `emit` and `axios.post` not called |
| L2 legacy `TimeoutError` (real timeout with fake timers, or `throwError(() => new TimeoutError())`) | body `status` 504 |
| L3 legacy RPC rejection `{ status: 'error', message: 'Internal server error' }` | 502, numeric |
| L4 legacy rejection carrying the key in `apiKey`, `config.headers['X-API-Key']`, `request` | 502; deep scan of all spy args and the result finds no key, no `headers`/`config`/`request`; exactly 1 error line |
| L5 legacy reply `''`, `null`, `'http://x'` | 502 |
| P1 P25 rejection with the same credential-bearing object | 502, deep scan clean, 1 error line |
| P2 P25 success | unchanged `{ pdf, fileName }`; no `console.log` call |
| O1 procedure `internal_error` | 500 with its message, 1 error line |

Compile gate: `npx tsc --noEmit -p tsconfig.json`. Lint: `npx eslint "src/api/platform-report/**/*.ts" --quiet` (unused `axios` / `ValidationResponse` must be gone).

## 12. Design Decisions

### PLAT-DD-1 — Request/reply for the legacy flow

Use `send` + `timeout` + `firstValueFrom`, mirroring P25 (P-2, P-8).
- Rejected: keep FM with retries. It does not remove the failing dependency.
- Rejected: change the microservice. Not needed, because it already replies.

**Reversion challenge** (removes `emit` + FM confirmation): what does removing it break?
- FM confirmed that the object existed in S3. The generator now replies only after `PutObjectCommand` resolves (P-2), and a Slack failure after the upload does not reject, because `notifications.service.ts:26-69` swallows it (judgment S-2). Nothing lost.
- Auth or generator failures now surface as 502 instead of silence. Intended.

### PLAT-DD-2 — Bounded wait of 55 s as a named constant in `platform-report.constants.ts`

It sits below the 60 s cut observed in front of the services, and P-4 bounds generations below that. The bound exists so a hung consumer cannot hang the request (proposal R4). The Lambda caveat is in P-12.

### PLAT-DD-3 — Delete `fetchPDF`, `generatePdf`, the `axios` import and `ValidationResponse`

All have zero uses after DD-1 (P-6; `service.ts:11,482`). Removing `MS_FM_URL` from `.env` and deploy config is an ops follow-up, not code.

**Reversion challenge:** `generatePdf` was an HTTP fallback with no caller and no test (P-6, P-9). Removing it breaks nothing observable.

### PLAT-DD-4 — One allowlist sanitizer in the outer catch, `debug: false`

It covers legacy, P25 and every other throw in the method. That gives exactly one log line, and only numeric statuses reach the client (P-10, P-11; judgment C-1, C-2, C-3, S-3). Hardening `returnErrorRes` server-wide stays a follow-up (proposal option C).

**Reversion challenge** (turns off `debug: true` here): the debug dump was the only log for non-PDF errors such as procedure failures. The sanitizer's one line replaces it with status and message. The stack is dropped, which is an accepted loss: the one-line rule and redaction win (judgment I-3).

**Sanitizer rules settled at re-judgment** (`judgment.md` I-1..I-5; these override any looser wording above):
- **Origin tag.** Each `send` await (legacy and P25) rethrows a tagged internal error `{ source: 'remote', status: 502 | 504, remoteMessage, remoteCode }`. `EmptyError` → 502.
- **Numeric passthrough.** Applies only to untagged internal throws whose `status` is an integer in 400–599. Anything else → 500 with fixed text.
- **Redaction.** Replace occurrences of the configured API key values with `***`, collapse whitespace including CR/LF, and cap `message`/`code` at 200 chars.
- **P25 no-URL 500.** Fixed client text; the remote `description` goes to the log only, redacted.
- **P25 has no reply timeout.** Out of scope. The 55 s legacy cap is deliberate, under the generator's own 300 s (`service.ts:132,238`).

## 13. Budget (tripwire for `/akili-execute`)

| Expected tasks | Expected LOC | Expected review rounds |
|---|---|---|
| 3 (T-1 regression spec red, T-2 fix, T-3 manual TEST check) | ~260 (≈80 service + constants, ≈180 spec) | 2 (T-1, T-2; T-3 is a HITL manual check, not a review) |

## 13A. Open Gaps & Follow-ups

- Proposal option C: harden `HandlersError.returnErrorRes` against raw transport errors, server-wide.
- Rotate the FM API key and purge old logs (proposal R1, R3).
- Repair FM (infra). Drop `MS_FM_URL` from `.env` and deploy config (ops).
- Settle P-3, P-5 and P-12 with Cristian.
