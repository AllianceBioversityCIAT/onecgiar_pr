# Judgment Day — `ai-web-link-sources` design

| Field | Value |
|---|---|
| Target | `design.md` (draft) against `requirements.md` (approved 2026-12-09), code at `174e21fa1` |
| Mode | judgment_day, blind dual, read-only judges |
| Judges | A (`akili-reviewer`, opus) · B (`akili-reviewer`, sonnet) |
| Round | 2 of 2 (closed) |
| State | **approved**: all confirmed severe findings resolved after two bounded fix rounds |

## Confirmed severe (both judges)

| ID | Judges | Finding | Architect re-run |
|---|---|---|---|
| C-1 | A-1, B-1 | The endpoint is `POST /api/bilateral/center/ai/jobs` (controller `@Controller('center/ai')` mounted under `BilateralModule`), not `/api/bilateral-ai/jobs`. It **is** under `/api/bilateral/*`, so §4.3 and requirements §3 ("not `/api/bilateral/*`") are false as written. The `center/*` surface is session-JWT gated (`jwt.middleware.ts`). No `live-path` row names the real route | Confirmed: `bilateral-ai.controller.ts:26`, client `bilateral-api.service.ts:275` |
| C-2 | A-6, B-2 | A second guard in `setFormalEvidence` (`bilateral-ai.service.ts:818-822`, exposed via `PATCH drafts/:draftId/evidence/:evidenceId`, tested at `bilateral-ai.service.spec.ts:1536-1556`) also refuses formal non-`DOCUMENT` rows. It is missing from P-7/P-8, and DD-6's reversion challenge ("one behavior change, no breakage") is wrong | Confirmed: `:818-822` |
| C-3 | A-3, B-3 | axios 1.10.0 honors `HTTP(S)_PROXY`/`NO_PROXY` unless `proxy: false`. Through a proxy the agent `lookup` checks the proxy host, not the target, so the SSRF guard is bypassed. No ledger row | Not re-run (both judges cite `node_modules/axios/lib/adapters/http.js`); accepted on two-judge agreement |
| C-4 | A-4, B-6 | The "version-invariant on Node 14 and 20" claim is false. On Node 20, `autoSelectFamily` calls `lookup` with `{all: true}`, which expects an array, while the design specifies a single-address callback. `AbortController` is not global on Node 14 | Not re-run (Node docs); accepted on agreement |
| C-5 | A-5, B-4, B-5 | `AWL-R-4` is not met by the design. axios `timeout` stops applying once the response starts (slow-drip body runs to the 20 s batch abort), and a single `maxContentLength` must be 25 MB, so HTML is not stopped at 5 MB. §8's "6 × 5 MB" memory figure is wrong (real worst case 6 × 25 MB) | Accepted on agreement |
| C-6 | A-7, B-7 | DD-7 ("snapshot key not exposed") is false. `getJob` spreads `...job` (`:314`), `listDrafts`/`getDraft` return the `job` relation, and draft evidence rows carry `object_key`. These readers are missing from P-5 because its grep only matched `document_keys|audio_keys` | Confirmed: `:312-316` |

## Suspect (one judge severe) — not auto-fixed

| ID | Judge | Finding |
|---|---|---|
| S-1 | A-2 (severe) | `/api/bilateral*` skips the global throttler (`throttler-exclude-bilateral.guard.ts`), and job creation has no per-user cap (lanes cap only PROCESSING). Each authenticated request can trigger 6 outbound fetches without a rate limit |

## INFO (warnings / suggestions, both or one judge)

