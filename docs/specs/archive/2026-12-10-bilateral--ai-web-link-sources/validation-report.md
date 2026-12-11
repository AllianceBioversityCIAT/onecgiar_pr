# Validation Report — Web links as AI screening sources

## Document Control

| Field | Value |
|---|---|
| Spec | `docs/specs/bilateral/ai-web-link-sources/` |
| Branch / commit | `feature/itsm-1831-ai-web-link-sources` @ `866eb0c14` (pushed) |
| Date | 2026-12-10 |
| Auditor | Leader `opus` (T3) plus an independent read-only auditor (`akili-reviewer`, `opus`). Every Implementer was `sonnet` (author ≠ auditor) |
| **Verdict** | **WARN — archive-ready (re-validated 2026-12-10 after AWL-T-9).** All 9 tasks `[x]`, no FAIL left, every BLOCKED HITL check now has evidence. The remaining WARNs are accepted or are follow-ups outside this spec (see §Re-validation). The first pass (WARN, not archive-ready) is kept below for the audit trail |

## Summary

| Area | Result |
|---|---|
| Tasks | 8 of 9 `[x]` with full evidence. **T-9 open** |
| Files | Every expected file exists. The extra files are in scope |
| Build integrity | PASS on recorded runs (see §5). `migration:check` BLOCKED. **No GitHub CI runs on feature branches** |
| Requirements (R-1..R-15, R-20, AC-1..AC-10) | All clauses PASS at unit level. 2 WARN (redirect-over-https evidence; latency outside the clocks). HITL items BLOCKED |
| Design DD-1..DD-8 | Conform |
| Constitution | **FAIL**: `bilateral-result-summaries.en.md` change log not updated (root `CLAUDE.md`) |
| Stale values | 7 doc sites (WARN) |
| Advisories | 17 open, 1 moot (PB-1) |
| Remediation items | 5 (1 FAIL, 3 WARN, 1 advisory batch) |

## Task Completion

| Task | Result | Evidence (`execution.md`) |
|---|---|---|
| AWL-T-1 schema | PASS (WARN) | Idempotent up/down. The DB run was deferred by user decision to CI and T-9 |
| AWL-T-2 guard | PASS | 100 tests, mutations M1–M5 |
| AWL-T-3 fetcher | PASS (attempt 2) | `html-to-text` pinned `^9.0.5` after the Node 14 FAIL |
| AWL-T-4 createJob | PASS | Falsifiers (1)–(7), S-1 |
| AWL-T-5 drafts/promotion | PASS + PB-1 rework PASS | Link pass, shared predicate, `is_public = true` (I-5) |
| AWL-T-6 projections | PASS | 5 P-16 sites, leak test |
| AWL-T-7 upload UI | PASS | a11y, per-link refusals |
| AWL-T-8 job/draft views | PASS (attempt 2) | anchor, no signed URL |
| **AWL-T-9 HITL** | **OPEN** | Waiting for the dev/test deploy |

## File Existence

| Check | Result |
|---|---|
| Every expected file in T-1..T-8 | Exists |
| Expected but unchanged | `ai-job-card.component.html` (T-8): the count moved into `.ts` `documentTotal()`. Acceptable |
| Changed beyond the lists | Folder `CLAUDE.md`s (client §10 convention), `bilateral-ai-web-link-sources.tester.spec.ts`, `draft-evidence-list.component.spec.ts` / `.scss`, `bilateral-ai-job.model.spec.ts`, `ai-job-card.component.spec.ts`, `design.md` amendments. All in scope |
| `onecgiar-pr-server/docs/bilateral-result-summaries.en.md` | **Unchanged** (see FAIL below) |

## Build Integrity

| Gate | Result | Evidence |
|---|---|---|
| Server tests `npx jest src/api/bilateral-ai` | PASS | 16 suites / 547 passed on the tree committed as `866eb0c14` (Leader re-run) |
| Server `tsc --noEmit` / `eslint` | PASS | exit 0 / exit 0, same tree |
| Client tests `npx jest src/app/pages/bilateral` | PASS | 70 suites / 2910 passed |
| Client `ng lint` | PASS | "All files pass linting." |
| Client `ng build` | PASS | Last run at T-8 (`bf8fdf3d5`). Since then only spec and `CLAUDE.md` files changed in the client, so no re-run (tree-identity rule) |
| `npm run migration:check` | **BLOCKED** | The `.env` DB is the shared LAN DB. The user decided not to run migrations there. Deferred to the deploy and T-9 (revert then re-apply) |
| GitHub CI | **WARN** | Workflows trigger only on `performance-refactor` / `staging` / `master` (`.github/workflows/reporting-tool-*.yml`). The feature-branch push ran nothing. The first CI run, including `migration:check:ci`, happens when the branch is merged into `performance-refactor` (which also deploys dev) |
| Full server/client suites | Not run locally (user preference: targeted runs; CI runs the full suite) |

