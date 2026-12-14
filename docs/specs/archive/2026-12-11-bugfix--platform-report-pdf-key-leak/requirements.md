# Requirements — Platform report PDF: P22 PDFs fail through File Management and the API key leaks into logs

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/platform-report-pdf-key-leak` |
| Module | `platform-report` (code `PLAT`) |
| Type | Bug |
| Deliverable | software |
| AI Agent | no |
| Depth | Lite (Bug Mode) |
| Approval Mode | gated |
| Status | draft |
| Ticket | none yet (OQ-2 of the proposal) |
| Source | `proposal.md`, approved by Santiago 2026-12-11 with scope A + D |

## 1. Executive Summary

Every result PDF of the P22 portfolio (phases 2022–2024) fails in PROD, while P25 works. The reason is that the legacy flow fires the generation and then asks File Management for the URL, and File Management does not answer (502 after 60 s).

The same failure also prints the File Management API key into the server log and returns an empty body, so the user sees the generic "Sorry!" page.

The fix has two parts:
- The legacy flow takes the URL straight from the reports microservice reply, the same way P25 does. That reply already exists.
- Every error on that path is logged and returned without headers or credentials.

## 2. Glossary

| Term | Meaning |
|---|---|
| P22 / legacy flow | Non-P25 portfolio branch of `getFullResultReportByResultCode`: template + options sent on RMQ pattern `pdf.generate` |
| P25 flow | `pdf.generateUrl` request/reply that already returns the URL |
| FM | File Management microservice (`/file-management/validation`) |
| Sanitized error | An error object holding only `status`, `message` and `response: { error: true }`, with no axios `config`, `request`, `headers` or response body |

## 3. System Context & Scope

Current behavior:
- The legacy branch uses `client.emit` and then `fetchPDF` → FM (`onecgiar-pr-server/src/api/platform-report/platform-report.service.ts:331-344`).
- `fetchPDF` logs the raw axios error and returns `undefined` (`:399-401`).
- The reports microservice handler for `pdf.generate` already returns the S3 URL (`one-cgiar-microservices/reports-microservice/src/domain/api/pdf/pdf.service.ts:97-108`, `main-reports` @ `fff8650`).
- The FM failure and the timings are in `proposal.md` → Bug Diagnosis.

| In scope | Out of scope |
|---|---|
| Legacy branch obtains the URL via request/reply with a bounded wait | Repairing FM (infra, Cristian) |
| Redacted logs on the legacy branch; removal of the key-leaking `fetchPDF` / `generatePdf` | Hardening `HandlersError.returnErrorRes` server-wide (follow-up spec) |
| Sanitized error response instead of an empty body | Client UI changes; P25 success behavior (only its error handling and reply log change, PLAT-R-3) |
| Regression tests | Any change in `one-cgiar-microservices`; rotating the key (manual, R1) |

## 4. Personas

| Persona | What changes |
|---|---|
| Result submitter / QA / PMU | P22 result and IPSR PDFs open again; on failure the existing warning alert shows instead of "Sorry!" |
| Ops | Error lines carry status + file name, never credentials |

## 5. Functional Requirements

### PLAT-R-1 — Legacy PDF does not depend on File Management (MUST)

The system SHALL obtain the URL of a non-P25 result or IPSR PDF from the reply of the reports microservice, and SHALL NOT call File Management on that path.

#### Scenario: P22 result PDF while FM is down (regression of the reported failure)

- GIVEN result 46, phase 4 (portfolio P22), and FM failing with 502
- WHEN `GET /result/46?phase=4` is requested
- THEN the response is `{ pdf: <S3 URL from the reply>, fileName: "PRMS-Result-46_P22_<date>.pdf" }`
- BUT it must NOT issue any request to `MS_FM_URL`
- AND IT MUST send the same `pdf.generate` payload as today (template, data, options, fileName, bucketName, apiKey)

#### Scenario: P22 IPSR report

- GIVEN a non-P25 IPSR report request (`GET /ipsr/:code`)
- WHEN it is generated
- THEN the same reply-based path is used and `{ pdf, fileName }` is returned

#### Scenario: P25 unchanged

- GIVEN a P25 phase
- WHEN a PDF is requested
- THEN the existing `pdf.generateUrl` success path runs as today and returns the same `{ pdf, fileName }` (its error handling follows PLAT-R-3)

### PLAT-R-2 — Bounded wait and clear failure (MUST)

The system SHALL return a sanitized error, not an empty body, when the legacy generation fails, replies without a URL, or exceeds a bounded wait.

All failure statuses below travel **in the body** (`returnErrorDto.status`); the HTTP status stays 200, as today, because the controller returns the object (`platform-report.controller.ts:10-25`). The client keys on `response.error` (`pdf-reports.component.ts:49-51`).

#### Scenario: generator does not reply in time

- GIVEN the reports microservice does not reply within the configured bound
- WHEN a P22 PDF is requested
- THEN the endpoint returns `{ status: 504, message: <fixed text>, response: { error: true } }`
- BUT it must NOT hang longer than the bound
- AND IT MUST NOT return `undefined` or an empty body

#### Scenario: generator replies with an error, an empty value or a non-URL

- GIVEN the reply rejects (for example with the Nest RPC shape `{ status: 'error', message: 'Internal server error' }`), or resolves to a value that is not a string starting with `https://`
- WHEN a P22 PDF is requested
- THEN the endpoint returns `{ status: 502, message: <fixed text>, response: { error: true } }`
- BUT it must NOT return a non-numeric `status` (such as `'error'`) or the remote message to the client

