# Tasks — Web links as AI screening sources

## 1. Scope of this task list

| Field | Value |
|---|---|
| Module / feature | `bilateral` · `ai-web-link-sources` |
| Linked spec | `requirements.md` + `design.md` (judgment: `judgment.md`, **APPROVED**) |
| Owner / driver | Santiago Sanchez Correa |
| Status | done (T-1..T-9 done 2026-12-10; re-validate before archive) |
| Ticket | ITSM-1831 (no ticket reply as part of this spec) |
| Folded-in judgment items | User decision 2026-12-09: **I-1..I-5 and S-1** become Done criteria of the owning tasks (I-1, I-2 → T-2; I-3 → T-4 + T-9; I-4 → T-3; I-5 → T-5; S-1 → T-4). I-16 (destroy the stream on refusal) rides with T-3 because it is part of the same code path. Other INFO items stay recorded in `judgment.md`, not built |

**Commands** (run from the package folder):

| Gate | Command |
|---|---|
| Server tests (scoped) | `cd onecgiar-pr-server && npx jest src/api/bilateral-ai --silent --reporters=summary --forceExit` |
| Server type-check | `cd onecgiar-pr-server && npx tsc --noEmit -p tsconfig.json` |
| Server lint | `cd onecgiar-pr-server && npx eslint "src/api/bilateral-ai/**/*.ts" --quiet` |
| Migrations | `cd onecgiar-pr-server && npm run migration:check` |
| Client tests (scoped) | `cd onecgiar-pr-client && npx jest src/app/pages/bilateral --silent --reporters=summary --no-coverage` |
| Client build (type gate) | `cd onecgiar-pr-client && npx ng build` |
| Client lint | `cd onecgiar-pr-client && npx ng lint --quiet` |

## 2. Pre-flight checklist

- [x] `requirements.md` approved (2026-12-09).
- [x] `design.md` approved after judgment-day (`JUDGMENT: APPROVED ✅`).
- [x] Open questions resolved by default: `AWL-OQ-1` → store PDF (DD-8), `AWL-OQ-2` → cap 6. `AWL-OQ-3` → P-11, settled by **AWL-T-9**.
- [x] Work happens on its own branch (not `bugfix/itsm-1833-…`). Suggested name: `feature/itsm-1831-ai-web-link-sources`. (2026-12-09, cut from `origin/staging`.)
- [x] No conflicting in-flight spec on `api/bilateral-ai`: check `docs/specs/bilateral/*/execution.md` status before T-1. (2026-12-09: none, see `execution.md` Document Control.)
- [x] Migration name and reversibility confirmed in T-1. Name `1794100000000-AWL-BilateralAiWebLinks`; reversibility reviewed by reading, DB run deferred to CI + AWL-T-9 by user decision (2026-12-09).

## 3. Task list

### `AWL-T-1` — Schema, entities, enum and response DTO fields `[x]`

- **Type:** db
- **Description:** Add one migration with `bilateral_ai_jobs.web_links JSON NULL` and `bilateral_ai_draft_evidence.source_url VARCHAR(2048) NULL`, with a working `down`. Map both columns on `BilateralAiJob` and `DraftEvidence`. Add `WEB_LINK` to `DraftEvidenceSourceType`. Add `web_links` (`[{url, kind}]`, no `key`) to the job response DTO's Swagger shape, and `web_link_count` to the list item.
- **Implements:** `AWL-R-8`, `AWL-R-9` (type only), design §3.1, §3.2, §4.2 (shape)
- **Files (expected):** `onecgiar-pr-server/src/migrations/<ts>-AWL-BilateralAiWebLinks.ts`, `api/bilateral-ai/entities/bilateral-ai-job.entity.ts`, `entities/draft-evidence.entity.ts`, `dto/bilateral-ai-job-response.dto.ts`
- **Depends on:** —
- **Blocks:** T-4, T-5, T-6
- **Estimate:** S
- **Review:** `full` (migration)
- **Backend route:** lead `nestjs-expert` · data · `nestjs-data` for the migration · no `test-first`
- **Skills:** `nestjs-expert`, `nestjs-data`
- **Verification:**
  - **Falsifier:** remove the `down` → `migration:revert` leaves the columns. Name `source_url` as `varchar(255)` → a 2,048-char URL insert fails in the T-5 test.
  - **Red run:** `n/a (no test gate)`. Schema-only task. Its behavior is exercised by T-4/T-5 tests.
  - **Disqualifier:** `migration:check` reports another pending migration on the branch base → stop and rebase before writing, never bundle.
  - **Consumers:** `BilateralAiJob` is read by every P-5 reader, `DraftEvidence` by every P-7 sibling. Nothing reads the new fields until T-4/T-5. `bilateral-ai-job-response.dto.ts` is Swagger-only (P-5).
- **Definition of done:**
  - [x] `npm run migration:check` green after running the migration locally. `migration:revert` drops both columns. (2026-12-09, user decision: no DB run. Up/down reviewed by reading. The real up → revert → up run is deferred to CI `migration:check:ci` and AWL-T-9.)
  - [x] Server type-check green.
  - [x] Entities map the new columns as nullable. Old rows read as `null`.