## Requirement Coverage

The primary evidence is `test-report.md`. Every clause is cited verbatim from `requirements.md`.

| ID / clause | Task | Code evidence | Test evidence | Result |
|---|---|---|---|---|
| R-1 cap 6 (client + server) | T-4/T-7 | `file-storage.service.ts` `validateSources(…, linkCount)`; client `sourceCount` | R-1/AC-2 rows | PASS |
| R-2 / AC-4 "make no DNS lookup and no fetch" | T-2/T-3 | `fetchAll` phase 1 short-circuits before any request | tester AC-4 ×9 (0 `dns.lookup`, 0 `axios.request`) | PASS |
| R-3 / AC-3 "must NOT open a TCP connection" | T-2/T-3 | `checkRedirectHop` (literals), `createGuardedLookup` (hostnames) | tester AC-3 ×17, 0 connects | PASS |
| AC-3 "refuse a public host that redirects to any of these, and a host whose DNS answer contains any of these" | T-2/T-3 | `beforeRedirect` → `checkRedirectHop`; `every(isPublic)` | mixed answer; redirect to `169.254.169.254` literal | **WARN**: an https hop, and a redirect to a hostname that resolves private, are proven by source citation only (G-3) |
| R-4 10 s / 5 MB / 20 s | T-3 | limits, `readCapped`, batch timer | slow-drip (2 ms spread), size cap | **WARN**: the synchronous `html-to-text` runs after the body clock. Real latency is measured in T-9 |
| R-5 / AC-1 snapshot, original URL kept, key in `keys`, counts 2 | T-3/T-4 | `url` = submitted; mining `keys` | TR rows | PASS (extraction quality is P-4 → T-9) |
| AC-1 "must NOT send the address only as free text" | T-4 | `text` built only from `dto.text` | falsifier (3) | PASS |
| R-6 / AC-5 "must NOT create the job, nor leave objects in storage" | T-3/T-4 | `fetchAll` before `uploadFiles` | tester AC-5 ×6 | PASS |
| R-7 mining contract unchanged | T-4 | keys appended only | "(5) web_links null" | PASS |
| R-8 job record | T-1/T-4 | entity + save | TR | PASS |
| R-9 WEB_LINK row; no snapshot DOCUMENT | T-5 | `createDraftFromCandidate` | M1 red | PASS |
| R-10 / AC-6 link evidence, idempotent | T-5 | `transferLink` + checkpoint | tester AC-6 | PASS (I-8 concurrency gap is recorded) |
| AC-6 "must NOT attach the text snapshot as a file evidence" | T-5 | `isQualifyingEvidenceDocument` skips non-DOCUMENT rows | SharePoint path runs only for the PDF key | PASS |
| AC-7 fail-soft, Editing, host-only log | T-5 + PB-1 | warn logs `error=code\|name` | tester AC-7 ×2 | PASS |
| R-11 / AC-8 "no HTTP request leaves PRMS"; sources gone | T-4 | retry path has no fetch; `410 SOURCES_GONE` | falsifier (4) | PASS |
| R-12 / AC-10 host, outcome, status, bytes only | T-3/T-4/T-5 | `logLine`; refusals only in the 400 body | tester AC-10 ×3 + PB-1 | PASS |
| R-13 "no new public route" | T-4 | routes unchanged; `center/*` JWT-gated | static check | PASS |
| R-14 link anchor, new tab | T-6/T-8 | `rel="noopener noreferrer"`, sanitized | TR | PASS (long-URL wrap → T-9) |
| R-15 client checks | T-7 | `validateWebLink` (client) | client ×5 | PASS (user-info/port not checked client-side; SHOULD) |
| R-20 PDF behind a link | T-3 | `isPdf` branch | TR | PASS |
| AC-9 old jobs unchanged | T-4/T-6/T-8 | `?? []` defaults | TR (server + client) | PASS |
| NFR a11y / i18n | T-7 | copy `webLinks`, ARIA | client a11y ×4 | PASS (one pre-existing English string was edited) |
| P-4 extraction, P-11 egress, P-12 Node runtime, latency < 25 s, `md` layout, `response_snapshot` | T-9 | — | prtest + PROD HITL | **Re-validated 2026-12-10:** P-4 PASS, P-11 PASS (PROD) / WARN (TEST egress), P-12 WARN (TEST Node 22, PROD unconfirmed), latency PASS, `response_snapshot` PASS, `md` layout WARN (not checked). See §Re-validation |

