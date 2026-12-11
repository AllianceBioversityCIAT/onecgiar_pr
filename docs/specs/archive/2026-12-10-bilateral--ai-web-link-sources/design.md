# Design — Web links as AI screening sources

## Document Control

| Field | Value |
|---|---|
| Spec | `docs/specs/bilateral/ai-web-link-sources/` |
| Requirements | `requirements.md` (approved 2026-12-09) |
| Depth | Full |
| Design prefix | `AWL-DD-n`, premises `P-n` |
| Verified at | `174e21fa1` |
| Backend lead | `nestjs-expert` (Skill Map) + `api-design-principles` (new request field) + `error-handling-patterns` (refusal contract) + `aws-serverless` (Lambda egress, timeouts) |
| Frontend lead | `angular-developer` + `impeccable-bridge` (one new input block in an existing screen) |
| Status | approved (2026-12-09, after judgment-day APPROVED) |

## 1. Summary

`POST /api/bilateral/center/ai/jobs` (session-JWT `center/*` surface, P-14) gains an optional `web_links` field. Before anything is uploaded, a new `BilateralAiWebLinkService` validates every address, fetches it through an HTTP agent that refuses non-public IPs at connect time and on every redirect, and turns the body into a readable-text snapshot (or keeps a PDF as-is). If any link fails, the whole request fails with `400` and nothing is stored. Otherwise the snapshots go to S3 next to the files, the job records `{url, key, kind}` per link in a new JSON column, and the text-mining request receives the snapshot keys in `keys`. The service contract does not change.

Each draft gets a `WEB_LINK` draft evidence per link. On promotion, the existing evidence-transfer step also writes one link evidence per `WEB_LINK`.

The biggest trade-off: the fetch runs **synchronously inside job creation** (≤ 20 s added). The user gets an immediate, specific refusal, at the cost of a slower submit when links are present.

## 1A. Premise Ledger

