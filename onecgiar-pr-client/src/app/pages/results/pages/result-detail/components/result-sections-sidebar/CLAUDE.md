# result-sections-sidebar

**Verified:** 2026-11-30 · feat/ppu-admin-unsubmit-in-qa · validation W-9: QA-lock notes rewritten (the server also blocks; admin exception); prior PAU-T-5: for a global admin `lockedByQa` and `aiReviewDisabled` skip the util and the `in_qa` global branch (DD-7b); `showAdminQaNotice` (copy in `internationalization/result-sections.copy.ts`) replaces the non-admin QA notice; prior: 2026-11-03 · qa-development-2026-ss · quick/impact-section-order: P25 type 9 rail order is now General, Contributors, Geo, Impact level info, Evidence (array order in `resultDetailRouting`); prior: 2026-10-31 · qa-development-2026-ss · spec `results/impact-results-reporting/result-detail-impact` IRD-T-7: `resultTypeName` runs through `resultTypeDisplayName` ONLY when `isP25ImpactResultSignal()` (P25 type 9 reads `Impact result`; every other type/portfolio keeps its DB name); prior: 2026-09-22 · branch yzuniga/p2-2385-ai-review-kp · P2-2385 (AI review opens to Knowledge Products); prior: 2026-09-03 · branch qa-development-2026 · 6963df5af

## Qué es
Segundo riel (240px, blanco) del detalle de resultado: identidad (Result code #, type, status
pill), lista de secciones con su green check, barra de progreso y los tres botones de nivel
resultado (AI review / Submit / Unsubmit). Reemplaza al `panel-menu` legacy y al subárbol de
secciones que vivía dentro del nav oscuro. Code, type y status se movieron aquí desde la tira
del header para que no desaparezcan al scrollear el formulario.

## Contrato
- `ResultSectionsService` (`providedIn: 'root'`) es **el dueño de todo el estado** de esta carpeta.
  El componente es solo template: no calcula nada, solo `inject()` + bindings.
- Estado que NO es suyo, solo lo lee:
  - `DataControlService.currentResult` / `.green_checks` / `.greenChecksString()` / `.myInitiativesList`
  - `FieldsManagerService.portfolioAcronym() / isP25() / isP22()` — filtra la lista de secciones
  - `GreenChecksService.submit` — habilita Submit y AI review
  - `RolesService.isAdmin` — escape del gate de membresía
  - `RolesService.readOnly` — **write lock**: oculta AI review (ver trampa P2-3558)
  - `ApiService.globalVariablesSE.get?.in_qa` — **switch global** de la ronda de QA
- Escribe en: `SubmissionModalService.showModal`, `UnsubmitModalService.showModal`, `AiReviewService.onAIReviewClick()`.
- Selector: `<app-result-sections-sidebar />`, standalone, OnPush.

## Dónde se usa
- `src/app/pages/results/pages/result-detail/result-detail.component.html:6` — único host del componente.
- `…/components/section-bottom-bar/section-bottom-bar.component.ts:60` — **comparte el servicio**
  para "Section N of M". Por eso `currentIndex`/`navigableCount` viven en el servicio y no en el host:
  dos contadores independientes se desincronizan en cuanto cambia el filtro de portafolio.
- `…/result-detail/panel-menu/` — pantalla LEGACY. Sigue en el repo, declarada en `result-detail.module.ts`
  pero **sin template que la use**. Es la referencia de comportamiento, no código vivo.

## Trampas (⚠️ = ya rompió algo)
- ⚠️ **P2-3558 — AI review is a WRITE action, and it ignored the write lock.** Applying a proposal
  rewrites title / description / innovation short_title (`src/api/ai/ai.service.ts` `saveChanges`)
  and validating an impact area rewrites the DAC tag + `result_impact_area_score`
  (`updateDacScore`). Both `showAiReview` and `aiReviewDisabled` now read `RolesService.readOnly` —
  the canonical lock, which also hides the save bar (`save-button.component.html:1`) and the bottom
  bar (`section-bottom-bar.component.ts:118`). It fires on a **closed phase**
  (`current-result.service.ts:37-41`, `is_phase_open === 0`), a **non-member**
  (`roles.service.ts:129-131`), a **discontinued** result outside types 7/2, an **AVISA** result and
  a **closed platform** — every one of which coexists with `status_id == 1`.
  🛑 **And the client is the ONLY enforcement**, same as the QA rule below: `ai.controller.ts` carries
  no `@UseGuards` and `api/ai/*` only passes `JwtMiddleware` (`app.module.ts:139-153`) — a valid
  token is all the server asks for. It never checks role, membership or phase. Delete this gate and
  nothing stops the write.