No `AI Agent: yes` row, so no eval gate applies.

## Linting & Code Quality

The security boundary (R-13), the never-raw-error rule (I-4: `fetchAll` never rejects, `mapError`) and the R-12 log lines conform.

**4R advisories (advisory only, deduplicated from `execution.md` and the audit):**

| # | Advisory | State |
|---|---|---|
| 1 | Migration header cites an unsourced "repo rule 25" | Open |
| 2 | Response-DTO JSDoc attached to the wrong class | Open |
| 3 | Rollback leaves formal `WEB_LINK` rows the old guard refuses; belongs in the PR text | Open |
| 4 | Link-pass warn logged the raw driver message | **Moot** (PB-1 fixed) |
| 5 | `BilateralAiEvidenceTransferService` JSDoc says documents-only | Open |
| 6 | Public file-storage link combination (`is_public = true`) | Open, accepted (I-5) |
| 7 | `html-to-text` runs outside the clocks; `Buffer.concat` ~2× per PDF | Open → T-9 |
| 8 | Unexpected errors map to `unreachable` with no distinct log marker | Open |
| 9 | S-1a: only created jobs are counted, and the count is not atomic | Open, accepted follow-up |
| 10 | `uploadSnapshots` partial failure leaves orphans (I-9) | Open |
| 11 | Mixed malformed and valid links cause a second refusal round (I-6) | Open |
| 12 | 429 documented under `@ApiBadRequestResponse` | Open |
| 13 | `response_snapshot` may echo snapshot keys | Open → T-9 |
| 14 | Any 429 shows the link-check wording | Open |
| 15 | Hardcoded English "too many sources" warning | Open |
| 16 | `BilateralAiWebLink.kind: string`, where the design specifies `'text' \| 'pdf'` | Open |
| 17 | `a.del-item-name` SCSS rule against Tailwind-first; no `break-all` | Open |
| 18 | `nestjs-expert` skill not installed (`nestjs` used) | Process note |

## Design Conformance

| Item | Result | Location |
|---|---|---|
| DD-1..DD-8 | PASS | DD-2 `proxy:false`; DD-3 `^9.0.5`; DD-6 one predicate in both guards; DD-7 projections; DD-8 PDF cap |
| Execute-time amendments (§8 Bundle, DD-3, P-19, §14 rebaseline) | PASS | No stale `10.x` / `deepmerge-ts` / 2.18 MB outside `execution.md` history |
| Cross-document figures | PASS | Cap 6, 10 s / 20 s / 5 MB / 25 MB / 2,048, 200 chars, 3 redirects, S-1 5 jobs / 10 min, 9 tasks are consistent across requirements, design, tasks and code. P-16 "five sites" vs "four responses" is consistent per I-17 |
| **Change log (root `CLAUDE.md`: "Every bilateral payload change MUST update its change log")** | **FAIL (doc)** | `design.md` §4.3 says no change-log row is needed. But `bilateral-result-summaries.en.md` already logs `center/ai` changes as precedent (`:775` `program_name` on `GET center/ai/jobs`, `:790`, `:803`, `:809`). This spec adds `web_links` (request), `web_links` / `web_link_count` (responses), `400 WEB_LINKS_REFUSED` and `429 WEB_LINKS_RATE_LIMITED`. The Fetcher and ingestion-contract exemption (root `AGENTS.md` §6) still holds |
| Stale HITL task name "AWL-T-8" (should be AWL-T-9) | WARN | `design.md:34` (P-4), `:41` (P-11), `:201` (§10), `:273` (§13) |
| §14 "create integration AWL-T-3" (should be T-4) | WARN | `design.md:285` |
| `tasks.md` Status "not-started" | WARN | `tasks.md:10` |
| Pre-flight "Migration name and reversibility confirmed in T-1" still `[ ]` | WARN | `tasks.md:33` |
| PR-description sentence (AGENTS.md §6) | PASS | `tasks.md:346`. It must be amended to mention the change-log row once that row is added |

## Test Evidence Summary