**Count:** 19 rows (13 original + 6 added by judgment round 1). 15 verified, 4 `UNVERIFIED` (High: 1, Low: 3).
**Blast-radius triggers fired:** `live-path` (the design names a user action, Analyse on the upload screen, and changes the code it reaches), `shared-state` (adds a member to `DraftEvidenceSourceType` and a field to the job read by several services), `consumer` (changes the job's stored shape and response DTO).

| # | Claim | Class | Citation (as run) | Verified at | If false | Settled by |
|---|---|---|---|---|---|---|
| P-1 | The upload screen's Analyse action reaches `BilateralAiController.createJob` → `BilateralAiService.createJob`, which validates, uploads to S3, saves the job, then publishes to the queue | `live-path` | Client `bilateral-ai-upload.component.ts:561-572` builds the `FormData` (`project_id`, `center_id`, `program_code`, `text`, `documents`, `audio`). Server `bilateral-ai.controller.ts:32-51` (`@Post('jobs')`, `FileFieldsInterceptor`) → `bilateral-ai.service.ts:144-204` (`validateSources` → `uploadFiles` → `jobRepository.save` → `queue.publish`). No branch point on the path | `174e21fa1` | DD-1 is placed in the wrong function. **High** | — |
| P-2 | No global `ValidationPipe` exists, so `CreateBilateralAiJobDto`'s decorators are **not** enforced on `POST jobs`. Source limits are enforced by hand in `validateSources` | `existence` | `grep -rn "useGlobalPipes\|APP_PIPE" onecgiar-pr-server/src --include=*.ts` (non-spec) → 0 hits. `bilateral-ai.controller.ts:139` comment: "No global `ValidationPipe` exists". `createJob` at `:41` binds `@Body()` with no pipe | `174e21fa1` | DD-3 could rely on decorators instead of explicit checks. **Low** | — |
| P-3 | The text-mining request carries `bucketName`, `keys` (= `document_keys`), `audio_keys`, `text` | `data-env` | `bilateral-ai-text-mining.service.ts:10-18` (`TextMiningRequest`), `bilateral-ai.service.ts:1171-1174` | `174e21fa1` | DD-4 must change the external contract instead of appending keys. **High** | — |
| P-4 | The text-mining service reads a `.txt` key in `keys` | `data-env` | Upload allowlist accepts `txt` for documents (`bilateral-ai-file-storage.service.ts:61`), so `.txt` keys already reach `keys`. Whether the service *extracts* them well is external | — | Snapshots would need `.html` or `.pdf`. **Low** (format swap inside T3) | **VERIFIED 2026-12-10 (AWL-T-9, prtest):** a link-only job on the FAO AQUAMAPS article produced a draft whose title and description restate the article (AQUAMAPS, 60 years of water data, UN Water Conference). The `.txt` snapshot is read. A pasted-text control on another article gave the same "no results" as its link |
| P-5 | Readers of the job's source keys (server, non-spec): `bilateral-ai-job-response.dto.ts:35,42`, `bilateral-ai-notifications.service.ts:222-225` (`describeSourceMix`), `:322` (source count in email), `bilateral-ai.service.ts:174-175` (create), `:431-432` (list `document_count`/`audio_count`), `:507-508` (retry key check), `:610`/`:659-661` (expectations mix: audio only), `:693` (signed-url allowlist), `:1085-1088` (`intermediateStage`), `:1168-1173` (mining request), `:1365`/`:1384` (draft evidence) | `consumer` | `grep -rn "document_keys\|audio_keys" onecgiar-pr-server/src --include=*.ts \| grep -v "\.spec\.ts" \| grep -v migrations` → the 30 lines listed (entity `:36-40` included) | `174e21fa1` | A reader that should count links doesn't (wrong counts, retry skips a missing snapshot). **High** | — |
| P-6 | Client readers of the job's source keys: `bilateral-ai.interfaces.ts:18`, `bilateral-ai-job.model.ts:31,82,140,168,182,212,244,315`, `ai-job-card.component.ts:45,72`, `draft-evidence-list.component.ts:35,76` (signed URLs + list from **job** keys, not draft evidence rows), `bilateral-ai-upload.component.ts:111` / `.html:237` (local counts) | `consumer` | `grep -rn "TEXT_CONTEXT\|VOICE_NOTE\|documentKeys\|document_keys\|documentCount\|document_count" onecgiar-pr-client/src --include=*.ts --include=*.html \| grep -v "spec.ts\|fixtures\|\.cy\.ts"` → the lines listed | `174e21fa1` | The sources list cannot show links without a job field. **Low** | — |
| P-7 | `DraftEvidenceSourceType` is used only inside `api/bilateral-ai` (entity, constant, service). `source_type` is `varchar(20)`, so `WEB_LINK` needs no schema change | `shared-state` | `grep -rln "DraftEvidenceSourceType" onecgiar-pr-server/src --include=*.ts \| grep -v spec` → `evidence-formats.constant.ts`, `draft-evidence.entity.ts`, `bilateral-ai.service.ts`. Column: `draft-evidence.entity.ts:30` (`type: 'varchar', length: 20`). Siblings: `isQualifyingEvidenceDocument` returns false for non-`DOCUMENT` (`evidence-formats.constant.ts`, first `if`). `setFormalEvidence` (`bilateral-ai.service.ts:818-822`) and `promoteDraft` (`:834-843`) both reject any formal non-`DOCUMENT` row (P-8, P-17). `transferForDraft` skips non-qualifying rows (`bilateral-ai-evidence-transfer.service.ts:77`) | `174e21fa1` | A migration for the enum, or a missed reader. **High** | — |
| P-8 | `promoteDraft` throws `400 'Only document sources can become formal evidence.'` when a formal row is not `DOCUMENT`. So does `setFormalEvidence` (P-17) | `existence` | `bilateral-ai.service.ts:834-843`. Second guard `:818-822` | `174e21fa1` | Without DD-6's change to **both** guards, every promotion with a link fails, and re-marking a link through PATCH fails. **High** | — |
| P-9 | Evidence transfer runs after the result reaches Editing, inside a `try` that only warns (fail-soft) | `live-path` | `bilateral-ai.service.ts:876-899`: `status_id` set to Editing at `:876`, `transferForDraft` at `:887` in `try/catch` → `logger.warn` | `174e21fa1` | DD-6 would need its own fail-soft wrapper. **Low** | — |
| P-10 | A plain link evidence is an `evidence` row with `is_sharepoint = 0` (column default `0`), a `link`, `evidence_type_id` = `EvidenceTypeEnum.MAIN` (1), `is_active`, `created_by`/`last_updated_by` | `data-env` | `evidence.entity.ts` `is_sharepoint` `default: 0`, `nullable: false`. `evidence-type.enum.ts:2` `MAIN = 1`. The manual path sets `evidence_type_id` from its caller (`evidences.service.ts:220`) and normalizes CGSpace links with `getHandleFromRegularLink` (`:246`) | `174e21fa1` | Missing required column → insert fails. **Low** | — |
| P-11 | The API runtime already reaches public internet hosts (Microsoft Graph, text-mining URL), so outbound HTTPS egress exists | `data-env` | `share-point.service.ts:26` reads `sp_microsoft_graph_api_url` and the ADE transfer uploads to it from the API. `bilateral-ai-text-mining.service.ts:42` posts to `BILATERAL_AI_TEXT_MINING_URL` | `174e21fa1` | An egress allowlist could still block arbitrary hosts. **High**: the feature cannot work | **PROD: VERIFIED 2026-12-10** (wikipedia, cgiar.org, reliefweb, fao.org readable from reporting.cgiar.org). **TEST: REFUTED** for most hosts (PRtest container egress; plain `wget` times out; fao.org works). TEST egress is an infra follow-up (Cristian Gamboa), not a release blocker |
| P-12 | The production Node version is not pinned in the repo: `serverless.yaml:13` says `nodejs14.x`, the Dockerfile and docs say Node 20 (`docs/infrastructure.md:20`, flagged as drift) | `data-env` | `grep -n runtime serverless.yaml` → `13: runtime: nodejs14.x`. `docs/infrastructure.md:20` | `174e21fa1` | A Node ≥ 15-only API (`net.BlockList`, global `AbortController`) would break on 14. Node 20's `lookup` array form (P-19) would break a single-pair-only callback. DD-2 targets both named runtimes explicitly; it is **not** claimed version-invariant. **Low** (the design is written to both) | **TEST: Node v22.23.4** in the PRtest container (Cristian Gamboa, 2026-12-10), not the Dockerfile pin. PROD runtime still `UNVERIFIED`, but the guarded agent works there (PROD egress check passed), so both `lookup` forms (AWL-T-2) are exercised in practice |
| P-13 | `ipaddr.js` is in `node_modules` only as a transitive dependency. No HTML-to-text library is installed | `existence` | `ls node_modules \| grep -E "^(cheerio\|html-to-text\|htmlparser2\|ipaddr.js\|undici\|node-html-parser)$"` → `ipaddr.js` only. `grep` of those names in `package.json` → none | `174e21fa1` | DD-2/DD-3 must add both as **direct** dependencies. Relying on a transitive one is not allowed | — |
| P-14 | The endpoint is `POST /api/bilateral/center/ai/jobs`. The controller is `@Controller('center/ai')`, mounted by `BilateralModule`. It is session-JWT gated: the JWT middleware excludes only `api/bilateral`, `create`, `list`, `results`, `:id`, and `center/*` is deliberately not public | `live-path` | `bilateral-ai.controller.ts:26`. `bilateral.module.ts:76` imports the controller. Client `bilateral-api.service.ts:275`. `app.module.ts:149-155` (exclusions). `jwt.middleware.ts:24-29` (comment: `center/*` "MUST go through normal JWT verification") | `174e21fa1` | The route would be public, or the bilateral ingestion contract would be in scope (AGENTS.md §6). **High** | — |
| P-15 | axios honors `HTTP_PROXY`/`HTTPS_PROXY`/`NO_PROXY` unless `config.proxy === false`, including on redirects | `data-env` | axios `1.10.0` (`node_modules/axios/package.json:3`). `lib/adapters/http.js:83-86` (`if (!proxy && proxy !== false)` → `proxyFromEnv.getProxyForUrl`), `:121-123` (re-applied on redirect), `:432` | `174e21fa1` | The SSRF guard checks the proxy, not the target. **High** → `proxy: false` in §5 | — |
| P-16 | Five response sites return the job entity, its relation or a draft evidence row unmapped: `getJob` spreads `...job` (`:312-316`). `listDrafts` loads `relations: { job: true }` (`:752`) and adds `job.user` (`:770-774`). The draft-by-id read loads the same relation (`:787`). `getDraft` returns `{ ...draft, evidence }` with the raw evidence rows (`:796-801`). `setFormalEvidence` returns the saved evidence row (`:824-825`, `return { response: saved, … }`) | `consumer` | `grep -n "relations\|\.\.\.job\|\.\.\.draft\|response: saved" bilateral-ai.service.ts` at the lines named. Missed by P-5's grep, which matched only `document_keys\|audio_keys` | `174e21fa1` | The snapshot key leaks to the client (DD-7 false). **High** → projection in DD-7 | — |
| P-17 | `setFormalEvidence` throws the same `400` for a formal non-`DOCUMENT` row. It is reached through `PATCH drafts/:draftId/evidence/:evidenceId` (controller `:121`) and the client method `PATCH_bilateralAiEvidence` (`bilateral-api.service.ts:326`), and is tested at `bilateral-ai.service.spec.ts:1536-1556` | `shared-state` | `bilateral-ai.service.ts:818-822` | `174e21fa1` | Re-marking a link fails. The DD-6 reversion challenge was incomplete. **High** | — |
| P-18 | axios `timeout` is not a wall clock over the body. follow-redirects clears its wall timer on `response`, and only the socket idle timeout remains, which a slow-drip body evades. `maxContentLength` is one number, and it is not checked at all in the `stream` branch | `data-env` | `node_modules/follow-redirects/index.js:228-239` (`clearTimeout`) and `:263-266` (clear registered on `response`). `node_modules/axios/lib/adapters/http.js:556-561` (buffered-branch check only) | `174e21fa1` | If axios bounded the body itself, the custom wall clock and byte counter in §5 Fetch would be redundant but harmless. **Low** for design correctness. The design does not rely on axios for `AWL-R-4` either way | — |
| P-19 | On Node 20, `net.connect` uses `autoSelectFamily` by default and calls a custom `lookup` with `{ all: true }`, expecting an array of `{address, family}` | `data-env` | Node.js `net` documentation (secondary source; Node source is not in the repo) | — | A single-pair callback fails on Node 20. **Low**: the design answers both forms, so it is safe either way | `UNVERIFIED — confirm at source before relying on it`. Settled by **AWL-T-2**: unit tests call the lookup with and without `all`, plus one real loopback-refusal integration test on the CI Node version. **Settled 2026-12-09** (AWL-T-2): both forms tested with a stub resolver, real http/https agents call the custom lookup (0 connects to a loopback server), see `execution.md` |

`consumer` rows P-5, P-6 and P-16 are copied into the `Consumers` fields of AWL-T-3, AWL-T-4, AWL-T-6 and AWL-T-7.

## 2. Architecture Overview

### 2.1 Where this lives

- **Server:** `api/bilateral-ai/` only: a new `services/bilateral-ai-web-link.service.ts`, changes to `bilateral-ai.service.ts`, `bilateral-ai-file-storage.service.ts`, `bilateral-ai-evidence-transfer.service.ts`, `bilateral-ai-notifications.service.ts`, entity, DTOs, constant, a migration.
- **Client:** `pages/bilateral/`: upload component, interfaces/model, job card, draft evidence list, i18n copy.
- **External:** S3 (existing bucket), arbitrary public web hosts (new outbound), text-mining service (unchanged).

### 2.2 Primary flow — create

```
Upload screen ── POST /api/bilateral/center/ai/jobs (multipart: files, text, web_links[])
  └─ BilateralAiService.createJob
       ├─ parse web_links (string | string[] → string[])
       ├─ storage.validateSources(docs, audio, text, links.length)    count ≤ 6
       ├─ webLinkService.validateAll(links)            → 400 invalid_address (no DNS)
       ├─ webLinkService.fetchAll(links)   (parallel, 20 s budget)
       │     per link: guarded agent → GET (10 s, 5 MB, ≤3 redirects, guard per hop)
       │               → content-type → html→text | text | pdf → length ≥ 200 chars
       │     any failure → 400 { code: 'WEB_LINKS_REFUSED', links: [{url, reason}] }
       ├─ storage.uploadFiles(jobId, files)         (unchanged)
       ├─ storage.uploadSnapshots(jobId, snapshots) → keys
       ├─ save job { …, web_links: [{url, key, kind}] }
       └─ queue.publish
```

Nothing touches S3 or the DB before every link is accepted (`AWL-R-6`).

### 2.3 Processing, drafts, promotion

```
processJob → textMining.extract({ keys: [...document_keys, ...web_links.map(k)] , … })
createDraftFromCandidate → +1 draft evidence WEB_LINK per link
                           { object_key: key, file_name: null, source_url: url }  (DD-5)
promoteDraft → guard allows WEB_LINK → status Editing → transferForDraft
               ├─ documents → SharePoint (ADE, unchanged)
               └─ WEB_LINK  → evidence { link: url, is_sharepoint: 0, type MAIN }  (DD-6)
retryJob → keyExists over document_keys + audio_keys + web_links.key  (no fetch)
```

## 3. Data Model Changes

### 3.1 Entities

| Entity | Change |
|---|---|
| `BilateralAiJob` (`bilateral_ai_jobs`) | `+ web_links json NULL`: array of `{ url: string; key: string; kind: 'text' \| 'pdf' }`. `NULL` for old jobs and for jobs without links |
| `DraftEvidence` (`bilateral_ai_draft_evidence`) | `DraftEvidenceSourceType` gains `WEB_LINK`. No column change (`varchar(20)`, P-7). For a `WEB_LINK` row: `object_key` = snapshot key, `file_name` = `NULL`, `mime_type` = `text/plain` or `application/pdf`, `source_url` = original address (new column, DD-5) |
| `DraftEvidence` | `+ source_url varchar(2048) NULL` |

### 3.2 Migration

One migration, `<ts>-AWL-BilateralAiWebLinks.ts`: `ADD COLUMN web_links JSON NULL` on `bilateral_ai_jobs`, `ADD COLUMN source_url VARCHAR(2048) NULL` on `bilateral_ai_draft_evidence`. `down` drops both. No backfill.

### 3.3 External data

None (no CLARISA).

## 4. API Surface

### 4.1 `POST /api/bilateral/center/ai/jobs` (changed, additive)

| Field | Value |
|---|---|
| Auth | JWT (unchanged, `AWL-R-13`) |
| Request | multipart adds `web_links`: repeated form field, 0..6 strings. Absent = today's behavior |
| Success | `202` unchanged shape |
| New error | `400` body `{ code: 'WEB_LINKS_REFUSED', message, links: [{ url, reason }] }`, `reason` ∈ `invalid_address`, `blocked_address`, `unreachable`, `too_large`, `unsupported_content`, `not_enough_text`. `message` carries the "save the page as PDF and upload it" guidance. `url` echoes what the user typed (their own input, not logged) |
| Count error | the existing `'A maximum of 6 sources is allowed.'` now counts links |

### 4.2 Job read responses (additive)

- `GET jobs/:jobId` and the job entity DTO add `web_links: [{ url, kind }] | null`. The snapshot `key` is **not** returned (DD-7). Today `getJob` spreads the entity (`...job`, `bilateral-ai.service.ts:312-316`), so the change adds an explicit projection there instead of relying on the spread.
- `GET drafts` and `GET drafts/:id` return the `job` relation (`:752`, `:787`) and, for `getDraft`, the draft evidence rows (`:796-801`). Both pass the job through the same projection, and `WEB_LINK` evidence rows are returned with `object_key: null` and their `source_url`.
- `PATCH drafts/:draftId/evidence/:evidenceId` returns the saved row (`:824-825`). It goes through the same evidence projection, because after the C-2 change it can return a `WEB_LINK` row.
- `GET jobs` list item adds `web_link_count` (that path already maps fields explicitly, `:425-440`).

### 4.3 Bilateral payload impact

The changed routes (`POST center/ai/jobs`, `GET center/ai/jobs[/:id]`, `GET center/ai/drafts[/:id]`) sit under `/api/bilateral/`, but on the session-authenticated `center/*` surface (P-14). The **ingestion contract** (`api/bilateral`, `create`, `list`, `results`, `:id`, JWT-excluded at `app.module.ts:149-155`, documented in `bilateral-result-summaries.en.md`, consumed by the Fetcher) is untouched, so the Fetcher exemption holds. The `bilateral-result-summaries.en.md` change log still gained one additive `center/ai` row (2026-12-10), as root `CLAUDE.md` requires for any bilateral payload change. The PR description states exactly this distinction (root `AGENTS.md` §6).

## 5. Server Workflow / Business Rules

- **Parsing.** `web_links` arrives as `string`, `string[]` or absent (multer text fields). It is normalized to a trimmed, non-empty array in the service (P-2: no pipe).
- **Validation (no I/O).** WHATWG `URL` parse. Protocol `http:`/`https:`. No `username`/`password`. Port `''`, `80` or `443`. `href.length ≤ 2048`. Duplicates compared on normalized `href`. The parser normalizes `http://2130706433/` to host `127.0.0.1`, so the IP-literal check in the guard sees the canonical form.
- **Guard (`AWL-R-3`).** Both `http.Agent` and `https.Agent` are built with a custom `lookup(hostname, options, callback)` that calls `dns.lookup(hostname, { all: true })` and fails with `blocked_address` if **any** answer is non-public. It answers in the shape the caller asked for (P-19): when `options.all` is true (Node 20's `autoSelectFamily` path), it returns the full array of **checked** `{address, family}` entries; otherwise it returns the first checked `(address, family)` pair. Either way the socket can only connect to an address that passed the check, so there is no rebinding window. Host literals skip `lookup` in Node, so a literal IP is checked explicitly before the request and in axios `beforeRedirect` for each hop. "Public" = `ipaddr.js` `range()` is `unicast` after unwrapping IPv4-mapped IPv6. Everything else (`loopback`, `private`, `linkLocal`, `carrierGradeNat`, `uniqueLocal`, `unspecified`, `multicast`, `reserved`, `broadcast`, …) is blocked. Allowlist logic, not denylist.
- **No proxy (P-15).** The axios call sets `proxy: false` explicitly. Otherwise axios reads `HTTP_PROXY`/`HTTPS_PROXY`/`NO_PROXY` from the environment, the agent's `lookup` would check the proxy's address instead of the target's, and the guard would be bypassed. A test sets those environment variables and asserts the request still goes through the guarded agent to the target.
- **Fetch (`AWL-R-4`, P-18).** axios with those agents, `proxy: false`, `maxRedirects: 3`, `responseType: 'stream'`, `validateStatus` 2xx, no cookies, `User-Agent: PRMS-AI-Screening/1.0`, `Accept: text/html, text/plain, application/pdf`. axios's own `timeout` and `maxContentLength` are **not** relied on: `timeout` stops covering the body once the response starts, and `maxContentLength` is one number fixed before the content type is known. Instead the fetcher enforces the limits itself:
  - **Per-link wall clock of 10 s**, from request start to the end of the body. It is armed with a timer that cancels the request through an axios `CancelToken` source and destroys the response stream. `CancelToken` works on Node 14 and 20. The design does not rely on a global `AbortController`, which Node 14 lacks (P-12).
  - **Size cap chosen from the response headers.** It is 25 MB when `Content-Type` is `application/pdf` (DD-8) and 5 MB otherwise. A `Content-Length` above the cap is refused before reading. While reading, bytes are counted and the stream is destroyed the moment the count passes the cap (`too_large`). Only bytes under the cap are ever buffered.
  - **Batch wall clock of 20 s** for all links of the job, using the same timer-and-cancel mechanism. When it fires, every link still running is refused as `unreachable`.
- **Extraction (`AWL-R-5`).** `text/html` or `application/xhtml+xml`: `html-to-text` with scripts, styles, nav, header, footer, images and link hrefs dropped. `text/plain`: decode as-is. `application/pdf`: kept as bytes (DD-8). Anything else: `unsupported_content`. Text shorter than 200 characters after trimming: `not_enough_text`.
- **Storage.** New `uploadSnapshots(jobId, snapshots)` on the storage service, using the same `{prefix}/{jobId}/{uuid}-{safeName}` pattern. `safeName` = `weblink-{n}.txt` or `.pdf`. The host is not put in the key.
- **Source count.** `validateSources` gains a `linkCount` argument. It counts toward 6. A links-only job is valid, like a text-only job today.
- **Mining.** `keys: [...document_keys, ...(web_links ?? []).map(l => l.key)]`. `intermediateStage` treats links as documents (`READING`).
- **Drafts.** `createDraftFromCandidate` writes one `WEB_LINK` row per link, `is_formal_evidence: true`, `source_url` = url. The snapshot is never written as `DOCUMENT` (`AWL-R-9`).
- **Formal-evidence guards.** Two guards refuse formal non-`DOCUMENT` rows today (P-8): `setFormalEvidence` (`:818-822`, behind `PATCH drafts/:draftId/evidence/:evidenceId`) and `promoteDraft` (`:834-843`). Both are widened to the same set, `DOCUMENT` **or** `WEB_LINK`, through one shared predicate so they cannot drift apart. `VOICE_NOTE` and `TEXT_CONTEXT` stay refused in both.
- **Promotion.** `transferForDraft` gains a second pass over active formal `WEB_LINK` rows with no `file_management_reference`. For each: insert an `evidence` (`result_id`, `link` = `source_url`, `is_sharepoint` 0, `evidence_type_id` MAIN, `is_active` 1, `is_supplementary` false, audit users), then stamp `file_management_reference = 'evidence:{id}'` on the draft row. Idempotency mirrors ADE's checkpoint. Per-row failure is logged (host only) and skipped. The pass never throws (P-9 fail-soft).
- **Retry (`AWL-R-11`).** The stored-keys list adds `web_links` keys. A missing snapshot gives the existing `410 SOURCES_GONE`. No fetch.
- **Notifications.** `describeSourceMix` adds `N web link(s)`. The email source count adds links.
- **Logging (`AWL-R-12`).** One line per link: `web link {n}/{total} host={hostname} outcome={reason|ok} status={code|-} bytes={n}`. Never `href`, path, query, or body.

## 6. Frontend Plan

### 6.1 Routes

None changed.

### 6.2 Components & services

- **`bilateral-ai-upload`**: a "Web links" block under the file drop zone: a URL input plus an Add button (Enter adds), and a list of added links with remove buttons. Each link joins `sourceCount`. Client checks (`AWL-R-15`): `URL` parse, http/https, ≤ 2048, no duplicates, cap. `FormData.append('web_links', url)` per link. A `400 WEB_LINKS_REFUSED` renders a per-link error under each failing link (the reason is mapped to copy), and nothing is cleared.
- **`draft-evidence-list`**: a "Web links" group from `job.web_links`, rendered as an external `<a target="_blank" rel="noopener noreferrer">` showing the URL. No signed-URL call for links (DD-7).
- **`ai-job-card` / model**: the mix label counts `web_link_count` with documents. The model normalizes `web_links`/`web_link_count`, defaulting to empty/0.
- **Interfaces**: `BilateralAiJob.web_links?: { url: string; kind: 'text' | 'pdf' }[] | null`.

### 6.3 Design system

- **Screen:** AI upload panel. **Page mode:** form (existing). **Environment class:** `ENV-1`, existing in-app brand-line screen, Tailwind-first (DD-12). **Direction:** extend the existing upload block's visual language. No new world.
- Tailwind utilities, `material-icons-round` (`link`, `close`), brand tokens. Errors use the red token and `aria-describedby`. The list announces add/remove through the existing live region.
- i18n: new keys in `internationalization/bilateral-ai-processes.copy.ts` (or the upload's copy file), reason → message map.

### 6.4 Real-time

None.

## 7. Security & Authorization

- JWT and the existing user checks are unchanged (`AWL-R-13`).
- SSRF: §5 guard. Allowlist of the `unicast` range only, checked at connect time and per redirect, literal IPs checked explicitly, user-info and non-standard ports rejected, no cookies, no auth headers forwarded (axios does not forward custom headers we don't set, and we set none).
- Resource abuse: ≤ 6 links, 10 s / 5 MB each (PDF 25 MB), 20 s total. Users are authenticated, and the existing per-user queue caps still apply after creation.
- Stored content: snapshot text in the existing private AI bucket. The URL is in the job and draft rows. No secrets.
- Logs: §5 rule. Query strings never logged (`AWL-AC-10`).

## 8. Performance & Capacity

- Added latency on create = the slowest link, capped at 20 s, under Lambda `timeout: 30` (`serverless.yaml:36`) and API Gateway's 29 s.
- Memory: the fetcher buffers at most the size cap per link: 5 MB for HTML or text, 25 MB for a PDF. The streaming counter destroys the stream past the cap, so bigger bodies are never held. Worst case is 6 × 25 MB = 150 MB when all six links are PDFs. That equals today's worst case for six uploaded 25 MB files, which multer already holds in memory (`bilateral-ai-file-storage.service.ts:28-29`). The two cannot stack, because links and files share the cap of 6 sources.
- Bundle: `html-to-text` ^9.0.5 (+ 12 pure-JS deps: `htmlparser2` 8, `entities`, `deepmerge` 4, `selderee`, `domutils`, `leac`, `parseley`, `peberminta`, …) and `ipaddr.js` (no deps). **Engines floor:** `html-to-text` 9.0.5 declares `node >=14`. No other package in the tree declares a higher floor, and the runtime CJS files use no API newer than Node 12, so P-12 holds on `nodejs14.x`. **Corrected 2026-12-09 (AWL-T-3, re-measured after the v9 pin):** the tree is 13 packages, 1.38 MB unpacked, over the ~1 MB the task assumed. Most of it is dual ESM/CJS builds, `.d.ts` and maps. The CJS runtime code Node loads is ~0.37 MB. `serverless.yaml` has no bundler, so `node_modules` ships as-is. The user approved the size on 2026-12-09. The version was pinned to v9 for Node 14 (P-12) after the AWL-T-3 review: `html-to-text` 10.x requires Node >=20.19 and its `deepmerge-ts` 8 uses `Object.hasOwn` and `Array.prototype.at`. Cold-start impact is noted, not measured.

## 9. Observability

Per-link outcome lines (§5). Refusals are `warn`, success is `log`. No new metric store. The job's existing stage/error fields are unchanged.

## 10. Testing Plan

- **Server unit (Jest):** URL validation table (`AWL-AC-4`), guard table with stubbed `dns.lookup` and a connect spy (`AWL-AC-3`, including the mixed answer, rebinding and redirect hop), the `lookup` callback in both forms (`all: true` array and single pair), proxy environment variables ignored (`proxy: false`), a slow-drip body cut at 10 s and an oversize streamed body cut at its cap without a `Content-Length` header, both guards widened (`setFormalEvidence` and `promoteDraft`) with `VOICE_NOTE`/`TEXT_CONTEXT` still refused, a snapshot-key leak test over `getJob`/`listDrafts`/`getDraft`/the evidence PATCH, extraction/limits table with a mocked axios adapter (`AWL-AC-5`), `createJob` "nothing stored on refusal", mining keys, retry keys, draft `WEB_LINK` rows, guard change, link-evidence pass idempotency and fail-soft, log capture (`AWL-AC-10`), old-job readers (`AWL-AC-9`).
- **Client (Jest):** upload component (add/remove/cap/duplicate/invalid, `FormData`, per-link 400 rendering). Draft evidence list renders links without signed-URL calls. Model normalization.
- **Type gate:** `npx tsc --noEmit -p tsconfig.json` (server), `npx ng build` (client).
- **HITL:** AWL-T-9 on dev/test.

## 11. Backwards Compatibility & Migration Plan

- Migration additive, reversible. Jenkins applies it on deploy (server `CLAUDE.md` §5): no defensive code for "column missing".
- `web_links` `NULL` = no links. Every reader defaults to `[]`.
- API: additive request field and response fields. No `v2`.
- Rollback: revert PR + `migration:revert`. Old jobs are unaffected either way.

## 12. Design Decisions

### `AWL-DD-1`: Fetch at job creation, synchronously

- **Context:** a link may be unreadable, and the user should learn it while they are still on the screen.
- **Decision:** fetch inside `createJob`, before any upload. Refuse the whole request on any failure.
- **Alternatives:** (a) fetch in `processJob` (consumer): async, but a bad link surfaces minutes later as a failed job, and retry would re-fetch. (b) Let the text-mining service fetch: rejected by the user (no change to that service).
- **Consequences:** create latency +≤ 20 s with links. Retry and reprocessing never touch the network.

### `AWL-DD-2`: Connect-time IP guard via agent `lookup`, plus explicit literal checks

- **Context:** pre-resolving and then fetching leaves a DNS-rebinding window. Redirects can point inward. Node skips `lookup` for literal IPs.
- **Decision:** a custom `lookup` on the HTTP(S) agents, so the checked address is the connected one. It honors both callback forms (`options.all` array and single pair, P-19). Explicit literal-IP checks run before the request and in `beforeRedirect`. axios runs with `proxy: false` (P-15). Public = `ipaddr.js` `unicast` only.
- **Runtime stance (corrected).** The design is **not** claimed to be version-invariant. It is written to two named runtimes, Node 14 (`serverless.yaml:13`) and Node 20 (`Dockerfile`), because which one serves PROD is unverified (P-12). It avoids APIs missing on 14 (`net.BlockList`, global `AbortController`) and handles the Node 20 `lookup` array form. The lookup unit tests exercise both callback forms explicitly, so they do not depend on the CI Node version.
- **Alternatives:** `net.BlockList` (Node ≥ 15, may not exist in PROD, P-12). A hand-written CIDR list (error-prone with IPv6-mapped forms). An egress proxy (infra work, out of LITE scope).
- **Consequences:** a direct dependency on `ipaddr.js`. The guard is one module with a dedicated test table, including the two `lookup` forms and the proxy-env case.

### `AWL-DD-3`: `html-to-text` for extraction

- **Context:** regex stripping misses entities, scripts and layout. No parser is installed (P-13).
- **Decision:** add `html-to-text` as a direct dependency.
- **Alternatives:** `cheerio` (heavier, DOM API not needed), `node-html-parser` (needs our own block/whitespace logic), regex (rejected).
- **Consequences:** one pure-JS dependency tree: 13 packages, 1.38 MB unpacked, ~0.37 MB of runtime JS (measured in AWL-T-3, 2026-12-09; size approved by the user, see §8). Pinned to `^9.0.5` (engines `node >=14`, `deepmerge` 4, `htmlparser2` 8) so it runs on the Node 14 runtime (P-12); v10 needs Node >=20.19 and was rejected after the AWL-T-3 review. Output is plain text with paragraph breaks.

### `AWL-DD-4`: Snapshots go to the AI as ordinary `keys`

- **Context:** the user ruled out changing the text-mining service (P-3).
- **Decision:** append snapshot keys to `keys`, and keep them out of `document_keys` so files stay files.
- **Consequences:** the model sees the snapshot as a document named `weblink-n.txt`. It does not know the URL. Acceptable for v1.

### `AWL-DD-5`: Store the address on the draft evidence (`source_url`)

- **Context:** promotion needs the original URL per draft row. `file_management_reference` is ADE's idempotency checkpoint and must not be overloaded with input data.
- **Decision:** a new nullable `source_url` column. `object_key` keeps the snapshot key.
- **Alternatives:** look the URL up from `job.web_links` by key at promotion (works, but couples promotion to the job shape and breaks if keys diverge). Put it in `file_name` (`varchar(255)` is too short for 2,048).
- **Consequences:** one more column in the same migration.

### `AWL-DD-6`: Link evidence written by the existing transfer step; guard widened

- **Context:** two guards reject non-`DOCUMENT` formal rows: `setFormalEvidence` (`:818-822`) and `promoteDraft` (`:834-843`) (P-8). P-9 already gives a fail-soft post-Editing hook.
- **Decision:** widen **both** guards to `DOCUMENT | WEB_LINK` through one shared predicate. Add a link pass to `transferForDraft`, with the checkpoint `file_management_reference = 'evidence:{id}'`. Do not run `getHandleFromRegularLink`: these are general web pages, not CGSpace items, and the manual path's KP enrichment is not needed (deliberate non-parity, P-10).
- **Reversion challenge (Step 2.3), re-run after judgment C-2.** *"What does widening the guards break?"* The first pass looked only at `promoteDraft` and missed `setFormalEvidence`. Re-run over both:
  - The guards exist so that `VOICE_NOTE`/`TEXT_CONTEXT` never become evidence. Both stay refused in both guards.
  - Existing tests pin the refusal: `bilateral-ai.service.spec.ts:1536-1556` for `setFormalEvidence`, plus the `promoteDraft` case. They must stay green.
  - The `400` message in both guards changes to "Only document or web link sources can become formal evidence." Any test asserting the old text is updated in AWL-T-5.
  - If only `promoteDraft` were widened, un-marking and re-marking a `WEB_LINK` through the PATCH endpoint would return `400`. That is the breakage that widening both guards avoids.

  Outcome: **two guards widened, no remaining breakage.**

### `AWL-DD-7`: Snapshot keys are not exposed to the client

- **Decision:** two private projections cover every response site in P-16.
  - **`toClientJob(job)`** replaces `web_links` with `[{url, kind}]` and keeps every other field, including the `job.user` that `listDrafts` attaches (`:770-774`). Used by `getJob` (today `...job`, `:312-316`), `listDrafts` (`job` relation, `:752`) and `getDraft` (`job` relation, `:787`).
  - **`toClientEvidence(row)`** returns a `WEB_LINK` row with `object_key: null` and leaves other source types unchanged. Used by `getDraft`'s evidence list (`:796-801`) and by `setFormalEvidence`'s response (`:824-825`). Since the C-2 change, the PATCH can return a `WEB_LINK` row. `listJobs` already maps explicitly (`:425-440`) and only gains `web_link_count`. The signed-url allowlist (`bilateral-ai.service.ts:693`) stays files + audio.
- **Consequences:** the user never sees the extracted text or its storage key. They see the URL, which is what they gave. A leak test asserts that no snapshot key appears in any of the four responses (`getJob`, `listDrafts`, `getDraft`, `PATCH …/evidence/:evidenceId`).

### `AWL-DD-8`: PDF behind a link is kept as PDF (`AWL-OQ-1` default)

- **Decision:** `application/pdf` ≤ 25 MB is stored as `weblink-n.pdf`, `kind: 'pdf'`. Evidence is still the link, not a SharePoint copy.
- **Consequences:** the size cap depends on content type. It is chosen from the response headers before any body is read, and enforced by the streaming byte counter (§5 Fetch), never by axios's `maxContentLength`.

## 13. Open Gaps & Follow-ups

- P-4 / P-11 `UNVERIFIED` until AWL-T-9.
- `AWL-OQ-2` (cap 6) kept as default.
- Sites that block non-browser user agents will read as `unreachable` / `unsupported_content`. The guidance (save as PDF) covers them.
- `serverless.yaml` Node 14 drift is pre-existing and out of scope (P-12).

## 14. Budget (tripwire for `/akili-execute`)

| Measure | Estimate |
|---|---|
| Tasks | 9 (8 + the HITL task AWL-T-9 split out at Phase 3, plus judgment items I-1..I-5 and S-1 folded into T-2..T-5) |
| LOC (prod) | ~720 (server ~500 after judgment round 1: streaming limits, response projection, second guard; client ~220) |
| LOC (tests) | ~900 |
| Review rounds | ~11 (1 per task + 1 extra for the guard task AWL-T-2 and for the create integration AWL-T-4, + 1 margin) |
| **Rebaseline (2026-12-09, user-approved after the tripwire at the AWL-T-3 gate)** | LOC (prod) **~1,300** (measured 773 after T-1/T-2/T-3/T-5; the original ~720 under-sized T-2 at 182 and T-3 at 372 lines) · review rounds **~15** (8 used, including one T-3 rework). Tasks unchanged (9). No scope added |

## Required cross-references

`requirements.md` (same folder) · `docs/prd.md` (US-S1, G2, AC-3, AC-6, AC-9) · `docs/ux-ui/design.md` (§3 F1, §8, §10, DD-9, DD-12) · `docs/trd/trd.md` (§3, §7, §8, §9, W8, QAS-1/3/4/10/12, ADR-001) · `docs/specs/bilateral/ai-draft-evidence-promotion/` (transfer service, fail-soft).