### `AWL-T-2` — URL validation and SSRF guard module `[x]`

- **Type:** server
- **Description:** Create `api/bilateral-ai/services/web-link/web-link-guard.ts`, a pure module with no Nest dependencies. It contains:
  - (a) `validateWebLink(raw)`: the WHATWG `URL` parse rules from design §5 (protocol, userinfo, port, length). It returns the normalized `href` or an `invalid_address` refusal.
  - (b) `isPublicAddress(ip)`: `ipaddr.js` ^2 `unicast`-only, after unwrapping IPv4-mapped IPv6 and stripping IPv6 brackets, **plus** explicit extra blocks for `198.18.0.0/15` and `::/96` (I-2).
  - (c) `guardedLookup`: a `lookup(hostname, options, cb)` that resolves with `{all:true}`, refuses on any non-public answer, and answers in **both** forms, an array when `options.all` and otherwise the first checked pair (P-19).
  - (d) `buildGuardedAgents()`: http/https agents using it.
  - (e) `checkRedirectHop(url)`: re-applies (a) **and** the literal-IP check on every hop. This covers protocol, port and userinfo per hop (I-1).

  Add `ipaddr.js` ^2 as a **direct** dependency.
- **Implements:** `AWL-R-2`, `AWL-R-3`, `AWL-AC-3`, `AWL-AC-4`, design §5 Guard, DD-2, P-12, P-19
- **Files (expected):** `api/bilateral-ai/services/web-link/web-link-guard.ts` + `.spec.ts`, `onecgiar-pr-server/package.json`, `package-lock.json`
- **Depends on:** —
- **Blocks:** T-3
- **Estimate:** M
- **Review:** `lenses` (security-critical)
- **Backend route:** lead `nestjs-expert` · security · `error-handling-patterns` · `test-first`
- **Skills:** `nestjs-expert`, `tdd`, `error-handling-patterns`
- **Verification:**
  - **Falsifier:** a table test over every `AWL-AC-3` input plus `198.18.0.1`, `[::7f00:1]`, `[::ffff:10.0.0.1]` and a mixed DNS answer `["93.184.216.34", "10.0.0.5"]`. Mutating `isPublicAddress` to `range() !== 'private'` makes `169.254.169.254`, `100.64.0.1`, `198.18.0.1` and `::/96` go green-to-red. Mutating `guardedLookup` to return only the single-pair form makes the `{all:true}` case red. Dropping the port check from `checkRedirectHop` makes the "redirect to `https://public.example:8080/`" case red. An `AWL-AC-4` table covers `ftp:`, `file:`, `javascript:`, userinfo, `:8080`, 2,049 chars and duplicates. Duplicates are detected at the batch level in T-3/T-4, so here only per-URL rules apply.
  - **Red run:** `predicted — greenfield artifact (observed in AWL-T-2)`. The spec file is written first and fails with "Cannot find module './web-link-guard'", then on each assertion as rules are added. The Implementer quotes the first **assertion-level** red (not the module-not-found) in `execution.md`.
  - **Disqualifier:** if Node on CI or local refuses to call a custom `lookup` for the https agent (it would connect without the check), stop. That refutes DD-2 → Pivot Protocol, never a workaround. If the `{all:true}` form cannot be tested independently of the runtime Node version, report it as a gap and do not claim P-19 settled.
  - **Consumers:** none (new module). `ipaddr.js` 1.9.1 stays as a transitive dependency of `proxy-addr`. Verify `npm ls ipaddr.js` shows both and that our import resolves ^2.
- **Definition of done:**
  - [x] Every `AWL-AC-3`/`AWL-AC-4` row green. Each named mutation observed red and quoted in `execution.md`.
  - [x] **I-1:** the redirect-hop check re-applies protocol, port and userinfo rules, with tests.
  - [x] **I-2:** `ipaddr.js` pinned ^2 as a direct dependency. `198.18.0.0/15` and `::/96` blocked, with tests.
  - [x] **P-19 settled:** both `lookup` callback forms tested. Outcome recorded in `execution.md` and the P-19 row.
  - [x] Type-check + lint green.

### `AWL-T-3` — Web link fetcher and extractor service `[x]`

- **Type:** server
- **Description:** Create `BilateralAiWebLinkService` (`services/bilateral-ai-web-link.service.ts`). `fetchAll(urls)` does the following:
  - Validates all links first with T-2, checking duplicates on normalized `href`.
  - Fetches in parallel with axios: guarded agents, **`proxy: false`**, `maxRedirects: 3` with `beforeRedirect` → `checkRedirectHop`, `responseType: 'stream'`, 2xx only, generic UA, no cookies.
  - Enforces a per-link wall clock of 10 s and a batch clock of 20 s through `CancelToken` + stream destroy.
  - Applies a size cap from the headers (5 MB, or 25 MB for `application/pdf`) with a streaming byte counter.
  - Extracts text with `html-to-text` for HTML/XHTML, decodes `text/plain` as-is, and keeps PDF bytes. Anything else is `unsupported_content`. Fewer than 200 characters of text is `not_enough_text`.
  - Returns either all snapshots or a refusal list `[{url, reason}]`.

  It maps **every** axios, DNS and stream error to a reason category and never rethrows a raw error (I-4). It destroys the response stream on every refusal path (I-16). Logs follow `AWL-R-12`: host, outcome, status and bytes only. Add `html-to-text` as a direct dependency.
