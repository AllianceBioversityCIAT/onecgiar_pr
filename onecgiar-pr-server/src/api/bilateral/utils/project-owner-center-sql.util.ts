// @akili-spec bugfix/itsm-1842-project-owner-center-fallback
import { W3_CENTER_ACRONYM_TO_CLARISA_CENTER_CODE } from '../constants/w3-center-alias.constants';

/** The SQL fragment and flat bound params of the owner-Center alias join. */
export interface OwnerCenterAliasJoin {
  /** `LEFT JOIN … clarisa_center <center> ON <project>.organization_code IS NULL AND (…)`. */
  joinSql: string;
  /** `[acronym, code, ...]` in alias-map order; bind them before any later placeholder. */
  params: string[];
}

/**
 * Builds the `LEFT JOIN clarisa_center` that resolves the owner Center of a project whose
 * `organization_code` is NULL, through its `source_center_acronym` and the W3 alias map. Pair it with
 * `COALESCE(<project>.organization_code, <center>.institutionId)` on the institutions join.
 *
 * Pure. Each alias entry adds two `?` placeholders; the join must precede any other placeholder
 * in the SQL text, or the params misalign. An empty map yields `FALSE` and no params.
 *
 * @param schemaPrefix e.g. `${env.DB_NAME}.` (with the dot), or `''`.
 */
export function buildOwnerCenterAliasJoin(
  projectAlias: string,
  centerAlias: string,
  schemaPrefix = '',
  aliasMap: Readonly<
    Record<string, string>
  > = W3_CENTER_ACRONYM_TO_CLARISA_CENTER_CODE,
): OwnerCenterAliasJoin {
  const entries = Object.entries(aliasMap);
  const condition = entries.length
    ? entries
        .map(
          () =>
            `(${projectAlias}.source_center_acronym = ? AND ${centerAlias}.code = ?)`,
        )
        .join(' OR ')
    : 'FALSE';

  return {
    joinSql: `LEFT JOIN ${schemaPrefix}clarisa_center ${centerAlias} ON ${projectAlias}.organization_code IS NULL AND (${condition})`,
    params: entries.flat(),
  };
}
