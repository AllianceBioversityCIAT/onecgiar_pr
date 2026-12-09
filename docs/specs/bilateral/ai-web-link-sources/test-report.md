# Test Report — Web links as AI screening sources

## Document Control

| Field | Value |
|---|---|
| Spec | `docs/specs/bilateral/ai-web-link-sources/` |
| Branch / code under test | `feature/itsm-1831-ai-web-link-sources` @ `bf8fdf3d5` (T-1..T-8) |
| Date | 2026-12-09 |
| Overall status | **PASS**: one PRODUCT_BUG (PB-1, a log leak on the promotion failure path) was found and fixed in the same run. Server 547/547, client 2910/2910 |
| Leader | Claude Code, `opus` (T1) |
| Testers | 2, in parallel, both on `opus`. The `akili-tester` wrapper is bound to `sonnet`, the same model as every Implementer, so the per-spawn model override was used (author ≠ tester, rule step 2) |
| Persona note | `akili doctor --agents` (2026-12-09) reported `tester.md` → `prove-behavior` OUTDATED. Pending for `staging` (shared-file discipline) |

## Summary

| Suite | Tester | Before | After | New tests | Status |
|---|---|---|---|---|---|
| Backend unit (server, `src/api/bilateral-ai`) | opus | 15 suites / 505 passed | 16 suites / **547 passed** (after the PB-1 fix; 546 + 1 intentional red before it) | 42 in `services/bilateral-ai-web-link-sources.tester.spec.ts` | **PASS** (PRODUCT_BUG PB-1 found → fixed) |
| Frontend unit (client, `src/app/pages/bilateral`) | opus | 70 suites / 2892 passed | 70 suites / **2910 passed** | 18 (17 in `bilateral-ai-upload.component.spec.ts`, 1 in `draft-evidence-list.component.spec.ts`) | **PASS** |
| Integration / E2E | — | — | — | — | Not run. No Cypress journey for this surface. The end-to-end path is covered by the AWL-T-9 HITL on dev/test |

- Author TDD tests from `/akili-execute` (T-2..T-8, mutation-verified, see `execution.md`) were **cited, not rewritten**. Testers added tests only for the clause-level gaps they found.
- Lint and type gates after the new tests: server `eslint` exit 0 and `tsc --noEmit` exit 0; client `ng lint` "All files pass linting."
- Tester mutation checks on new client tests: changing the length check `>` to `>=` turned the boundary test red; removing `preventDefault` on Enter turned the keyboard test red.

## Backend Unit Tests

**Command** (from `onecgiar-pr-server`): `npx jest src/api/bilateral-ai --silent --reporters=summary --forceExit --maxWorkers=2`

New file `src/api/bilateral-ai/services/bilateral-ai-web-link-sources.tester.spec.ts` (42 tests):

| Group | Tests | What it proves |
|---|---|---|
| AC-5 | 6 | Every refusal reason → 400 with PDF guidance. `uploadFiles`, `uploadSnapshots`, `save` and `publish` are never called |
| AC-4 | 9 | Real fetcher and guard inside `createJob`: six malformed forms plus a duplicate → `invalid_address`, with **0 `dns.lookup`** and **0 `axios.request`** calls and nothing stored. A control test proves the lookup is reachable for a valid link |
| AC-3 | 17 | 13 literal spellings → `blocked_address`, with no resolver call and no request. A host resolving to loopback, a mixed answer, or IPv4-mapped loopback gets **0 connections** on a loopback `net.Server`. A control test with an unguarded agent does connect |
| I-16 | 1 | When the batch clock fires, `/drip` is refused as `unreachable` within 2 s and the server sees the socket close |
| AC-10 | 3 | Real `HttpExceptionFilter`: logs carry only `host=`. No `token=abc`, no path, no `pw@`. The link appears only in the response body |
| AC-6 / AC-7 | 4 | Real `BilateralAiEvidenceTransferService` through `promoteDraft`. The SharePoint path runs only for the PDF key, and links become `is_sharepoint 0` rows with the original address. A second promotion adds nothing. AC-7 with a plain driver error: `status_id` is exactly Editing (`1`) and the log carries the host only. **AC-7 with a value-quoting driver error: FAIL** (see Remediation) |
| mixClass | 2 | links-only → `documents`; link + audio → `audio` |

## Frontend Unit Tests

**Command** (from `onecgiar-pr-client`): `npx jest src/app/pages/bilateral --silent --reporters=summary --no-coverage --maxWorkers=2` → 2910 passed

