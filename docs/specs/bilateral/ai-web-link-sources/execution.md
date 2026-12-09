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

