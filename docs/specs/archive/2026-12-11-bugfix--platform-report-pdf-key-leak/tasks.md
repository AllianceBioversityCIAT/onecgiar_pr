# Tasks — Platform report PDF: legacy flow by request/reply, redacted errors

## 1. Scope of this task list

| Field | Value |
|---|---|
| Spec Path | `bugfix/platform-report-pdf-key-leak` |
| Depth | Lite (Bug Mode) |
| Approval Mode | gated |
| Inputs | `requirements.md` (PLAT-R-1..3, NFR-1..3), `design.md` (DD-1..4, §5, §7, §9, §10), `judgment.md` (I-1..I-7) |
| Budget | 3 tasks · ~260 LOC · 2 review rounds (design §13) |
| PR strategy | No PR into `staging`: merge the feature branch into `staging` directly; the only PR is the release PR `staging → master` |

## 2. Pre-flight checklist

- [x] Work on a feature branch off `staging` (for example `bugfix/platform-report-pdf-key-leak`); never on `master`.
- [x] Do not read or print `.env` values (`.cursorrules`). The test key is a fake literal such as `test-key-DO-NOT-LEAK-1234`.
- [ ] Rotate the FM API key in PROD (proposal R1). This is manual, owned by Cristian/Santiago, and independent of these tasks.

## 3. Task list

### [x] PLAT-T-1 — Regression spec for the PDF flow (red first)

- **Type:** tests
- **Description:** Create `platform-report.service.spec.ts` with the cases below, run it against the **unchanged** service and record the red runs. Use `Test.createTestingModule`:
  - Mocks: repositories, `Version` repo, and `REPORT_SERVICE` with `send`/`emit`/`connect` as jest fns that return deferred observables (`defer` / `timer`), not synchronous `of()`. `HandlersError` is the real class.
  - Global spies: `Logger.prototype.error/warn/log/verbose`, `console.log`, `console.error`, `axios.post`.
  - Helper `deepScan(value)`: walks every captured spy argument and the returned object, and fails on the fake key string or on any `headers` / `config` / `request` key.
- **Cases** (design §10 + judgment I-6):

  | Case | Expect | Covers |
  |---|---|---|
  | L1 legacy success, run for **both** `FULL_RESULT_REPORT` and `FULL_IPSR_REPORT` | `{ pdf: 'https://bucket.s3.amazonaws.com/f.pdf', fileName }`; `send` called with `'pdf.generate'` and payload keys `templateData, data, options, fileName, bucketName, apiKey`; `emit` and `axios.post` never called | R-1 sc.1, sc.2, AND IT MUST same payload, BUT must NOT call FM |
  | L2 legacy no reply (fake timers, advance past 55 000 ms) | `status` 504 (numeric), fixed text, `response.error` true, defined body | R-2 sc.1, BUT must NOT hang, AND IT MUST NOT be undefined |
  | L3 legacy rejects `{ status: 'error', message: 'Internal server error' }` | 502 numeric; message is the fixed text, not `'Internal server error'` | R-2 sc.2, BUT non-numeric status / remote message |
  | L4 legacy rejects `{ apiKey: KEY, config: { headers: { 'X-API-Key': KEY } }, request: {}, message: 'x' }` | 502; deepScan clean; exactly 1 `error` call across `Logger.prototype.error` + `console.error` | R-3 sc.1 |
  | L4b legacy rejects `{ status: 'error', message: 'bad KEY\nsecond line', code: KEY }` | 502; logged line has `***` instead of KEY and no `\n`; 1 error line | R-3, judgment I-2 |
  | L5 legacy replies `''`, `null`, `42`, `{}`, `'http://x'` | 502 each | R-2 sc.2, judgment I-6 |
  | L6 legacy `send` completes empty (`EMPTY`) | 502 | judgment I-6 (`EmptyError`) |
  | P1 P25 rejects with the L4 object | 502; deepScan clean; 1 error line | R-3 sc. P25 |
  | P2 P25 success `{ data: { url } }` | unchanged `{ pdf: url, fileName }`; `console.log` not called; the `verbose` argument has no URL value and no reply object | R-1 sc.3, R-3 sc. P25 AND |
  | P3 P25 reply `{ description: 'remote KEY text' }` without `data.url` | 500 with fixed text; KEY not in the result; log has `***` | judgment I-4 |
  | O1 procedure returns `{ internal_error: 'boom' }` | 500, message `'boom'` (internal passthrough), 1 error line | design §5, I-1 |
  | O2 repository throws `new Error('db down')` | 500, fixed `INTERNAL_SERVER_ERROR`; 1 error line | judgment I-6 |
  | O3 an internal throw `{ status: 200, message: 'x' }` | 500 (out of the 400–599 range) | judgment I-5 |

