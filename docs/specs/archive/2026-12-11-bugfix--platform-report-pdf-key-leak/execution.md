# Execution — Platform report PDF: legacy flow by request/reply, redacted errors

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/platform-report-pdf-key-leak` |
| Approval Mode | gated |
| Branch | `bugfix/platform-report-pdf-key-leak` (off `origin/staging` f476ce411, created 2026-12-11) |
| Leader | Claude Code, `opus` (T1) |
| Implementer / Reviewer | `akili-implementer` / `akili-reviewer` wrappers |
| Persona drift check | `akili doctor --agents` not runnable (node not on the shell PATH) — unchecked |
| Budget | 3 tasks · ~260 LOC · 2 review rounds (design §13) |

## Task Execution History

### PLAT-T-1 — Regression spec for the PDF flow (red first)

**Attempt 1** — 2026-12-11

- Files changed: `onecgiar-pr-server/src/api/platform-report/platform-report.service.spec.ts` (new, 400 lines).
- Skills assigned: `nestjs-testing`, `tdd` (deviation: `nestjs-expert` from the Skill Map is not installed; `nestjs-testing` is the closest installed skill). Effort: medium.
- Implementer verification: `npx jest src/api/platform-report/platform-report.service.spec.ts` → 17 failed, 3 passed of 20 on the unchanged service. Reds, verbatim:
  - L1 (result + IPSR): `expect(jest.fn()).toHaveBeenCalledTimes(expected)` Expected number of calls: 1, Received number of calls: 0 (`client.send`)
  - L2, L3, L5 ×5, L6: `expect(received).toBeDefined()` Received: undefined
  - L4: `deepScan: key found at spyArgs.1.apiKey`
  - L4b: `Matcher error: received value must be a non-null object` Received has value: undefined
  - P1: `deepScan: key found at spyArgs.0.apiKey`
  - P2: `expect(jest.fn()).not.toHaveBeenCalled()` Expected number of calls: 0, Received number of calls: 1 — `1: "P25 queue response:", {"data": {"url": "https://bucket.s3.amazonaws.com/f.pdf"}}`
  - P3: `expect(received).not.toBe(expected)` Expected: not "remote test-key-DO-NOT-LEAK-1234 text"
  - O2: `- "message": "INTERNAL_SERVER_ERROR"` / `+ "message": "db down"`
  - O3: `- "status": 500` / `+ "status": 200`
  - Baseline green: O1 (500, `boom`, 1 error line); 2 `deepScan` self-tests.
- Falsifier (a): removed `'config'` from `FORBIDDEN_KEYS` and skipped it in the walk → L4 still red, `deepScan: key found at spyArgs.1.apiKey`; restored.
- Lint: `npx eslint "src/api/platform-report/**/*.ts" --quiet` → exit 0.
- Evidence re-run (Leader inline, non-author): `npx jest src/api/platform-report --silent --reporters=summary --maxWorkers=2 --coverage=false` → `Test Suites: 1 failed, 4 passed, 5 total` / `Tests: 17 failed, 25 passed, 42 total`; eslint exit 0 → **VERIFIED**.
- Not Done / Assumptions (verbatim from the Implementer, assumptions only, no owed item):
  - P3 asserts status 500, that `message` is a string and not equal to the remote description, that the key is absent everywhere, and that the one error line contains `***`. I pinned no fixed client text, because the design does not give one.
  - P2 requires every `verbose` argument to be a string without the URL. It does not require a `verbose` call to exist, so the design's "URL presence only" wording is not pinned.
  - L1 asserts the fileName exactly as `PRMS-Result-123_PORT_20261211.pdf`. This comes from my mocked procedure data, not from the spec.
  - Fixed texts 502, 504 and `INTERNAL_SERVER_ERROR` are taken from design §5.
  - O3 triggers the out-of-range status by making `resultRepo.findOne` reject with `{ status: 200, message: 'x' }`. The other possible trigger is the procedure path.
  - I used `PowerShell` for jest runs because `npx` was not on the Bash tool's PATH. I prepended `C:\Program Files\nodejs` to PATH for those runs only.
  - One Bash command that grepped `.env*` was blocked by the auto-mode classifier. I dropped it and read no `.env` file.
- Reviewer verdict: **FAIL** (verbatim):

  > STATUS: FAIL
  > SUMMARY: Mostly a strong, well-built gate. All 13 cases are present (L1 runs for both report types). Every error-line check uses an exact count (`toHaveLength(1)` across `Logger.prototype.error` + `console.error`). `deepScan` walks the arguments of all six spies plus the result, and its two self-tests prove it can fail. There is no private-method stubbing: the legacy/P25 switch goes through the mocked `versionRepo`. The key is a fake literal set in `process.env` before the service is built, and no `.env` is read. The fixed texts match design §5. The quoted reds are all assertion reds (O1 is baseline green, as allowed). Two assertions are weaker than the task table, and each would let a T-2 that breaks the spec go green.
  >
  > 1. **Discovered Issue:** The L4b newline check can pass when it should fail. `errorLines()` turns non-string arguments into text with `JSON.stringify`, which writes a raw `\n` as the two characters `\` and `n`. So if T-2 logs an object (for example `this._logger.error('PDF generation failed', { message })`) whose message still contains the raw newline, `expect(lines[0]).not.toMatch(/[\r\n]/)` passes. The "no `\n`" expectation would go unenforced.
  >    **Violated Rule:** tasks.md PLAT-T-1 cases table, L4b; design.md §9; DD-4 Redaction ("collapse whitespace including CR/LF").
  >    **Remediation Suggestion:** In L4b, check the raw spy arguments, not the stringified text. Either require every argument of the single error call to be a string and check each one with `not.toMatch(/[\r\n]/)`, or add a raw-argument walker (like `deepScan`) that fails on any string containing CR or LF.
  > 2. **Discovered Issue:** P3 does not enforce the fixed client text. `expect(result.message).not.toBe(description)` only rules out an exact copy. A T-2 that returns the redacted remote description (`'remote *** text'`) to the client would pass, because `scanEverything` only looks for the KEY.
  >    **Violated Rule:** tasks.md PLAT-T-1 table, P3 ("500 with fixed text"); design.md DD-4 settled rules ("P25 no-URL 500. Fixed client text; the remote `description` goes to the log only, redacted").
  >    **Remediation Suggestion:** Without pinning a specific string (the spec gives none), assert the description reaches neither field: `expect(result.message).not.toContain('remote')`, `expect(result.message).not.toContain('***')`, and the same for the `response` field (stringified). Keep the existing checks.
  >
  > ADVISORY: (1) Reliability — L2's microtask loop waits up to 100 ticks for `send`; `await jest.advanceTimersByTimeAsync(0)` or a larger budget is sturdier. (2) Readability — comment that P2 accepts no `verbose` call. (3) Risk — `scanEverything` does not cover `Logger.prototype.debug` / `fatal`. (4) Resilience — O3 could also check `message === TEXT_500`.
- runtime events: none.
- spawns: implementer 28 calls, 127 793 tokens, ended partial (assumptions only); reviewer not reported by host, ended fail.

**Attempt 2** — 2026-12-11 (rework after FAIL; effort bumped to high)

- Files changed: `onecgiar-pr-server/src/api/platform-report/platform-report.service.spec.ts` (new file, now 451 lines).
- Changes: (1) `assertNoCrLf` raw-argument walker over every raw arg of the error calls in L4b (old line regex kept), with a permanent harness test "assertNoCrLf harness (must be able to fail)"; (2) P3: `result.message` and `asText(result.response)` contain neither `'remote'` nor `'***'`; advisories applied — L2 `advanceTimersByTimeAsync(0)` + `expect(client.send).toHaveBeenCalledTimes(1)`, P2 comment (no verbose call required), `Logger.prototype.debug`/`fatal` spied and scanned, O3 also asserts `message === TEXT_500`.
- Proof the fixes can fail: walker harness test throws on `{ message: 'a\nb' }` and a nested `\r` where `asText()` passes; throwaway P3 check on `{status:500, message:'remote *** text'}` → `Expected substring: not "remote"` / `Received string: "remote *** text"` (throwaway deleted).
- Implementer verification: target file 21 tests → 17 red, 4 green (3 harness tests + O1 baseline green). Changed reds, verbatim:
  - L4b: red at `expect(result).toMatchObject({ status: 502 })`, received `undefined` (walker reached only after T-2).
  - P3: `Expected: not "remote test-key-DO-NOT-LEAK-1234 text"`.
  - L2: `expect(client.send).toHaveBeenCalledTimes(1)` expected 1, received 0 — **deviation from the predicted red** ("L2/L3 received undefined"); the Reviewer judged it a valid assertion red (legacy path uses `emit`, `platform-report.service.ts:339`).
- Lint: exit 0. Falsifier (a) not re-run (deepScan unchanged; its harness tests green).
- Evidence re-run (Leader inline, non-author): `npx jest src/api/platform-report --silent --reporters=summary --maxWorkers=2 --coverage=false` → `Test Suites: 1 failed, 4 passed, 5 total` / `Tests: 17 failed, 26 passed, 43 total`; eslint exit 0 → **VERIFIED**.
- Not Done / Assumptions (verbatim, assumptions only, no owed item):
  - Assertion 1 on the L4b walker is not red on current code. The failure that shows is the earlier 502 check, because the service returns `undefined`. The walker is proven by its harness test instead. It will first run for real once T-2 lands.
  - No exact client string is pinned for P3, since the spec gives none. The check is that `'remote'` and `'***'` appear in neither client-visible field.
  - The `'remote'` and `'***'` checks assume T-2's fixed 500 text contains neither.
- Reviewer verdict: **PASS** — "Attempt 2 fixes both Attempt-1 FAIL issues and weakens nothing. The file has all 13 tasks.md cases plus three tests that prove the helpers can fail. Every observed red is an assertion red." Exact-1 error counts kept (`toHaveLength(1)`), no private stubbing, no `.env` reads.
- ADVISORY (advisory-grade, recorded only):
  - Reliability: L2's 504 / `TEXT_504` / `response.error` checks never observed red (the `send` check fails first); the timeout branch first runs for real in T-2. Suggested T-2 falsifier: remove `timeout(...)` → L2 red.
  - Readability: when T-2 picks the P25 no-URL fixed text, pin it in P3.
  - Risk: P2 requires every `verbose` arg to be a string — a context object would turn P2 red without a leak (brittle).
  - Reliability: L2 relies on `advanceTimersByTimeAsync(0)` draining the mock awaits before `send`; if T-2 adds timer-dependent awaits, expect a harness red.
- runtime events: none.
- spawns: implementer 18 calls, 107 244 tokens, ended partial (assumptions only); reviewer 8 calls, 66 144 tokens, ended complete. (Attempt 1 reviewer: 7 calls, 82 185 tokens.)

**PLAT-T-1 final: PASS** (2 attempts, closed by Reviewer PASS on attempt 2).
- Requirements covered: PLAT-R-1, PLAT-R-2, PLAT-R-3, PLAT-NFR-1, PLAT-NFR-2 (as red gates).
- Decisions: skill deviation `nestjs-testing` for `nestjs-expert` (not installed).
- Forward pointers for PLAT-T-2 (carry in its brief): L2 timeout branch first exercised in T-2 — add falsifier "remove `timeout(...)` → L2 red"; L4b CR/LF walker first exercised in T-2; P3 assumes the fixed 500 text contains neither `remote` nor `***`; P2 requires `verbose` args to be plain strings.
- Running totals vs budget (design §13): tasks 1 of 3 · LOC 451 (spec file alone) vs ~260 for the whole spec (~180 planned for the spec file) · review rounds 2 of 2 (both spent on T-1; T-2 still owed one). **Budget tripwire exceeded on LOC and review rounds — stopped for the user.**
- Budget tripwire decision (2026-12-11): Santiago answered "continúa" → continue to PLAT-T-2 with the budget raised to about 550 LOC and 3–4 review rounds. No commit requested yet; PLAT-T-1 left uncommitted.

### PLAT-T-2 — Legacy `send`, one sanitizer, removal of FM helpers

**Attempt 1** — 2026-12-11 · **final: PASS** (1 attempt; parallel lens reviewers, security surface)

- Files changed: `onecgiar-pr-server/src/api/platform-report/platform-report.service.ts`, `onecgiar-pr-server/src/api/platform-report/platform-report.constants.ts` (+136 / −65). Spec file untouched.
- Skills assigned: `nestjs-feature`, `error-handling-patterns`, `tdd` (deviation: `nestjs-expert` not installed). Effort: high.
- Implementation: `LEGACY_PDF_REPLY_TIMEOUT_MS = 55_000`; private `sendRemote<T>` wraps `client.send` (optional timeout) and rethrows a tagged `RemotePdfError` (`TimeoutError` → 504, any other failure incl. `EmptyError` → 502) carrying only string `remoteMessage` / `remoteCode`; legacy reply validated as a string starting with `https://`; `cleanText` redacts the `MICROSERVICE_API_KEY` value to `***`, collapses whitespace incl. CR/LF, caps at 200; `sanitizePdfError` (`// @akili-spec bugfix/platform-report-pdf-key-leak`) writes one `_logger.error` line in the §9 format (`n/a` before `fileName`/flow are known) and calls `returnErrorRes({ error: sanitized, debug: false })`; P25 `console.log` → `verbose` with URL presence only; `fetchPDF`, `generatePdf`, `axios` import and `ValidationResponse` deleted.
- Implementer verification: module suite 5 suites / 43 tests passed (incl. controller spec); `npx tsc --noEmit -p tsconfig.json` exit 0; eslint exit 0.
- Falsifiers (against the post-change code, each reverted; file diffed against a pre-falsifier backup):
  - (b) extra `this._logger.error('x', error)` → L4 red: `expect(received).toHaveLength(expected) Expected length: 1 Received length: 2 Received array: [["x", {"remoteCode": undefined, "remoteMessage": "x", "source": "remote", "status": 502}], ["PDF generation failed result=123 ...` (L4b also red, length 2).
  - (c) `client.send<T>` → `client.emit<T>` in `sendRemote` → L1 red: `expect(jest.fn()).toHaveBeenCalledTimes(expected) Expected number of calls: 1 Received number of calls: 0` (spec line 278).
  - (d) range check dropped (only `Number.isInteger`) → O3 red at `toMatchObject({ status: 500, message: TEXT_500 })` (spec line 448); `Tests: 1 failed, 20 passed, 21 total`.
  - (e) [advisory-grade] `timeout(...)` removed → L2 red as `thrown: "Exceeded timeout of 5000 ms for a test.` — a jest-timeout red; the reliability Reviewer accepted it because the behaviour under test is "must NOT hang".
  - (f) `sendRemote<number>` → tsc red: `src/api/platform-report/platform-report.service.ts(369,43): error TS2339: Property 'startsWith' does not exist on type 'never'.` — **deviation**: ts-jest diagnostics also fail the suite (`Tests: 0 total`), so tests are not green while tsc is red as the task predicted; gate bit harder than predicted, accepted.
