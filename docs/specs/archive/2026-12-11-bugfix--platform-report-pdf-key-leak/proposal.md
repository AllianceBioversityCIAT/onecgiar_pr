# Proposal — Platform report PDF: API key leaks into logs and a failed fetch shows a blank "Sorry!"

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/platform-report-pdf-key-leak` |
| Slug | `platform-report-pdf-key-leak` — derived from free-text argument |
| Type | Bug |
| Deliverable | software |
| Stack (detected) | NestJS 11 (`onecgiar-pr-server/package.json`) → `nestjs-expert`, `error-handling-patterns` · Angular 21 (`onecgiar-pr-client/package.json`) → `angular-developer` (read-only consumer, no change planned) |
| Approval Mode | gated |
| Requirement source | Slack thread with Cristian Gamboa, 2026-12-11 (PROD `reporting-server` log + screenshot of `reporting.cgiar.org/reports/result-details/46?phase=4`). No Jira ticket yet. |
| Date | 2026-12-11 |
| Depends on | none |
| Parallel-safe | yes (touches only `platform-report.service.ts` + its spec) |

## Intent

Stop the File Management microservice API key from being written to server logs, and make a failed PDF fetch return a clear error instead of an empty response.

## Problem / Current Behavior

| # | Behavior today | Evidence |
|---|---|---|
| P1 | `fetchPDF` and `generatePdf` pass the whole axios error object to `this._logger.error(...)`. An `AxiosError` carries `config.headers`, so the `X-API-Key` value is printed in clear text. | `onecgiar-pr-server/src/api/platform-report/platform-report.service.ts:371`, `:400`; PROD log 2026-12-11 13:26:55 shows `'X-API-Key': '<redacted>'` in the dump |
| P2 | `fetchPDF` catches the error and does not re-throw, so it resolves `undefined`. The outer `getFullResultReportByResultCode` then returns `undefined` to the controller. | `platform-report.service.ts:343`, `:399-401`; `platform-report.controller.ts:17-24` |
| P3 | The client sees an empty body, treats `!resp` as a hard error and shows the "Sorry! … technical issue" page. No status code tells anyone what failed. | `onecgiar-pr-client/src/app/pages/pdf-reports/pdf-reports.component.ts:43-47` |
| P4 | `HandlersError.returnErrorRes` copies `error.response` into the returned body. If `fetchPDF` simply re-threw the raw `AxiosError`, the `AxiosResponse`, including `config.headers` and the key, would reach the outer catch and be sent to the browser. A naive "just rethrow" fix would be worse than today. | `onecgiar-pr-server/src/shared/handlers/error.utils.ts:7-17` (`response: error?.response ? error.response : …`, and `debug: true` logs the raw error again) |

## Proposed Outcome

- No log line in the platform-report flow contains request headers, the API key, or the raw axios object. Each line carries only: the operation, `fileName`, `bucketName`, HTTP status, axios `code`, and `message`.
- When File Management fails, `fetchPDF` throws a **sanitized** error `{ status, message }`, with no `response` from axios. The endpoint returns that status (502/504/500) through the existing `returnErrorDto` shape instead of an empty body.
- The client keeps working with no change: a non-empty body with `response.error` already shows the existing warning alert.

## Scope

- `platform-report.service.ts`: `fetchPDF` (log redaction + throw a sanitized error) and `generatePdf` (log redaction, and pass a sanitized error to `returnErrorRes`).
- A unit spec for `PlatformReportService.fetchPDF`, mocking axios. It asserts (a) no logged argument contains the API key or `headers`, and (b) a 502 from File Management becomes a thrown `{status: 502, message}` with no `response` holding axios data.

## Non-Goals

- Repairing File Management itself (why it does not answer behind the proxy). That is infra work and goes to Cristian (see Risks). Option D removes the result PDF's dependency on it.
- Code changes in `one-cgiar-microservices`. The consumer already returns the URL, so none are needed.
- Changing the P25 flow (`client.send` + `PDF_GENERATE_URL`). Its catch also goes through `returnErrorRes`, but RMQ errors do not carry axios headers.
- Rewriting `HandlersError.returnErrorRes` for the whole server. It is shared by about 100 call sites (UNVERIFIED — confirm at source before relying on it). It is recorded as a follow-up, not done here.
- Client UI copy or a new error page.
- Siblings that log raw non-axios errors (`share-result-request`, `notification`, `results.service`). They carry no credential headers.

## Affected Users, Systems, And Specs

| Who / what | Impact |
|---|---|
| Result submitters, QA, PMU opening a P22 (legacy) result PDF | Still get an error when generation fails, but a real status and the warning alert instead of a blank 200 |
| Ops (Cristian) reading `reporting-server` logs | Shorter error lines with status and file name, and no secrets |
| File Management microservice | Untouched; its key must be **rotated** (manual, outside code) |
| Related specs | none found under `docs/specs/` for platform-report |

## Visual Reference

- Source: None
- Location: n/a
- Notes: backend-only change; the client page `pdf-reports` keeps its current alert states.

## Bug Diagnosis

### Observed Symptom

`reporting.cgiar.org/reports/result-details/46?phase=4` shows "Sorry! We are currently experiencing a technical issue…". The PROD log prints `Error fetching PDF: AxiosError: Request failed with status code 502` followed by the full axios config, **including the `X-API-Key` header value**.

### Reproduction Steps

1. PROD, 2026-12-11 13:25:55: open the result-details report for result 46, phase 4 (portfolio P22, so the legacy flow). Same failure on result 19634 (`/reports/result-details/19634?phase=4`, a 2024 result), confirmed by Santiago 2026-12-11. Every P22-portfolio PDF (2022–2024) fails, and P25 works.
2. The server emits `PDF_GENERATE` (fire-and-forget) and calls `POST {MS_FM_URL}file-management/validation` for `PRMS-Result-46_P22_20261211_1530.pdf` in bucket `microservice-reports`.
3. 60 s later (13:26:55) File Management answers 502.
4. Expected: a logged error with status and file name only, plus an error response the UI can show. Actual: the full axios dump with the key in the log, an empty response body, and the "Sorry!" page.
5. Local repro for the spec: mock `axios.post` to reject with an `AxiosError` whose `config.headers['X-API-Key']` is set and whose `response.status` is 502.

### Root Cause (confirmed)

- **Key leak:** `this._logger.error('Error fetching PDF:', error)` at `platform-report.service.ts:400` (and `:371`) passes the `AxiosError`. Nest's logger prints it with `util.inspect`, which walks `config.headers`. Confirmed by the PROD log lines the screenshot quotes (`at PlatformReportService.fetchPDF (…platform-report.service.ts:382:24)`).
- **Blank "Sorry!":** the `catch` at `:399-401` has no `throw`, so `fetchPDF` returns `undefined`. Then `:343-344` returns it, the controller returns it unchanged, and the client's `if (!resp) this.error = 'error'` (`pdf-reports.component.ts:44-46`) renders the page.
- **Why the 502 happens: File Management does not answer.** The generator is fine:
  - `#notifications-microservices` shows "PDF file generated successfully" for `PRMS-Result-46_P22_20261211_1530.pdf` at 13:30:29Z and 13:30:47Z.
  - `HEAD https://microservice-reports.s3.amazonaws.com/PRMS-Result-46_P22_20261211_1530.pdf` returned `200 OK`, Last-Modified 13:30:48 GMT (run 2026-12-11 13:49Z).
  - FM `fileValidation` polls S3 6 × 3 s and then answers "not found" in about 18 s (`one-cgiar-microservices/file-management-microservice/src/api/file-management/file-management.service.ts:27-28,226-260`). A 502 at exactly 60 s therefore means FM never answered and the proxy cut the request.
  - The 2025 (P25) flow works in PROD (confirmed by Santiago, 2026-12-11) because it uses `client.send(PDF_GENERATE_URL)` and gets the URL straight from the reports microservice, never calling FM.
  - FM's own state (down, hung or unreachable) is UNVERIFIED — confirm at source before relying on it; owner: Cristian.
