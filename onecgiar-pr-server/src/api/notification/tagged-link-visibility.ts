import { FindOperator, Raw } from 'typeorm';

/**
 * ITSM-1529 / STN-DD-2 — the single definition of "is this notification visible?" for tagged
 * notifications (`RESULT_CENTER_TAGGED`, `RESULT_BILATERAL_PROJECT_TAGGED`).
 *
 * A row is visible when
 *  - `results_center_id` is NULL, or a `results_center` row with that id EXISTS and is active; and
 *  - `result_by_project_id` is NULL, or a `results_by_projects` row with that id EXISTS and is active.
 *
 * "Exists" matters (STN-P-6): `results_center` has a hard-delete path, and the two columns carry no
 * FK constraint, so a dangling id must HIDE the row rather than reveal it. A relation filter is
 * never used here: it inner-joins and would drop the unbound rows (JD-2). Every other notification
 * type has both columns NULL, so it passes by construction (STN-R-7).
 *
 * The SQL text lives only in this file. `find` / `count` sites use the `Raw` keys, QueryBuilder
 * sites use the condition strings.
 */

/** Column names on `notifications`. */
export const TAGGED_LINK_CENTER_COLUMN = 'results_center_id';
export const TAGGED_LINK_PROJECT_COLUMN = 'result_by_project_id';

/** `column` is the already-quoted/aliased reference to the notifications link column. */
const centerVisibleSql = (column: string): string =>
  `(${column} IS NULL OR EXISTS (SELECT 1 FROM results_center stn_rc WHERE stn_rc.id = ${column} AND stn_rc.is_active = 1))`;

const projectVisibleSql = (column: string): string =>
  `(${column} IS NULL OR EXISTS (SELECT 1 FROM results_by_projects stn_rbp WHERE stn_rbp.id = ${column} AND stn_rbp.is_active = 1))`;

/**
 * `find` / `count` form: one `Raw` key per link column, to be spread onto an existing `where`
 * object (never an OR array, STN-DD-4). The two keys survive `applyKeysetCursor`'s spreading.
 */
export const taggedLinkVisibilityFindWhere = (): {
  results_center_id: FindOperator<number>;
  result_by_project_id: FindOperator<number>;
} => ({
  [TAGGED_LINK_CENTER_COLUMN]: Raw((alias) => centerVisibleSql(alias)),
  [TAGGED_LINK_PROJECT_COLUMN]: Raw((alias) => projectVisibleSql(alias)),
});

/**
 * QueryBuilder form: the same two conditions, for `andWhere`. `notificationAlias` is the alias the
 * query gives the `notifications` table.
 */
export const taggedLinkVisibilityConditions = (
  notificationAlias: string,
): [string, string] => [
  centerVisibleSql(`${notificationAlias}.${TAGGED_LINK_CENTER_COLUMN}`),
  projectVisibleSql(`${notificationAlias}.${TAGGED_LINK_PROJECT_COLUMN}`),
];