### PLAT-R-3 — No credentials in logs or responses (MUST)

For any error raised inside `getFullResultReportByResultCode` (legacy branch, P25 branch, or any other step), the system SHALL write exactly **one** error log line and return one sanitized error. No logged argument and no returned object may carry the API key, `headers`, `config`, `request` or a raw error object.

#### Scenario: legacy generation fails with a credential-bearing error

- GIVEN the `pdf.generate` reply rejects with an error object that carries `apiKey`/`X-API-Key`, `headers`, `config` and `request` fields
- WHEN the method handles it
- THEN exactly one error line is written across all loggers and the console, holding the operation, the file name and bucket, `status`, `code` and the redacted remote message
- AND the endpoint returns a sanitized 502
- BUT no logged argument and no returned object may contain the key value, `headers`, `config` or `request`

#### Scenario: P25 generation fails

- GIVEN the P25 `pdf.generateUrl` reply rejects with the Nest RPC shape or with a credential-bearing object
- WHEN a P25 PDF is requested
- THEN the same single sanitized log line and the sanitized error are produced (status 502)
- AND the P25 success path is unchanged, except that its reply log no longer prints the full reply object

#### Scenario: no key-bearing FM call is left on the path

- GIVEN the server source after the fix
- WHEN the platform-report service is searched for `X-API-Key` axios calls to `MS_FM_URL`
- THEN none remain (`fetchPDF` and `generatePdf` are removed, design PLAT-DD-3)

## 6. Non-Functional Requirements

| ID | Requirement |
|---|---|
| PLAT-NFR-1 | Legacy reply wait bounded at 55 s (a named constant), which is below the 60 s cut observed in front of the services (proposal Bug Diagnosis) |
| PLAT-NFR-2 | Response shape to the client unchanged: success `{ pdf, fileName }`, failure `returnErrorDto` with `status` in the body and HTTP 200 |
| PLAT-NFR-3 | No change to `/api/bilateral/*` or any payload contract; no migration |

## 7. Defect classes → gate

| Defect class | Gate |
|---|---|
| Legacy path still calls FM / uses `emit` | Unit test on `getFullResultReportByResultCode` with `client.send` mocked and `axios.post` spied (`npx jest src/api/platform-report --silent`) |
| Empty body / `undefined` on failure | Same suite: timeout, RPC error and empty-URL cases |
| Secret in logs or response | Same suite: spies on `Logger.prototype.error/warn/log/verbose`, `console.log` and `console.error` (every logger, including `HandlersError`'s own), then a deep scan of every captured argument and of the returned object for the key value and for `headers` / `config` / `request` keys |
| More than one error line per failure | Same suite: count the `Logger.prototype.error` and `console.error` calls per failing case and expect exactly 1 |
| Type mismatch on `send<T>` / `returnErrorDto` | `npx tsc --noEmit -p tsconfig.json` (server build), since Jest's ts transform may not type-check |
| Works in the real RMQ round trip | No automated check (no RMQ in CI). Substitute: a manual check on TEST at the HITL pause, opening one P22 result PDF and one P22 IPSR PDF |

## 8. Requirement ID Index

| ID | Title |
|---|---|
| PLAT-R-1 | Legacy PDF does not depend on File Management |
| PLAT-R-2 | Bounded wait and clear failure |
| PLAT-R-3 | No credentials in logs or responses |
| PLAT-NFR-1..3 | Bound, unchanged response shape, no contract change |

## 9. Dependencies & Assumptions

- Upstream: reports microservice `pdf.generate` handler returns the URL (cited §3). Whether PROD runs that same code (`main-reports` @ `fff8650`) is UNVERIFIED — confirm at source before relying on it; settled on TEST by the manual check.
- Downstream: client `pdf-reports.component.ts:42-60` already handles `{ pdf }` and `response.error`.
- Whether PROD runs on a pm2 host (as the PROD stack trace suggests) and not on Lambda, where `serverless.yaml:36` sets `timeout: 30`, is UNVERIFIED — confirm at source before relying on it (Cristian; design P-12).
- Whether any proxy in front of the reporting API cuts requests below 55 s is UNVERIFIED — confirm at source before relying on it (Cristian).