- 🛑 **Hotfix 16-Oct-2026 — Knowledge Products are OFF again.** P2-2385 (below) reached production
  unapproved and the AI service does not evaluate KPs yet. `showAiReview` hides the button for type 6
  and `onAIReviewClick()` returns early for a KP, both behind ONE switch,
  `AiReviewService.knowledgeProductsEnabled = false`. Turn it on only once the AI service supports KPs.
- ⚠️ **P2-2385 — `showAiReview` no longer filters by result type** (dormant while the switch above is off). It used to carry
  `result_type_id != 6`, which hid the button for Knowledge Products because their title and
  description are auto-synced from CGSpace. A KP reporter still owns the Impact Area (DAC) tags, so
  the button is now offered for EVERY type and the narrowing moved one layer down, into
  `AiReviewService.onAIReviewClick()`: for a KP it skips `GET /api/ai/result-context/{id}`, leaves
  `currnetFieldsList` empty and never `POST`s a proposal, so the dialog offers impact areas only.
  🛑 The restriction is in the SERVICE on purpose — hiding the cards in the template would still
  have generated and persisted a title/description proposal for the KP. Do not re-add a type
  allow-list here: every type is allowed today and a list would silently hide the button for the
  next one added.
- 🛑 **Do NOT add a `phase_year` gate to the AI review.** The backend is phase-agnostic:
  `src/api/ai/**` has zero phase/version/portfolio branches and keys everything on `result_id` (the
  per-phase row) or `session_id`; its only phase-aware dependency,
  `results.service.ts` `getTocMetadata(..., phaseYear)`, takes the year from the viewed result's own
  version. What closes an old phase to the button is `is_phase_open`, not the year — and a
  **portfolio** gate would be worse still: 2025 and 2026 phases share portfolio P25.
- ⚠️ **P2-3434 — Unsubmit perdió sus dos guardas al revampear** (regresó P2-328 y P2-383).
  El legacy envolvía **Submit Y Unsubmit** en el mismo gate de rol
  (`panel-menu.component.html:65-69`) y deshabilitaba Unsubmit en QA (`:88`). El revamp conservó
  el gate solo en Submit. Arreglado extrayendo `canChangeSubmission` y `lockedByQa`, privados y
  compartidos por los dos botones: **cualquier regla nueva de submisión va ahí, no duplicada por botón.**
- ⚠️ **El servidor también bloquea QA.** El unsubmit refusa un resultado In QA con 409
  (`ResultRepository.unsubmitUnlessUnderQaReview`) salvo para un admin global activo
  (`isActiveGlobalAdmin`, `shared/constants/qa-review-lock.constant.ts`; spec
  `quality-assurance/ppu-admin-unsubmit-in-qa`). El cliente solo decide la UI; quien manda es el servidor.
- ⚠️ `lockedByQa` bloquea si el util `isResultLockedByQaReview(result, rolesSE.isAdmin)` dice
  bloqueado (In QA en fase abierta) **o** si `currentResult.inQA` y `globalVariablesSE.get?.in_qa`.
  Para un **admin global** ambas ramas se saltan (DD-7b): Submit/Unsubmit/AI review libres y aviso
  de admin (`showAdminQaNotice`) en vez del aviso de QA. Sin flag de admin = bloqueado (falla cerrado).
- `validateMember()` devuelve `6` = **no puede** (rol `Member`, o la iniciativa del resultado no está
  en su lista). Números mágicos heredados del legacy; se mantienen para que los dos archivos se lean igual.
- Botón deshabilitado ≠ oculto: el aviso "This result is part of a QA process…" se imprime **debajo**
  del botón gris. Si algún día se oculta el botón, hay que quitar también el aviso o queda huérfano.
- `sections()` devuelve **copias** (`{ ...o }`). No escribir `validation` sobre `resultDetailRouting`:
  esos objetos son un singleton del router y la mutación filtraba los checks de un resultado al siguiente.
- El `<aside>` usa `h-full`, **no** `sticky top-0`: sticky mide solo su propio contenido y la regla
  derecha se cortaba a media página. Quien da sentido al `100%` es `.rd_layout` en `result-detail.component.scss`.

## Tests
`npm run test src/app/pages/results/pages/result-detail/components/result-sections-sidebar/result-sections.service.spec.ts`
El gating vive en `describe('actions gating')`; los casos de P2-3434 están marcados con el ticket.
El filtro de portafolio tiene **dos guardas simétricas** (`result-sections.service.ts:66-67`) y ambas
están cubiertas en `describe('sections')`: P25 esconde las secciones P22 y P22 esconde las P25.
Al tocar ese filtro hay que mover **los dos** fixtures, no solo el P25 (que es el del `beforeEach`).