| Group | Tests | What it proves |
|---|---|---|
| §8 a11y | 4 | The input has an associated label and its hint is the description. An error sets `aria-invalid` plus `aria-describedby` pointing at the error element. Each remove button has an `aria-label` that names its URL. The live region announces add and remove. Enter adds a link and does not submit (`defaultPrevented`, no POST) |
| AWL-R-6 | 6 | Each reason maps to its own copy, not the fallback, and the remove button is described by the reason |
| AWL-AC-2 (client) | 1 | 4 files + text + 2 links: the 7th source is blocked and `onSubmit` is a no-op over the cap |
| AWL-R-15 / AC-4 | 5 | A 2,048-character link is accepted and 2,049 is refused. `ftp:`, `javascript:` and `file:` are refused and never sent. A duplicate that differs only by host case is caught |
| AWL-R-14 security | 1 | An injected `javascript:` link renders as `href="unsafe:javascript:alert(1)"` |
| 429 (documented limitation) | 1 | A 429 without the `WEB_LINKS_RATE_LIMITED` code shows the link-check wording. This pins today's behaviour; the spec only asks for a neutral message (advisory from the T-7 review) |

## Integration Tests

None as a separate suite. The cross-module paths (createJob → fetcher → guard → storage, promoteDraft → transfer service → filter) are exercised inside the backend unit suite with real collaborators and loopback servers. No integration suite was planned beyond that, because there is no running-stack harness for `center/ai`.

## E2E Tests

Not run. There is no `*.cy.ts` for the AI upload or draft-detail surface (the T-7 and T-8 greps found none). The user journey is proven by **AWL-T-9** (HITL on dev/test, still pending).

## Coverage & Traceability

| Requirement | Scenario clause | Test type | File / test | Result | Notes |
|---|---|---|---|---|---|
| AWL-R-1 / AC-2 | cap of 6, client + server; no job, nothing stored | unit | server: `bilateral-ai.service.spec` "(2) counts links toward the source cap…", `file-storage.service.spec` "(2) 4 files + text + 2 links…" · client: `AWL-AC-2 (client)…` + author `AWL-AC-2: with 5 sources…` | PASS | |
| AWL-R-2 / AC-4 | `invalid_address`; **no DNS lookup and no fetch** | unit | `web-link-guard.spec` tables (author) · tester AC-4 ×9 · client R-15 ×5 | PASS | |
| AWL-R-3 / AC-3 | `blocked_address`; **no TCP connect**; redirect hops; mixed answer | unit + loopback | guard spec 0-connect (author) · web-link spec redirect to internal literal (author) · tester AC-3 ×17 | PASS | Redirects through the https agent, and a redirect to a hostname that resolves private, are covered by source citation only (gap G-3) |
| AWL-R-4 | 10 s per link / 5 MB (25 MB PDF) / 20 s batch; no partial snapshot | unit + loopback | web-link spec wall-clock and size-cap tests (author) · tester I-16 | PASS | Slow-drip spread 2 ms (T-3) |
| AWL-R-5 / AC-1 | text snapshot; original address kept; key in `keys`; counts 2 | unit | author: "extracts readable text…", "follows a safe redirect…SUBMITTED address", "fetches, then uploads…(AWL-AC-1)", "(3) mining keys…" | PASS | Real extraction quality is G-1 (HITL) |
| AWL-R-6 / AC-5 | categories, PDF guidance, no job, **no storage objects** | unit | author "(1) a refused link stops…" · tester AC-5 ×6 · client R-6 ×6 + author wrapped-400 | PASS | |
| AWL-R-7 | mining contract unchanged | unit | author "(3)…", "(5) web_links null sends exactly…" | PASS | |
| AWL-R-8 | job stores url, key, kind | unit | author "fetches, then uploads…" | PASS | |
| AWL-R-9 | WEB_LINK draft evidence; **no snapshot DOCUMENT** | unit | author "writes 1 DOCUMENT + 1 WEB_LINK per draft…" | PASS | |
| AWL-R-10 / AC-6 | link evidence; idempotent; **snapshot not attached as file** | unit | author transfer link pass · tester AC-6 ×2 | PASS | |
| AWL-AC-7 | promotion succeeds, Editing, **log with host only** | unit | tester AC-7 ×2 | PASS | PB-1 fixed |
| AWL-R-11 / AC-8 | snapshot reused on retry; no fetch; `410` when gone | unit | author "(4) …410 SOURCES_GONE…", "retries a link job without fetching" | PASS | |
| AWL-R-12 / AC-10 | host, outcome, status, bytes only; **no query, path or body** | unit | author web-link logging test + "keeps the refused URL out…" · tester AC-10 ×3 | PASS (fetch, refusal and promotion-failure paths) | PB-1 fixed |
| AWL-R-13 | JWT `center/*`, no new public route | static | `git diff 570a90c5b HEAD`: no `app.module.ts` / `auth/` change; `center/ai/jobs` not in the exclude list (`app.module.ts:149-155`) | PASS | No e2e |
| AWL-R-14 | link anchor, new tab, `rel`, no signed URL; sanitized | unit/DOM | author `AWL-R-14…` ×2 · client security test | PASS | Long-URL wrap is G-2 (HITL) |
| AWL-R-15 | client: malformed, scheme, length, duplicate | unit/DOM | author + client ×5 | PASS | User-info/port not checked client-side; the server refuses them (T-7 review, R-15 is SHOULD) |
| AWL-R-20 | a PDF behind a link is stored as `.pdf` | unit | author "keeps a 6 MB PDF as bytes" + storage key test | PASS | |
| AWL-AC-9 | old jobs and no-link jobs unchanged (server + client) | unit | author `web_links null` tests (createJob, processJob, retry, projections, list counts) · client model/card/evidence-list AC-9 | PASS | |
| §8 a11y / i18n | label, describedby, keyboard, live region, copy file | DOM | client a11y ×4 + exact-copy assertions | PASS | |
| S-1 | 429 at ≥ 5 link jobs / 10 min | unit | author "(6)…" ×3 | PASS | The created-jobs-only gap is S-1a (accepted) |

