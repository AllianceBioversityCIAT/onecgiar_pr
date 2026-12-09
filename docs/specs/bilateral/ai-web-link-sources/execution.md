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