- **Implements:** PLAT-R-1, PLAT-R-2, PLAT-R-3, PLAT-NFR-1, PLAT-NFR-2
- **Files (expected):** `onecgiar-pr-server/src/api/platform-report/platform-report.service.spec.ts` (new)
- **Depends on:** —
- **Blocks:** PLAT-T-2
- **Estimate:** M
- **Review:** full. Reason: it is the security regression gate, and the deep-scan helper must itself be proven able to fail.
- **Verification:**
  - **Falsifier:**
    - (a) Temporarily make the deep-scan helper ignore `config`: L4 must still be red on the current code because of KEY in `apiKey`. Then restore it.
    - (b) After T-2, re-insert `this._logger.error('x', error)` in the outer catch: L4 must go red ("KEY found" / "2 error lines").
    - (c) After T-2, swap `send` back to `emit`: L1 must go red.
  - **Red run:** `predicted — greenfield artifact (observed in PLAT-T-1)`. On the current code, `npx jest src/api/platform-report/platform-report.service.spec.ts --silent` must fail **on the assertions**:
    - L1: `send` not called / `axios.post` called.
    - L4: KEY found in a logger argument.
    - L2/L3: received `undefined`.
    - Quote each red verbatim in `execution.md`. A red caused by module setup, a missing provider or a jest timeout is not a red; fix the harness first.
  - **Disqualifier:** if L1 cannot reach the legacy branch without stubbing private methods beyond `getPortfolioAcronymForPhase` and the repositories, stop and re-specify the seam. Do not patch the service in T-1.
  - **Consumers:** none (new file; the controller spec `platform-report.controller.spec.ts` mocks the service and is unaffected).
- **Definition of done:**
  - [x] All 13 cases present, each with its observed red (or, for P2/O1, an observed green that is already correct today, noted as "baseline green").
  - [x] Falsifier (a) executed and quoted.
  - [x] Lint clean on the new file.

### [x] PLAT-T-2 — Legacy `send`, one sanitizer, removal of FM helpers

- **Type:** server
- **Description:** In `platform-report.service.ts` and `platform-report.constants.ts`:
  1. Add `LEGACY_PDF_REPLY_TIMEOUT_MS = 55_000` to the constants.
  2. Legacy branch: `firstValueFrom(this.client.send(PDF_GENERATE, legacyInfo).pipe(timeout(...)))`. Validate that the reply is a string starting with `https://`, then return `{ pdf, fileName }`.
  3. Wrap the legacy and P25 `send` awaits so they rethrow a tagged remote error (`TimeoutError` → 504; `EmptyError`, any rejection or an invalid reply → 502) carrying `remoteMessage` / `remoteCode` (judgment I-1).
  4. The outer catch runs one private sanitizer (design §5, §7, DD-4 and its settled rules):
     - numeric passthrough only for untagged internal throws with an integer `status` in 400–599, otherwise 500 with fixed text;
     - redaction: key values → `***`, whitespace collapsed, 200-char cap on `message` and `code`;
     - exactly one `_logger.error` line in the design §9 format;
     - `returnErrorRes({ error: sanitized, debug: false })`.
  5. P25 no-URL: fixed client text, with `description` logged redacted. Replace `console.log('P25 queue response:', …)` with `_logger.verbose` that states only whether a URL came back.
  6. Delete `fetchPDF`, `generatePdf`, the `axios` import and `ValidationResponse`.
- **Implements:** PLAT-R-1, PLAT-R-2, PLAT-R-3, PLAT-NFR-1..3
- **Files (expected):** `onecgiar-pr-server/src/api/platform-report/platform-report.service.ts`, `onecgiar-pr-server/src/api/platform-report/platform-report.constants.ts`
- **Backend route:** lead `nestjs-expert`; error contract `error-handling-patterns`; test-first (`tdd`; red comes from PLAT-T-1)
- **Depends on:** PLAT-T-1
- **Blocks:** PLAT-T-3
- **Estimate:** M
- **Review:** full. Reason: credential handling and an error contract on a shared method used by two routes.
- **Verification:**
  - **Falsifier:** the three falsifiers (b) and (c) of PLAT-T-1 are executed against the post-change code and observed red, then reverted. Also: give the sanitizer a numeric `status` of `200` (drop the range check) → O3 red.
  - **Red run:** the T-1 reds, observed in T-1, go green: `npx jest src/api/platform-report --silent --reporters=summary`.
  - **Compile / lint gates:**
    - `npx tsc --noEmit -p tsconfig.json`. Falsifier: assign `send<number>` to the `pdf` string → tsc red while the tests are still green.
    - `npx eslint "src/api/platform-report/**/*.ts" --quiet`.
  - **Disqualifier:**
    - Any case can only be made green by weakening deepScan or by asserting `toHaveBeenCalledTimes(≥1)` instead of exactly 1.
    - The P25 success shape (P2) changes.
    - The fix needs a change in `one-cgiar-microservices` or in `HandlersError`.

    In any of these cases, stop and use the Pivot Protocol.
  - **Consumers:**
    - `platform-report.controller.ts:17-24,33-40` (return value, unchanged shape).
    - Client `pdf-reports.component.ts:42-60` (reads `pdf`, `response.error`).
    - `platform-report.controller.spec.ts` (mocks the service; must stay green).
    - Removed: `fetchPDF`, `generatePdf`, `ValidationResponse`, `MS_FM_URL`. Grep → no other code use (design P-6); `MS_FM_URL` in `.env` / deploy config is an ops follow-up.
