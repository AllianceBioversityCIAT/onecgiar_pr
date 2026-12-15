# Module Spec — `design.md` Template

> This file is a **methodology template**, not a feature spec. Every module spec produced by `/akili-specify` MUST start from this template and live at `docs/specs/<module>/design.md` (or `docs/specs/<module>/<feature>/design.md`).
>
> The `design.md` answers **HOW**. The `requirements.md` answers **WHAT** and **WHY**. The `task.md` answers **WHO / WHEN / IN WHAT ORDER**.

---

## How to use this template

1. Copy this file to `docs/specs/<module>/design.md`. Replace placeholders.
2. The design MUST be implementable from this document alone — no critical decisions deferred to "we'll figure it out in tasks".
3. Every cross-cutting decision MUST cite the source of authority (`docs/prd.md`, `docs/trd/trd.md`, `bilateral-result-summaries.en.md`, etc.).
4. Use the section headings below verbatim — `/akili-validate` checks for them.
5. Numbering for ADRs / DDs: `<MOD>-DD-<n>` (e.g., `RES-DD-1`).

---

## 1. Summary

Two or three sentences:

- What this design accomplishes.
- The shape of the solution (server module, client module, payload surface, etc.).
- The biggest constraint or trade-off the design accepts.

Link the corresponding `requirements.md` and the relevant sections in the project-level docs.

---

## 1A. Premise Ledger

Every factual claim this design rests on, with how it was checked. A premise the design *assumes* but nobody *verified* is the single most common cause of a spec that reviews clean and ships wrong — the ledger makes each one falsifiable before any task is written.

One row per premise. Add a row for anything the design would have to be rewritten over if it turned out false.

| # | Premise | Source of truth | How verified | Status | If false |
|---|---|---|---|---|---|
| `<MOD>-P-1` | `results.is_active` is never NULL for rows reachable by this endpoint | `onecgiar-pr-server/.../result.entity.ts` + live query | `SELECT COUNT(*) ... WHERE is_active IS NULL` → 0 rows on TEST | `verified` | Add a NULL guard to the predicate; `<MOD>-T-3` grows a branch |
| `<MOD>-P-2` | Both endpoints apply the same role predicate | Side-by-side read of the two query builders | Quoted SQL from each, compared line by line | `verified` | The endpoints diverge — re-specify before `<MOD>-T-4` |
| `<MOD>-P-3` | CLARISA returns at most one institution per code | CLARISA API docs | Not verified — assumed from docs | `assumed` | Mapper needs a collision strategy; raise as `<MOD>-OQ-n` |

**Field contract:**

- **Status** is one of `verified` (someone ran the check and saw the result), `assumed` (believed, not checked — must also appear in §13 Open Gaps), or `refuted` (checked and false — the design above must already account for it).
- **How verified** names the *actual observation*, not the intention. "Read the entity" is a source; "`is_active` is `NOT NULL` at line 41" is a verification.
- **If false** is mandatory on every row, including `verified` ones — it is what makes a later refutation cheap to act on.
- **Absent values:** no cell is left blank. A premise with nothing to check is not a premise; delete the row.
- An endpoint-pair or parity claim is never `verified` from one side — both sides' predicates must be quoted side by side.
- When the spec makes a previously immutable attribute mutable (owner, primary, status-locked field), add a premise listing every reader that renders a **past event** from that attribute's current value, and state how it will read the value at event time.
- A claim of parity with a sibling ("same X contract as …") names the sibling's mechanism (class, mixin, input) at file:line and the measurement that proves it engages; a template comment is not evidence.
- **Run every numeric gate once before approval.** Any count, sum, threshold or projected measurement a spec states as a gate must be executed against the current baseline at specify time, with the observed value recorded beside the expected one. A stated number that was never run is not a gate.
- A citation to another document's changelog/narrative note is not a verification — it is a pointer to someone else's claim. Before a Premise Ledger row is marked verified, the cited behavior MUST be independently reproduced (a command run, a screenshot taken, a direct code read) against the *actual* reported symptom, not against a similarly-worded past incident.
- When a premise documents a KNOWN EXCEPTION to a safety rule (e.g., "component X's local state is invisible to the shared check, so X is carved out"), explicitly ask whether the exception is a singleton or a member of a class — grep for the same *shape* of gap (a component-local signal/timer that delays reaching the shared state) across sibling components before accepting the carve-out as closed.
- A fallback or remedy that names an existing artifact (token, helper, constant, file) gets its own premise row, verified by reading that artifact before approval.

---

## 2. Architecture Overview

### 2.1 Where this lives in the system

Reference the modules in `docs/trd/trd.md`:

- **Server modules touched:** `api/<...>`, `shared/<...>`, `auth/<...>`, etc.
- **Client modules touched:** `pages/<feature>/...`, `shared/services/api/...`. Name the live create surface by tracing the user click (URL + screenshot footer) to the mounted component — a sibling modal with the same fields is out of scope unless that click actually opens it.
- **External integrations touched:** CLARISA endpoints, ToC services, Cognito, RMQ queues, S3, SharePoint, Pusher.

### 2.2 Sequence / interaction diagram

A simple textual sequence (or Mermaid) for the primary flow. Example:

```
[Submitter UI]
  └── PATCH /api/results/{id}/submit
        └── [Results controller]
              ├── validate DTO (class-validator)
              ├── load Result + relations (TypeORM)
              ├── transition status_id 1 → 2
              ├── write result-review-history
              ├── enqueue notification (Notification module)
              │     ├── socket / Pusher
              │     └── email-notification-management (RMQ)
              └── return 200 + updated Result
```

Add additional flows for QA review, share, recovery, etc., when the spec covers more than one happy path.

---

## 3. Data Model Changes

State changes to entities and migrations.

### 3.1 Entities

| Entity | Path | Change |
|---|---|---|
| `Result` | `api/results/entities/result.entity.ts` | `+ new column foo (varchar, nullable)` / no change / rename / split. |
| `ResultReviewHistory` | `api/results/result-review-history/...` | … |

For each new entity: include the full TypeORM decorator block (column types, nullability, FKs, indexes, relations) so engineers can implement without a second pass.

### 3.2 Migrations

- Migration name: `migrations/<timestamp>-<MOD>-<short-name>.ts` (use `npm run migration:generate -- ./src/migrations/<name>`).
- Migration MUST be reversible (`up` / `down`).
- Pending migrations are blocked by `npm run migration:check:ci` — this design MUST land with the migration.

### 3.3 CLARISA / external-data implications

- Lists any CLARISA cache table or sync that needs to change.
- Names the CLARISA endpoint (`clarisa-endpoints.enum.ts`) the feature depends on.

---

## 4. API Surface

### 4.1 New / changed endpoints

For each endpoint:

| Field | Value |
|---|---|
| **Method + path** | `PATCH /api/results/{id}/submit` |
| **Version** | `api` or `v2/api` (per `docs/trd/trd.md` §4). |
| **Auth** | JWT required / JWT-excluded (justify any exclusion). |
| **Role** | `<role(s)>` (`results.submitter`, `qa.reviewer`, `admin`, ...). |
| **Request DTO** | DTO name, `class-validator` rules, sample JSON. |
| **Response DTO** | DTO name, fields, sample JSON. |
| **Errors** | List error codes + messages (no leaked internals). |
| **Telemetry** | What gets logged on success / failure (without secrets). |

If an existing UI already paints a code this spec will reuse, name the HTTP response field that carries it. A sibling GET that stores the mapping is not that field unless the serialize (or a live dump) shows it.

### 4.2 Bilateral / platform-report impact

If this spec touches `/api/bilateral/*` or `/api/platform-report/*`:

- Add a section in `onecgiar-pr-server/docs/bilateral-result-summaries.en.md` change log.
- Confirm changes are **additive** unless an explicit `v2` rollout is in scope (`AC-4`).
- Provide before/after sample payloads for the affected type summary.

---

## 5. Server Workflow / Business Rules

Walk through the implementation in plain prose:

- Controller responsibility (DTO in, DTO out).
- Service responsibility (orchestration, business rules).
- Repository responsibility (queries, joins, paging).
- Transactions: when to wrap, what to roll back.
- Concurrency: optimistic locks, idempotency keys, retry behaviour.
- Background jobs: cron entries, RMQ producers/consumers, retry / DLQ behaviour.
- Cross-module side effects (notifications, audit rows, soft deletes).

Cite the relevant project-level workflow (W1..W8 in `docs/trd/trd.md`).

---

## 6. Frontend Plan

### 6.1 Routes / modules

- Which `pages/<feature>` module is touched or added.
- Which routes / lazy-loaded modules change.
- Guards needed.

### 6.2 Components & services

- New / modified components (prefer extending `shared/components/` and `shared/sections-components/` before adding a feature-only component).
- New API methods following `HTTP_METHOD_descriptiveName` in `shared/services/api/results-api.service.ts` or a feature-local API service.
- State boundary: where the state lives (component-local / feature service / shared service).
- Client `effect()` blocks that write persistence signals must compare-before-write; pair load and prune in separate effects with `untracked()` for side effects that must not become dependencies.
- When designing entity/filter controls in a specific organizational scope (e.g. Center, Initiative), derive options from the organizational catalog (e.g. Center Projects), not the result row dataset, so zero-result items remain selectable and contributing foreign items do not pollute the domain.
- When a DTO field is `0 | 1 | null`, client guards must reject `null`/`undefined` before `Number(x) === 0`; cite `Number(null) === 0` as the canonical trap.

### 6.3 Design system usage