- **The legacy consumer already returns the URL.** `pdf.generate` → `PdfService.generatePdf` ends with `return fileUrl` (`one-cgiar-microservices/reports-microservice/src/domain/api/pdf/pdf.service.ts:97-108`, branch `main-reports` @ `fff8650`). The reporting server throws that URL away because it uses `client.emit` (`platform-report.service.ts:339-342`).

### Blast Radius

| Check | Recorded as | Result |
|---|---|---|
| **Already fixed?** | `git log --all --oneline -- onecgiar-pr-server/src/api/platform-report/platform-report.service.ts` (latest `b1faf707f`, `8822ad2db` P2-3095) and `git log --all -i --grep="fetchPDF\|api-key\|X-API-Key\|redact"`. No commit touches the catch blocks; `b277f5eed` introduced the API-key header without redaction. | Not fixed on any branch. Proceed. |
| **Live path?** | `GET /result/:code` → `PlatformReportController.getFullResultReportByResultCode` (`controller.ts:18`) → `service.getFullResultReportByResultCode` → portfolio ≠ P25 branch → `client.emit(PDF_GENERATE)` → `fetchPDF` (`service.ts:343`) → catch `:399`. Matches the PROD stack trace frame for frame. `generatePdf` has **no callers** (`grep -rn "generatePdf(" src` returns only its definition). | `fetchPDF` is live and confirmed. `generatePdf` is dead code that has the same leak. |
| **Siblings on the same state** | Other `X-API-Key` axios clients: `bilateral-ai-text-mining.service.ts:51-57` logs only code/status/message (safe); `progress-tracker.service.ts:115` documents that axios fields never leave the catch (safe); `email-notification-management.service.ts:22` logs `error.message` (safe); `bilateral-quality-assessment.client.ts:674` (UNVERIFIED — confirm at source before relying on it). `returnErrorRes` (`error.utils.ts:10`) logs the raw error when `debug: true` and echoes `error.response` in the body. | Only platform-report leaks today. The `returnErrorRes` echo is a latent leak for any caller that hands it a raw `AxiosError`. Follow-up, out of scope. |
| **Downstream consumers** | Client `pdf-reports.component.ts:42-60` (handles empty body → 'error', `response.error` → 'warning'). Also client callers that open the report URL: `pdf-actions.component.ts`, `my-work-card.component.ts`, `programme-results.component.ts`, `bilateral-results-list.component.ts`. Tests: `platform-report.controller.spec.ts` ("returns error shape when service throws"); no service spec exists. | The client needs no change; the error shape is already handled. Controller spec is unaffected. A new service spec is required. |

