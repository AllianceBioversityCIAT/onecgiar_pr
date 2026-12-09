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