- PrimeNG components used.
- Tokens from `src/styles/colors.scss` and typography from `src/styles/fonts.scss`.
- Responsive plan (which breakpoints behave specially — follow `docs/ux-ui/design.md` §9).
- A11y notes — focus order, labels, live regions per `docs/ux-ui/design.md` §10.
- i18n keys touched under `src/app/internationalization/`.
- For every requirement of the form "A and B MUST NOT be shown at the same time", the design states both orderings: A starting while B is open, and B opening while A is active — a start-time guard alone covers half the invariant.

### 6.4 Real-time / notification UX

- Which socket events are emitted/consumed.
- Which user notification setting controls visibility / email delivery.

---

## 7. Security & Authorization

- JWT requirement (and any explicit exclusion — justify with reference to `app.module.ts` exclusion list).
- Role checks: which guard / decorator enforces them (`shared/guards/*`).
- Throttling: opt-out via `ThrottlerExcludeBilateralGuard` only when justified.
- Helmet / CORS implications (rare — only call out if changing).
- Secret handling: confirm no token/URL/credential leaks in logs, errors, or telemetry (`.cursorrules`, `AC-9`).
- Input validation: every external input passes through a DTO with `class-validator`.

---

## 8. Performance & Capacity

- Expected QPS / payload size on new endpoints.
- Query plans for hot SQL paths: index needs, join strategy, pagination.
- Cold-start / bundle-size impact on Lambda (avoid pulling new heavy deps).
- Caching strategy (in-process, CLARISA cache, HTTP cache headers) — and invalidation.

---

## 9. Observability

- Structured logs added (event name, key fields, NO secrets).
- DynamoDB log usage (`/logs/*`) if applicable.
- Counters / SLO touchpoints: which `docs/prd.md` metric (M1.x..M4.x) this design moves.
- Error budget impact: changes that could regress p95 or 5xx rate.

---

## 10. Testing Plan (forward-looking)

`task.md` enumerates specific tests; here state the **test strategy**.

- Unit tests: services, mappers, DTO validation.
- Integration tests: controller + repository + DB via `@nestjs/testing` (or Cypress for client).
- Workflow tests: full status / phase transitions through `result-review-history`.
- Payload tests: bilateral / platform-report shapes (compare to fixtures derived from `bilateral-result-summaries.en.md`).
- Coverage uplift: name modules expected to cross the 60/60/60/50 thresholds (server) and 60/60/60/50 (client) per `docs/trd/trd.md` §10.
- When a requirement is about UI visibility (`MUST show a banner/toast/modal`), the Testing Plan must require a DOM-level assertion taken after change detection runs — an assertion against only the underlying service's/store's in-memory state is not sufficient evidence of visibility.

---

## 11. Backwards Compatibility & Migration Plan

- Database migration up/down ordering. Rollout steps that include a database migration MUST list "apply and verify the migration" as an explicit step per environment, naming the command and the verification query.
- API contract: additive, deprecated, or `v2`?
- Feature flag / global parameter rollout if needed.
- Data backfill: required? where? rollback path?
- Communication plan to downstream consumers (bilateral consumers, BI, mobile if any).

---

## 12. Design Decisions (ADRs)

Capture each non-obvious choice. Lightweight ADR format — no need for a separate file unless the decision is huge.

- A design decision that claims an existing shared component "already does X" (a UX pattern, an accessibility affordance, a behavior) MUST cite verified evidence from that component's own source file — never assume from observed UI behavior or memory alone.
- When a Reviewer finds an async/child-writer-mutates-after-snapshot bug in one component, the remediation MUST include a sanity sweep of every other writer into the same tracked object for the identical unguarded pattern — not just a fix scoped to the one writer named in that review round.

### `<MOD>-DD-1` — Title

- **Context:** what forced the decision.
- **Decision:** what we chose.
- **Alternatives considered:** at least two, with one-line reasons we rejected them.
- **Consequences:** trade-offs, follow-ups, things we're now stuck with.

Promote cross-cutting decisions to `docs/ux-ui/design.md` §12 (UX) or `docs/trd/trd.md` §11 (technical) instead of duplicating them per module.

---

## 13. Open Gaps & Follow-ups

- Known unknowns this design accepts.
- Future work items that this spec deliberately defers.
- Risks (operational, data-quality, downstream-consumer) and mitigations.
- For every external system the design depends on (identity provider, cloud account, queue), the spike or Full-depth design MUST record the PROD counterpart: account, region, who holds deploy permissions, and the deploy mechanism. An open PROD-access question blocks the design decision, not the rollout.

---

## Required cross-references

Every approved `design.md` MUST link to:

- `docs/specs/<module>/requirements.md` (same folder).
- `docs/prd.md`, `docs/ux-ui/design.md`, `docs/trd/trd.md`.
- Authoritative module docs (e.g., `onecgiar-pr-server/docs/bilateral-result-summaries.en.md`) when changing payloads.