- **Implements:** `AWL-R-4`, `AWL-R-5`, `AWL-R-6` (categories), `AWL-R-12`, `AWL-R-20`, `AWL-AC-5`, `AWL-AC-10`, design §5 No proxy / Fetch / Extraction / Logging, DD-3, DD-8, P-15, P-18
- **Files (expected):** `services/bilateral-ai-web-link.service.ts` + `.spec.ts`, `bilateral.module.ts` (provider registration), `package.json`, `package-lock.json`
- **Depends on:** T-2
- **Blocks:** T-4
- **Estimate:** L
- **Review:** `lenses` (security + resource limits)
- **Backend route:** lead `nestjs-expert` · integration · `error-handling-patterns`, `aws-serverless` (Lambda time/memory) · `test-first`
- **Skills:** `nestjs-expert`, `tdd`, `error-handling-patterns`, `aws-serverless`
- **Verification:**
  - **Falsifier:** run tests against a local HTTP test server bound to loopback, with the guard's public check stubbed to allow loopback **only in these tests**.
    - A slow-drip body (1 byte every 2 s) must be refused `unreachable` at ≤ 10.5 s. Mutation: remove the per-link timer → the test runs past 10 s and goes red on its elapsed-time assertion. A green test with axios `timeout` alone is the disqualifying signal.
    - A 6 MB `text/html` body with **no** `Content-Length` → `too_large`. Mutation: rely on axios `maxContentLength` → green-to-red.
    - With `HTTP_PROXY=http://127.0.0.1:9` set, the request still reaches the test server and the guard runs. Mutation: drop `proxy: false` → red.
    - Raw error mapping: a DNS `ENOTFOUND` gives reason `unreachable`, and the thrown value is not an `AxiosError`.
    - Log capture over a URL `https://host/path?token=abc` asserts no `token=abc`, no `/path`, no body text (`AWL-AC-10`).
    - An HTML page that yields 150 characters → `not_enough_text`.
    - `image/png` → `unsupported_content`.
    - A PDF under 25 MB → kept as bytes with `kind: 'pdf'`.
  - **Red run:** `predicted — greenfield artifact (observed in AWL-T-3)`. Quote the first assertion-level red, which is the slow-drip elapsed-time assertion, in `execution.md`.
  - **Disqualifier:** if the slow-drip test's elapsed time varies across three runs by more than 2 s, it is not evidence. Report the spread and fix the harness clock (fake timers or a deterministic server) before claiming `AWL-R-4`. If `html-to-text` adds a cold-start-heavy dependency (more than ~1 MB unpacked), stop and record it for the Leader. DD-3 assumed pure-JS and small.
  - **Consumers:** `bilateral.module.ts` providers list (new provider only). `HttpExceptionFilter` (`shared/handlers/error.exception.ts`) logs the stack of anything thrown, which is why raw errors must never escape (I-4).
- **Definition of done:**
  - [x] All falsifiers above observed red under their mutation and green after, quoted in `execution.md`.
  - [x] **I-4:** no raw axios/DNS error crosses the service boundary (test).
  - [x] **I-16:** every refusal path destroys the stream (test using a stream spy).
  - [x] Type-check + lint green. `npm ls html-to-text` shows a direct dependency.

### `AWL-T-4` — `createJob` integration, mining keys, retry, counts, rate limit `[x]`

- **Type:** server
- **Description:** Wire links into the job lifecycle:
  - Parse `web_links` from multipart. It arrives as `string`, `string[]` or absent, and **any non-string entry is refused** as `invalid_address`.
  - `validateSources(docs, audio, text, linkCount)` counts links within the cap of 6.
  - **S-1 rate limit:** refuse with `429` when the user already created 5 or more jobs carrying web links in the last 10 minutes. The count is a DB query on `bilateral_ai_jobs` (`user_id`, `created_date`, `web_links IS NOT NULL`). The message is neutral.
  - `fetchAll` runs before any upload, and a refusal gives `400 { code: 'WEB_LINKS_REFUSED', message, links }`.
  - New `storage.uploadSnapshots`. Save `web_links: [{url, key, kind}]`.
  - Mining `keys` = `document_keys` + snapshot keys.
  - `intermediateStage` and `mixClass` treat links as documents.
  - The retry key check includes snapshot keys (`410 SOURCES_GONE` path, no fetch).
  - `describeSourceMix` / email source count add links. The `listJobs` item adds `web_link_count`.
