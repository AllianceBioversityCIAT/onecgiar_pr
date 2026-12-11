# Archive Summary — Web links as AI screening sources (ITSM-1831)

## Document Control

| Field | Value |
|---|---|
| Original spec path | `docs/specs/bilateral/ai-web-link-sources/` |
| Archive path | `docs/specs/archive/2026-12-10-bilateral--ai-web-link-sources/` |
| Archive date | 2026-12-10 |
| Branch | `feature/itsm-1831-ai-web-link-sources` (spec branch, not apply-capable; shared-file items wait for `staging`) |
| Ticket | ITSM-1831: customer reply sent, **Resolved** 2026-12-10 |

## Final Status

**Shipped and archived.** Live in PROD (reporting.cgiar.org) through release PR #820 (`staging → master`). Tasks 9/9 `[x]`. Tests PASS. Validation **WARN, archive-ready** (re-validated after AWL-T-9, `d03b5a281`). No FAIL is open.

## Requirements Delivered

| Area | Delivered |
|---|---|
| Input (R-1, R-15) | A "Web links" block on the AI upload screen, up to 6 sources shared with files and text, plus client checks |
| Safety (R-2, R-3, R-12) | SSRF guard: http/https only, public unicast addresses only, every redirect hop re-checked, no proxy, URL never logged (host only) |
| Fetch (R-4, R-5, R-20) | 10 s per link and 20 s per batch, 5 MB per page (25 MB for PDF), `html-to-text` v9 extraction |
| Refusal (R-6) | `400 WEB_LINKS_REFUSED` with a reason per link and save-as-PDF guidance. Nothing partial is stored |
| Rate limit (S-1) | `429 WEB_LINKS_RATE_LIMITED` at 5 link jobs per 10 minutes (counts created jobs only, S-1a accepted) |
| Mining and drafts (R-7..R-11, R-14) | Snapshots go into the mining keys. Drafts carry `WEB_LINK` evidence, shown with link anchors |
| Promotion (AC-6) | A promoted link becomes a Link Evidence (`is_public`, not SharePoint) |
| Privacy (DD-7) | Response projections keep snapshot keys away from the client |

## Files Changed Summary

38 code files, +4,850 / −35 (tests included). Main pieces:

| Layer | Files |
|---|---|
| Migration | `1794100000000-AWL-BilateralAiWebLinks.ts` (`web_links` json, `source_url` varchar 2048; nullable, reversible) |
| Server, new | `services/web-link/web-link-guard.ts`, `services/bilateral-ai-web-link.service.ts` |
| Server, changed | `bilateral-ai.service.ts`, `bilateral-ai-evidence-transfer.service.ts`, `bilateral-ai-file-storage.service.ts`, `bilateral-ai-notifications.service.ts`, controller, DTOs, entities, `bilateral.module.ts`, `package.json` (`ipaddr.js` ^2, `html-to-text` ^9.0.5) |
| Client | `bilateral-ai-upload` component, `ai-job-card`, `draft-evidence-list`, job model, interfaces, process copy |
| Docs | `bilateral-result-summaries.en.md` change-log row (2026-12-10) |

## Test Evidence Summary

| Suite | Result |
|---|---|
| Server unit and integration | 42 tester tests plus author tests, mutation-verified falsifiers, PASS |
| Client unit | 18 tests, PASS |
| CI | Green on `performance-refactor`, `staging` and PR #820 |
| HITL (AWL-T-9) | prtest: create request takes 1.4–3.5 s; an AQUAMAPS link produced a draft from its content; the draft was promoted to TEST result 10213 with Link Evidence. PROD: wikipedia, cgiar, reliefweb and fao are readable; refusals store nothing |

## Validation Summary

First pass: WARN, with 1 FAIL (change-log row, fixed) and AWL-T-9 open. Re-validation: **WARN, archive-ready**. Every BLOCKED check now has evidence.

## Accepted Warnings Or Follow-Ups

| # | Item | Owner |
|---|---|---|
| 1 | The PRtest container's outbound HTTPS is blocked for most hosts, so TEST does not match PROD | Cristian Gamboa (infra) |
| 2 | Confirm the PROD Node runtime. TEST runs v22.23.4, not the Dockerfile's 20.13.1 | Cristian Gamboa |
| 3 | Delete the T-9 data in TEST: result 10213 and 5 AI jobs on IFPRI N-300053 | Santiago |
| 4 | Remove the temporary IFPRI role from the TEST user | Santiago |
| 5 | S-1a: the rate limit counts created jobs only | Follow-up spec if abuse appears |
| 6 | The `md` breakpoint was never checked; the https redirect hop is proven by source citation only | Accepted |
| 7 | Sites behind a JS challenge (Imperva, e.g. ifpri.org) cannot be read; the answer is "save as PDF" | Product limitation, told to the customer |
| 8 | Judgment INFO items I-7..I-14, I-17, I-18 were not built | `judgment.md`, for a later spec |

## Historical Notes

- `html-to-text` 10.x requires Node ≥ 20.19, so it was pinned to ^9.0.5 because P-12 named Node 14 as a possible runtime (T-3, attempt 2).
- The budget tripwire fired at 773 LOC against ~720. The user approved a rebaseline to ~1,300 LOC and ~15 review rounds.
- The Pivot on AWL-T-9 came from TEST egress failures. Logs refuted the WAF hypothesis, and an in-container `wget` proved an infra cause. PROD egress worked, so the Pivot closed on alternative A.
- By user decision, the code reached PROD before T-9 closed. This was safe because a refused link leaves nothing behind.

## Diagrams

The spec has no `diagrams/` folder, and no baseline diagram slot was made stale.
