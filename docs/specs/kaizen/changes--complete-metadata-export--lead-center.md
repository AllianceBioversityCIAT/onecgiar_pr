# Kaizen Entry — changes/complete-metadata-export/lead-center

## Document Control

| Field | Value |
|---|---|
| Spec Path | `changes/complete-metadata-export/lead-center` |
| Date | 2026-12-03 |
| Branch | qa-development-2026-ss (spec branch; apply-capable branch is `staging`) |
| Archive Run | 1 |
| Approval Mode | gated |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 3 | tasks.md |
| Reviewer FAIL rework attempts | 0 | execution.md |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| Continuations | 2. Both were REL-T-3 case 4: a missing column snapshot, then a test basis rebased onto the expanded export list | execution.md — REL-T-3 |
| Environment blocks | 1. REL-T-1's DB gate was unreachable until the VPN was connected | execution.md — REL-T-1 attempt 1 |
| Budget tripwire | Fired at REL-T-2/T-3: ~361 LOC against ~140, with tests ~325 against ~105 and code ~36 against ~31. Accepted by the user | execution.md — Budget tripwire |
| PRODUCT_BUGs | 0 (no `/akili-test` run) | — |
| Validation FAIL / WARN | 0 / 5, all accepted. The design's premise count was corrected from 8 to 9 | validation-report.md §11, §8 |
| Tasks closed under `REVIEW_WAIVED` | 0 | execution.md |
| Tasks closed under `REVIEW_SKIPPED` | 0 | execution.md |
| Escaped defects (§3) | 0 | validation-report.md |

## Lessons

- **KZ-changes--complete-metadata-export--lead-center-1 — A premise that a later task's check depends on recorded only a negative fact, not the full snapshot that check needs.** (Product + Methodology, Medium)
  - **Root cause:** P-1 recorded `SHOW COLUMNS FROM result_phase_2025_excel` only as "no `result_lead`". REL-T-3 case 4 (S-4.1 AND IT MUST) needs the full view column list, and its own Disqualifier forbids copying that list from client constants. So the Implementer could not write the case. The Leader had to re-run the query and add design Appendix A in the middle of execution, which cost one continuation.
  - **Evidence:**
    - design.md §1A P-1 (pre-edit) and Appendix A.
    - execution.md — REL-T-3, continuation 1 (Implementer: "design P-1 has no full view column list").
  - **Standardization:** → P1 (local), P2 (upstream).

- **KZ-changes--complete-metadata-export--lead-center-2 — The local-environment pre-check does not probe the shared dev DB, so a DB-gated task found the DB unreachable (off VPN) only after an Implementer spent a spawn on it.** (Product, Medium)
  - **Root cause:** `docs/infrastructure.md` §6 *Pre-check* covers only `node -v` and `docker info`. The *Database* row says the DB must be "reachable", but nothing tests that. On this team the `.env` DB is a LAN host that needs the VPN.
  - **Evidence:** execution.md — REL-T-1 attempt 1 (`ETIMEDOUT` ×3; a TCP probe to `DB_HOST:3306` timed out). It resolved after the user connected the VPN, confirmed by a Leader TCP probe before the resumed spawn.
  - **Standardization:** → P3.

## Noted, not a lesson

- **Test LOC estimate, again.** Tests came to ~3× their estimate, driven by an export-job fixture harness and an inlined 99-column schema snapshot. This is a recurrence of an existing lesson, recorded as `digest-update` P4. It is not a new lesson.
- **Node 20 needed again.** The `C:\nvm4w\nodejs` PATH prepend worked with no detour this time. This is a recurrence of `KZ-bugfix--contribution-decision-authorization-1` (the workaround held), so it adds no new item.
- **Picker flag keys are not columns.** Case 4 first tested raw picker keys, and the client-only flag `section_5_metadata` looked like an unfillable column. The Leader adjudicated it in one message. This is below the lesson bar; it feeds the recurrence check for "picker flag ≠ column" in later export specs.
- **Parallel full Jest runs.** Server and client full Jest running at the same time caused one out-of-memory crash. This is friction only.
- **Cross-document figure.** The design §1A premise count was off by one (8 against 9). Validation's figure check caught it.
- **Product follow-ups, not process.** The lead rule's `LIMIT 1` has no `ORDER BY`, and the rule is duplicated in 5 places. These are tracked as tickets in archive-summary §6.

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `docs/specs/general-setup/design.md` |
| Edit | In the Premise Ledger guidance, add: "When a task's Verification or Disqualifier compares against a premise's data (a column list, an enum, a row set), record the full snapshot in the design (an appendix), not only the fact the premise asserts." |
| Severity | Medium |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | upstream |
| Target | methodology |
| Edit | `/akili-specify` Premise Ledger: a premise whose evidence a later task's check consumes must carry the full snapshot that check needs (an appendix), not only the asserted fact. Otherwise the executor must re-derive it mid-run, or the check's own Disqualifier blocks it. Source: KZ-changes--complete-metadata-export--lead-center-1. |
| Severity | Medium |
| Status | pending |

### P3

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `docs/infrastructure.md` (§6 Local Environment, *Pre-check* row) |
| Edit | Append: "Before any DB-gated task: TCP-probe `DB_HOST:DB_PORT` from `onecgiar-pr-server/.env` (e.g. `bash -c 'echo > /dev/tcp/<host>/<port>'`); if it times out, the shared LAN DB needs the VPN. Ask the user to connect it before spawning." |
| Severity | Medium |
| Status | pending |

### P4

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | KZ-results--program-full-names-labels-2 |
| Edit | Add `changes/complete-metadata-export/lead-center` as a source. Recurrence: tests came to ~325 LOC against ~105 estimated (~3.1×), while code was on budget (~36 against ~31). The tripwire fired and was accepted. The drivers were an export-job fixture harness (REL-T-2, +163) and an inlined 99-column schema snapshot (REL-T-3, +140). Raise the severity from Low to Medium, because it stopped the run at a gate. Related: KZ-bugfix--p2-3939-qa-catalog-level-numbers-1 and KZ-changes--portfolio-overview-revamp--w3-projects-section-2. |
| Severity | Medium |
| Status | pending |

### P5

| Field | Value |
|---|---|
| Kind | factual-sweep |
| Target | `AGENTS.md` (`## Skill Map`, row `nestjs-expert`) |
| Edit | Stale claim: "`nestjs-expert` | `onecgiar-pr-server/` | Any module, DI, guard/interceptor, TypeORM, or Jest/Supertest work". `akili doctor --agents` (akili-specs v2.47.0, 2026-12-03) reports `nestjs-expert` as RETIRED. Replacement: map `nestjs-feature` (modules, controllers, DTOs), `nestjs-data` (TypeORM, queries, migrations) and `nestjs-testing` (Jest/Supertest) to `onecgiar-pr-server/`, plus `nestjs-auth` / `nestjs-production` where relevant. This spec's execution already used `nestjs-data` and `nestjs-testing`. |
| Severity | Low |
| Status | pending |
