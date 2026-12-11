# Execution — Web links as AI screening sources

## Document Control

| Field | Value |
|---|---|
| Spec | `docs/specs/bilateral/ai-web-link-sources/` |
| Ticket | ITSM-1831 (no ticket reply as part of this spec) |
| Branch | `feature/itsm-1831-ai-web-link-sources`, cut from `origin/staging` @ `97f311e4d` on 2026-12-09 (upstream unset so nothing is pushed to `staging` by accident) |
| Baseline check | `git diff --stat 174e21fa1 origin/staging -- onecgiar-pr-server/src/api/bilateral-ai onecgiar-pr-client/src/app/pages/bilateral onecgiar-pr-server/src/migrations` → empty. The design's line citations (verified at `174e21fa1`) hold on the branch base |
| In-flight conflict check | `docs/specs/bilateral/*/execution.md`: no in-flight spec on `api/bilateral-ai` (`qa-ai-traffic-light` is in rework but is not in this module) |
| Approval Mode | **gated** (requirements Document Control) |
| Leader | Claude Code, `opus` (T1) |
| Implementer | `akili-implementer` wrapper → `sonnet` (T2) |
| Reviewer | `akili-reviewer` wrapper → `opus` (T3) — differs from the Implementer |
| Persona drift (`akili doctor --agents`, 2026-12-09) | `implementer` current · `reviewer` current · `leader` `primary-instructions` OUTDATED (2.36.0) · `tester` `prove-behavior` OUTDATED. Not fixed here: `.agents/` is a shared file (shared-file write discipline) → pending item for `staging` |
| Runtime note | Node is not on the shell PATH on this machine. All commands use `C:\nvm4w\nodejs` (Node v20.20.2), which meets the §6 pre-check (`node -v` 20.x) |
| Kaizen Active Lessons | `docs/specs/kaizen-log.md` does not exist → none loaded |
| Budget (design §14) | 9 tasks · ~720 prod LOC · ~900 test LOC · ~11 review rounds |

## Task Execution History

### `AWL-T-1` — Schema, entities, enum and response DTO fields — **PASS** (2026-12-09; blocked first, unblocked by the user's decision below)

