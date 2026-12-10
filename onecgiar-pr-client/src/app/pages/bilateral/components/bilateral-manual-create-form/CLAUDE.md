# bilateral-manual-create-form

**Verified:** 2026-12-10 · `bugfix/kp-repo-title-word-limit` KTW-T-2 (ITSM-2132: cap de 30 palabras solo para título editable) · prior: 2026-12-03 · `bilateral/manual-create-drawer` (BIL-MCD-T-3…T-5, T-7)

## Qué es
Formulario de creación manual dentro del drawer: nivel, tipo, título (gauge 30 palabras),
validación de unicidad, KP browse/manual, footer RFUX.

## Contrato
- **Inputs:** `creating` (boolean).
- **Output:** `create` → `BilateralManualCreatePayload` `{ levelId, typeId, title, handle? }`.
- **Layout:** cuerpo scroll (`.bmcf-scroll`) + footer fijo (`.bmcf-footer`) — el shell del drawer
  no debe añadir otro footer.
- **Title gate:** debounce 500ms → `GET_checkTitleUniqueness` + `GET_depthSearch` con
  `resolveLegacyTypeForDepthSearch`. Duplicado exacto bloquea create; similares son informativos.
- **KP (type 6):** tabs Browse / Manual, `KpCgspaceBrowseComponent`, MQAP sync → título read-only
  cuando `kpHandleSynced()`.
- **Cap de 30 palabras (ITSM-2132):** solo para título editable. `titleExceedsCap` =
  `!titleReadOnly() && titleWordCount() > 30` es la ÚNICA fuente: `missingFields()`, clase
  `bmcf-textarea--invalid` y `aria-invalid` lo leen; el gauge se oculta cuando `titleReadOnly()`.
  Editar el handle tras el sync devuelve el título a editable y el cap vuelve a aplicar.
- **Tipo de resultado:** grupo de radios inline (`<fieldset id="bmcf-type-field">`, radios nativos `name="bmcf-result-type"`), sin popover ni overlay; `focusFirstMissingField()` enfoca el primer radio (ITSM-1533).
- **Copy:** `BILATERAL_MANUAL_CREATE_COPY` — templates y `missingFields()` leen de ahí.

## Dónde se usa
- `bilateral-manual-create-drawer-host` — paso `selectedReportingWay() === 'manual'`.

## Trampas (⚠️ = ya rompió algo)
- ⚠️ **El título solo aparece después de elegir tipo** (OQ-3 del spec).
- ⚠️ **`missingFields()` alimenta el chip RFUX** — cualquier nueva validación debe reflejarse ahí
  y en `canCreate()`.
- ⚠️ **No importar `pages/results/*`** — KP browse reutiliza el componente de AoW vía la ruta
  existente en result-framework-reporting.
- `RESULT_TYPES_BY_LEVEL` vive en `pages/bilateral/shared/result-types-by-level.ts` (compartido con
  el wizard legacy).

## Pendiente
- Nada abierto en esta carpeta.
