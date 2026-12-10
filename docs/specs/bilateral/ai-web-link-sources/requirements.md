# Requirements — Web links as AI screening sources

## Document Control

| Field | Value |
|---|---|
| Module | `bilateral` (server: `api/bilateral-ai`; client: `pages/bilateral`) |
| Sub-feature | `ai-web-link-sources` |
| Requirement prefix | `AWL` (`ADE`, `APF`, `AIQ`, `BADR`, `BIL` already used by sibling bilateral specs) |
| Owner | Santiago Sanchez Correa |
| Status | **approved** (2026-12-09) |
| Depth | **Full**: outbound HTTP from the API to a user-supplied URL (SSRF surface), a migration, a new source kind that existing readers of the job and the draft evidence must handle, and a new kind of evidence written on promotion |
| Type | Change |
| AI Agent | no. The spec adds an input kind to an existing pipeline. The model runs in the external text-mining service and this spec does not change what it decides or how |
| Approval Mode | **gated**. No `proposal.md`: the user approved the approach in chat on 2026-12-09 (web link source, server fetches and stores the text, no change to the text-mining service, promoted link becomes a link evidence) |
| Date | 2026-12-09 |
| Ticket(s) | ITSM-1831 (Nicoleta Trifa, raised for Pascale). The ticket is **not** answered as part of this spec, per the user |
| Model | T1 Architect (`opus`) |

## 1. Executive Summary

A bilateral user **SHALL** be able to give the AI screening one or more web page addresses (for example an IFPRI blog post) next to documents, audio and free text. PRMS fetches each page when the job is created, keeps its readable text as a stored source, and the AI reads it like any uploaded document. A page PRMS cannot read is refused with a clear message at creation time, never accepted silently and lost.

When a draft from that job is promoted, each web link **SHALL** appear in the result's Evidence section as a link evidence pointing at the original address, with no user action.

PRMS **MUST NOT** become a tool for reaching internal addresses: only public web addresses are fetched.

## 2. Glossary

| Term | Meaning here |
|---|---|
| **AI job** | One screening batch (`bilateral_ai_jobs`). Today: up to 6 sources, documents + audio + free text (`bilateral-ai-file-storage.service.ts:29`, `:37`) |
| **Source** | One input the AI reads. Each file, each web link and the free text count as one source each toward the cap of 6 |
| **Web link source** | A user-supplied `http`/`https` address that PRMS fetches once, at job creation |
| **Snapshot** | The readable text PRMS extracts from the fetched page, stored next to the job's other sources. The AI reads the snapshot, never the live page |
| **Draft evidence** | A row in `bilateral_ai_draft_evidence`, one per source per draft. Today typed `DOCUMENT`, `VOICE_NOTE`, `TEXT_CONTEXT` (`draft-evidence.entity.ts:12-16`) |
| **Link evidence** | A PRMS `evidence` row whose `link` is an external address and is not stored in SharePoint |
| **Public address** | A host that resolves only to publicly routable IP addresses (not loopback, private, link-local, cloud metadata, or other reserved ranges) |

## 3. Context

**Gap.** ITSM-1831: Pascale wanted the AI to suggest results from a blog post. The screen accepts only files and free text (`bilateral-ai.controller.ts:34-39`, `create-bilateral-ai-job.dto.ts`). A URL pasted into the free text reaches the text-mining service only as a string (`bilateral-ai.service.ts:1171-1174`). Nothing in PRMS fetches it. Whether the external text-mining service fetches URLs found in the text is `UNVERIFIED — confirm at source before relying on it`. The user report says it does not.

Today's workaround: print the page to PDF and upload it, or paste the article's text.

**Flows touched.** `docs/ux-ui/design.md` §3 F1 (evidence step), DD-6 (bilateral first-party UI), §8 rule 1 (shared Evidence section: the promoted link renders through the existing component).

**Entities / surfaces touched.** `docs/trd/trd.md` §3 (`evidence`, `bilateral_ai_jobs`, `bilateral_ai_draft_evidence`), §7 (S3), §8 (security), §9 (observability), **W8** (AI helpers: auth-gated, audit-logged, secrets/PII stripped), QAS-1, QAS-3, QAS-4, QAS-10, QAS-12.

**PRD linkage.** `docs/prd.md` **US-S1** (attach evidence), **G2 / M2.2** (results carrying a valid evidence link), **AC-3** (JWT-gated), **AC-6** (evidence at submit), **AC-9** (no secrets in logs), **OQ-5** (left open).

