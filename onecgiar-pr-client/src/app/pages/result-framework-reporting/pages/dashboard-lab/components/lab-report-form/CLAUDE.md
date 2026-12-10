# lab-report-form

**Verified:** 2026-12-10 · feature/itsm-2132-kp-title-word-limit · bugfix/kp-repo-title-word-limit KTW-T-1 (ITSM-2132: KP titles exempt from the 30-word cap — see missingFields) · prior: 2026-11-05 · cursor/pt-empty-notice-both-sides-fcf5 · INC-167646 (empty notice also drops a same-category example named before such as) · prior: 2026-11-05 · cursor/pt-empty-typology-notice-fcf5 · INC-167646 (empty/preparing PT notice names the indicator category instead of assuming a knowledge product) · prior: 2026-11-05 · cursor/inc-167646-pt-metadata-handle-badge-878d · INC-167646 (readiness 0-9 and a delivered global/regional scope fill for review; CGSpace title search proposes one verified handle and does not sync it) · prior: 2026-10-31 · qa-development-2026-ss · results/impact-results-reporting/sp-reporting-entry IRE-T-5 (impact mode re-verified) · prior: 2026-10-30 · qa-development-2026-ss · spec `results/impact-results-reporting/sp-reporting-entry` IRE-T-3 (impact mode, uncommitted at stamp time — see Impact mode) · prior: 2026-10-20 · JuankCadavid/pt-client-feedback (PT tester feedback: pick is a required step on the PT tab, temporary-evidence checklist items, PT `notice` in empty/preparing — see Entry modes) · prior: 2026-10-19 · JuankCadavid/pt-prefill-geo-ia (`PTB-R-18b`: PT geography → PRMS focus + impact-area scores in `progress_tracker_prefill` — see Entry modes) · prior: 2026-10-19 · JuankCadavid/pt-prefill-partners (`PTB-R-18a`: PT prefill of contribution / centers, links + matched partners in `progress_tracker_prefill`, Pending checklist — see Entry modes) · prior: 2026-10-19 · JuankCadavid/pt-badge-texts (`empty` headline per template `fallback_reason`) · prior: 2026-10-15 · JuankCadavid/pt-ux-partial-fields (PT partial/slow answers: states `preparing` / `still_working`, Check again, one auto retry; read-only proposal detail blocks — see Entry modes); prior: 2026-10-13 · qa-development-2026-ss · spec `results/program-full-names-labels-part-2` PF2-T-6: ToC-branch Science Programs select binds `optionLabel="sp_label"` and the Other(s) sentinel carries `sp_label` (`short_name` is no longer searchable there: pr-multi-select has no separate filter field); prior: 2026-10-13 · qa-development-2026-ss · spec `results/program-full-names-labels` PFN-T-3 (P/A options carry `sp_label` = `CODE - Name` via `withScienceProgramLabel` in `loadInitiatives()`; both `otherScienceList()` selects use `optionLabel="sp_label"`; `scienceChipLabel` uses `scienceProgramLabel`; selected values (`id`) unchanged) · prior: 2026-09-22 · JuankCadavid/progress-tracker-pull-bridge (spec `changes/progress-tracker-pull-bridge/progress-tracker-results-browse`, PTB-T-1–T-7: third entry mode `progress-tracker`, `app-pt-results-browse`, Create-and-continue-only for PT picks, short tab labels Browse/Manual/Tracker under a 640px container); prior: 2026-09-11 · qa-development-2026-ss (spec `changes/emerging-creation-hide-indicator-ui`, EHU-T-1: Card 2 + the ToC-attribution note are gated behind `!isEmerging()` — see "Trampa: Card 2/Card 3 comparten un solo `@if`" below); prior: 2026-09-11 · qa-development-2026-ss (spec `bugfix/emerging-contribution-not-required`, ECN-T-1: `missingFields()` no longer requires `contribution_to_indicator_target` when `isEmerging()` is true); prior: 2026-09-10 · qa-development-2026 · 2a4d965e9 (KPM-T-8, spec `changes/kp-multi-repository-browse`: Browse tab is now `Browse repositories`, live across CGSpace/MELSpace/WorldFish); prior: 2026-09-09 · qa-development-2026-ss · b1ca9ef1f (ERC-T-2); prior: 2026-09-05 · qa-development-2026 · b2d5f1c31 · also 2026-10-13 · JuankCadavid/pt-center-mapping (PT requests carry the row center — `ptCenter`, see Entry modes)