| ID | Judges | Finding |
|---|---|---|
| I-1 | A-10, B-12 | Redirect hops re-check only literal IPs. Protocol, port and userinfo validation is not re-applied per hop |
| I-2 | A-11, B-12 | `ipaddr.js` 1.9.1 range table: `198.18.0.0/15` and `::/96` count as unicast. Version not pinned. IPv6 brackets must be stripped |
| I-3 | A-12, B-9 | The 20 s budget ignores the S3 uploads, DB save and extraction that follow, all under the 30 s Lambda / 29 s API Gateway limit |
| I-4 | A-13, B-14 | Raw axios/DNS errors can reach the global `HttpExceptionFilter` stack log with the URL. They must be caught and mapped |
| I-5 | A-9, B-18 | `evidence.is_public` (EVP-R-1) is not decided for link evidence. A file-storage-host rule exists in `create-bilateral.dto.ts:946-976` |
| I-6 | A-15, B-11 | `web_links` may arrive as an object (`web_links[x]`) or nested; non-strings must be refused |
| I-7 | A-8 | Selecting only *formal* `WEB_LINK` rows diverges from ADE, where the flag is descriptive |
| I-8 | B-8 | Check-then-insert idempotency allows duplicates under concurrent promote |
| I-9 | B-10 | Orphan S3 objects if `uploadSnapshots`/`save` fails after `uploadFiles` (pre-existing for files) |
| I-10 | B-13 | PDF accepted with no `%PDF-` magic check and no text threshold |
| I-11 | B-15 | Charset handling unspecified; dropping `header` can lose titles |
| I-12 | B-16, A (P-6) | Missing readers: `mixClass` (`:659`), log `:1168`, client `readingTranscribingLabel` (`model.ts:314-320`), `model.ts:363`, `ai-job-card.component.html:34` |
| I-13 | A-14 | 400 body is wrapped by the filter as `{response: {...}, statusCode, …}`; the client must read that shape |
| I-14 | A-16, B-19 | P-12 has no Impact rating |
| I-15 | B-17 | Update `bilateral-ai-draft-detail/CLAUDE.md` with the evidence-list change |

## Contradictions

None. The judges agree on every overlapping item.

## Correction rounds

| Round | User decision | Scope fixed | Scoped re-judgment |
|---|---|---|---|
| 1 | 2026-12-09: "1" = fix the confirmed severe findings only (INFO and S-1 not addressed) | C-1..C-6 in `requirements.md` (§3, §4, AWL-R-13, §11, §13) and `design.md` (§1, §2.2, §4.1-4.3, §5, §8, §10, §14, DD-2/6/7/8, P-7/8/12, new P-14..P-19) | A and B: C-1..C-5 resolved. **C-6 residual** (both): `setFormalEvidence` PATCH returns the raw row (`:824-825`). Fix-caused: a blank line split the ledger table (both), P-18 citation/wording (both), P-16 count (A) |
| 2 | Final bounded round (parent, per the decision gate "scoped re-judgment fails before round two") | C-6 residual (`toClientEvidence` on `getDraft` evidence + PATCH; `toClientJob` keeps `job.user`), table continuity, P-16, P-18 | A: PASS. B: C-6 resolved. No new severe or warning finding |

## INFO added during re-judgment (not fixed)

| ID | Judge | Finding |
|---|---|---|
| I-16 | B (round 1, N-4) | With `responseType: 'stream'`, every refusal path must destroy the stream. `Buffer.concat` transiently doubles the per-link buffer |
| I-17 | A and B (round 2) | P-16 counts five code sites, while DD-7 and §10 count four responses. `:787` is `getDraftRaw` and reaches the client only through `getDraft`. A wording clarification only |
| I-18 | B (round 1, C-3 note) | The P-15 redirect citation `:121-123` is off by one (`:120`) |

## Terminal receipt

Target `design.md` + `requirements.md` @ `174e21fa1` · 2 rounds · confirmed severe 6 (all resolved) · suspect 1 (S-1, open) · INFO 18 · contradictions 0 · judges A (opus) and B (sonnet).

**JUDGMENT: APPROVED ✅**

## Known limitation accepted during execution (2026-12-09)

| ID | Source | Finding | Decision |
|---|---|---|---|
| S-1a | AWL-T-4 Reviewer (advisory) | S-1 as built counts only **created** jobs carrying web links. A request whose links are fetched and then refused (`unreachable`, `too_large`, `not_enough_text`) creates no row, so repeated refused requests are not rate-limited, each causing up to 6 outbound fetches of ≤ 20 s. Count-then-create is also not atomic | **User, 2026-12-09: accept as specified, record as a follow-up.** Closing it needs attempt counting (a small table or cache), which belongs in a later spec |