## Remediation

### PB-1 — Link-evidence failure log could carry the URL path and query (PRODUCT_BUG) — **RESOLVED 2026-12-09**

| Field | Value |
|---|---|
| Violates | `AWL-AC-7` ("the failure is logged with host only"), `AWL-R-12`, `AWL-AC-10`, `.cursorrules` |
| Where | `onecgiar-pr-server/src/api/bilateral-ai/services/bilateral-ai-evidence-transfer.service.ts:138-140`. The warn line ends with `: ${message}`, the raw driver error |
| Failing test (left red) | `bilateral-ai-web-link-sources.tester.spec.ts` → `AWL-AC-7 link evidence insert throws (a driver error quoting the offending value) → …` |
| Observed log | `AI link evidence failed (draftId=5, resultId=100, draftEvidenceId=7, host=example.org): Incorrect string value: '\xF0\x9F\x98\x80/reports/2026?token=abc' for column 'link' at row 1` |
| Trigger | Latent: only when the MySQL error quotes the value. The T-5 reviewer flagged it as an advisory; it was not acted on |
| Fix | Log `error.name` / `error.code` (or a fixed category) instead of `message`. One line in the transfer service, plus keeping the existing plain-error AC-7 test green. Route: an `/akili-execute` rework of AWL-T-5 (Implementer → Reviewer) |

## Accepted Gaps

| ID | Gap | Why not automated | Owner |
|---|---|---|---|
| G-1 | P-4: real extraction quality (IFPRI page) | Needs the external text-mining service and a human judgment | AWL-T-9 HITL |
| G-2 | `md` layout of the upload block; long-URL wrap in the draft sources list | jsdom has no layout engine | AWL-T-9 HITL (browser) |
| G-3 | Redirect through the guarded **https** agent, and a redirect to a hostname resolving private | Needs TLS on the loopback test server. Covered by source citation (follow-redirects re-selects `agents[scheme]` per hop, T-3 review) | Accepted; candidate for a later test |
| G-4 | P-11 Lambda egress, P-12 PROD Node version (html-to-text v9 never executed on Node 14), real latency vs 29 s incl. synchronous extraction | Environment facts | AWL-T-9 HITL (Santiago + Cristian Gamboa) |
| G-5 | `response_snapshot` may echo snapshot keys | External service contract not in repo | AWL-T-9 HITL |
| G-6 | S-1a: rate limit counts only created jobs | Accepted by the user 2026-12-09 | Follow-up spec |
| G-7 | 429 wording shown for any 429 | Pinned as a documented limitation; the spec asks only for a neutral message | Advisory |

### PB-1 resolution

| Field | Value |
|---|---|
| Decision | User, 2026-12-09: "fix it now" |
| Fix | `bilateral-ai-evidence-transfer.service.ts` link-pass warn now logs `error=${error.code ?? error.name ?? 'unknown'}` instead of the raw message. New line: `AI link evidence failed (draftId=…, resultId=…, draftEvidenceId=…, host=example.org, error=<code\|name>).` No test edited |
| Verification | Implementer and Leader re-run **VERIFIED**: `npx jest src/api/bilateral-ai` → 16 suites / 547 passed · tsc 0 · eslint 0. Mutation: restoring `: ${message}` turns the PB-1 test red (`Expected substring: not "token=abc"`) |
| Review | `akili-reviewer` (`opus`) **PASS**. mysql2/TypeORM `code`/`name` are symbolic and never quote the value. The `promoteDraft` catch (`bilateral-ai.service.ts:1035`) cannot be reached from the link path. `outcomes[].errorMessage` is never read, logged or returned |
| Residual (not changed, outside the web-link path) | Other `logger` lines in `api/bilateral-ai` that interpolate `message` (`evidence-transfer.service.ts:72,107,273`, `bilateral-ai.service.ts:1035,1450`, `bilateral-ai.consumer.ts:37,86`, `text-mining.service.ts:56`) are not on link data. They are pre-existing and noted for a later hardening pass |