- **Security implication:** the PROD File Management key has been in `reporting-server` logs since `b277f5eed`, and on 2026-12-11 it was pasted into Slack. **Rotate it now**, independent of this fix.

### Fix Strategy

Smallest safe correction, in `platform-report.service.ts` only:

1. Add a private helper `describeAxiosError(error)` that returns `{ status, code, message }` and never reads `config` or `headers`.
2. `fetchPDF` catch: log ``Error fetching PDF ${fileName} from ${bucketName}: status=${status} code=${code} ${message}`` and `throw { status: status ?? 502, message: 'PDF could not be retrieved from File Management', response: { error: true } }`. The outer catch then returns a clean `returnErrorDto`.
3. `generatePdf` catch: same redacted log, and pass the sanitized object, not the raw error, to `returnErrorRes`. Alternative: delete it as dead code (see options).
4. Regression test: red today (the key appears in the logger mock args, and `undefined` is returned), green after.

Route: `/akili-specify` (Lite) in **Bug Mode**. It is a logic change with a mandatory regression test, not cosmetic.

## Approach Options

| Option | What | Pros | Cons |
|---|---|---|---|
| A. Local redaction + sanitized throw (recommended) | Fix the two catch blocks in `platform-report.service.ts`, keep `generatePdf` but redact it | Smallest diff, one file + one spec, zero contract change | Leaves the `returnErrorRes` echo hazard for other callers |
| B. A + delete `generatePdf` | Same as A, and remove the dead method | Less dead surface with a secret header | Touches code that someone may plan to revive (no callers today) |
| C. Harden `HandlersError.returnErrorRes` globally | Strip `config`/`request`/`headers` from any error it logs or returns | Closes the whole class of leak | Shared by the whole server: wide blast radius and test churn. Deserves its own spec |
| D. A + legacy flow uses `send` instead of `emit` + FM polling | `const url = await firstValueFrom(this.client.send<string>(PDF_GENERATE, legacyInfo))`, then return `{ pdf: url, fileName }`. It mirrors the P25 branch (`service.ts:309-328`), with an explicit RxJS `timeout()` and a sanitized error when the URL is empty | **P22 PDFs show again even with FM down**, one fewer network hop, the same contract to the client | Changes the legacy path: needs a TEST check on a P22 result and a P22 IPSR report. `fetchPDF` becomes unused (delete or keep as a fallback) |

## Recommended Approach

**Option D (A + D)**:

- **A** removes the live key leak and the blank page.
- **D** is the change that actually brings P22 PDFs back, because it removes the dependency on File Management, the component that failed.

Neither changes `/api/bilateral/*` or the response shape the client reads (`{ pdf, fileName }`). Record C as a follow-up spec. Choose B during specify only if the team confirms `generatePdf` is dead.

## Risks, Dependencies, And Open Questions

| # | Item | Owner |
|---|---|---|
| R1 | **The key is already exposed** (logs + Slack). Code alone does not fix that: rotate the FM microservice key in PROD and update the server env. | Cristian / Santiago |
| R2 | FM is not answering in PROD. With option A alone, P22 PDFs stay broken until infra fixes FM. With D they work regardless. Other FM consumers may still be affected. Restarting FM is the immediate workaround. | Cristian |
| R4 | Option D has no RMQ reply timeout by default. Generation is a few seconds today, but a hung consumer would hang the request, so D must set an explicit `timeout()` (55 s, see design PLAT-DD-2). | spec |
| R3 | Log retention: old `reporting-server` logs still contain the key. Decide whether to purge them. | Cristian |
| OQ-1 | Should `generatePdf` be deleted (option B)? | Santiago |
| OQ-2 | Open a Jira ticket for traceability? There is none yet. | Santiago |

Kaizen: no Active Lessons table found in `docs/specs/kaizen-log.md`.

## Success Criteria

- A unit test proves that no `_logger.error` argument in `fetchPDF`/`generatePdf` contains the API key, `headers`, or `config` when axios rejects.
- A unit test proves that a 502 from File Management makes `getFullResultReportByResultCode` return `{ status: 502, message, response: { error: true } }`, not `undefined`, and that the returned object holds no axios `config`.
- (D) A unit test proves the legacy branch calls `client.send(PDF_GENERATE, …)` and returns `{ pdf: <url from the reply>, fileName }` without calling File Management. On TEST, a P22 result PDF and a P22 IPSR PDF open.
- Server lint and the touched specs are green. On TEST, a forced FM failure shows the warning alert, not "Sorry!", and the log line has status + file name only.

## Next Step

```text
/akili-specify bugfix/platform-report-pdf-key-leak
```

(Bug Mode: converts the confirmed root cause into a fix plan plus a mandatory regression test.)
