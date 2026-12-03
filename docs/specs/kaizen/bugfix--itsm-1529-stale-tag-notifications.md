# Kaizen Entry — bugfix/itsm-1529-stale-tag-notifications

## Document Control

| Field | Value |
|---|---|
| Spec Path | `bugfix/itsm-1529-stale-tag-notifications` |
| Date | 2026-12-02 |
| Branch | qa-development-2026-ss (not apply-capable; apply branch is `staging`) |
| Archive Run | 1 |
| Approval Mode | gated (the user pre-approved continuing; exceptions still stopped for the user) |

## Metrics

| Signal | Value | Source |
|---|---|---|
| Tasks executed | 5 (4 code + 1 HITL) | tasks.md |
| Reviewer FAIL rework attempts | 0 (every task PASS on attempt 1) | execution.md |
| HALTs / FATAL_FAILs | 0 | execution.md |
| Pivots | 0 | execution.md |
| Spec tensions resolved by the user | 1 (AC32, at the STN-T-2 gate) | execution.md — STN-T-2 Decisions |
| Invalid gate in tasks.md | 1 (`migration:check` named as the entity/schema gate) | execution.md — STN-T-2; design.md P-26 |
| PRODUCT_BUGs | n/a (no test-report.md) | — |
| Judgment-day severe findings | 1 high (JD-1, hard-delete path), fixed at specify | judgment.md |
| Validation FAIL / WARN | 0 / 6 (3 fixed, 2 accepted, 1 open until CI) | validation-report.md §11 |
| Budget tripwire | fired at T-4: LOC ~1100 → ~1900, rounds 6 → 8 (user) | execution.md — STN-T-4 |
| Concurrent Leader on the same spec | 1 (rebased and pushed T-1..T-3 mid-run) | execution.md — STN-T-4 entry |
| Gate deferred to CI | 1 (full suite; Node 26 local) | tasks.md T-3 DoD `[~]` |
| `REVIEW_WAIVED` / `REVIEW_SKIPPED` | 0 / 0 | — |
| Escaped defects | 0 | — |

## Lessons

- **KZ-bugfix--itsm-1529-stale-tag-notifications-1 — `npm run migration:check` keeps being used as an entity-vs-schema gate, which it cannot be.** (Product, Medium)
  - Root cause: the root guides list `migration:check` as *the* migration command, so specs reach for it to prove "the entity and the schema agree". `scripts/check-pending-migrations.ts` only compares migration files with the migrations table. Here the T-2 falsifier built on it was invalid and the spec had to be amended at execute to use TypeORM `schema:log`.
  - Evidence: execution.md — STN-T-2 (falsifier replaced; spec amended); design.md P-26 ("corrected at STN-T-2"). Third occurrence: noted in kaizen/bugfix--user-password-in-responses.md and kaizen/quality-assurance--qa-intake.md ("which only counts pending migrations").
  - Standardization: → P1

- **KZ-bugfix--itsm-1529-stale-tag-notifications-2 — A design reversion-challenge verdict ("Holds: AC32") rested on a premise that was still unverified, and execute proved it false.** (Product + Methodology, Medium)
  - Root cause: the reversion challenge declared the BCT AC32 guarantee intact, but whether other inserters reuse link ids (P-8) was an open premise owned by STN-T-2. Reading those seven sites at T-2 showed one plain insert on rejected-result resubmission. That forced a spec-tension stop and a requirements amendment.
  - Evidence: design.md — Reversion challenge ("Holds, except one path: AC32 … Corrected at execute") and P-8; execution.md — STN-T-2 Decisions (spec tension → user decision).
  - Standardization: → P2 (local template) and P3 (upstream)

## Noted, not a lesson

- **HITL steps for notification visibility assumed the owner could watch their own inbox.** The emitter never receives their own notification (pre-existing filter in `emitResultNotification`), and the owner needed a temporary SP role to edit a W1/W2 result. Checks 3–5 were run by SQL instead. If this recurs: write T-5-style notification checks as SQL on the recipients' rows from the start.
- **The JD-1 check needed an unreported CGSpace item** (the KP type change requires a handle). The first handle was rejected as already reported. Plan test data like this at specify.
- **Two spec checkboxes and the premise ledger went stale** (P-19, P-23 settled in execution.md but still `UNVERIFIED` in design.md) until validation. The ledger is not updated when a task settles a premise. This is a single occurrence and feeds the recurrence check.
- `tsc` and eslint stayed clean throughout. The local `notification.module.spec.ts` failure is the known Node 26 load error (see P5).

## Pending Items

### P1

| Field | Value |
|---|---|
| Kind | standardization |
| Target | root `CLAUDE.md` → `## Test gates` |
| Edit | Append: "`migration:check` only counts pending migration files against the `migrations` table; it never compares entities with the schema. For entity-vs-schema drift, run TypeORM `schema:log` against a disposable DB." |
| Severity | Medium |
| Status | pending |

### P2

| Field | Value |
|---|---|
| Kind | standardization |
| Target | `docs/specs/general-setup/design.md` → Reversion challenge guidance |
| Edit | Add: "A 'Holds' verdict that depends on a premise still `UNVERIFIED` in the Premise Ledger must say so, and name the task that settles it as the place where the verdict is re-checked." |
| Severity | Medium |
| Status | pending |

### P3

| Field | Value |
|---|---|
| Kind | upstream |
| Target | methodology |
| Edit | `/akili-specify` reversion challenge: forbid an unqualified "Holds" on a guarantee whose evidence is an `UNVERIFIED` premise; require the verdict to be marked conditional and re-checked by the settling task (source: KZ-bugfix--itsm-1529-stale-tag-notifications-2). |
| Severity | Medium |
| Status | pending |

### P4

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-MRF-3` |
| Edit | Add `bugfix/itsm-1529-stale-tag-notifications` as a source. Recurrence with a new mode: two Leader sessions executed **the same spec** in one checkout. One rebased and pushed the other's T-1..T-3 commits and opened T-4 against the other's in-flight Implementer draft. It was contained by stopping one Leader and asking the user which session owns the remaining tasks. Raise severity one level. |
| Severity | High |
| Status | pending |

### P5

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-bugfix--contribution-decision-authorization-1` |
| Edit | Add `bugfix/itsm-1529-stale-tag-notifications` as a source. Recurrence: the full server suite again could not run locally (Node v26.13.1; 21 suites fail at the `@nestjs/jwt` import), so T-3's suite DoD stayed `[~]` and validation WARN-1 stays open until CI. |
| Severity | Medium |
| Status | pending |

### P6

| Field | Value |
|---|---|
| Kind | digest-update |
| Target | `KZ-bugfix--p2-3939-qa-catalog-level-numbers-1` |
| Edit | Add `bugfix/itsm-1529-stale-tag-notifications` as a source. Recurrence: the design priced specs at ≈650 LOC; T-4's matcher spec alone was 550 and the total reached ≈1830 against ~1100, so the tripwire fired at T-4. |
| Severity | Medium |
| Status | pending |

### P7

| Field | Value |
|---|---|
| Kind | factual-sweep |
| Target | `docs/specs/notifications/bilateral-contributor-tagging/requirements.md` (BCT-R-9 and AC32), or its archive copy if archived |
| Edit | Add a cross-reference note: "Narrowed by `bugfix/itsm-1529-stale-tag-notifications` STN-R-8 (2026-12-02): a row hidden because its link is inactive no longer blocks a new tag; on a rejected-result resubmission, project rows get a new link id, so one new project row is emitted and the old one is hidden. Center rows are unaffected." |
| Severity | Low |
| Status | pending |