## Qué es
El formulario de creación de resultado que vive **dentro del aside** (`indicator-drawer`). Copia
input-driven de `aow-hlo-create-modal`: mismos campos, mismas reglas, sin `app-pr-dialog` y sin leer
`EntityAowService`. El modal sigue sirviendo todas las demás entradas.

## Contrato
```
inputs   tocNode · indicator · initiativeId (required) · programCode · emergingMode · emergingCategory
         columns (1|2) · canReport (gate del botón) · fundingSource ('w1w2' | 'w3bilateral')
outputs  created · dirtyChange
signals  canSave · currentResultIsKnowledgeProduct · needsResultLevelChoice · chosenResultLevelId
         needsCategoryChoice · categoryUnavailable · resultTypes · kpEntryMode
         ptDraft (Progress Tracker pick; null until the user chooses a proposal)
```
- Payload: **no se arma aquí** → `create-result-payload.util`. Handle: **no se valida aquí** →
  `kp-handle.validator` (ambos en `../../../../shared/report-result/`).
- Catálogo de categorías: `ResultLevelService.resultLevelListSig` (signal).
- `emergingMode=true` arma sin indicador ni categoría preseleccionada. Primero se elige
  Output/Outcome desde `ResultLevelService.outputOutcomeLevelsSig`, luego la categoría; el phase
  sigue siendo `dataControlSE.reportingCurrentPhase` y no hay selector local.
- **Dónde se usa:** `../indicator-drawer/indicator-drawer.component.html:69` — tab `report` del aside.