- **Implements:** `AWL-R-1` (server), `AWL-R-6`, `AWL-R-7`, `AWL-R-8`, `AWL-R-11`, `AWL-R-13`, `AWL-AC-1`, `AWL-AC-2`, `AWL-AC-5` (nothing stored), `AWL-AC-8`, `AWL-AC-9`, design §2.2, §4.1, §5 Parsing / Source count / Mining / Retry / Notifications, DD-1, DD-4, P-1, P-2, P-3, P-5, P-14
- **Files (expected):** `services/bilateral-ai.service.ts`, `services/bilateral-ai-file-storage.service.ts`, `services/bilateral-ai-notifications.service.ts`, `bilateral-ai.controller.ts` (Swagger for `web_links`), `dto/create-bilateral-ai-job.dto.ts` (Swagger only, since no pipe runs — P-2), their `.spec.ts`
- **Depends on:** T-1, T-3
- **Blocks:** T-7, T-9
- **Estimate:** L
- **Review:** `full`
- **Backend route:** lead `nestjs-expert` · feature · `api-design-principles` (request/refusal contract), `error-handling-patterns` · `test-first`
- **Skills:** `nestjs-expert`, `tdd`, `api-design-principles`, `error-handling-patterns`
- **Verification:**
  - **Falsifier:**
    - (1) With `fetchAll` refusing one link, assert `uploadFiles`, `uploadSnapshots`, `jobRepository.save` and `queue.publish` are **never called**. Mutation: move `uploadFiles` before `fetchAll` → red.
    - (2) 4 files + text + 2 links → `400` "maximum of 6". Mutation: omit `linkCount` → red.
    - (3) The mining request for a job with one link has `keys` containing the snapshot key, and `text` does not contain the URL.
    - (4) Retry with a missing snapshot key → `410`. Mutation: omit `web_links` from the stored-keys list → red. Assert no fetch is called on retry.
    - (5) A job with `web_links: null` (old job) → identical list item, mining request, retry and notification text as before (`AWL-AC-9`), pinned against the existing spec expectations.
    - (6) S-1: 5 prior link jobs in the window → `429`, 4 → accepted, a 5th job **without** links → accepted.
    - (7) `web_links[0]` as an object → `invalid_address`.
  - **Red run:** `predicted — greenfield artifact (observed in AWL-T-4)` for the new cases. For (5), the existing `bilateral-ai.service.spec.ts` and `bilateral-ai-notifications.service.spec.ts` must stay green unchanged. Any edit to an existing expectation needs a stated reason in `execution.md`.
  - **Disqualifier:** if T-9 later measures a total create time with links above 25 s on dev/test (I-3), lower the batch budget and re-measure. Do not ship over the API Gateway's 29 s. If the existing specs need broad rewrites to accept `web_links: null`, `AWL-AC-9` is being broken. Stop.
  - **Consumers:** P-5 server readers: `bilateral-ai.service.ts:174-175, 431-432, 507-508, 610, 659-661, 693, 1085-1088, 1168-1173`, `bilateral-ai-notifications.service.ts:222-225, 322`, `bilateral-ai-text-mining.service.ts:13` (contract unchanged), `bilateral-ai-job-response.dto.ts:35,42`. P-14 route. Test files pinning them: `bilateral-ai.service.spec.ts`, `bilateral-ai-notifications.service.spec.ts`, `bilateral-ai-text-mining.service.spec.ts`, `bilateral-ai.controller.spec.ts`, `bilateral-ai-file-storage.service.spec.ts`, plus the Implementer's own grep for `document_keys|audio_keys|validateSources` over `onecgiar-pr-server/src/**/*.spec.ts`, pasted in `execution.md`.
- **Definition of done:**
  - [x] Falsifiers (1)-(7) observed red under mutation and green after.
  - [x] **S-1** rate limit in place with tests.
  - [x] **I-3:** the full request path is listed in `execution.md` with the time budget per step, and the measurement handed to T-9.
  - [x] Existing bilateral-ai specs green. Type-check + lint green.

### `AWL-T-5` — `WEB_LINK` draft evidence, both formal guards, link evidence on promotion `[x]`

- **Type:** server
- **Description:**
  - `createDraftFromCandidate` writes one `WEB_LINK` row per link (`object_key` = snapshot key, `file_name` null, `mime_type` per kind, `source_url`, `is_formal_evidence: true`). The snapshot is never written as `DOCUMENT`.
  - Add one shared predicate `canBeFormalEvidence(sourceType)` = `DOCUMENT | WEB_LINK`. Use it in **both** `setFormalEvidence` (`:818-822`) and `promoteDraft` (`:834-843`). New message: "Only document or web link sources can become formal evidence."
  - `transferForDraft` gains a link pass over active formal `WEB_LINK` rows with no `file_management_reference`. For each, insert `evidence` (`link` = `source_url`, `is_sharepoint` 0, type MAIN, `is_active` 1, `is_supplementary` false, audit users, **`is_public` per I-5**), then stamp `file_management_reference = 'evidence:{id}'`. Per-row failures are logged (host only) and skipped. The pass never throws.