- P-6 grep (`fetchPDF|generatePdf|file-management/validation|MS_FM_URL`, src/test/client): only hit `src/api/platform-report/platform-report.service.spec.ts:89` (fake `MS_FM_URL` env fixture of the T-1 spec); 0 in code.
- Evidence re-run (Leader inline, non-author): `Test Suites: 5 passed, 5 total` / `Tests: 43 passed, 43 total`; tsc exit 0; eslint exit 0; P-6 grep → spec fixture only → **VERIFIED**.
- Not Done / Assumptions (verbatim, assumptions only, no owed item):
  - I did not edit the spec. P3 still uses the loose check, and L2 still uses the `55_000` literal.
  - P25 no-URL: the client text is the 502 text "The PDF could not be generated. Please try again later." but with body status 500. It contains neither `remote` nor `***`, so P3 passes. If you want it pinned in P3, that is the permitted spec edit.
  - Redaction covers only the `MICROSERVICE_API_KEY` value (read at class init and again from `process.env` at call time). I assumed no other key values are meant by "key values".
  - The result code and phase in the log line come from request input and go through `cleanText`, so they get the same collapsing, redaction and cap.
  - The only hit left from the P-6 grep is the spec's `MS_FM_URL` env fixture, which I left alone because the spec is protected.
  - Not run: the full server suite, and any test of `onModuleInit` logging (out of scope).