## Trampas (⚠️ = ya rompió algo)
- ⚠️ **Sin ToC (`tocNode: null`, emerging), el desplegable primario de Centers/Science Programs
  DEBE apuntar a `otherCentersList()`/`otherScienceList()` (catálogo completo), no a
  `dropdown1Options()`/`dropdown1ScienceOptions()`.** Estos últimos SIEMPRE incluyen el centinela
  `Other(s)`, así que sin la rama el usuario veía un desplegable con UN SOLO elemento ("Other(s)")
  y tenía que abrirlo para llegar al catálogo real (P2-3554-adjacent, spec
  `bugfix/emerging-result-contributor-catalog` ERC-T-2 — pivot desde `ERC-T-1`, que arregló
  `aow-hlo-create-modal.component.ts` pero ese ya no es el entry point vivo de "Report emerging
  result"). Los computeds `hasReferenceCenters`/`hasReferenceScience`
  (`this.tocCenters().length > 0` / `this.tocSciencePrograms().length > 0`) son el switch de rama
  en el template; el bloque secundario "Other(s)" queda doblemente gateado
  (`hasReferenceX() && showOtherX()`) para que no pueda renderizar en la rama sin ToC.
- ⚠️ **`isStatic` es lo que mantiene un campo editable, no `editable`.** `editable` está declarado
  en `pr-input` pero **nunca se lee** en su plantilla (solo `pr-select` lo usa). Y
  `RolesService.readOnly` vale `true` por defecto, así que sin `[isStatic]="true"` el campo se pinta
  como texto plano. Pasó con el handle: **ningún knowledge product se podía reportar**.
- ⚠️ **Para BLOQUEAR el título de un KP se usa `[disabled]`, no `[readOnly]`.** Con `isStatic` en
  `true`, la expresión de `pr-textarea` (`(readOnly() || rolesSE.readOnly) && !isStatic()`) es
  siempre `false` → `readOnly` es inerte. Y quitar `isStatic` bloquearía el título en **todas** las
  categorías. `[autogenerate]` acompaña para que el contador avise en vez de marcar error.
- ⚠️ **`app-pr-multi-select` necesita `optionValue`**: es la clave de identidad en
  `pr-multi-select.component.ts:355`. Sin ella `undefined == undefined` → `indexFind` es `0`
  siempre → **cada clic borra el elemento 0** en vez de añadir, y el centinela `Other(s)` no entra
  nunca cuando el ToC precarga centros. Centros usan `optionValue="code"`.
- ⚠️ **El catálogo de categorías se lee de un SIGNAL.** `ResultsListFilterService.filters` es un
  objeto plano: leerlo desde un `computed` memoiza la primera lectura vacía y **350 indicadores sin
  categoría quedan imposibles de reportar**. Inyectar `ResultLevelService` además garantiza que la
  carga se dispare (la lanza su constructor).
- ⚠️ **Emergente sin categoría necesita el flag explícito `emergingMode`.** `emergingCategory=null`
  por sí solo es el camino planned vacío y no arma el formulario. El nivel elegido es estado local;
  al crear se entrega al payload canónico junto con la categoría que el usuario ya escogió, sin
  `indicator` ni `toc_result_id`.
- ⚠️ **Cambiar de categoría saliendo de Knowledge product limpia `mqapJson`, `handler` y título**
  (`onCategoryChange`) — sin eso se envía metadata de KP bajo otro tipo y el servidor la descarta sin
  avisar. `result_level_id` nulo → `categoryUnavailable()`: se dice que no se puede determinar, en
  vez de pintar un desplegable vacío.

## Layout — alineado al diseño (2026-08-21)
Encabezado de sección `The result`, campos apilados a ancho completo, y **cada campo multivalor
muestra su selección como chips con `×` debajo del control**. Footer sticky con el contador
`N fields left before you can create` + `Cancel` + `Create and continue`.

- `missingFields()` **es** el contrato de obligatoriedad: categoría (solo si el indicador no la
  trae), título, handle (solo KP) y **contribución**. `canSave()` no es más que
  `missingFields().length === 0`.
- **Cap de 30 palabras: los KP están exentos (ITSM-2132, spec `bugfix/kp-repo-title-word-limit`).**
  El título de un KP viene del repositorio y es read-only, así que `titleExceedsCap` =
  `!currentResultIsKnowledgeProduct() && titleWordCount() > 30`. Lo leen la rama no-impacto de
  `missingFields()` y el focus helper. El modo impacto y los bindings de plantilla siguen leyendo
  `titleWordCount()` crudo a propósito. Un KP con título largo ahora también se auto-crea tras Sync.
- ⚠️ **`Contribution to indicator target` pasó a ser OBLIGATORIO** — el diseño lo marca con `*` y
  antes se podía crear sin él. Un `0` cuenta como respondido; vacío o nulo, no.
  **Excepción: en modo emergente (`isEmerging()` true) el check se salta entero** — sin ToC/indicador
  no hay meta; el campo sigue visible/editable (spec `bugfix/emerging-contribution-not-required`, ECN-T-1).
- Los cinco multivalor usan `app-pr-multi-select` (no `pr-filter-multiselect`): su trigger conserva
  el placeholder del diseño en vez de sustituirlo por `N selected`, y los chips ya dicen qué hay
  elegido. Claves: centros `code`, science programs `id`, bilaterales **`project_id`**.
- No pasar `selectedLabel`: inyecta una línea gris `Description: Center(s) selected (N)` que el
  diseño no tiene y que duplica los chips.

## Desviaciones conocidas del diseño
- Chevron de desplegables y formato del contador: chrome compartido de `custom-fields/pr-multi-select`, no un retoque local. `Saved 2s ago` **no se pinta**: no hay autoguardado y fingirlo mentiría sobre el estado.

## Trampa: Card 2 / Card 3 compartían un solo `@if` (spec `changes/emerging-creation-hide-indicator-ui`, EHU-T-1; amended by PTB-T-3/T-5)
- ⚠️ Card 2 y Card 3 vivían bajo el MISMO `@if (!currentResultIsKnowledgeProduct() || kpEntryMode()
  === 'manual' || createResultBody().handler) { ... }`. Se **partió en dos `@if` independientes**,
  pero son **asimétricos — no los trates igual**: el de Card 2 (`!isEmerging() && (...)`) cierra
  justo tras su `</section>`. El de Card 3 (condición original, sin `isEmerging()`) **sigue abierto**
  hasta el final del `<form>` — envuelve además `autoCreateHint` y el footer sticky `Create and
  continue`, y es dueño del `@else` (footer Cancel-only de modo browse). `!isEmerging()` NO puede ir
  en esa condición ni cerrarse tras `</section>`: cualquiera de las dos huérfana el `@else` y borra
  el footer de creación en modo emergente.
- ⚠️ **Progress Tracker pick (`ptDraft()`)** extends the same reveal OR on **all three** sites with
  an identical `|| ptDraft()` term (PTB-T-5). Keep the three sites identical. A PT pick never
  auto-creates a KP result: while `ptDraft()` is set, handle Sync validates without calling
  `autoCreateIfKnowledgeProduct()`; creation stays on **Create and continue** only (`PTB-R-11`).
- Solo `toc-attribution-note` (dentro de Card 3) se gatea tras `!isEmerging()`; los `<select>` debajo
  quedan siempre incondicionales.
- El número del header de Card 3 (`{{ isEmerging() ? '2' : '3' }}. Collaboration & Attribution`) es
  reactivo: con Card 2 oculta, Card 3 pasa a ser la 2ª tarjeta visible. Card 1 nunca cambia su "1.".

## Entry modes (`kpEntryMode`)
`KpEntryMode` here is `'browse' | 'manual' | 'progress-tracker'` (this file only — siblings keep
their own unions; do not widen them). Defaults: KP → `'browse'`; non-KP → `'manual'`; emerging →
no switcher and no PT panel.
- **KP:** three tabs — Browse repositories · Manual entry · Progress Tracker (narrow container
  <640px short labels: Browse · Manual · Tracker, full names on `aria-label`/`title`).
- **Non-KP:** two tabs — Manual entry · Progress Tracker (no Browse).
- **Browse repositories:** live (`kpBrowseEnabled = true`). CGSpace/MELSpace/WorldFish via
  `app-kp-cgspace-browse`. `onCgspaceItemSelected` sets `selectedKpRepository` and the banner
  names the real repo.
- **Progress Tracker:** lazy-mounts `app-pt-results-browse` on first open, then `[hidden]`-retains
  it (`PTB-R-22`). Fetches through `ResultsApiService.GET_progressTrackerResults` on the PRMS
  origin only. "Use this result" pre-fills via `onPtResultSelected` / `ptDraft` and does **not**
  POST. Banner "Drafted from Progress Tracker proposal" stays visible outside every `[hidden]`
  panel. Provenance goes in `buildCreateResultPayload` as `progress_tracker_provenance`; the draft
  text goes to `result.description` and `toc_progressive_narrative` carries only the origin note.
  An envelope with `generated_by.mode === 'template'` renders as "nothing to propose" (`empty`) —
  unless `fallback_reason` is `preparing`/`live_drafting_busy`/`live_draft_in_progress`, or
  `preparation.retry_after_s` is set, or the answer is partial with nothing in it: then `preparing`
  (Check again, disabled for `retry_after_s`, clamped to 300 s).
  The `empty` headline (`emptyMessage`) explains `no_reportable_results` / `no_readable_original_evidence`
  (template mode only, `PT_EMPTY_MESSAGES`); any other reason keeps the generic "nothing to propose".
- **Partial / slow (2026-10-15):** `generated_by.complete === false` or `more_results_expected`
  shows `generated_by.notice` + Check again above the proposals. **Check again bumps `reload`, part
  of the request key** — the retained panel otherwise never re-fetches the same KPI. An
  `unavailable` (or transport error) that took ≥ 20 s, or an HTTP 504, is a timeout → spinner stays,
  ONE auto retry after 8 s (never on a manual Check again), then `still_working`. No client
  timeout exists anywhere (interceptor, `results-api.service`); the real ceiling is API Gateway 29 s.
- **Proposal detail blocks (2026-10-15, display-only, `PTB-R-18`):** geography (`geo_scope.level`,
  countries with ISO + amber mark when `match_status !== 'matched'`, regions, subnational text),
  partners (In / Not in CLARISA badge; no badge without `match_status`), impact areas (0/1/2 →
  Not targeted / Significant / Principal, justification in a `<details>`), evidence links (http(s)
  only via `isSafeHttpUrl`, `target=_blank rel=noopener`). All normalized in `toProposal()`;
  absent blocks (2-oct PT build) render nothing. Gender split, unmatched names, justifications and
  `match_status` never travel — candado (allowlist) in `lab-report-form.component.spec.ts`. Layout gate:
  `pt-results-browse.details.cy.ts` (704px / 640px asides; its long-token fixture must stay wider
  than the column or the gate goes vacuous).
- **Prefill + matched partners (2026-10-19, `PTB-R-18a`, amends `PTB-R-18`):** all mapping lives in
  `pt-prefill.util.ts` (pure). PT `policy` per field: `apply`/absent prefills, `suggest` → checklist.
  Contribution only into an EMPTY field (not for KP); centers are additive (ToC → primary list,
  others via `Other(s)`) after awaiting `preselectCentersP`. `undoPtPrefill()` takes back only what
  the previous pick added and the user did not change (re-pick / Change proposal). Links (http(s),
  dedupe, ≤6) + `matched` partners with `clarisa_id` go as `progress_tracker_prefill` (sibling of the
  closed provenance DTO); server `ProgressTrackerPrefillService` saves them best-effort
  (`is_predicted = true`, no delivery type). `ptPendingChecklist()` renders under the banner; after
  create it becomes a persistent `alertsFe` alert (HTML-escaped via `escapePtHtml` — the alert
  injects `description` as HTML) plus `response.progressTrackerPrefill.partners_skipped`.
- **Geography + impact areas (2026-10-19, `PTB-R-18b`):** `ptGeographyPlan` maps `geo_scope.level`
  to a PRMS focus (global 1 · regional 2 · multi/national 3 · sub-national 5 only with CLARISA-coded
  areas, else 3 · unknown nothing) with `matched` countries only; `scope_level: none` + countries →
  3. `ptImpactAreaPlan` sends 0/1/2 per tag (server writes tag id = score + 1). `suggest` or a
  `["KPI"]`-only provenance still fills, plus a "Review the suggested …" checklist item. The server
  writes only into an empty geography / `NULL` tag column; `ptPrefillOutcomeItems` puts back in
  the post-create alert whatever it did not apply. Full table: spec `requirements.md` `PTB-R-18b`.
- **Pick required + PT notice (2026-10-20, tester feedback):** cards show a steps hint, "Use this
  result" filled / "Selected ✓" on the pick (`selectedResultKey` = `ptDraft()?.result_key`, so
  Change proposal clears it). `proposalsAvailable` feeds `ptProposalCount`; `ptPickRequired()` (PT
  tab + proposals + no pick) makes `onFormSubmit`/`createResult` refuse and show
  `pt-pick-required-message` — Manual entry is untouched. `empty`/`preparing` show
  `generated_by.notice` (else `preparation.no_results_reason`) as text, "Progress Tracker says:".
  When that sentence is the stock "No knowledge product … don't count" notice, `alignPtEmptyNotice`
  names `expectedResultTypeLabel` and drops every "don't count" example of the indicator's own
  category, whether PT names it before `such as` or inside that list (INC-167646). A missing or
  unrecognised category leaves PT's sentence unchanged. The empty headlines stay generic.
  Checklist adds "Temporary evidence" (when links are saved — server prefixes their description,
  `shared/constants/progress-tracker-evidence.constants.ts`) and one item per evidence without a link
  (`Temporary evidence not saved` — not an Evidence row; INC-167646). A DOI or other non-repository
  `knowledge_product_handle` is rejected before Sync (`pt-handle-rejected`).
  Successful create calls `rememberPtUnsavedEvidence` (sessionStorage); result-detail shows that list until dismiss. Browser session only.