From `test-report.md` (2026-12-09): **PASS**. Server 547/547 (42 new), client 2910/2910 (18 new). PRODUCT_BUG PB-1 was found and fixed in the same run (Reviewer PASS). Accepted gaps G-1..G-7: G-1, G-2, G-4 and G-5 are owned by T-9; G-3 is a https-redirect test candidate; G-6 is S-1a; G-7 is the 429 wording.

## Agent Guide / Constitution Impact

| Item | Result |
|---|---|
| `## Constitution Impact` block in `execution.md` | **WARN: missing.** No module boundary moved, but the spec added a new service, two runtime dependencies (`ipaddr.js` ^2, `html-to-text` ^9; cold start not measured) and outbound HTTP from the API |
| Pending syncs for `/akili-archive` | TRD W8 "AI screening may fetch user-supplied public URLs behind the SSRF guard" (`tasks.md` §7). `.agents/leader.md` and `tester.md` persona drift (apply on `staging`) |
| Folder guides | `bilateral-ai-upload/`, `ai-job-card/` and `bilateral-ai-draft-detail/` `CLAUDE.md` all re-stamped |

## Remediation

| # | Severity | Action | Owner |
|---|---|---|---|
| 1 | **FAIL** | Add one additive row to the `bilateral-result-summaries.en.md` change log for `POST/GET center/ai/jobs` and `GET center/ai/drafts`: the new request field, the response fields and the 400/429 codes. Correct `design.md` §4.3 ("no change-log row is needed") and the PR sentence in `tasks.md` §6 to match. Then run a correction-closure grep for "change-log" across the spec folder | Doc edit (Implementer → Reviewer) |
| 2 | WARN (blocks archive) | Run AWL-T-9 on dev/test: P-4, P-11, P-12 (v9 never executed on Node 14), latency 3× < 25 s, `md` and long-URL layout, `response_snapshot`, migration revert then re-apply. Deploying to dev means merging into `performance-refactor`, which is also the first CI run | Santiago + Cristian Gamboa; browser part via Claude in Chrome |
| 3 | WARN | Fix the stale values: `design.md:34`, `:41`, `:201`, `:273` (AWL-T-8 → AWL-T-9), `:285` (T-3 → T-4), `tasks.md:10` (status), `tasks.md:33` (pre-flight) | Doc edit |
| 4 | WARN | Add `## Constitution Impact` to `execution.md` (dependencies and cold start, outbound egress, TRD W8, persona drift) | Doc edit |
| 5 | Advisory | Cheap fixes if wanted before the PR: #12 (429 Swagger), #14 (429 wording gate), #16 (`kind` union), #17 (Tailwind + `break-all`). Open a follow-up spec for #9 (S-1a) | User choice |

## Archive Readiness Recommendation

**Not ready.** The implementation conforms to every requirement clause at unit level, and the evidence is strong and mutation-backed. Archive is blocked by:

1. the change-log FAIL (doc only, quick);
2. AWL-T-9 still open.