- Reviewer verdicts (parallel lens mode, effort high + security surface):
  - Security / risk lens: **PASS** — "On every path in the diff, no raw error object, `config`/`headers`/`request`, or API key value reaches a logger or the returned object." Exactly one error line per failure; redaction before the cap; scope `MICROSERVICE_API_KEY` matches DD-4 (the only credential the service holds); `error.utils.ts` unmodified.
  - Reliability / resilience / readability lens: **PASS** — §5 table matched row by row (as amended by DD-4 settled rules); tagged errors resolve only to 502/504; P25 success `{ pdf, fileName }` untouched and no P25 timeout added; §9 format with `n/a`; dead code gone. Falsifiers (e) and (f) adjudicated acceptable.
- ADVISORY (advisory-grade, recorded only):
  - Readability: P25 no-URL uses `PDF_TEXT_502` with body status 500 — rename (e.g. `PDF_TEXT_FAILED`) or comment.
  - Readability: `sanitizePdfError(error: any, …)` → `unknown` + narrowing.
  - Reliability: `failureContext.flow = 'legacy'` set late; failures in between log `flow=n/a`.
  - Resilience: P25 has no reply timeout (deliberate per DD-4) — list as a follow-up next to P-12.
  - Reliability: untagged 400–599 passthrough relies on every remote call staying inside `sendRemote`.
  - Risk: `remoteCode` accepts a numeric `e.code` (stringified); §7 says "a string `code`" — harmless widening, noted here.
  - Risk (pre-existing, outside diff): `getContributorsExtras` (`service.ts:503-505`) interpolates `error?.message ?? error` unredacted; `onModuleInit` logs AMQP `error.message` (could echo a broker URL). Candidates for the proposal option C follow-up.