- **Center (2026-10-13):** PT keeps one KPI per (indicator, center), so the request carries the
  row center: `ptCenterOptions()` = the row `center_acronym`, else the deduped
  `targets_by_center.centers[]`. One option → `ptCenter()` uses it; several → an `app-pr-select`
  ("Center you report for") above the panel sets `ptChosenCenter` and `app-pt-results-browse`
  waits (`awaitingCenter`, state `choose_center`, no fetch); none → no center sent.
- Geometry gate: `lab-report-form.tabs.cy.ts` (rendered rects, not classes). Pre-existing footer
  bleed at narrow widths is gap `PTB-G-4`, not asserted.

## Impact mode (2026-10-30, spec `results/impact-results-reporting/sp-reporting-entry`, IRE-T-3)
- Input `impactArea: ImpactArea | null` (`isImpact`); NOT `emergingCategory` (IRE-DD-4). The whole form
  body is `@if (isImpact()) { area block + title + footer } @else { …everything else, untouched }`, so
  no hidden block can leak. `missingFields()` = title rule only; `canSave` unchanged (+ `canReport`, not
  `creatingResult`); the impact Save button is truly `[disabled]="!canSave()"`.
- `createResult()` only swaps the body (`buildImpactCreateResultPayload`, no `indicators`); the POST and
  the success (`showCreatedAlert` + navigate with `phase`) / error (`reportResultError`, drawer stays) path
  are shared (IRE-DD-6). The re-arm effect only `resetForm()`s in impact mode (no catalogues loaded).