- **Definition of done:**
  - [x] Server suite for `platform-report` green; controller spec green.
  - [x] tsc and eslint clean.
  - [x] Falsifiers executed and quoted in `execution.md`.
  - [x] No secret in logs (`.cursorrules`): proven by L4, L4b, P1 and P3.
  - [x] Bilateral change log: n/a. `/api/bilateral/*` is untouched, and the platform-report response shape is unchanged (NFR-2, NFR-3).

### [x] PLAT-T-3 — Manual check on TEST (HITL)

- **Type:** rollout
- **Description:** After deploy to TEST:
  1. Open one P22 result PDF (`/reports/result-details/<code>?phase=<P22 phase>`) and one P22 IPSR PDF. Both must render.
  2. Record the observed generation duration from the server log timestamps.
  3. Grep the TEST server log for the request window. It must hold no `X-API-Key` and no `config:` dump.
  4. Optional: stop the TEST generator consumer, or point the request at a non-existent queue, and confirm the warning alert (not "Sorry!") with a body `status` of 504 or 502.

  This settles design P-3 (on TEST) and records P-4.
- **Implements:** PLAT-R-1 (real RMQ round trip, requirements §7 substitute gate), PLAT-R-3
- **Files (expected):** none (`execution.md` entry only)
- **Depends on:** PLAT-T-2
- **Blocks:** —
- **Estimate:** S
- **Review:** checklist. Reason: a manual HITL check, with evidence quoted in `execution.md`; no code.
- **Verification:**
  - **Falsifier:** if the P22 PDF does not render on TEST while P25 does, P-3 is refuted → Pivot (no merge to `master`).
  - **Red run:** n/a (no test gate).
  - **Disqualifier:** if TEST does not run the same generator image as PROD, P-3 for PROD stays UNVERIFIED and must be settled by Cristian before the release PR.
  - **Consumers:** none (no shared symbol changed).
- **Definition of done:**
  - [ ] Both PDFs render on TEST; URLs and duration quoted (no secrets). — Partial, run on PROD: results render; IPSR blocked by the missing PROD function `reportIPSRPathwaysByCode` (separate bug). Deferred by user decision 2026-12-11.
  - [ ] Log grep result quoted. — Deferred (owner Santiago/Cristian).
  - [x] P-5 and P-12 asked to Cristian; answers recorded or left open with an owner. — Left open, owner Cristian.

## 4. Dependency graph

PLAT-T-1 → PLAT-T-2 → PLAT-T-3 (linear; no cycles).

## 5. Coverage closure (scenario and clause level)

| Requirement clause | Owner |
|---|---|
| R-1 sc.1 THEN `{ pdf, fileName }`; BUT no FM call; AND IT MUST same payload | T-1 L1 → T-2; T-3 step 1 |
| R-1 sc.2 IPSR | T-1 L1 (IPSR enum); T-3 step 1 |
| R-1 sc.3 P25 success unchanged | T-1 P2 |
| R-2 HTTP 200, status in body | T-1 L2–L6 assert the body `status` |
| R-2 sc.1 504; BUT not hang; AND IT MUST NOT be undefined | T-1 L2 |
| R-2 sc.2 502; BUT no non-numeric status / remote message | T-1 L3, L5, L6 |
| R-3 one line + sanitized; BUT no key / headers / config / request | T-1 L4, L4b, O1, O2 |
| R-3 sc. P25 failure + AND reply log trimmed | T-1 P1, P2, P3 |
| R-3 sc. no key-bearing FM call left | T-2 step 6 + P-6 grep re-run in T-2 |
| NFR-1 55 s constant | T-2 step 1; T-1 L2 |
| NFR-2 / NFR-3 shape and contract | T-1 L1, P2; T-2 DoD |

## 6. Rollout & roll-back

- **Rollout:** merge into `staging` (no PR) → TEST (T-3) → release PR `staging → master`. The ticket reply happens after PROD.
- **Roll-back:** revert the merge commit. The old behavior (FM path) returns, along with the leak, so rotating the key still matters.