- **I-5 first step:** read `evidence.entity.ts:164-174` (EVP-R-1 `is_public`) and `create-bilateral.dto.ts:946-976` (file-storage-host rule). Record in `execution.md` the value written for AI link evidence and why. Default: `is_public = 1`, because the page was fetched anonymously and so is public by construction. If a file-storage host is detected, keep `1` (it was publicly readable) and note it. If the read shows a conflict, raise it to the Leader before coding.
- **Implements:** `AWL-R-9`, `AWL-R-10`, `AWL-AC-6`, `AWL-AC-7`, design §5 Drafts / Formal-evidence guards / Promotion, DD-5, DD-6, P-7, P-8, P-9, P-10, P-17
- **Files (expected):** `services/bilateral-ai.service.ts`, `services/bilateral-ai-evidence-transfer.service.ts`, `constants/evidence-formats.constant.ts` (shared predicate), their `.spec.ts`
- **Depends on:** T-1
- **Blocks:** T-6, T-8
- **Estimate:** M
- **Review:** `full`
- **Backend route:** lead `nestjs-expert` · feature · `error-handling-patterns` (fail-soft) · `test-first`
- **Skills:** `nestjs-expert`, `tdd`, `error-handling-patterns`
- **Verification:**
  - **Falsifier:**
    - (1) A job with 1 PDF + 1 link → each draft has 1 `DOCUMENT` + 1 `WEB_LINK` and **no** extra `DOCUMENT` for the snapshot. Mutation: append snapshot keys to `document_keys` → red.
    - (2) `setFormalEvidence(…, true)` on a `WEB_LINK` → OK. On `VOICE_NOTE` → still `400` (existing case `bilateral-ai.service.spec.ts:1536-1556` stays green). Mutation: widen only `promoteDraft` → the PATCH case goes red.
    - (3) Promote → exactly one `evidence` row with `link` = original URL and `is_sharepoint` 0. A second `transferForDraft` call adds none.
    - (4) Evidence insert throws → the promotion still returns success, the result is Editing, and a warn log carries host only.
    - (5) The ADE document transfer cases stay green unchanged.
  - **Red run:** `predicted — greenfield artifact (observed in AWL-T-5)`. `WEB_LINK` does not exist before T-1. Quote the first assertion red of (2) in `execution.md`.
  - **Disqualifier:** if the link pass needs to change ADE's document-transfer selection or checkpoint semantics, stop. DD-6 assumed a separate pass.
  - **Consumers:** P-7/P-17: `setFormalEvidence` (`:818-822`), `promoteDraft` (`:834-843`), `transferForDraft` (`bilateral-ai-evidence-transfer.service.ts:55-80`), `isQualifyingEvidenceDocument` (unchanged for documents). Client `PATCH_bilateralAiEvidence` (`bilateral-api.service.ts:326`, no caller component). Tests: `bilateral-ai.service.spec.ts`, `bilateral-ai-evidence-transfer.service.spec.ts`, `evidence-formats.constant.spec.ts`. The Implementer greps `Only document sources` over `onecgiar-pr-server/src` and `onecgiar-pr-client/src` (incl. `*.cy.ts`) and lists every hit.
- **Definition of done:**
  - [x] Falsifiers (1)-(5) observed.
  - [x] **I-5:** `is_public` value decided, written and tested. Rationale in `execution.md`.
  - [x] Type-check + lint green.

### `AWL-T-6` — Response projections (no snapshot key to the client) `[x]`

- **Type:** server
- **Description:** Add `toClientJob(job)`, which maps `web_links` to `[{url, kind}]` and keeps every other field including the `job.user` attached at `:770-774`. Add `toClientEvidence(row)`, which returns a `WEB_LINK` row with `object_key: null`. Apply them at all five P-16 sites: `getJob` (`:312-316`), `listDrafts` (`:752`), the draft relation used by `getDraft` (`:787`), `getDraft` evidence (`:796-801`), and the `setFormalEvidence` response (`:824-825`). The signed-url allowlist (`:693`) stays files + audio.
- **Implements:** `AWL-R-14` (data side), design §4.2, DD-7, P-16
- **Files (expected):** `services/bilateral-ai.service.ts` + `.spec.ts`
- **Depends on:** T-1, T-5
- **Blocks:** T-8
- **Estimate:** S
- **Review:** `full` (response shape)
- **Backend route:** lead `nestjs-expert` · feature · `api-design-principles` · `test-first`
- **Skills:** `nestjs-expert`, `tdd`, `api-design-principles`
- **Verification:**
  - **Falsifier:** one leak test builds a job with `web_links: [{url, key: 'prms/bilateral-ai/J/u-weblink-1.txt', kind: 'text'}]` and a `WEB_LINK` evidence row with the same `object_key`. It asserts `JSON.stringify(response)` does not contain `weblink-1.txt` for each of `getJob`, `listDrafts`, `getDraft` and `setFormalEvidence`. Mutation: skip the projection at any one site → that site's case goes red. `listDrafts` still exposes `job.user`. Mutation: rebuild the job without the extra field → red. `getSignedUrl` with a snapshot key → `404`.
  - **Red run:** `predicted — greenfield artifact (observed in AWL-T-6)`. The leak test is red at all four sites before the projections exist, once T-1 adds the column. Quote it.
  - **Disqualifier:** if a client consumer turns out to read `object_key` of a `WEB_LINK` row, stop and re-specify the client contract. None is expected (P-6).
  - **Consumers:** P-16 sites. Client readers of the job and draft: `bilateral-ai.interfaces.ts`, `bilateral-ai-job.model.ts`, `draft-evidence-list.component.ts`, `ai-job-card.component.ts`. Tests: `bilateral-ai.service.spec.ts`, `bilateral-ai.controller.spec.ts`.