- Gate: `lab-report-form.component.impact-mode.spec.ts` (real template, unlike the main spec).

## Pendiente / Coming soon
- `fundingSource` existe pero solo vale `'w1w2'`: hueco para las secciones bilaterales (P2-3352 /
  P2-3341 / P2-3353). No añadir `Contribution %` ni `Primary contributing SP` aquí.

## P2-3420 — link to a QA'd Innovation Development result (English, per the repo rule)
Shown only for an **Innovation use** category (`result_type_id === 2`) from the **2026 phase**
onwards, directly below the result title. 🛑 The gate is `showsInnovationLinkQuestion()`
(`shared/services/global/qa-innovation-development-results.service.ts`) — a PHASE-year threshold,
never `isP25()`.

- `missingFields()` stays the requiredness contract: a "Yes" with no innovation chosen adds
  `Linked Innovation Development result`, which blocks `Create and continue`. "No" (default) never blocks.
- The answer goes into `buildCreateResultPayload({ hasInnovationLink, linkedResultId })` and lands
  **inside** `result` in the body — the server persists it during create. ⚠️ Chaining the
  innovation-use PATCH afterwards does not work (needs an `innovation_use_level_id` not yet assigned).
- Options come from `QaInnovationDevelopmentResultsService`; `display` (`[Result ID] - [Result
  Title]`) is precomputed because `pr-select` only searches `optionLabel`. Changing category resets the answer to "No".