| Field | Value |
|---|---|
| Status | **blocked**: `Not Done / Assumptions` names a blocker, so the task is escalated to the user and not reviewed yet |
| Attempts | 1 (no rework attempt consumed: this is a blocker, not a FAIL) |
| Files changed | `onecgiar-pr-server/src/migrations/1794100000000-AWL-BilateralAiWebLinks.ts` (new, class `AWLBilateralAiWebLinks1794100000000`, idempotent up/down in the information_schema style of the STN exemplar) · `api/bilateral-ai/entities/bilateral-ai-job.entity.ts` (`web_links` json nullable, typed `{url,key,kind}[] \| null`) · `entities/draft-evidence.entity.ts` (`WEB_LINK`, `source_url` varchar(2048) nullable) · `dto/bilateral-ai-job-response.dto.ts` (`BilateralAiJobWebLinkDto` without `key`, `web_links`, new `BilateralAiJobListItemWebLinkCountDto` because no list-item DTO existed) |
| Timestamp | `1794100000000`: above the highest found on the working tree, `origin/qa-development-2026-ss` and `origin/performance-refactor` (`1794000000000`) |
| Verification run | `migration:check` (before run): only `AWLBilateralAiWebLinks1794100000000` pending, so the disqualifier did not fire. The tool also reported "Executed 518 vs total 510" (the DB has migrations this checkout lacks) · `tsc --noEmit`: exit 0 · `eslint` (3 files + migration) `--quiet`: exit 0 |
| Blocker | The DB host in `onecgiar-pr-server/.env` is a private LAN address, not localhost. That contradicts the user's 2026-12-09 answer ("Local MySQL only"). `migration:run` hung about 5 minutes with no output and the Implementer killed it. A read-only information_schema check afterwards found no `web_links` or `source_url` column, so nothing was applied. Revert not exercised. Host not recorded (`.cursorrules`) |
| Not Done / Assumptions (verbatim gist) | DoD open: run → revert (columns gone) → re-run → `migration:check` green. `key` kept in the entity type (design §3.1), absent from the response DTO (DD-7). No `migration:generate` schema-diff check |
| spawns | implementer 26 calls, 98,637 tokens, ended partial |
| Reviewer | not run (task not complete) |
| Decision (user, 2026-12-09) | "Skip the DB run". The `.env` DB is not touched. The Reviewer audits the up/down SQL. The real up → revert → up run is **deferred** to CI `migration:check:ci` and the AWL-T-9 dev/test deploy. DoD item 1 is therefore closed by review plus deferral, not by a local run. The deferral rests on one assumption, "no disposable local DB is available", and the 2026-12-09 probe (the `.env` host is a shared LAN DB) confirmed it |
| Reviewer (attempt 1, `opus`, override (b) stored field + migration) | **PASS**. The migration's `down` exactly reverses `up`, both valid on MySQL 8. Entities nullable. `key` is kept in the entity type and absent from the response DTO (DD-7). The `web_link_count` documentation class fits the Swagger-only scope (the controller has no `@ApiOkResponse` for these routes). Recorded gap: up/down was read, not run |
| ADVISORY (recorded, no action) | READABILITY: the new classes sit between the existing JSDoc and `BilateralAiJobResponseDto`, so the comment now attaches to the wrong class. READABILITY: the migration header cites "repo rule 25 / four futures". The Leader's grep of `onecgiar-pr-server/**/*.md` found no such text, so the citation is unsourced. RISK (rollback): after T-4/T-5, reverting would leave formal `WEB_LINK` rows that the old guard refuses (P-8). The rollback note belongs in the PR description. RELIABILITY: the response DTOs are not wired to `@ApiOkResponse` (outside scope) |
| Forward pointer → AWL-T-9 | The Reviewer asks that the dev/test deploy check include an explicit `migration:revert` then re-apply, not only the apply (follows from the user's deferral decision). Carry it into the T-9 brief |
| Evidence re-run (Leader inline, after AWL-T-2 reported) | **VERIFIED**: `npx tsc --noEmit -p tsconfig.json` exit 0 (Implementer: exit 0) · `npx eslint "src/api/bilateral-ai/**/*.ts" <migration> --quiet` exit 0 (Implementer: exit 0) |
| Final status | **PASS** (2026-12-09). Requirements covered: `AWL-R-8`, `AWL-R-9` (type). Final verification: tsc + eslint green; DB up/down deferred per the user decision. Running totals: 1 of 9 tasks, ~60 prod LOC, 1 review round |

### `AWL-T-2` — URL validation and SSRF guard module — **PASS** (2026-12-09)

| Field | Value |
|---|---|
| Attempts | 1 |
| Files changed | `onecgiar-pr-server/src/api/bilateral-ai/services/web-link/web-link-guard.ts` (new, 182 lines, no Nest import) · `web-link-guard.spec.ts` (new, 376 lines, 100 tests) · `onecgiar-pr-server/package.json` + `package-lock.json` (`ipaddr.js` `^2.5.0` direct) |
| Exports (for T-3) | `validateWebLink` → `{ok:true, href} \| {ok:false, reason}` · `isPublicAddress` · `checkRedirectHop(href: string)` · `createGuardedLookup(resolver?)` / `guardedLookup` · `buildGuardedAgents(resolver?)` → `{httpAgent, httpsAgent}` · `BlockedAddressError` (`reason`, `code`), `WebLinkCheck`, `WebLinkRefusalReason`, `MAX_WEB_LINK_LENGTH` |
| Skills | Assigned `nestjs-expert`, `tdd`, `error-handling-patterns`. **Lookup note:** `nestjs-expert` is not installed in this environment ("Unknown skill"), so the Implementer loaded `tdd` + `error-handling-patterns` only. Future briefs use `nestjs` (the installed equivalent) |
| Implementer verification | `npx jest src/api/bilateral-ai/services/web-link --silent --reporters=summary --forceExit` → `Tests: 100 passed, 100 total` · `npx tsc --noEmit -p tsconfig.json` exit 0 · `npx eslint "src/api/bilateral-ai/services/web-link/**/*.ts" --quiet` exit 0 |
| Red run (first assertion-level) | Against a permissive stub, "refuses ftp scheme as invalid_address": expected `{"ok": false, "reason": "invalid_address"}`, received `{"href": "ftp://example.com/file", "ok": true}` |
| Mutations observed red | **M1** `isPublicAddress` → `range() !== 'private'`: 37 failed (169.254.169.254, 100.64.0.1, 198.18.0.1, ::7f00:1, `[::ffff:127.0.0.1]` hop, 3 `buildGuardedAgents` tests) · **M2** single-pair lookup only: 1 failed ("array form: returns every checked entry when options.all is true") · **M3** port check dropped: 3 failed (incl. "re-applies the address rules per hop: redirect to another port") · **M4** `checkRedirectHop` literal-IP only: 5 failed (per-hop scheme / file: / port / userinfo / length) · **M5** extra blocks removed: 6 failed (all `::/96` forms). Final tree carries no mutation |
| `npm ls ipaddr.js` | `@nestjs/platform-express@11.0.4 → express@5.0.1 → proxy-addr@2.0.7 → ipaddr.js@1.9.1` and top-level `ipaddr.js@2.5.0` (our import) |
| P-19 outcome | **Settled 2026-12-09.** A stub resolver drives `createGuardedLookup` in both forms (`options.all` → checked array; otherwise the first checked pair). Both refuse the mixed answer `["93.184.216.34","10.0.0.5"]`. The resolver is always called with `all:true`. This does not depend on the CI Node version. Disqualifier did not fire: real `http.Agent` / `https.Agent` from `buildGuardedAgents()` called the custom `lookup`. `localhost` was refused with `blocked_address`, and a listening `net.Server` saw 0 connections (control with an unguarded agent connected). Local Node v20.20.2. The PROD runtime question (P-12) stays open for AWL-T-9 |
| Not Done / Assumptions (verbatim gist, no owed item) | In ipaddr 2.5.0, `198.18.0.1` already reports `reserved`. The `/15` block is redundant but kept (I-2). `::7f00:1` reports `unicast`, so the `::/96` block is required (M5). A zone-ID IPv6 fails to parse → non-public (fail-closed). `checkRedirectHop` takes a string href, so T-3 builds it from the redirect options. No axios / proxy-env test here (T-3's scope) |
| Evidence re-run (Leader inline) | **VERIFIED**: jest web-link `100 passed, 100 total` · `tsc --noEmit` exit 0 · eslint `src/api/bilateral-ai/**/*.ts` exit 0 |
| Review mode | Parallel lens reviewers (task `Review: lenses`, effort xhigh, security surface), both `opus` |
| runtime events | Both reviewers: provider-limit death ×1 (5-hour limit) → recovered at rung 3, resume-by-message (context survived) |
| Reviewer A (conformance + RISK/security) | **PASS**. No in-scope bypass of `AWL-R-3`. Swept: alternate IPv4 spellings (`2130706433`, `0x7f000001`, `0177.0.0.1`, `127.1`, `0x7f.1`, `0`, trailing dot), IPv4-mapped, rfc6145, IPv4-compatible (`::/96` block), NAT64 (`rfc6052`), 6to4 / Teredo / `100::/64` / `fec0::/10`, zone IDs (URL → invalid; DNS → linkLocal), `localhost`, zero answers (ENOTFOUND), mixed answers in both forms, family mismatch, error leakage. Traced M1–M3 through the fixtures |
| Reviewer B (conformance + RELIABILITY / RESILIENCE / READABILITY) | **PASS**. The callback contract is honored in all forms. Node 14-safe (no `net.BlockList` / `AbortController`). Deterministic tests. `BlockedAddressError` carries no host or URL. P-19 settled independently of the Node version |
| ADVISORY (recorded, no action) | A-RISK: Node skips `lookup` for literal-IP hosts, so T-3 MUST run `checkRedirectHop` on the **first** request too, not only in `beforeRedirect`. `createConnection` override = optional defense in depth. A-RISK/B-RESILIENCE: resolver errors pass through as `getaddrinfo ENOTFOUND <host>`. T-3 maps by `code` and never puts `err.message` in the 400 body. The header should say "errors raised by this module". B-RESILIENCE: axios `AxiosError.from` drops `reason`, so T-3 maps on `err.code === 'ERR_BLOCKED_ADDRESS'` or `err.cause instanceof BlockedAddressError` (suggested helper `isBlockedAddressError`). A/B-RELIABILITY: a legacy numeric `options` drops the family hint (safe). B: real-agent tests use `localhost` via the hosts file (not hermetic but offline). A/B-READABILITY: `net_LookupFunction` alias (any-typed, declared after use) → `net.LookupFunction`; `as never` casts in `buildGuardedAgents`; no `// @akili-spec` tags. A-RISK accepted: the allowlist over-blocks real public 6to4 / Teredo (by design, §5) |
| Forward pointers → AWL-T-3 | (1) The initial URL goes through `checkRedirectHop` (literal-IP check), not only `beforeRedirect` hops. (2) `beforeRedirect` passes `options.href` (string). (3) Map guard refusals by `err.code === 'ERR_BLOCKED_ADDRESS'` or `err.cause instanceof BlockedAddressError`, never `err.reason` after axios wraps. (4) Map DNS errors by `code`, and never echo `err.message` in the 400 body or logs |
| Requirements covered | `AWL-R-2`, `AWL-R-3`, `AWL-AC-3` (guard half), `AWL-AC-4` (per-URL half), I-1, I-2, P-19 |
| spawns | implementer 22 calls, 128,960 tokens, ended complete · reviewer A not reported by host (died once, resumed), ended complete · reviewer B 6 calls (after resume), 53,185 tokens, ended complete |
| Running totals | 2 of 9 tasks · ~240 prod LOC (budget ~720) · 3 review verdicts (budget ~11). Within budget |

### `AWL-T-5` — `WEB_LINK` draft evidence, both formal guards, link evidence on promotion — **PASS** (2026-12-09)

| Field | Value |
|---|---|
| Attempts | 1 (run in parallel with AWL-T-3, disjoint files, user choice 2026-12-09) |
| Skills | `nestjs` (installed equivalent of `nestjs-expert`, Leader deviation: `nestjs-expert` not installed), `tdd`, `error-handling-patterns` |
| Files changed | `onecgiar-pr-server/src/api/bilateral-ai/constants/evidence-formats.constant.ts` + spec (`canBeFormalEvidence` = `DOCUMENT \| WEB_LINK`) · `services/bilateral-ai.service.ts` + spec (both guards use the predicate + new message; `createDraftFromCandidate` writes one `WEB_LINK` row per `job.web_links ?? []`) · `services/bilateral-ai-evidence-transfer.service.ts` + spec (separate link pass after the ADE loop, fail-soft, checkpoint `evidence:{id}`) |
| Implementer verification | `npx jest src/api/bilateral-ai/services/bilateral-ai.service src/api/bilateral-ai/services/bilateral-ai-evidence-transfer src/api/bilateral-ai/constants --silent --reporters=summary --forceExit --maxWorkers=2` → 3 suites, 161 tests passed · `tsc --noEmit` exit 0 · eslint (6 files) clean after prettier `--fix` on 2 |
| Red run (first assertion of (2)) | `BadRequestException: Only document sources can become formal evidence.` at `bilateral-ai.service.ts:819`. Also `Expected substring: "Only document or web link sources can become formal evidence." / Received message: "Only document sources can become formal evidence."`; `createDraftFromCandidate`: `Expected length: 2 / Received length: 0` |
| Mutations observed red | M1 (snapshot keys in the `document_keys` loop): `Expected length: 1 / Received length: 3` (DOCUMENT rows included `uuid-weblink-1.txt`, `uuid-weblink-2.pdf`) · M2 (only `promoteDraft` widened): `setFormalEvidence › accepts marking a WEB_LINK as formal evidence (AWL-DD-6)` red · M3 (link-pass checkpoint skip removed): `adds no second link evidence once the row is stamped (idempotent)` → `Expected number of calls: 0 / Received number of calls: 1`. Final tree carries no mutation |
| I-5 decision | **`is_public = true`**, written explicitly and tested. Read `evidence.entity.ts:164-174` (nullable; bilateral link items; null reads as public) and `create-bilateral.dto.ts:946-976` (the file-storage-host refusal unless `is_public === false` lives only in the inbound bilateral payload validator, so it does not constrain this server-side write). Rationale: the page was fetched anonymously, so it is public by construction. **File-storage note (per tasks.md):** a link to SharePoint/Drive/Dropbox that fetched successfully was publicly readable and is kept `true`. The AI path can therefore produce a "public file-storage link" row, a combination the bilateral DTO path never produces. EVP readers and exporters must not assume that invariant |
| `Only document sources` grep | 0 hits remain in `onecgiar-pr-server/src` and `onecgiar-pr-client/src` (incl. `*.cy.ts`). The two server hits (`:820`, `:841`) were replaced. No existing test asserted the old text |
| Existing test edits | none (additions only) |
| Not Done / Assumptions (verbatim gist, no owed item) | CRLF normalised on `evidence-formats.constant*.ts` (were mixed). The link pass appends `transferred`/`failed` outcomes with `fileName: null` to the return array (`promoteDraft` ignores it, `:886`). Rows with null `source_url` are skipped silently. A failed stamp after insert can duplicate on a later promote (I-8, recorded, not built). `job.web_links` is populated by T-4 |
| Reviewer (attempt 1, `opus`, lens checklist) | **PASS**. Conforms to `AWL-R-9`, `AWL-R-10`, `AWL-AC-6`, `AWL-AC-7`, DD-5/DD-6. The link pass is a separate loop, so ADE selection and stamp-last semantics are unchanged (disqualifier not fired). I-5: no conflict. Falsifier (4) is satisfied by composition: the transfer-level test (insert throws → `failed`, no throw, no stamp, `host=example.org` only) plus the existing service test `bilateral-ai.service.spec.ts:1890` (promotion succeeds and writes `status_id` even when `transferForDraft` rejects). Pre-existing weak spot: `status_id` is asserted as `expect.any(Number)`, not Editing |
| ADVISORY (recorded, no action) | RISK (AWL-R-12 adjacent): the link-pass warn line ends with the raw driver `${message}`, and some MySQL errors quote part of the offending value, so part of a URL could reach the log. Suggest logging `error.name`/`code` only. RESILIENCE: the public-file-storage-link combination noted above. READABILITY: the `BilateralAiEvidenceTransferService` JSDoc (`:27-39`) still says documents-only; `evidence_type_id = 1` is a magic number (existing convention). RELIABILITY: no end-to-end service test of promotion with a `WEB_LINK` row through the real transfer service asserting Editing |
| Evidence re-run (Leader inline, after AWL-T-3 reported) | **VERIFIED**: jest (service + transfer + constants + web-link) → `Test Suites: 4 passed`, `Tests: 184 passed` (Implementer: 161 in its 3 suites; the other 23 are AWL-T-3's) · `tsc --noEmit` exit 0 · eslint `src/api/bilateral-ai/**/*.ts` + `bilateral.module.ts` exit 0 |
| spawns | implementer 28 calls, 156,091 tokens, ended complete · reviewer 11 calls, 69,913 tokens, ended complete |
| Requirements covered | `AWL-R-9`, `AWL-R-10`, `AWL-AC-6`, `AWL-AC-7`, I-5 |
| Running totals | 3 of 9 tasks closed (T-1, T-2, T-5) · ~330 prod LOC so far excl. T-3 (budget ~720) · 5 review verdicts (budget ~11) |

### `AWL-T-3` — Web link fetcher and extractor service — **PASS** on attempt 2 (2026-12-09)

| Field | Value |
|---|---|
| Skills | `nestjs` (installed equivalent of `nestjs-expert`, a Leader deviation), `tdd`, `error-handling-patterns`, `aws-serverless` |
| **Attempt 1** — files changed | `onecgiar-pr-server/src/api/bilateral-ai/services/bilateral-ai-web-link.service.ts` (new, 372 lines) · `.spec.ts` (new, 23 tests) · `src/api/bilateral/bilateral.module.ts` (provider) · `package.json` / `package-lock.json` (`html-to-text` ^10.0.1, `@types/html-to-text` ^9.0.4 dev) |
| Attempt 1 — Implementer verification | jest spec: 23/23 · `tsc --noEmit` clean · eslint clean · `npm ls html-to-text` → `html-to-text@10.0.1` direct |
| Attempt 1 — red run | Per-link timer removed: `refuses a slow-drip body (1 byte / 2 s) as unreachable within 10.5 s` → `Expected: <= 10500 / Received: 16112`. Tests were written after the code, so the reds come from mutations. Reviewer A ruled this does not breach the field as worded |
| Attempt 1 — mutations red | M2 streaming cap off → 6 MB no-Content-Length accepted · M3 `proxy:false` dropped → `Expected: true / Received: false` · M4 initial literal check skipped → `blocked_address`→`unreachable` · M5a/M5b destroy removed → stream-closed assertions red · M6 catches → `throw err` → `rejected … getaddrinfo ENOTFOUND nope.example.com` · M7 URL in log → `not "token=abc"` · M8 batch timer removed → `Expected: < 2000 / Received: 5019` · M9 `beforeRedirect` check removed → redirect to 169.254.169.254 `blocked_address`→`unreachable` · M10 PDF cap 5 MB → red · M11 Content-Length precheck removed → red |
| Attempt 1 — slow-drip timings | 10042 / 10037 / 10041 ms (spread 5 ms, under the 2 s disqualifier) |
| Attempt 1 — disqualifier fired | `html-to-text` tree 2,185,271 bytes unpacked (> ~1 MB), 13 packages, ~0.53 MB CJS runtime JS. **User decision 2026-12-09: keep it and correct DD-3.** Execute-time spec edit: `design.md` §8 "Bundle" bullet and `AWL-DD-3` Consequences amended with the measured size |
| Attempt 1 — evidence re-run (Leader inline) | **VERIFIED**: jest over 4 bilateral-ai suites → `184 passed` · tsc 0 · eslint 0 |
| Attempt 1 — Reviewer A (`opus`, conformance + RISK/security) | **PASS**. No socket path bypasses the guarded agent. follow-redirects re-selects `agents[scheme]` per hop (`index.js:330-332`), so http→https lands on the guarded https agent. `proxy:false` skips the env proxy (`axios/lib/adapters/http.js:85`, re-applied on redirect `:120-123`). The test seam is not env-dependent. All four T-2 forward pointers hold. No URL, query or `err.message` in logs |
| Attempt 1 — Reviewer B (`opus`, conformance + RELIABILITY / RESILIENCE / READABILITY) | **FAIL**, verbatim issue 1: "The installed `html-to-text` 10.0.1 cannot run on Node 14, one of the two runtimes the design targets. Its `package.json` declares `"engines": {"node": ">=20.19.0"}`. Its dependency `deepmerge-ts` 8.0.2 declares `>=16.9.0`, and `dist/index.cjs` calls `Object.hasOwn` (line 114, 351) and `Array.prototype.at` (159, 217, 583…). Neither exists on Node 14. `convert()` merges its options through deepmerge-ts, so on `nodejs14.x` (`serverless.yaml:13`) it throws a TypeError. `fetchOne`'s generic catch turns that into `mapError` → `unreachable`. Result: on Node 14, every HTML/XHTML link is quietly refused as 'unreachable'. No crash and no log of the real cause. CI on Node 20 stays green, so no test can catch it. The amended §8 'Bundle' bullet and the DD-3 Consequences call the tree 'pure-JS' and record its size. They say nothing about the engines floor. **Violated Rule:** `design.md` P-12 (line 42) and DD-2 'Runtime stance' (line 223) … Also `design.md` §8 Bundle / DD-3, which as amended misdescribe the installed dependency. **Remediation Suggestion:** (a) Pin `html-to-text@^9.0.5`. Its engines floor is `>=14`, it uses `deepmerge` ^4 and htmlparser2 8, and the existing `@types/html-to-text@^9.0.4` already matches it. Then re-run the suite, the mutations and the size measurement, and correct §8/DD-3. (b) [user settles P-12 as Node ≥ 20.19 only]. Either way, the §8 text must name the engines floor. Option (a) needs no new decision." Leader inline check confirmed `node_modules/html-to-text/package.json` engines `>=20.19.0` and `deepmerge-ts` `>=16.9.0` |
| Attempt 1 — Leader adjudication | The lens FAIL is in scope: P-12 / DD-2 are approved design constraints. Remediation (a) is taken because it needs no new decision. Option (b) would change P-12 (Pivot territory), so it is not taken |
| Attempt 1 — ADVISORY | A: refusal `url` is the raw address incl. query, so T-4 must put refusals only in the 400 body, never in the exception message (`error.exception.ts:31` logs the stack/message) → forward pointer to T-4. A: `html-to-text` runs synchronously outside the 10 s / 20 s clocks (CPU on Lambda). A: `Buffer.concat` → ~6 × 50 MB worst-case transient PDF memory. A: https path covered by source citations, not a test. A: `mapError` checks `HopRefusedError` twice. B: non-stream errors (extractor bugs) map to `unreachable` with no distinct log marker. B: `readCapped` should guard against an already-destroyed stream. B: the batch-clock test does not assert `/drip` closed. B: I-16 "stream spy" was substituted by server-side `waitClosed` (stronger behavioural proof, recorded here). B: the 10 s real-time slow-drip test slows the suite. B: no `// @akili-spec` tag on the module provider line. B: `withCredentials: false` is a no-op on Node. B: snapshot `bytes` = raw body size |
| Attempt 1 — spawns | implementer 30 calls, 169,585 tokens, ended complete · reviewer A not reported by host, ended complete · reviewer B 16 calls, 74,653 tokens, ended fail |
| Effort for attempt 2 | Attempt 1 ran at `xhigh` (the T2 ceiling). **effort ceiling: held xhigh.** No distinct auditor model qualifies: escalating the Implementer to `opus` would equal the Reviewer model, and the `sonnet` fallback is weaker. Fresh T2 spawn with the Attempt History |
| **Attempt 2** — files changed | `onecgiar-pr-server/package.json` + `package-lock.json` (`html-to-text` → `^9.0.5`; `@types/html-to-text` ^9.0.4 dev kept) · `docs/specs/bilateral/ai-web-link-sources/design.md` §8 "Bundle" + `AWL-DD-3` Consequences (v9, engines floor `>=14`, new size, reason for the pin). Service, spec and module are byte-identical to attempt 1 (the v9 `convert` API accepted the same options) |
| Attempt 2 — Implementer verification | `npm ls`: `html-to-text@9.0.5 → deepmerge@4.3.1`, no `deepmerge-ts`. Node 14 static check over 13 runtime packages: declared engines html-to-text `>=14`, domhandler `>= 4`, entities `>=0.12`, deepmerge `>=0.10.0`, the rest none. The runtime CJS grep for `Object.hasOwn`, `.at(`, `structuredClone`, `AbortController`, `??=`, `\|\|=`, `&&=`, `replaceAll`, `findLast`, Error `cause` found none (only `.flatMap` Node 11, `.matchAll` Node 12). All 37 runtime files parse with acorn ES2020. Node 14 itself not executed. Size: 13 packages, 1,382,234 bytes unpacked, ~373 KB runtime JS. jest 23/23 · tsc clean · eslint clean |
| Attempt 2 — mutations re-observed | M1 (per-link timer no-op): `refuses a slow-drip body (1 byte / 2 s) as unreachable within 10.5 s` red · M2 (stream cap off): `refuses a 6 MB text/html body with no Content-Length as too_large` red. Restored, `cmp`-identical |
| Attempt 2 — slow-drip timings | 10045 / 10046 / 10044 ms (spread 2 ms) |
| Attempt 2 — evidence re-run (Leader inline) | **VERIFIED**: jest web-link `23 passed, 23 total` · tsc 0 · eslint 0 · `node_modules/html-to-text/package.json` engines `>=14` |
| Attempt 2 — Reviewer B (`opus`, re-review of its own FAIL, override (e) rework) | **PASS**. Independently confirmed v9.0.5 / engines `>=14`, the lockfile has no `deepmerge-ts`, the runtime CJS of html-to-text / htmlparser2 / selderee / parseley / deepmerge is free of Node-15+ APIs, and design §8 / DD-3 match the install. Reviewer A's attempt-1 PASS stands (service code unchanged) |
| Attempt 2 — spawns | implementer 21 calls, 102,006 tokens, ended complete · reviewer B (resumed) not reported by host, ended complete |
| Decisions | Execute-time spec edits: `design.md` §8 "Bundle" and `AWL-DD-3` Consequences (attempt 1: size kept by the user; attempt 2: pin to v9 for P-12 Node 14, engines floor stated). Meaning of approved requirements unchanged. I-16 "stream spy" substituted by server-side `waitClosed` socket-close proof (Reviewer B: stronger behavioural proof) |
| Forward pointers → AWL-T-4 | (1) Put refusals `[{url, reason}]` only in the 400 response **body**, never in the exception message string: `HttpExceptionFilter` logs `exception.stack \|\| message` (`shared/handlers/error.exception.ts:31`), and a refusal `url` may carry `?token=…` (AWL-R-12 / AC-10). (2) `fetchAll(urls)` never rejects: `{ok:true, snapshots:[{url, kind:'text', text, bytes} \| {url, kind:'pdf', data: Buffer, bytes}]}` or `{ok:false, refusals:[{url, reason}]}`, in input order, `url` = as submitted. (3) Validation short-circuits: any invalid link means no fetch. (4) Memory: `Buffer.concat` transiently ~2× per PDF (≈ 6 × 50 MB worst case), note against Lambda memory in I-3's budget listing. (5) `html-to-text` runs synchronously after the body clock; include extraction time in the I-3 per-step budget |
| Requirements covered | `AWL-R-4`, `AWL-R-5`, `AWL-R-6` (categories), `AWL-R-12`, `AWL-R-20`, `AWL-AC-5` (fetch half), `AWL-AC-10`, I-4, I-16 |
| Running totals | 4 of 9 tasks closed (T-1, T-2, T-3, T-5) · **773 prod LOC measured** (`git diff --stat 570a90c5b HEAD -- "onecgiar-pr-server/src/**/*.ts" ":!*.spec.ts"`: 10 files, +773 / −10), against a budget of ~720 for the whole spec (server ~500, client ~220) · 8 review verdicts (budget ~11). **BUDGET TRIPWIRE FIRED at the AWL-T-3 gate:** prod LOC already exceeds the whole-spec budget, with T-4, T-6 (server) and T-7, T-8 (client) still open. Cause: T-3 alone is 372 lines (design assumed the server total ~500 incl. T-4/T-6) and T-2 is 182 lines (guard with both lookup forms + explicit blocks). Escalated to the user; not logged auto-approved |

## Budget rebaseline (2026-12-09)

| Field | Value |
|---|---|
| Trigger | Budget tripwire at the AWL-T-3 gate: 773 prod LOC measured against ~720 for the whole spec, with T-4, T-6, T-7, T-8 open |
| User decision | "Continue, rebaseline" (2026-12-09). Not auto-approved |
| New budget | ~1,300 prod LOC · ~15 review rounds · 9 tasks (unchanged). `design.md` §14 carries the rebaseline row |
| Cause | Estimate undersized: T-2 182 lines, T-3 372 lines (wall clocks, streaming caps, error mapping required by judgment items). No scope added |

### `AWL-T-4` — `createJob` integration, mining keys, retry, counts, rate limit — **PASS** (2026-12-09)

| Field | Value |
|---|---|
| Attempts | 1 |
| runtime events | provider-limit death ×1 (5-hour limit, mid-task) → tree probe (partial harness edits only), then recovered at rung 3 (resume-by-message, context survived) |
| Skills | `nestjs` (installed equivalent of `nestjs-expert`), `tdd`, `api-design-principles`, `error-handling-patterns` |
| Files changed | `onecgiar-pr-server/src/api/bilateral-ai/services/bilateral-ai.service.ts` (+124) · `bilateral-ai-file-storage.service.ts` (`uploadSnapshots`, `linkCount`) · `bilateral-ai-notifications.service.ts` (mix + email count) · `bilateral-ai.controller.ts` (Swagger) · `dto/create-bilateral-ai-job.dto.ts` (Swagger only, P-2) · specs `bilateral-ai.service.spec.ts` (+576), `bilateral-ai-file-storage.service.spec.ts`, `bilateral-ai-notifications.service.spec.ts`. Total 986 insertions / 11 deletions (CR ignored) |
| Implementer verification | `npx jest src/api/bilateral-ai --silent --reporters=summary --forceExit --maxWorkers=2` → 15 suites, 498 tests passed · `tsc --noEmit` exit 0 · eslint clean |
| Red run (first assertion-level) | `(1) a refused link stops the request before any upload, save or publish` → `Expected constructor: HttpException / Received value: undefined` (17 failed / 4 passed). Notifications: `Expected: "1 document · 1 web link" / Received: "1 document"`. The storage spec failed to compile pre-implementation (not counted as red); covered by mutations M2b/M9 |
| Mutations observed red | M1 `uploadFiles` before `fetchAll` (3 failed) · M2a `linkCount` omitted in the call (3) · M2b `linkCount` not counted in storage (2) · M3 mining keys without snapshot keys (1) · M4 retry without `web_links` keys (2) · M6a `>=`→`>` (1) · M6b limit applied to no-link jobs (2) · M7 non-string silently dropped (2) · M8 URL in exception message (1; the test runs the real `HttpExceptionFilter`) · M9 notifications mix ignores links (1). Checksums identical before and after |
| S-1 | `assertWebLinkRateLimit(userId)` runs only when links > 0, after `validateSources`, before `fetchAll`. Query: `job.user_id = :userId AND job.web_links IS NOT NULL AND job.created_date > DATE_SUB(NOW(), INTERVAL 600 SECOND)` → `getCount()`. ≥ 5 → `429 {code:'WEB_LINKS_RATE_LIMITED', neutral message}` |
| I-3 request path (handed to AWL-T-9) | 1 parse + validate ~0 · 2 rate-limit COUNT ms · 3 `fetchAll` ≤ 20 s (10 s per link) · 3b synchronous `html-to-text` after the body clock, **not covered by the 20 s**, ≤ 5 MB/link × 6, unmeasured · 4 `uploadFiles` (unchanged, ≤ 6 × 25 MB, shares the cap) · 5 `uploadSnapshots` (parallel among themselves, after files) · 6 save ms · 7 publish ms. Total not formally bounded under API Gateway 29 s / Lambda `timeout: 30` → **T-9 must measure**. Memory: `Buffer.concat` ~2× per PDF (≈ 6 × 50 MB worst case) plus `Buffer.from(text)` per text snapshot |
| Consumer grep (`document_keys\|audio_keys\|validateSources` over `src/**/*.spec.ts`) | `bilateral-ai-sweeper.cron.spec.ts` 6 · `bilateral-ai-file-storage.service.spec.ts` 18 · `bilateral-ai-notifications.service.spec.ts` 9 · `bilateral-ai-text-mining.service.spec.ts` 8 (unchanged) · `bilateral-ai.service.spec.ts` 97 · none outside `api/bilateral-ai` |
| Existing-test edits (reasons) | Two `validateSources` `toHaveBeenCalledWith` expectations (`should validate sources before creating job`, `should trim text context`) gained a 4th arg `0`: the new `linkCount` parameter, always passed (falsifier 2 pins it). The `listJobs` exact key-set gained `'web_link_count'`: the task adds that field. Harness stubs added (`getCount`, `uploadSnapshots`, `webLinkService`, constructor arg last). Disqualifier not fired |
| Not Done / Assumptions (verbatim gist, no owed item) | Retry `SOURCES_GONE` copy still says "uploaded files" (unchanged for AC-9). Non-string entries are refused with `url: ''` (the object is never echoed). Blank entries are dropped. S-1 counts only created jobs. Orphan objects between `uploadFiles` and save remain possible (I-9, as today). `bilateral-result-summaries.en.md` not changed (`center/ai` surface, AGENTS.md §6) |
| Evidence re-run (Leader inline) | **VERIFIED**: jest `src/api/bilateral-ai` → 15 suites, 498 passed · `tsc --noEmit` exit 0 · eslint `src/api/bilateral-ai/**/*.ts --quiet` exit 0 (the Implementer's mention of CR-only lint errors did not reproduce) |
| Reviewer (attempt 1, `opus`, lens checklist) | **PASS**. All 7 falsifiers are behavioural. R-13: no `app.module.ts`, middleware or route change. All 4 forward pointers hold (refusals only in the body; Nest takes `exception.message` from the body's fixed `message`; I-13 shape `body.response.links`; key pattern and content types asserted). `mixClass` (`service.ts:768`) already yields DOCUMENTS for a links-only job |
| ADVISORY (recorded) | RISK: **S-1 counts only created jobs**, so repeated requests whose links are fetched and then refused create no row and are not rate-limited (up to 6 fetches × 20 s each, unlimited). That is the abuse S-1 describes. Raised to the user at this gate as a spec tension. **User decision 2026-12-09: accept as specified; recorded in `judgment.md` S-1a as a follow-up.** RESILIENCE: count-then-create is not atomic (concurrent requests can all read 4). RELIABILITY: `uploadSnapshots` `Promise.all` partial failure → orphans (I-9). READABILITY: a mixed malformed+valid request reports only the malformed entries (`url: ''`), so a second refusal is possible after the fix (I-6). The 429 is documented under `@ApiBadRequestResponse`, so an `@ApiTooManyRequestsResponse` should be added. No test pins `mixClass` for a link job |
| spawns | implementer 42 calls, 237,580 tokens, ended complete (died once, resumed) · reviewer not reported by host, ended complete |
| Requirements covered | `AWL-R-1` (server), `R-6`, `R-7`, `R-8`, `R-11`, `R-13`, `AC-1`, `AC-2`, `AC-5`, `AC-8`, `AC-9` (server), S-1 (as specified), I-3 (listing) |
| Running totals | 5 of 9 tasks closed · ~950 prod LOC (rebaselined budget ~1,300) · 9 review verdicts (budget ~15). Within the rebaseline |

### `AWL-T-6` — Response projections (no snapshot key to the client) — **PASS** (2026-12-09)

| Field | Value |
|---|---|
| Attempts | 1 (parallel with AWL-T-7, server vs client, disjoint trees; user choice 2026-12-09) |
| Skills | `nestjs` (installed equivalent of `nestjs-expert`), `tdd`, `api-design-principles` |
| Files changed | `onecgiar-pr-server/src/api/bilateral-ai/services/bilateral-ai.service.ts` (private `toClientJob`, `toClientEvidence`, applied at `getJob` :420, `listDrafts` :887, `getDraft` job :939 + evidence :940, `setFormalEvidence` :966) · `bilateral-ai.service.spec.ts` (new `describe('web link response projections (AWL-T-6)')`, 7 cases) |
| Implementer verification | jest `src/api/bilateral-ai`: 15 suites, 505 passed · tsc clean · eslint clean |
| Red run | 5 of 7 new cases red before the projections existed, each `Expected substring: not "weblink-1.txt"`, with the received JSON containing `"key":"prms/bilateral-ai/J/u-weblink-1.txt"` / `"object_key":…` (getJob, listDrafts, getDraft ×2, setFormalEvidence). The null-`web_links` and signed-url cases held by construction |
| Mutations observed red | Each site skipped turns its own case red (getJob, listDrafts, getDraft job, getDraft evidence, setFormalEvidence). Rebuilding the job without the extra field turns the `listDrafts` `job.user` assertion red. File byte-identical after revert |
| Disqualifier | Client `object_key` grep over `onecgiar-pr-client/src`: 0 hits → not fired |
| Existing-test edits | none (147 pre-existing cases green unchanged) |
| Not Done / Assumptions (no owed item) | Projection applied in `getDraft`, not `getDraftRaw` (the `'act'` callers `promoteDraft` / `discardDraft` / `setFormalEvidence` need the raw key). `listDrafts` returns shallow copies |
| Evidence re-run (Leader inline) | **VERIFIED**: jest `src/api/bilateral-ai` 15 suites / 505 passed · tsc 0 · eslint 0 |
| Reviewer (attempt 1, `opus`, lens checklist) | **PASS**. All five P-16 sites projected. Every controller route was checked: none returns `getDraftRaw` output or a job/evidence entity unprojected (`getJobRaw`'s only other caller is the internal consumer). Allowlist still files + audio, snapshot key → 404 pinned. AC-9 pinned |
| ADVISORY (recorded) | RISK: `getJob` still spreads `response_snapshot` (the raw mining response, `service.ts:1367`). If the external text-mining service echoes the input `keys` (which since T-4 include snapshot keys), a key would reach the client. The response contract is not in the repo (`bilateral-ai-text-mining.service.ts` types only the request): `UNVERIFIED — confirm at source before relying on it`. **Forward pointer → AWL-T-9**: inspect a real `response_snapshot` of a link job on dev/test for any `weblink-` key. READABILITY: `toClientJob<T>` return type hides the `web_links` shape change. RELIABILITY: a null element in a corrupt `web_links` JSON would throw (low likelihood) |
| spawns | implementer 27 calls, 158,790 tokens, ended complete · reviewer 16 calls, 79,728 tokens, ended complete |
| Requirements covered | `AWL-R-14` (data side), DD-7, P-16, `AWL-AC-9` (responses) |

### `AWL-T-7` — Client: web links on the upload screen — **PASS** (2026-12-09)

| Field | Value |
|---|---|
| Attempts | 1 (parallel with AWL-T-6) |
| Skills | `angular-developer`, `tailwind-design-system`, `impeccable-bridge` (design-engine consent flow and scans skipped, as briefed) |
| Files changed | `onecgiar-pr-client/src/app/pages/bilateral/components/bilateral-ai-upload/bilateral-ai-upload.component.{ts,html,spec.ts}` · `src/app/internationalization/bilateral-ai-processes.copy.ts` (new `webLinks` section) · `bilateral-ai-upload/CLAUDE.md` (Web links note + `Verified` stamp; folder-guide convention, Reviewer: not a scope violation) |
| Implementer verification | `npx jest src/app/pages/bilateral/components/bilateral-ai-upload --silent --reporters=summary --no-coverage --maxWorkers=2` → 44 passed (33 existing + 11 new) · `npx ng lint --quiet` → "All files pass linting." · `npx ng build` exit 0 |
| Red run | No pre-code red: the component was written before the spec. First assertion-level red came from the cap mutation: `Expected: 6 / Received: 5` (AC-2 cap case). The Reviewer accepted greenfield + mutation reds (both behavioural) |
| Mutations observed red | M1 links dropped from `sourceCount` → 6 red (`Expected: 6 / Received: 5`, `Expected: 7 / Received: 6`, `Expected: true / Received: false`) · M2 unwrapped read (`err.error` instead of `err.error.response`) → wrapped-400 case red at the `blocked_address` assertion ("Received has value: undefined"). Restored byte-identical |
| Falsifiers observed | 5 sources + link → 6, the second link blocked with "A maximum of 6 sources is allowed" · `FormData.getAll('web_links')` = 2 entries · wrapped 400 → `blocked_address` message under the right link, links/file/text kept · malformed / non-http / over-long / duplicate → inline error, `POST_bilateralAiJob` not called · 429 → "try again in a few minutes", inputs kept |
| Grep `sourceCount\|MAX_SOURCES` | `.html` 68, 236, 321, 329, 353, 356 · `.spec.ts` 224, 227, 242 · folder `CLAUDE.md` 96 · `spartan/utils/src/lib/hlm.ts:32` unrelated `sourceCounter` · no `*.cy.ts` / Cypress hits |
| Design route (DoD) | Extends the existing upload panel with Tailwind utilities and `--pr-*` brand tokens (`--pr-color-primary-300/400`, `--pr-danger*`, `--pr-border-divider`, `--pr-text-*`, `--pr-focus-ring`), `material-icons-round` `link` and `close` (plus `error_outline`, `schedule` for status). No new SCSS, no layout change |
| a11y (DoD) | sr-only `<label for>`, section labelled by its heading · inline errors `role="alert"` + `aria-invalid` + `aria-describedby` (error, or hint) · remove buttons carry a URL-naming `aria-label` + `aria-describedby` to the refusal reason · Enter adds, real buttons, visible focus ring · polite `role="status"` live region for add/remove |
| Error path decision | Code reads `err.error.response.links`, not the brief's `error.response.response.links`: `HttpErrorResponse.error` is the HTTP body and the filter wraps it as `{response:{code,message,links}}` (`error.exception.ts:38-44`; interceptor `general-interceptor.service.ts:82-84` passes it through). Same I-13 shape; Reviewer confirmed |
| Not Done / Assumptions (no owed item) | Rendered layout not checked in a browser (the disqualifier neither fired nor cleared) · client does not repeat the server's user-info/port checks (R-15 is SHOULD, names malformed + duplicate; the server refuses the rest per link) · `url: ''` refusals show only in the summary · the existing "too many sources" warning was edited to mention links and stays hardcoded English · added the missing `HttpErrorResponse` import in the spec |
| Evidence re-run (Leader inline) | **VERIFIED**: jest component folder 44 passed · `ng lint` "All files pass linting." · `ng build` "Application bundle generation complete" |
| Reviewer (attempt 1, `opus`, lens checklist) | **PASS**. AWL-R-1, R-6 (rendering), R-15, AC-2 (client half), §6.2/§6.3 met. Error path correct (I-13). Duplicate rule equals the server's (`URL.href`). Every token is defined in `src/styles/colors.scss`. Layout: one self-contained `<section>`, no grid/width change, so the diff does not trigger the disqualifier. **A browser look at `md` is still owed** |
| ADVISORY (recorded) | The edited "too many sources" warning (~`html` L426) is the one touched string outside i18n · every 429 shows the link-check wording, even for a global-throttler 429 on a no-link job (gate on `code === 'WEB_LINKS_RATE_LIMITED'`) · optional user-info/port parity · the `webLinkAnnouncement` doc comment overstates · unused `MAX_WEB_LINK_LENGTH` · the refusal summary stays after all refused links are removed |
| Forward pointer → AWL-T-9 (HITL) | Browser check of the upload panel at the `md` breakpoint with a long URL and a refused link (T-7 disqualifier: stop if it overflows) |
| spawns | implementer 33 calls, 206,743 tokens, ended complete · reviewer not reported by host, ended complete |
| Requirements covered | `AWL-R-1` (client), `AWL-R-15`, `AWL-R-6` (rendering), `AWL-AC-2` (client half) |
| Running totals | 7 of 9 tasks closed (T-1..T-7) · ~1,050 prod LOC (server ~770 + client ~280; rebaselined budget ~1,300) · 12 review verdicts (budget ~15) |

### `AWL-T-8` — Client: web links in job and draft views — **PASS** on attempt 2 (2026-12-09)

| Field | Value |
|---|---|
| Skills | `angular-developer`, `tailwind-design-system`, `impeccable-bridge` (engine consent and scans skipped) |
| **Attempt 1** — files changed | Under `onecgiar-pr-client/src/app/pages/bilateral/`: `services/bilateral-ai.interfaces.ts` (`BilateralAiWebLink`, `web_links?`) · `bilateral-ai-job.model.ts` + spec (raw/normalized `web_links` → `[]`, `web_link_count` → 0; `readingTranscribingLabel` counts links) · `bilateral-ai-job.fixtures.ts` · `components/ai-job-card/ai-job-card.component.ts` + spec (`documentTotal()`) + `CLAUDE.md` gotcha · `pages/bilateral-ai-draft-detail/components/draft-evidence-list/draft-evidence-list.component.{ts,html,scss}` + new spec ("Web links (N)" group, `<a data-testid="del-web-link" target="_blank" rel="noopener noreferrer">`, no signed-URL request) · `pages/bilateral-ai-draft-detail/CLAUDE.md` (row, trap, `Verified:`; I-15) |
| Attempt 1 — Implementer verification | `npx jest src/app/pages/bilateral --silent --reporters=summary --no-coverage --maxWorkers=2` → 70 suites, 2892 passed · `ng lint` pass · `ng build` OK |
| Attempt 1 — red run (pre-code, test-first) | Evidence list: `expect(anchor).toBeTruthy()` → `Received: null` (`draft-evidence-list.component.spec.ts:54`). Links-only: `.del-empty` present ("No source materials available for this draft."). Card: `Expected substring: "Reading your documents"`. The model-spec additions missed the first run (CRLF edit-script issue), so there is no pre-code red for them; covered by M2 |
| Attempt 1 — mutations red | M1 link URLs in the signed-URL loop → 2 red (exactly-once call count; links-only "no request") · M2 `readingTranscribingLabel` ignoring links → 1 red · M3 `documentTotal` = `documentCount` only → 1 red |
| Attempt 1 — consumers / E2E | Grep `document_keys\|audio_keys\|documentCount\|mixClass` over `src` + `cypress`: model, card and evidence-list hits handled; `ai-processes-drawer` uses the unchanged `mixClassFromCounts`; upload-screen hits unrelated; no `cypress/` hits. `*.cy.ts` pinning the evidence-list DOM: none |
| Attempt 1 — evidence re-run (Leader inline) | **VERIFIED**: 70 suites / 2892 passed · lint pass · build "Application bundle generation complete" |
| Attempt 1 — Reviewer (`opus`) | **FAIL**, verbatim: "The diff edits `onecgiar-pr-client/src/app/pages/bilateral/components/ai-job-card/` (component `.ts`, spec, and a new gotcha line in its `CLAUDE.md`). It does not re-stamp that `CLAUDE.md`'s `Verified:` line, which still reads `**Verified:** 2026-10-13 · branch qa-development-2026-ss · program-full-names-labels-part-2 PF2-T-5` (line 63). **Violated Rule:** `onecgiar-pr-client/CLAUDE.md` §10 … also `onecgiar-pr-client/src/CLAUDE.md` §22. **Remediation Suggestion:** Re-stamp line 63 … No code change is needed." Behaviour otherwise conformant (AWL-R-14, AC-9, §6.2). Security: `[href]` goes through the Angular URL sanitizer, there is no `bypassSecurityTrust*`, and the server allows only http/https |
| **Attempt 2** (effort high) — files changed | `components/ai-job-card/CLAUDE.md` line 63 → `**Verified:** 2026-12-09 · branch feature/itsm-1831-ai-web-link-sources · working tree (AWL-T-8)`. Sweep: no other `CLAUDE.md` governs a touched folder (`pages/bilateral/`, `services/`, `draft-evidence-list/` have none) |
| Attempt 2 — evidence re-run (Leader inline) | **VERIFIED**: `git diff` shows only the `Verified:` line swap · `npx ng lint --quiet` "All files pass linting." exit 0 · attempt-1 jest/build still valid (code byte-identical) |
| Attempt 2 — Reviewer (`opus`, resumed, override (e)) | **PASS**. Re-ran the guide sweep independently; only the two re-stamped guides cover the touched files |
| ADVISORY (recorded) | `BilateralAiWebLink.kind` is typed `string` against design §6.2 `'text' \| 'pdf'`, and the specs use `kind: 'html'` · the new `a.del-item-name` SCSS rule goes against Tailwind-first (could be `class="block underline"`) · long URLs in the anchor have no truncation/`break-all` → browser check · `track link.url` vs `track $index` · card shows "N documents" with no separate web-link label (matches §6.2) |
| Forward pointer → AWL-T-9 (HITL) | In the draft detail, a long URL in the "Web links" group must wrap without overflowing `.del-item-content` |
| spawns | implementer 46 calls, ~175,462 tokens, ended complete · reviewer 11 calls, 77,865 tokens, ended fail · implementer (attempt 2) 3 calls, 68,189 tokens, ended complete · reviewer (resumed) not reported by host, ended complete |
| Requirements covered | `AWL-R-14`, `AWL-AC-9` (client) |
| Running totals | 8 of 9 tasks closed (T-1..T-8) · ~1,150 prod LOC (rebaselined budget ~1,300) · 14 review verdicts (budget ~15) |

### Post-test rework — PB-1 on `AWL-T-5` (2026-12-09)

| Field | Value |
|---|---|
| Trigger | `/akili-test` backend Tester: `STATUS: PRODUCT_BUG` PB-1. The link-pass warn logged the raw driver message, which can quote the URL path and query (`AWL-AC-7`, `R-12`, `AC-10`). This is the same risk the T-5 reviewer had recorded as an advisory |
| User decision | "Arreglarlo ahora" (2026-12-09) |
| Files changed | `onecgiar-pr-server/src/api/bilateral-ai/services/bilateral-ai-evidence-transfer.service.ts`: the warn now logs `error=${code ?? name ?? 'unknown'}` instead of `message`. No test edited |
| Implementer verification | jest `src/api/bilateral-ai` 16 suites / 547 passed (the Tester's PB-1 test is now green) · tsc 0 · eslint 0. Mutation: restoring `: ${message}` → `Expected substring: not "token=abc"` red |
| Evidence re-run (Leader inline) | **VERIFIED**: 16 suites / 547 passed · tsc 0 · eslint 0 |
| Reviewer (`opus`) | **PASS**. `code` / `name` are symbolic. The `bilateral-ai.service.ts:1035` catch cannot be reached from the link path. `outcomes[].errorMessage` is never read |
| spawns | implementer 13 calls, 115,758 tokens, ended complete · reviewer 8 calls, 55,412 tokens, ended complete |
| Also in this commit | `/akili-test` output: 42 server tests (`bilateral-ai-web-link-sources.tester.spec.ts`), 18 client tests, `test-report.md`, and the client folder `CLAUDE.md` `Verified:` re-stamps (Leader inline, doc-only, client §10) |

## Constitution Impact: AWL (spec-level)

Recorded 2026-12-10 (validation remediation #4). Nothing here edits a shared file; each pending item is applied later on the apply-capable branch.

| Area | Impact |
|---|---|
| Module | `onecgiar-pr-server/src/api/bilateral-ai` gained `services/bilateral-ai-web-link.service.ts` and `services/web-link/web-link-guard.ts`, registered in `src/api/bilateral/bilateral.module.ts`. No module boundary moved. |
| New runtime dependencies | `ipaddr.js` ^2 and `html-to-text` ^9.0.5 (13 packages, ~1.38 MB unpacked, ~0.37 MB runtime, engines `>=14`). Cold start is **not measured**. |
| New outbound HTTP | The API now fetches user-supplied public URLs, behind the SSRF guard. |
| Child guide | None needed. The `bilateral-ai` server folder has no `CLAUDE.md`. Recommendation for `/akili-archive`: none required; add one only if more of the folder's rules (SSRF guard invariants, URL-never-logged rule) need a durable home. |
| Parent `## Module Guides` index | No change. |
| Bilateral change log | Done: one additive `center/ai` row dated 2026-12-10 in `onecgiar-pr-server/docs/bilateral-result-summaries.en.md`. |

### Pending items (not applied here)

- [ ] **TRD sync (`/akili-archive`):** W8 "AI screening may fetch user-supplied public URLs behind the SSRF guard", and the two dependencies in §7/§8.
- [ ] **Persona drift:** `.agents/leader.md` and `.agents/tester.md`, pending on `staging`.
- [ ] **CodeGraph:** re-index pending (`codegraph sync`).

### `AWL-T-9` — HITL on dev/test — **`[~]` stopped on its disqualifier** (2026-12-10)

| Field | Value |
|---|---|
| Deploy | User-authorized push of the 15 spec commits (cherry-picked, fast-forward) to `performance-refactor` (`3b493b85a..ca248e784`). GitHub run `48533699226` `reporting-tool-dev-cicd`: CI script checks ✅ · backend lint + tests ✅ · frontend lint + typecheck + tests ✅ · publish images ✅ · Jenkins `prms-reporting-tool-dev-cd` ✅. **First full CI on this code: green.** The migration was applied by the deploy |
| Environment | `https://prtest.ciat.cgiar.org` (TEST banner). Browser run by the Leader through Claude in Chrome on the user's session. The deployed `main.js` carries the new block (`aiu-web-link-input`, `addWebLink`, …) |
| Setup note | AI-Assisted is gated by center membership (`canUseAi`, `bilateral-manual-create-flow.service.ts:91`). The user was only in CIP, which has no projects on TEST, so they granted themselves IFPRI (2026-12-10). Project used: IFPRI `N-300053 SUS ANML & AQ FS SP_AOW03` |
| Evidence source | Session transcript 2026-12-10 (browser tool results + local `curl`/`nslookup`). GIF `awl-t9-web-links-prtest-2026-12-10.gif` downloaded to the user's browser |

**Observations (each is a POST `center/ai/jobs` from the deployed UI; times are browser resource timings):**

| # | Links submitted | HTTP | Time | Per-link result |
|---|---|---|---|---|
| 1 | `ftp://example.org/file` (client only) | — | — | Inline client error "Enter a valid address that starts with http:// or https://."; nothing sent (R-15) ✅ |
| 2 | IFPRI RIAPA.ai blog + `http://169.254.169.254/latest/meta-data/` | 400 | — | `blocked_address` on the metadata IP, message "This address points to a private or restricted network…". Validation short-circuit: IFPRI not fetched (AC-3/AC-4) ✅ |
| 3 | IFPRI RIAPA.ai blog only | 400 | 10,217 ms | `unreachable`: the 10 s per-link clock fired (R-4 ✅). Summary box shows the save-as-PDF guidance (R-6) ✅ |
| 4 | `https://example.com/` + `https://en.wikipedia.org/wiki/Food_security` | 400 | 494 ms | example.com → `not_enough_text` (**egress works**); Wikipedia → `unreachable` (fast) |
| 5 | `https://www.fao.org/newsroom/en/` + `https://www.cgiar.org/news-events/news/` | 400 | 10,222 ms | FAO fetched OK; cgiar.org (301 → `/news`) → `unreachable` (timeout) |
| 6 | `https://www.cgiar.org/news` (no redirect) + example.com | 400 | 10,128 ms | cgiar.org → `unreachable` (timeout), so not a redirect issue; example.com → `not_enough_text` |
| 7 | `https://www.fao.org/newsroom/en/` | **202** | **1,081 ms** | Job `a3a0ff8b-4f1a-43a9-915b-77863c313470` created → COMPLETED in ~16 s, `result_count 0` (`json_content {"results":[]}`; a headline listing page) |
| 8 | ReliefWeb "Global Report on Food Crises 2024" | 400 | 936 ms | `unreachable` (fast) |

**Read-back of job 7 (`GET center/ai/jobs[/:id]`):** list item `web_link_count: 1`, `document_count: 0`; detail `web_links: [{kind:'text', url:'https://www.fao.org/newsroom/en/'}]`; no `weblink-` or `bilateral-ai/<uuid>/` key anywhere in the response, including `response_snapshot` (keys `json_content`, `interaction_id`). DD-7 and **G-5 settled: no leak.**

**Local comparison (same UA `PRMS-AI-Screening/1.0`, from the user's machine):** Wikipedia 200 (1.3 MB) · ReliefWeb 200 (131 KB) · cgiar.org 301 → `/news` 200 (182 KB, 0.64 s) · IFPRI 200 but **212-byte Incapsula JS challenge** (`/_Incapsula_Resource`), with the same response for a browser UA. Hosting: example.com and fao.org are Cloudflare (work from the Lambda); cgiar.org 72.11.158.112 and ifpri.org 45.60.11.166 (Imperva) time out; Wikipedia and ReliefWeb (AWS, AAAA) fail fast.

| Premise / check | Result |
|---|---|
| P-11 egress | **Partially refuted.** The runtime reaches some public hosts (Cloudflare-fronted) but **4 of 6 real public pages fail from the Lambda** while they serve 200 locally. Cause not proven: the per-link CloudWatch line (`web link n/N host=… outcome=… status=… bytes=…`, AWL-R-12) would tell a timeout (`status=-`) from a WAF refusal (`status=403`) |
| P-4 extraction quality | **Not settled.** The ITSM-1831 example (IFPRI blog) is behind an Imperva JS challenge, so this feature cannot read it from anywhere (spec out-of-scope: pages needing JavaScript). No reachable article produced drafts, so AI reading quality was not observed |
| I-3 latency | Success path 1.08 s (1 run). Refusal paths 0.5–10.2 s, bounded by the 10 s clock. 3 successful runs not obtained |
| P-12 runtime | Not observable from the browser (owner: Cristian) |
| Migration revert + re-apply | Not run (owner: Cristian, TEST DB) |
| Upload layout | Long IFPRI URL wraps on two lines inside the item at the drawer width, no overflow; per-link errors under each link; summary box with guidance. `md`-only resize not done |
| Promotion → link evidence | **Blocked**: no drafts were produced (job 7 returned 0 results) |

**Disqualifier fired** (tasks.md AWL-T-9): "the fetch from the deployed runtime fails with `unreachable` on a reachable public page → P-11 refuted. That goes to the Pivot Protocol: the feature is blocked on infra and is not shipped behind a workaround." → Pivot Record below. Task left `[~]`.

## Pivot Record: AWL-T-9

| Field | Value |
|---|---|
| Blocker | From the TEST Lambda, many reachable public pages return `unreachable` (timeouts on cgiar.org and ifpri.org; fast failures on Wikipedia and ReliefWeb), while they answer 200 locally with the same user agent. The ITSM-1831 example page is additionally JS-challenge protected (Imperva) and unreadable by design |
| Evidence needed to decide | CloudWatch log lines for these fetches (2026-12-10 ~12:20–12:35 UTC, TEST API Lambda), filtered on `web link`: `status=403` means a site WAF refusing AWS/bot traffic; `status=-` with timeouts means network/egress (VPC NAT, SG, or WAF tarpit). Owner: Santiago + Cristian Gamboa |
| Alternatives (for the user) | (A) Accept: ship as designed. The "save as PDF" guidance covers refused pages, and value is limited to sites reachable from AWS. Document it in the ticket reply/PR. (B) Infra: route the fetch through an egress path the WAFs trust (e.g. a NAT with a stable IP) — infra work, out of this spec. (C) Design change: a browser-like User-Agent or extra headers to pass bot filters — changes DD-design §5 Fetch; does not help Imperva JS challenges. (D) Defer the feature (keep the code dark behind no UI) until (B) |
| ADR impact | None (no TRD ADR overturned) |
| Spec documents | Not amended yet; the amendment depends on the chosen alternative |
| Status (2026-12-10) | User: Cristian Gamboa is reviewing (CloudWatch `web link` lines, egress path). AWL-T-9 paused at `[~]`; no alternative chosen yet. Resume with `/akili-resume bilateral/ai-web-link-sources` once the cause is known |

## Release note: merged to `staging` with AWL-T-9 open (2026-12-10)

| Field | Value |
|---|---|
| Decision | User, 2026-12-10: "Sí, subir a staging", with infra review still pending. The 15 spec commits (the only patches in `performance-refactor` missing from `staging`, per `git cherry`) plus the T-9 doc commits are cherry-picked onto `origin/staging` |
| Consequence | The feature rides the next `staging → master` release PR while the AWL-T-9 Pivot is undecided. Safe by construction: unreadable pages are refused with the save-as-PDF guidance, nothing partial is stored. Limitation: many public sites are unreadable from AWS, including the ITSM-1831 example (Imperva) |
| Migration | `1794100000000-AWL-BilateralAiWebLinks` (additive, reversible) runs on the staging DB at deploy |

### AWL-T-9 — infra evidence (2026-12-10, relayed by the user from Cristian Gamboa)

| Field | Value |
|---|---|
| Source | CloudWatch, `prms-reportingtool-server-dev` (PRtest), 12:20–12:35 UTC, `web link` lines |
| Result | **No host returned 403.** fao.org `ok` · example.com 200 → `not_enough_text` · `169.254.169.254` → `blocked_address` (SSRF guard) · ifpri.org, cgiar.org, wikipedia, reliefweb → `unreachable` **`status=-`** (no HTTP response at all) |
| Reading | The WAF hypothesis (403 to AWS) is **refuted**. The failures are below HTTP: connection or network. Two shapes: fast (Wikipedia 0.5 s, ReliefWeb 0.9 s, both with AAAA records) and 10 s timeouts (cgiar.org, ifpri.org, no AAAA). The Imperva challenge on ifpri.org is still true locally, but this run never reached it |
| P-12 update | PRtest runs the **container** image `node:20.13.1-alpine`, `CMD node dist/main.js` (`onecgiar-pr-server/Dockerfile:2,43,54`), not the `nodejs14.x` Lambda of `serverless.yaml` |
| Open question | Infra egress (IPv6/NAT/security group) vs the guarded agent itself (custom `lookup` + Node 20 `autoSelectFamily`). Discriminator: the same URL from inside the container with a plain `https.get`, then with `buildGuardedAgents()` (owner: Cristian) |

### AWL-T-9 — in-container check (2026-12-10 11:34, Cristian Gamboa, PRtest container `/app`)

| Field | Value |
|---|---|
| `node -v` | **v22.23.4**. This corrects the P-12 row above: the running image is Node 22, not the `node:20.13.1-alpine` the Dockerfile pins (the deployed image is built from another base) |
| DNS | `en.wikipedia.org` resolves via 192.168.20.45 (VPC resolver): A `208.80.154.224`, AAAA `2620:0:861:ed1a::1`. DNS is fine |
| `wget -T 12 https://en.wikipedia.org/wiki/Food_security` | `download timed out` → **FAIL**. BusyBox wget, no PRMS code involved |
| Reading | Plain egress from the container fails. **The cause is infra egress (NAT, security group, firewall or routing), not the guarded agent.** The open question above is answered; AWL-T-2/T-3 need no rework. fao.org succeeding while wikipedia fails points to a destination-level rule (allow-list or proxy) rather than no internet at all |
| Next (infra, Cristian) | Same `wget` against `https://www.fao.org` (expected OK) to confirm the contrast, then review the outbound rules of the PRtest subnet/NAT. The Pivot stays on alternative A (infra opens general HTTPS egress) vs C (accept the limitation) |

### AWL-T-9 — PROD check (2026-12-10, reporting.cgiar.org, Claude in Chrome on the user's session)

| Field | Value |
|---|---|
| Where | PROD, IFPRI, project N-300053, AI-Assisted, links only (no files, no context) |
| Batch | example.com · en.wikipedia.org/wiki/Food_security · www.cgiar.org/news · reliefweb.int · www.fao.org · the ITSM-1831 ifpri.org blog URL |
| Response | `400 WEB_LINKS_REFUSED`, *"Some links could not be used, so nothing was sent"* → **no job, no draft, no S3 upload, no rate-limit count** |
| Per link | example.com → `not_enough_text` (expected) · **wikipedia, cgiar.org, reliefweb, fao.org → no refusal (fetched and readable)** · ifpri.org blog → `not_enough_text` (the server reached it; Imperva serves its JS challenge page) |
| Reading | **PROD egress works.** The TEST failures are specific to the PRtest container network. The feature works in PROD for ordinary public pages. ifpri.org is the known Imperva case (P-11): the user saves it as PDF and uploads it |
| Pivot outcome | Alternative A is satisfied in PROD with no infra change. TEST egress is an infra follow-up for Cristian, not a release blocker. AWL-T-9 can close |

### AWL-T-9 — closing run on prtest (2026-12-10, Claude in Chrome on the user's TEST session)

Project IFPRI N-300053, AI-Assisted, link-only jobs (no files), fao.org pages (reachable from PRtest).

**(d) Create-request timing (I-3), measured on the `POST /api/bilateral/center/ai/jobs` XHR:**

| Run | Source | Status | Time |
|---|---|---|---|
| 1 | `fao.org/gender/en/` | 202 | 2.2 s (resource timing) |
| 2 | `fao.org/climate-change/en/` | 202 | 1.4 s |
| 3 | FAO newsroom, food-safety foresight report | 202 | 3.5 s |
| Spread | | | **2.1 s** (< 5 s disqualifier) · max 3.5 s ≪ 25 s budget |

**(c) Extraction quality (P-4):**

| Job | Source | Outcome |
|---|---|---|
| Runs 1–3 | the three links above | "No results were found in this evidence" |
| Control | the food-safety article body pasted as Additional Context (no link) | Same "no results". So the link path behaves like the text path; the AI judged that content not to be a result of this project |
| Positive | FAO newsroom AQUAMAPS article (`…fao-puts-60-years-of-water-data-and-live-satellite-monitoring…`) | **1 draft:** "FAO unveils enhanced AQUAMAPS portal integrating 60 years of water and agriculture data with near-real-time satellite monitoring for global water management", Innovation development, partner FAO, description restates the article (UN Water Conference). **P-4 holds** |

**(f) Promotion:** Draft Preview → Source materials lists "Web links (1)" with the URL (AWL-T-8). Create Result → **result 10213** (TEST, Editing). Evidence section: one **Link Evidence** whose anchor is the original URL, `target=_blank`, section complete. **AWL-AC-6 holds end to end.**

**(a)** The ITSM-1831 example (ifpri.org blog) is refused with `not_enough_text` in PROD: Imperva serves its JS challenge. The answer for that site is "save as PDF and upload" (AWL-R-6 guidance shown). **(b)** P-11: PROD verified (see PROD check above); TEST egress is an infra follow-up. **(e)** P-12: TEST Node v22.23.4; PROD unconfirmed, not blocking.

**TEST data left behind (for the user to review/delete):** 5 AI jobs on N-300053 (4 with no results, 1 with the AQUAMAPS draft) and **result 10213** (Editing, IFPRI, N-300053). Nothing was created in PROD.

**Verdict:** AWL-T-9 `[x]`. The Pivot opened on 2026-12-10 is closed: alternative A holds in PROD without an infra change.
