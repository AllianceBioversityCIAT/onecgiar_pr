# Kaizen Log

Continuous-improvement record for this project. The `## Active Lessons` digest below is
refreshed only by the `kaizen` skill's Apply Mode, on the apply-capable branch. Other AKILI
commands read only this table — keep it at 10 rows or fewer. Per-retrospective entries
live in `docs/specs/kaizen/`, one file per spec.

## Active Lessons

| ID | Lesson | Source Spec | Severity | Target | Standardized In | Status |
|---|---|---|---|---|---|---|
| KZ-results--program-full-names-labels-1 | The scoped lint command recorded for the client is wrong (no ESLint v9 flat config), producing false "lint passed" reports | results/program-full-names-labels (+ 9 recurrences: changes/kp-project-strict-filter, changes/kp-related-relevance-ranking, changes/portfolio-overview-kpi-breakdown +6 more — see entry file) | High | Product | — | Applied |
| KZ-REH-1 | LOC budgets under-count state-rich Tailwind templates (8-state component ≈ 2x a naive estimate) | changes/reporting-entry-hub (+ 7 recurrences: bilateral/bilateral-review-center-strip-and-phase, bilateral/bilateral-review-ux-polish, bilateral/bilateral-review-viewport-and-table-polish +4 more — see entry file) | High | Product + Methodology | — | Applied |
| KZ-MRF-3 | Two agent sessions on one worktree silently rebuild/clobber files from stale copies — git has no conflict marker across editors in the same tree | changes/mass-reporting-flow (+ 5 recurrences: notifications/inbox-paginated-load, changes/my-work-board, bugfix/kpi-count-reconciliation +2 more — see entry file) | High | Methodology | — | Applied |
| KZ-OAH-1 | A mockup's canvas width is not the surface's real width — a fixed px grid track transcribed literally starves the column at real content widths, and no automated gate can see it | changes/overview-aow-progress-hero, changes/aow-identity-column-starvation, changes/overview-aow-cross-filter | High | Product | — | Applied |
| KZ-results--intermediate-outcome-aow-visibility--target-tooltip-1 | A design decision asserted an existing shared component "already does X" without verifying it against that component's own source | results/intermediate-outcome-aow-visibility--target-tooltip, bilateral/rejected-result-correction, bugfix/stale-bundle-refresh-prompt | High | Product | docs/specs/general-setup/design.md (§12 Design Decisions) | Applied |
| KZ-BOR-1 | A spec can be approved, implemented and reviewed entirely inside its own bubble while contradicting a client hard UI rule that landed a week earlier | bilateral/overview-redesign, changes/phase-management-redesign | High | Product | — | Applied |
| KZ-notifications--bell-quick-inbox-2 | The local stack is documented as disposable, but the local server env points at a shared LAN database and the production mailer queue | notifications/bell-quick-inbox, changes/phase-management-redesign | High | Product | docs/infrastructure.md §6 | Applied |
| KZ-changes--kp-related-relevance-ranking-2 | A response flag describing what the server did was computed in a second place from the code that actually did it — two decision sites can disagree | changes/kp-related-relevance-ranking, bugfix/kp-related-factor-score | High | Product + Methodology | — | Applied |
| KZ-changes--portfolio-overview-revamp--w3-projects-section-2 | Test LOC in this spec family runs about 2x the naive estimate; budget from the sibling's measured ratio, not a fresh guess | changes/portfolio-overview-revamp/w3-projects-section, changes/portfolio-overview-revamp/global-filters | High | Product | — | Applied |
| KZ-bugfix--lead-center-full-catalog-1 | Jest/`ts-jest` verification does not catch Angular-build-breaking TypeScript errors on typed DTO/model field assignments — a task list naming only `jest` + `lint` can pass 169/169 on code that doesn't compile | bugfix/lead-center-full-catalog, changes/bilateral-science-program-filter | High | Product + Methodology | — | Applied |

## Entries

Per-retrospective entries live in `docs/specs/kaizen/`, one file per spec. This project's digest
was first created 2026-12-15 (apply pass ahead of release v2.48.0) — there is no legacy
`## Entries` history to freeze.