- **Definition of done:**
  - [x] The leak test passes at all four responses, with each mutation observed red.
  - [x] Type-check + lint green.

### `AWL-T-7` — Client: web links on the upload screen `[x]`

- **Type:** client
- **Description:** In `bilateral-ai-upload`, add a "Web links" block: URL input + Add (Enter adds), a list with remove buttons. Links count in `sourceCount`/`canAddMore`/`tooManySources`. Client checks (`AWL-R-15`): URL parse, http/https, ≤ 2,048, no duplicates, cap of 6. Append each link with `FormData.append('web_links', url)`. On `400 WEB_LINKS_REFUSED`, read the body **as wrapped by the server filter** (`error.response.response.links`, judgment I-13) and show a per-link message mapped from `reason`, including the "save as PDF" guidance. Keep the user's inputs. On `429`, show a neutral "try again in a few minutes". All copy goes through i18n.
- **Implements:** `AWL-R-1` (client), `AWL-R-15`, `AWL-R-6` (rendering), `AWL-AC-2` (client half), design §6.2, §6.3
- **Files (expected):** `pages/bilateral/components/bilateral-ai-upload/bilateral-ai-upload.component.{ts,html,spec.ts}`, `internationalization/bilateral-ai-processes.copy.ts` (or the upload's copy file)
- **Depends on:** T-4 (contract)
- **Blocks:** T-9
- **Estimate:** M
- **Review:** `checklist`
- **Design route:** surface AI upload panel · page mode form · `ENV-1` (existing brand-line screen, Tailwind-first, DD-12) · lead `impeccable-bridge` (extend the existing block's language) · platform web · stack `angular-developer`, `tailwind-design-system`
- **Skills:** `impeccable-bridge`, `angular-developer`, `tailwind-design-system`
- **Verification:**
  - **Falsifier:**
    - 5 sources + 2 links → the second Add is blocked with the cap message. Mutation: drop links from `sourceCount` → red.
    - The `FormData` sent contains two `web_links` entries.
    - A mocked `400` with the wrapped shape shows the `blocked_address` message under the right link and keeps the list. Mutation: read `error.response.links` (unwrapped) → red.
    - A malformed URL and a duplicate → inline error, no request.
  - **Red run:** `predicted — greenfield artifact (observed in AWL-T-7)`. The existing `bilateral-ai-upload.component.spec.ts` cases must stay green.
  - **Disqualifier:** if the screen needs a layout change beyond one block (for example the panel overflows at `md`), stop for a visual check at the HITL pause instead of improvising.
  - **Consumers:** `bilateral-ai-upload.component.ts:111` (`sourceCount`), `.html:237`. Spec `bilateral-ai-upload.component.spec.ts`. The Implementer greps `sourceCount\|MAX_SOURCES` over `onecgiar-pr-client/src` including `*.cy.ts`.
- **Definition of done:**
  - [x] Falsifiers observed. Client Jest green. `ng build` + lint green.
  - [x] a11y: label, `aria-describedby` on errors, keyboard add/remove, live-region announcement (design §6.3).
  - [x] Design route evidence: one sentence in `execution.md` naming the reused tokens and icons (`material-icons-round` `link`, `close`; brand tokens).

### `AWL-T-8` — Client: web links in job and draft views `[x]`

- **Type:** client
- **Description:**
  - `BilateralAiJob` interface: `web_links?: {url, kind}[] | null`.
  - Model normalization defaults to `[]` and `web_link_count` to 0.
  - `ai-job-card` mix/count includes links as documents.
  - `draft-evidence-list` gets a "Web links" group: `<a target="_blank" rel="noopener noreferrer">` showing the URL, with **no** signed-URL request for links.
  - The `readingTranscribingLabel` / mix helpers in `bilateral-ai-job.model.ts` (`:314-320`, `:363`) treat links as documents.
  - Update `pages/bilateral/pages/bilateral-ai-draft-detail/CLAUDE.md` (and its `Verified:` line) for the list change (judgment I-15).
- **Implements:** `AWL-R-14`, `AWL-AC-9` (client: old jobs unchanged), design §6.2
- **Files (expected):** `services/bilateral-ai.interfaces.ts`, `bilateral-ai-job.model.ts`, `components/ai-job-card/ai-job-card.component.{ts,html}`, `pages/bilateral-ai-draft-detail/components/draft-evidence-list/draft-evidence-list.component.{ts,html,spec.ts}`, fixtures, `bilateral-ai-draft-detail/CLAUDE.md`
- **Depends on:** T-6
- **Blocks:** T-9
- **Estimate:** M
- **Review:** `checklist`
- **Design route:** surface draft detail sources list + job card · page mode detail · `ENV-1` · lead `impeccable-bridge` · platform web · stack `angular-developer`, `tailwind-design-system`
- **Skills:** `impeccable-bridge`, `angular-developer`, `tailwind-design-system`
- **Verification:**
  - **Falsifier:** a job with 1 document + 1 link → the list shows the link as an anchor with `rel="noopener noreferrer"`. `GET_bilateralAiFileSignedUrl` is called exactly once, for the document only. Mutation: add link keys to the signed-URL loop → red. A job with `web_links: null` renders exactly as today (the existing spec stays green). The job card for a links-only job shows the documents mix label.
  - **Red run:** `predicted — greenfield artifact (observed in AWL-T-8)`.
  - **Disqualifier:** if any fixture-driven E2E (`*.cy.ts`) pins the evidence-list DOM and breaks, update it in this task and list it. Never skip it.
  - **Consumers:** P-6 client readers: `bilateral-ai.interfaces.ts:18`, `bilateral-ai-job.model.ts:31,82,140,168,182,212,244,315,363`, `ai-job-card.component.ts:45,72`, `ai-job-card.component.html:34`, `draft-evidence-list.component.ts:35,76`. Fixtures `bilateral-ai-job.fixtures.ts`, `bilateral-overview.fixtures.ts`. The Implementer greps `document_keys\|audio_keys\|documentCount\|mixClass` over `onecgiar-pr-client/src` including `*.cy.ts` and lists every hit.
- **Definition of done:**
  - [x] Falsifiers observed. Client Jest green. `ng build` + lint green.
  - [x] Folder `CLAUDE.md` updated in the same commit (I-15).

### `AWL-T-9` — HITL on dev/test: egress, extraction quality, latency, runtime `[x]`

- **Type:** rollout
- **Description:** On a dev/test deployment of the branch (never PROD), run the following:
  - (a) Create a job with the ITSM-1831 example URL (the IFPRI RIAPA.ai blog post) plus one PDF.
  - (b) Record whether the fetch succeeds from the deployed runtime. This settles **P-11**, the egress to arbitrary hosts. Owner: Santiago with Cristian Gamboa.
  - (c) Open the draft(s) and judge whether the AI read the article content. This settles **P-4** and is the human gate for extraction quality.
  - (d) Measure the create-request time 3×, report the spread, and compare it against 25 s (**I-3**).
  - (e) Ask or confirm which Node runtime serves the API (**P-12**).
  - (f) Promote one draft and confirm the link evidence opens the original URL.
- **Implements:** requirements §10 rows with no automated gate (extraction quality, real latency), P-4, P-11, P-12 settling, `AWL-AC-1`/`AWL-AC-6` end to end
- **Files (expected):** `execution.md` (results only)
- **Depends on:** T-4, T-5, T-7, T-8
- **Blocks:** —
- **Estimate:** S
- **Review:** `checklist`
- **Skills:** `aws-serverless`
- **Verification:**
  - **Falsifier:** the fetch from the deployed runtime fails with `unreachable` on a reachable public page → P-11 refuted. That goes to the Pivot Protocol: the feature is blocked on infra and is not shipped behind a workaround.
  - **Red run:** `n/a (no test gate)`. Human/environment check.
  - **Disqualifier:** if the three timing runs vary by more than 5 s, the number is not evidence. Report the spread and do not claim the budget holds. If the AI output on the IFPRI page is clearly unrelated to the article, P-4 is refuted (snapshot format) → Pivot, never "ship and see".
  - **Consumers:** none (n/a).
- **Definition of done:**
  - [x] P-4, P-11, P-12 rows updated with the observed result and date. (2026-12-10, design.md §assumptions)
  - [x] Timing table (3 runs + spread) in `execution.md`. (2.2 / 1.4 / 3.5 s, spread 2.1 s)
  - [x] Screenshot or written check of the promoted link evidence. (result 10213 on prtest)

## 4. Dependency graph

```
AWL-T-1 (schema) ─────────────┬──────────────┐
AWL-T-2 (guard) ── AWL-T-3 (fetcher) ──┐     │
                                       ├── AWL-T-4 (createJob…) ── AWL-T-7 (client upload) ──┐
AWL-T-1 ── AWL-T-5 (drafts/guards/promotion) ── AWL-T-6 (projections) ── AWL-T-8 (client views) ──┤
                                                                                                 └── AWL-T-9 (HITL)
```

Parallel-safe: **T-1 ∥ T-2** at the start. **T-5 ∥ T-3** once T-1 lands. T-7 and T-8 are parallel once their server task is done.

## 5. Test plan

| Test ID | Type | Covers | Location |
|---|---|---|---|
| AWL-TEST-1 | unit (server) | `AWL-R-2`, `AWL-R-3`, `AWL-AC-3`, `AWL-AC-4`, I-1, I-2, P-19 | `services/web-link/web-link-guard.spec.ts` |
| AWL-TEST-2 | unit/integration (server, loopback test server) | `AWL-R-4`, `AWL-R-5`, `AWL-R-6`, `AWL-R-12`, `AWL-AC-5`, `AWL-AC-10`, P-15, P-18, I-4, I-16 | `services/bilateral-ai-web-link.service.spec.ts` |
| AWL-TEST-3 | unit (server) | `AWL-R-1`, `AWL-R-7`, `AWL-R-8`, `AWL-R-11`, `AWL-AC-1`, `AWL-AC-2`, `AWL-AC-8`, `AWL-AC-9`, S-1 | `services/bilateral-ai.service.spec.ts`, `bilateral-ai-notifications.service.spec.ts`, `bilateral-ai-file-storage.service.spec.ts` |
| AWL-TEST-4 | unit (server) | `AWL-R-9`, `AWL-R-10`, `AWL-AC-6`, `AWL-AC-7`, P-17, I-5 | `bilateral-ai.service.spec.ts`, `bilateral-ai-evidence-transfer.service.spec.ts` |
| AWL-TEST-5 | unit (server) | DD-7 leak test (4 responses) | `bilateral-ai.service.spec.ts` |
| AWL-TEST-6 | unit (client) | `AWL-R-1`, `AWL-R-15`, `AWL-AC-2` | `bilateral-ai-upload.component.spec.ts` |
| AWL-TEST-7 | unit (client) | `AWL-R-14`, `AWL-AC-9` | `draft-evidence-list.component.spec.ts`, model/job-card specs |
| AWL-TEST-8 | HITL | extraction quality, latency, P-4/P-11/P-12 | `execution.md` |

### Coverage closure (scenario and clause level)

| Clause | Owner |
|---|---|
| AC-1 THEN/AND (snapshot in `keys`, URL recorded) · BUT not only as free text · AND counts 2 | T-4 (3), T-4 (2) |
| AC-2 client block · server `400` · BUT no job or storage | T-7, T-4 (2), T-4 (1) |
| AC-3 every listed input · BUT no TCP connect · AND redirect + mixed answer | T-2 table, T-3 (connect spy via loopback server), T-2 `checkRedirectHop` + mixed-answer row |
| AC-4 every listed input · AND no DNS/fetch | T-2 table (pure, no I/O), T-3 batch duplicates |
| AC-5 timeout/404/500/>5 MB/png/150 chars · guidance · BUT no job, no storage objects | T-3, T-4 (1) |
| AC-6 SharePoint + link evidence · no duplicate · BUT snapshot not attached | T-5 (3), T-5 (1) |
| AC-7 fail-soft promotion | T-5 (4) |
| AC-8 reuse key, no HTTP · AND `410` when gone | T-4 (4) |
| AC-9 old/no-link jobs unchanged | T-4 (5), T-8 |
| AC-10 log content · BUT no query/path/body | T-3 log capture |
| R-13 auth unchanged | T-4 (no route or middleware change; the reviewer checks the diff touches no `app.module.ts`/middleware) |
| R-14 / R-15 | T-8 / T-7 |
| R-20 PDF | T-3 |

## 6. Rollout & verification

- [x] PR from `feature/itsm-1831-ai-web-link-sources`. Per the project's flow memory, ask Santiago which branch it targets before opening it. (2026-12-10: shipped through release PR #820 staging → master, the only flow allowed.)
- [x] The PR description says: "Only the session-gated `/api/bilateral/center/ai/*` surface changes. The bilateral ingestion contract (`create/list/results/:id`) and the Fetcher are unchanged. The `bilateral-result-summaries.en.md` change log gained one additive `center/ai` row" (root `AGENTS.md` §6). (PR #820 states that `/api/bilateral/*` payloads are unchanged and the new fields live on the bilateral-AI job endpoints only, with the change-log row.)
- [x] CI green: lint, tests, build, `migration:check:ci`, SonarCloud. (performance-refactor and staging CI green; staging frontend OOM flake passed on rerun.)
- [x] AWL-T-9 completed on dev/test (closed 2026-12-10; the code reached PROD first by user decision, see execution.md).
- [x] Post-deploy: grep CloudWatch for the per-link log line. No query strings or bodies. (2026-12-10, Cristian Gamboa on PRtest CloudWatch: `web link i/n host=… outcome=… status=… bytes=…`, host only.)

## 7. Cleanup & follow-ups

- [x] Spec status → shipped after release. (live on reporting.cgiar.org 2026-12-10.)
- [ ] Judgment INFO items not built (I-7..I-14, I-17, I-18) stay in `judgment.md` for a later spec if needed.
- [ ] TRD sync at archive: W8 gains "AI screening may fetch user-supplied public URLs behind the SSRF guard".

## 8. Roll-back plan

1. Revert the feature PR.
2. `npm run migration:revert` for `AWL-BilateralAiWebLinks` (drops `web_links`, `source_url`). Jobs created with links lose their link metadata. Their S3 snapshots remain orphaned in the AI bucket, which is acceptable for the bucket's lifecycle.
3. Link evidences already written on promoted results stay. They are ordinary link evidences and remain valid.
4. No downstream consumer to notify (ingestion contract untouched).

## Required cross-references

`requirements.md`, `design.md`, `judgment.md` (same folder) · `docs/prd.md` · `docs/ux-ui/design.md` · `docs/trd/trd.md` · `docs/specs/bilateral/ai-draft-evidence-promotion/`.