- runtime events: none.
- spawns: implementer 27 calls, 149 323 tokens, ended partial (assumptions only); reviewer (security) not reported by host, ended complete; reviewer (reliability) 7 calls, 64 484 tokens, ended complete.
- Requirements covered: PLAT-R-1, PLAT-R-2, PLAT-R-3, PLAT-NFR-1..3. Bilateral change log: n/a (`/api/bilateral/*` untouched, response shape unchanged).
- Running totals vs raised budget (~550 LOC, 3–4 review rounds): tasks 2 of 3 · LOC ≈ 652 (451 spec + 201 service/constants changed lines) · review verdicts 4 (T-1: 2, T-2: 2 parallel). **LOC tripwire exceeded again (~652 vs ~550) — stopped for the user.** PLAT-T-3 is a HITL TEST check and needs commit + merge to `staging` + deploy first.
- Budget tripwire decision (2026-12-11, after PLAT-T-2): Santiago accepted the LOC overrun (~652 vs ~550). Commit / merge to `staging` still pending his answer.
- Rollout deviation (2026-12-11): the staging merge 792b332f0 (15:08Z) landed before release PR #821 (staging → master) was merged at 15:29Z, so the fix went to `master` / PROD inside #821 without the PLAT-T-3 TEST check first and without being named in the PR title. PLAT-T-3 is still owed; run it on PROD (and TEST if deployed).