**Not the bilateral ingestion payload.** The AI screening endpoint is `POST /api/bilateral/center/ai/jobs` (`bilateral-ai.controller.ts:26` `@Controller('center/ai')`, mounted by `BilateralModule`; client `bilateral-api.service.ts:275`). It lives under the `/api/bilateral/` prefix, but on the **session-authenticated `center/*` surface**, not on the external ingestion contract. The ingestion routes `api/bilateral`, `create`, `list`, `results` and `:id` are the ones excluded from the JWT middleware (`app.module.ts:149-155`) and the ones `onecgiar-pr-server/docs/bilateral-result-summaries.en.md` and the Fetcher depend on. That contract does not change, so the W3/Bilateral form ↔ API ↔ Fetcher rule (root `AGENTS.md` §6) does not apply. The PR description must say so in these terms.

## 4. In Scope / Out of Scope

### In scope

- Entering 0..N web links on the AI upload screen, counted inside the cap of 6 sources.
- Server-side validation, fetch, readable-text extraction and storage of each link at job creation, behind SSRF guards.
- Feeding the snapshot to the text-mining service as an ordinary stored document (no change to that service's contract).
- A `WEB_LINK` draft evidence per link per draft, visible in the draft detail's sources list.
- Promotion: each `WEB_LINK` becomes a link evidence on the result.
- Retry of a failed job reuses the stored snapshot and does not fetch again.

### Out of scope

- Any change to the external text-mining service or its request contract.
- Crawling: following links inside the page, or fetching more than the one address given.
- Pages that need a login, a paywall pass, cookies, or JavaScript to show their text. They are refused with the "save as PDF" guidance (`AWL-R-6`).
- Video and audio pages (YouTube, podcasts): only the page's text is read.
- Backfill of past jobs, and any change to ITSM-1831 (no ticket reply).
- The bilateral ingestion contract (`api/bilateral`, `create`, `list`, `results`, `:id`, documented in `bilateral-result-summaries.en.md`) and the Fetcher. (The `center/ai` change is still logged as one additive row in that document's change log.)

## 5. Personas Affected

| Persona | What changes for them |
|---|---|
| Result submitter (bilateral / center staff) | Can screen a blog post, news item or web report without printing it to PDF. The link shows up as evidence on the promoted result |
| QA reviewer | Sees the source web address on AI-created results as a normal evidence link |
| Platform admin / operator | New outbound traffic from the API. Fetch outcomes are logged without page bodies or secrets |
| Bilateral consumer (downstream) | No change |

## 6. User Stories

- **`AWL-US-1`**: As a bilateral submitter, I want to paste a web page address as an AI source, so that the AI can suggest results from an online article without me converting it to PDF. *Refines US-S1.*
- **`AWL-US-2`**: As a bilateral submitter, I want the web address to become evidence on the result I promote, so that I don't have to add it again. *Refines US-S1, M2.2.*
- **`AWL-US-3`**: As a platform operator, I want PRMS to fetch only public pages, so that the AI screen cannot be used to reach internal systems. *Refines AC-9, QAS-1.*

## 7. Functional Requirements

### Required (MUST)

- **`AWL-R-1` Web link input.** The upload screen MUST let the user add, list and remove web links. Each link counts as one source. Files + links + (free text ? 1 : 0) MUST NOT exceed 6, on the client and again on the server.
- **`AWL-R-2` Address validation.** The server MUST accept a link only when it is an absolute `http` or `https` URL, at most 2,048 characters, with no user-info part (`user:pass@`), on port 80, 443 or none, and not a duplicate of another link in the same job. Anything else MUST be rejected with `400` naming the offending link, before any fetch.
- **`AWL-R-3` Public addresses only (SSRF).** The server MUST resolve the host and refuse to connect when **any** resolved address is not public (loopback, private, link-local including `169.254.169.254`, carrier-grade NAT, multicast, unspecified, IPv4-mapped IPv6 forms of these, IPv6 unique-local and link-local). The check MUST apply to the address actually connected to (no time-of-check / time-of-use gap through DNS rebinding) and again to **every redirect hop**. At most 3 redirects are followed.
- **`AWL-R-4` Bounded fetch.** Each fetch MUST stop at 10 seconds and 5 MB of response body, whichever comes first. All links of one job together MUST finish within 20 seconds. A limit hit is a fetch failure (`AWL-R-6`), never a partial snapshot accepted as complete.
- **`AWL-R-5` Snapshot.** For an HTML or plain-text response, the server MUST extract the page's readable text (no markup, scripts or styles), store it in the job's storage as a text source, and record the original address with it. The original address, not the final redirect target, is what the user sees and what becomes evidence.
- **`AWL-R-6` Refuse what cannot be read.** When a link fails validation, the SSRF guard, the HTTP status (non-2xx after redirects), the content type, the limits, or yields fewer than 200 characters of readable text, the job MUST NOT be created. The response MUST be `400` naming each failed link and a reason category (`invalid_address`, `blocked_address`, `unreachable`, `too_large`, `unsupported_content`, `not_enough_text`). The message MUST suggest saving the page as PDF and uploading it. Nothing is written to storage or the database for a refused job.
- **`AWL-R-7` AI input.** The text-mining request MUST carry each snapshot as an ordinary stored document key. Its contract (`bucketName`, `keys`, `audio_keys`, `text`, …) MUST NOT change.
- **`AWL-R-8` Job record.** The job MUST persist, per link, the original address and its snapshot's storage key, so later reads, retry and promotion find them without fetching again.
- **`AWL-R-9` Draft evidence.** Each draft of the job MUST get one `WEB_LINK` draft evidence per link, carrying the original address. It is marked formal evidence by default. The snapshot MUST NOT also appear as a separate `DOCUMENT` draft evidence.
- **`AWL-R-10` Promotion.** Promoting a draft MUST create one active link evidence per `WEB_LINK` draft evidence on the draft's result, with `link` = the original address, not stored in SharePoint. Re-promotion or redelivery MUST NOT duplicate it. A failure to write it MUST NOT fail the promotion (same posture as `ADE-R-5`).
- **`AWL-R-11` Retry.** Retrying a failed job MUST reuse the stored snapshots and MUST NOT fetch the links again. A missing snapshot is reported through the existing "sources gone" path, like a missing file.
- **`AWL-R-12` No secrets, no bodies in logs.** Logs MUST record per link only the host, the outcome category, the HTTP status and the byte count. They MUST NOT record page bodies, query strings (which can carry tokens), or the full URL. (`AC-9`, QAS-10, `.cursorrules`.)
- **`AWL-R-13` Auth.** The feature MUST stay behind the existing session-JWT-gated `POST /api/bilateral/center/ai/jobs` (the `center/*` surface, not excluded in `app.module.ts:149-155`) and its existing user checks. No new public route.

### Should (SHOULD)

- **`AWL-R-14` Draft sources list.** The draft detail's sources list SHOULD show a `WEB_LINK` as the original address, opening in a new tab, not as a file name.
- **`AWL-R-15` Inline validation on the client.** The client SHOULD reject a malformed address or a duplicate before sending, with the same wording rules as `AWL-R-2`.

### Could (MAY)

- **`AWL-R-20` PDF behind a link.** When a link returns `application/pdf` within the limits, the server MAY store it as a `.pdf` source instead of a text snapshot. Resolved by `AWL-OQ-1`.

## 8. Non-Functional Requirements

| Dimension | Target |
|---|---|
| **Security** | `AWL-R-3` holds for every resolved address and redirect hop. 0 connections to non-public addresses in the test matrix (`AWL-AC-3`). JWT-gated (`AC-3`). |
| **Performance** | Job creation with 0 links: no change. With links: bounded by `AWL-R-4` (≤ 20 s added worst case). This sits under the API Gateway 29 s integration limit. The p95 target is not QAS-3's 2 s: creation is a 202 upload call that already carries up to 6×25 MB. The real latency is measured once on a dev/test environment and recorded |
| **Capacity / cost** | No new always-on compute, queue or service (ADR-001, QAS-12). No new heavy dependency without a cold-start note (QAS-4) |
| **Backwards compatibility** | Jobs and drafts created before the change keep working. Every reader of the job's sources and of the draft evidence source type handles a job with no links |
| **Privacy** | Only the original address and the extracted text are stored, in the existing AI bucket. No cookies or credentials are sent. The request carries a generic user agent with no personal data |
| **Accessibility** | The link input and its list meet `docs/ux-ui/design.md` §10: label, `aria-describedby` errors, keyboard add/remove, live-region announcements |
| **i18n** | New strings go through `src/app/internationalization/` (DD-9) |
| **Observability** | Per-link outcome logged per `AWL-R-12`. The job's error path is unchanged |

## 9. Acceptance Criteria

### `AWL-AC-1`: A public article becomes an AI source

- GIVEN a submitter on the AI upload screen with 1 PDF and no text
- WHEN they add `https://www.ifpri.org/blog/…` and submit
- THEN the job is created (`202`), its stored sources include a text snapshot of the article, and the text-mining request lists that snapshot's key in `keys`
- AND the job records the original address
- BUT it must NOT send the address only as free text
- AND IT MUST count 2 sources toward the cap

### `AWL-AC-2`: The cap counts links

- GIVEN 4 files and free text (5 sources)
- WHEN the user adds 2 links
- THEN the client blocks the 7th source, and a forged request with the same content gets `400` from the server
- BUT it must NOT create a job or store anything

### `AWL-AC-3`: Internal addresses are refused

- GIVEN a link whose host is or resolves to `127.0.0.1`, `10.0.0.5`, `172.16.0.1`, `192.168.1.1`, `169.254.169.254`, `100.64.0.1`, `0.0.0.0`, `[::1]`, `[fd00::1]`, `[fe80::1]`, `[::ffff:127.0.0.1]`, or a decimal/hex IPv4 spelling such as `2130706433`
- WHEN the job is submitted
- THEN the response is `400` with reason `blocked_address` for that link
- BUT it must NOT open a TCP connection to that address
- AND IT MUST refuse a public host that **redirects** to any of these, and a host whose DNS answer contains any of these among public addresses

### `AWL-AC-4`: Malformed and unsupported addresses are refused before fetching

- GIVEN `ftp://…`, `file:///etc/passwd`, `javascript:…`, `https://user:pw@host/`, `https://host:8080/`, a 2,049-character URL, or the same URL twice
- WHEN submitted
- THEN `400` with reason `invalid_address`
- AND IT MUST make no DNS lookup and no fetch

### `AWL-AC-5`: Unreadable pages are refused with guidance

- GIVEN a link that times out, returns 404/500, exceeds 5 MB, returns `image/png`, or yields 150 characters of text (a JavaScript-only page)
- WHEN submitted
- THEN `400` naming the link with `unreachable` / `too_large` / `unsupported_content` / `not_enough_text`, and a message suggesting saving as PDF
- BUT it must NOT create the job, nor leave objects in storage

### `AWL-AC-6`: Promotion attaches the link

- GIVEN a completed job with 1 PDF and 1 web link, and one of its drafts
- WHEN the draft is promoted
- THEN the result has a SharePoint evidence for the PDF (`ADE`) and one link evidence whose `link` is the original address
- AND a second promotion call or redelivery adds no second link evidence
- BUT it must NOT attach the text snapshot as a file evidence

### `AWL-AC-7`: Promotion survives a link-evidence failure

- GIVEN writing the link evidence throws
- WHEN the draft is promoted
- THEN the result is in Editing, the promotion returns success, and the failure is logged with host only

### `AWL-AC-8`: Retry does not fetch again

- GIVEN a failed job that had a web link
- WHEN it is retried
- THEN the stored snapshot key is reused and no HTTP request leaves PRMS
- AND IT MUST report "sources gone" when the snapshot object no longer exists

### `AWL-AC-9`: Old jobs and jobs without links are unaffected

- GIVEN a job created before the migration, and a new job with only files
- WHEN it is listed, read, retried, its drafts read and promoted
- THEN behavior equals today's: no `WEB_LINK` evidence, same counts, same keys

### `AWL-AC-10`: Logs carry no body or query string

- GIVEN a link `https://host/path?token=abc`
- WHEN it is fetched (success or failure)
- THEN the log lines name `host`, outcome, status, bytes
- BUT they must NOT contain `token=abc`, the path, or page text

Cross-cutting ACs that apply (not restated): `AC-3`, `AC-6`, `AC-7`, `AC-9`.

## 10. Defect Classes And Their Gates

| Defect class | Gate |
|---|---|
| SSRF bypass (private IP, alternate IP spelling, IPv6-mapped, redirect to internal, DNS rebinding, mixed DNS answer) | Jest table over `AWL-AC-3` inputs against the real guard, with a stubbed resolver and a socket spy asserting no connect. The rebinding case asserts the connection uses the address that was checked |
| Address validation gaps | Jest table over `AWL-AC-4` |
| Partial / silent acceptance of an unreadable page | Jest over `AWL-AC-5`, asserting no job row and no `putObject` |
| Existing reader breaks on the new source kind or job field (retry key check, signed-url allowlist, job list counts, draft evidence list, promote guard) | Consumer sweep (design Premise Ledger `consumer` rows) + Jest on each reader + client Jest on the sources list |
| Duplicate link evidence on re-promotion | Jest idempotency case |
| Secret / query string in logs | Jest log-capture assertion (`AWL-AC-10`) + grep gate over the added log statements |
| Type contract drift (DTO ↔ client interface) | `npx tsc` / `ng build` type-check, since Jest does not type-check across the boundary |
| Migration not reversible | `npm run migration:check` + local up/down |
| Real-world extraction quality (does the IFPRI page give useful text?) | **No automated gate.** Human check at the HITL pause on a dev/test environment, with the ITSM-1831 example URL. Recorded as the substitute |
| Real latency on Lambda | **No automated gate.** One measured run on dev/test, number recorded in `execution.md` |

## 11. Dependencies & Assumptions

### Upstream dependencies

- `BilateralAiFileStorageService` (S3), `BilateralAiTextMiningService` (unchanged contract), `BilateralAiEvidenceTransferService` / `promoteDraft` (`ADE`), `EvidencesService` / `evidence` table, TypeORM migrations.
- Outbound internet egress from the API runtime (Lambda) to arbitrary public hosts: `UNVERIFIED — confirm at source before relying on it`. The Lambda may run in a VPC without NAT. Settled in design.

### Downstream consumers

- Client `pages/bilateral` (upload screen, job card counts, draft sources list).
- No consumer of the bilateral ingestion contract or of platform-report.

### Assumptions

- The text-mining service accepts a `.txt` key in `keys` and reads it, as it does for uploaded `.txt` files today (`bilateral-ai-file-storage.service.ts:61` allows `txt`).
- One user-initiated fetch of one public page per link is acceptable use of the target site. No robots.txt check (not a crawler).

## 12. Open Questions

| ID | Question | Default if unanswered |
|---|---|---|
| `AWL-OQ-1` | Should a link to a PDF be stored as the PDF (`AWL-R-20`) or refused as `unsupported_content`? | **Store it as PDF** within 25 MB, since web reports are often PDFs. The evidence is still the link, not a SharePoint copy |
| `AWL-OQ-2` | Is 6 still the right total cap once links exist? | Keep 6 |
| `AWL-OQ-3` | Does the API's runtime have outbound internet egress in every environment? | Must be confirmed in design. If not, the feature is blocked on infra, not code |

## 13. Out-of-Band Notes

- ITSM-1831 stays untouched by this spec (user instruction, 2026-12-09).
- The PR description must state that only the session-gated `center/ai` surface changes and the bilateral ingestion contract is unchanged (root `AGENTS.md` §6).

## 14. Requirement ID Index

| ID | Short name | AC |
|---|---|---|
| `AWL-R-1` | Web link input + cap | `AWL-AC-1`, `AWL-AC-2` |
| `AWL-R-2` | Address validation | `AWL-AC-4` |
| `AWL-R-3` | Public addresses only | `AWL-AC-3` |
| `AWL-R-4` | Bounded fetch | `AWL-AC-5` |
| `AWL-R-5` | Snapshot | `AWL-AC-1` |
| `AWL-R-6` | Refuse unreadable | `AWL-AC-5` |
| `AWL-R-7` | AI input unchanged contract | `AWL-AC-1` |
| `AWL-R-8` | Job record | `AWL-AC-1`, `AWL-AC-9` |
| `AWL-R-9` | Draft evidence `WEB_LINK` | `AWL-AC-6` |
| `AWL-R-10` | Promotion → link evidence | `AWL-AC-6`, `AWL-AC-7` |
| `AWL-R-11` | Retry reuses snapshot | `AWL-AC-8` |
| `AWL-R-12` | Logs | `AWL-AC-10` |
| `AWL-R-13` | Auth | `AC-3` |
| `AWL-R-14` | Sources list shows link | `AWL-AC-6` (client) |
| `AWL-R-15` | Client inline validation | `AWL-AC-4` (client) |
| `AWL-R-20` | PDF behind link (MAY) | `AWL-OQ-1` |

## Required cross-references

- `docs/prd.md`: US-S1, G2/M2.2, AC-3, AC-6, AC-9, OQ-5.
- `docs/ux-ui/design.md`: §3 F1, §8 rule 1, §10, DD-6, DD-9.
- `docs/trd/trd.md`: §3, §7, §8, §9, W8, QAS-1/3/4/10/12, ADR-001.
- Sibling spec: `docs/specs/bilateral/ai-draft-evidence-promotion/` (`ADE-R-5` fail-soft promotion, transfer service).