Once the doc remediation (#1, #3, #4) and T-9 are done, re-run `/akili-validate bilateral/ai-web-link-sources`, then `/akili-archive bilateral/ai-web-link-sources`.

## Remediation applied (2026-12-10)

| # | Status | Evidence |
|---|---|---|
| 1 (FAIL) change log | **Resolved** | Additive 2026-12-10 row at the top of the change log in `onecgiar-pr-server/docs/bilateral-result-summaries.en.md`. `design.md` §4.3, `requirements.md` §13 and `tasks.md` §6 corrected; correction-closure grep clean. Reviewer (`opus`) **PASS**: every fact in the row was checked against the code (field, 400/429 codes and bodies, six reasons, filter wrapping, projections, `web_link_count`, guard message, `is_sharepoint`/`is_public`) |
| 3 (WARN) stale values | **Resolved** | `design.md` HITL references now say AWL-T-9 (4 sites), §14 says T-4; `tasks.md` status and pre-flight updated |
| 4 (WARN) Constitution Impact | **Resolved** | `execution.md` → `## Constitution Impact: AWL (spec-level)` |
| 2 (WARN) AWL-T-9 HITL | **Open** | Waiting for the dev/test deploy (merge into `performance-refactor`) |
| 5 advisories | Open | Unchanged. New readability advisories from the doc review: the change-log row could say "`object_key` is `null` in responses", "`is_public` true", "(same wrapping)" for the 429, and "name and type" instead of "name, type and position"; `web-link-guard.ts` is a plain module, not a registered provider |

**Updated verdict:** WARN. The only blocker to archive is AWL-T-9; after it, re-run `/akili-validate`.

## Re-validation after AWL-T-9 (2026-12-10)

**Verdict: WARN — archive-ready.** No code changed since the first pass: `git diff 53a72a23f..HEAD -- onecgiar-pr-server/src onecgiar-pr-client/src` is empty. Build and unit evidence carry over unchanged. Only the items that were BLOCKED or WARN pending T-9 are re-judged here.

### Build integrity (update)

| Check | Result | Evidence |
|---|---|---|
| GitHub CI | **PASS** | `performance-refactor` and `staging` runs green (backend lint+tests, frontend lint+tests, script checks). The staging frontend job hit the known heap OOM flake once (15,803/15,803 tests passed, 1 suite OOM) and passed on rerun. Release PR #820 checks green, incl. SonarCloud, CodeQL, Snyk |
| `migration:check` | **PASS (forward)** · WARN (revert) | `1794100000000-AWL-BilateralAiWebLinks` ran on the TEST, staging and PROD deploys: link jobs persist `web_links` in TEST and PROD. The revert → re-apply run on a real DB was never executed. It is accepted: the migration is additive, both columns nullable, and `down` was reviewed by reading (T-1) |

### Requirement coverage (previously BLOCKED or WARN)

| Item | Result | Evidence (`execution.md`, AWL-T-9 blocks) |
|---|---|---|
| P-4 extraction quality | **PASS** | The FAO AQUAMAPS link job produced 1 draft whose title and description restate the article. A pasted-text control on another article gave the same "no results" as its link, so the link path is equivalent to the text path |
| P-11 egress | **PASS (PROD)** · WARN (TEST) | PROD: wikipedia, cgiar.org, reliefweb and fao.org are readable from reporting.cgiar.org; the batch was refused by design (example.com), so nothing was stored. TEST: the PRtest container cannot reach most hosts (a plain `wget` times out). This is infra, not code, and a follow-up for Cristian Gamboa |
| AC-1 / AC-6 end to end | **PASS** | Draft Preview lists "Web links (1)"; promotion created TEST result 10213 with a Link Evidence that opens the original URL in a new tab |
| R-4 latency (WARN in the first pass) | **PASS** | Create request 2.2 / 1.4 / 3.5 s, spread 2.1 s (< 5 s disqualifier), far under the 25 s budget |
| R-6 refusal UX | **PASS** | PROD: per-link reasons plus the save-as-PDF guidance; no job created |
| `response_snapshot` (ADVISORY forward pointer) | **PASS** | TEST job 7 read-back: no `weblink-` or storage key anywhere in the response |
| R-14 long-URL wrap | **PASS** | The 130-character ifpri.org URL wraps to two lines in the upload list (PROD) and in Source materials (prtest) |
| P-12 runtime | WARN | TEST runs Node v22.23.4 (not the Dockerfile's 20.13.1). PROD is unconfirmed. Not blocking: the guarded agent works in PROD, and both `lookup` callback forms are unit-tested |
| `md` breakpoint layout | WARN | Not checked at the `md` width. Only desktop was observed. Low risk: a single-column list inside an existing drawer |
| AC-3 https redirect hop | WARN (unchanged, accepted) | Still proven by source citation only (G-3) |
| ITSM-1831 example (ifpri.org) | Known limitation | Refused as `not_enough_text`: Imperva serves a JS challenge page. The ticket's answer is "save as PDF and upload" |

### Process note

`tasks.md` asked for "AWL-T-9 completed on dev/test before any PROD release". The release went first by an explicit user decision (2026-12-10, recorded in `execution.md`). The refusal path made that safe: an unreadable page leaves nothing behind. T-9 was then closed against PROD and TEST evidence. This is a WARN on process, not on the product.

### Remaining items (none blocks archive)

| # | Item | Owner |
|---|---|---|
| A | Open the PRtest container's outbound HTTPS, so TEST matches PROD | Cristian Gamboa (infra) |
| B | Confirm the PROD Node runtime (P-12) | Cristian Gamboa |
| C | Delete the TEST data from T-9: result 10213 and the 5 AI jobs on IFPRI N-300053 | Santiago |
| D | Archive sync items already listed in `tasks.md` §6: judgment INFO items, the TRD W8 line, persona drift | `/akili-archive` (on `staging`) |
| E | S-1a (the rate limit counts created jobs only) | Accepted earlier; a follow-up spec if abuse appears |

**Recommendation:** archive.