### PLAT-T-3 — Manual check (run on PROD, since the fix shipped in #821) — 2026-12-11, partial

Run by the Leader through the user's Chrome session on `reporting.cgiar.org` (public `/api/platform-report/*`, no token used).
- P22 result 46, phase 4: `/reports/result-details/46?phase=4` rendered `PRMS-Result-46_P22_20261211_1859.pdf` (8 pages) in under 10 s. **PASS.**
- P22 result 19634, phase 4: `GET /api/platform-report/result/19634?phase=4` → HTTP 200, keys `pdf, fileName`, `fileName` `PRMS-Result-19634_P22_20261211_1902.pdf`, `pdf` host `microservice-reports.s3.amazonaws.com`, 1 610 ms round trip. **PASS.** This settles P-3 on PROD for results and records P-4 (generation well under 55 s).
- P22 IPSR 20473, phase 5 (IPSR 2024 - P22): the page shows the warning state ("Something went wrong"), not "Sorry!". Body: `{ status: 500, message: "[PlatformReportRepository] => error: QueryFailedError: FUNCTION prdb.reportIPSRPathwaysByCode does not exist", response: { error: true } }`, 253 ms. The failure happens in the data step (`getDataFromProcedure(report.function_data_name, …)`, `platform-report.service.ts:131-137`), **before** any RMQ call, so it is not caused by this fix and is not a P-3 refutation: the IPSR report row points to a DB function missing in PROD. No key, headers or config in the body.
- Not done: server-log grep for `X-API-Key` / `config:` (no log access from this session — owner: Santiago/Cristian); optional failure-injection step; P-5 / P-12 questions to Cristian.
- New findings (outside this spec, follow-ups):
  1. PROD DB lacks `prdb.reportIPSRPathwaysByCode` (referenced by the IPSR `platform_report.function_data_name`), so every IPSR PDF fails. Not in any server migration (`grep -rn reportIPSRPathwaysByCode src` → 0 hits).
  2. The 400–599 internal passthrough returns the repository message, which names a DB function — a minor information disclosure on a public endpoint. Candidate for the proposal option C hardening.
- Closure decision (2026-12-11): Santiago chose to close the spec now and defer the rest. PLAT-T-3 closed with deferred items: server-log grep for `X-API-Key` / `config:` (owner Santiago/Cristian), key rotation R1 and log purge R3 (Cristian), P-5 / P-12 questions (Cristian), the missing PROD function `prdb.reportIPSRPathwaysByCode` (separate bug, not this spec) and the internal-message disclosure (option C follow-up). Review: checklist task, closed by user decision.
