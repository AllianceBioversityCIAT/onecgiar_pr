# Spec Family — ITSM-2153 Portfolio Overview adjustments

## 1. Document Control

| Field | Value |
|---|---|
| **Parent spec path** | `docs/specs/changes/itsm-2153-portfolio-overview-adjustments/` |
| **Date created** | 2026-12-10 |
| **Last updated** | 2026-12-10 |
| **Spec-family status** | open |
| **Source proposal** | `./proposal.md` · Jira ITSM-2153 (alliance-ti) |

## 2. Child specs (closed set)

| # | Spec Path | Depends on | Parallel-safe | Status |
|---|---|---|---|---|
| 1 | `changes/itsm-2153-portfolio-overview-adjustments/contribution-requests-export` | none | yes | specified |
| 2 | `changes/itsm-2153-portfolio-overview-adjustments/w1w2-contributing-projects-detail` | none | yes | pending |
| 3 | `changes/itsm-2153-portfolio-overview-adjustments/replicated-innovations-progress` | none (blocked on proposal OQ-3) | yes | blocked |

P2 ("By lead Center") is not a child: reply in the ticket, then `/akili-quick` for a copy rename. If the reporter picks the owner-Center option (OQ-2), adding a child row needs a HITL-approved edit here first.

## 3. Ordering notes

- No child adds a migration or touches `/api/bilateral/*`.
- Child 1 is client-only (data already in `GET portfolio/contribution-requests`). Child 2 adds a server read plus the client list; it touches `projects-block/`, not the contribution-requests block, so 1 and 2 can run in parallel.

## 4. Change log

| Date | Change | Approved by |
|---|---|---|
| 2026-12-10 | Family created from `proposal.md` (Option A) | Santiago Sanchez (owner), in chat |
| 2026-12-10 | Child 1 specified: requirements, design (judgment APPROVED), tasks (2 tasks, ~300 LOC) | Santiago Sanchez (owner), in chat |
