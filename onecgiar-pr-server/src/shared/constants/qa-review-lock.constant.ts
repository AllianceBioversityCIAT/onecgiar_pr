/**
 * QA review lock for section saves.
 *
 * While QA holds a result (`result.in_qa = 1`) in an open phase (`version.status = 1`), no section
 * of that result may be saved. This is the same predicate the unsubmit guard uses
 * (`ResultRepository.unsubmitUnlessUnderQaReview`, QIN-R-6): QA reads the result as it was
 * submitted, so a save in between would change what QA is assessing.
 */
export const RESULT_UNDER_QA_REVIEW_EDIT_MESSAGE =
  'This result is under QA review and cannot be edited until QA releases it.';

/**
 * True when the row is locked by QA. Takes the `getResultById` shape (`inQA`, `is_phase_open`),
 * whose values come back from MySQL as 0/1 numbers or strings, so both are normalised.
 */
export function isResultUnderQaReview(
  result: { inQA?: unknown; is_phase_open?: unknown } | null | undefined,
): boolean {
  if (!result) return false;
  return Number(result.inQA) === 1 && Number(result.is_phase_open) === 1;
}

/**
 * Anything with a `query(sql, params)` method: a TypeORM `Repository`, `EntityManager` or
 * `DataSource`.
 */
export interface QueryExecutor {
  query(sql: string, parameters?: any[]): Promise<any>;
}

/**
 * THE ONLY definition of "active global admin" for the QA lock bypass (PAU-NFR-1, design DD-1).
 * Every place that lets an admin through the QA lock (unsubmit, section-save guard, General
 * Information save) MUST call this helper; do not re-derive the predicate and do not reuse
 * `RoleByUserRepository.isUserAdmin` (it reads the first unordered row).
 *
 * Predicate: the user is active (`users.active > 0`) and, among the user's ACTIVE
 * `role_by_user` rows with no initiative, no action area and no center, the lowest `role` is 1.
 * It is the admin branch of `RoleByUserRepository.validationRolePermissions` plus
 * `rbu.active > 0`.
 *
 * The query only fetches the user's candidate rows (bound parameter, no interpolation); the
 * predicate is applied here so each clause is observable in the unit spec.
 */
export async function isActiveGlobalAdmin(
  executor: QueryExecutor,
  userId: number,
): Promise<boolean> {
  const rows: Array<{
    user_active: unknown;
    role: unknown;
    rbu_active: unknown;
    initiative_id: unknown;
    action_area_id: unknown;
    center_id: unknown;
  }> = await executor.query(
    `SELECT u.active AS user_active,
            rbu.\`role\` AS role,
            rbu.active AS rbu_active,
            rbu.initiative_id AS initiative_id,
            rbu.action_area_id AS action_area_id,
            rbu.center_id AS center_id
       FROM users u
       INNER JOIN role_by_user rbu ON rbu.\`user\` = u.id
      WHERE u.id = ?`,
    [userId],
  );

  const lowestRole = (rows ?? [])
    .filter(
      (r) =>
        Number(r.user_active) > 0 &&
        Number(r.rbu_active) > 0 &&
        r.initiative_id == null &&
        r.action_area_id == null &&
        r.center_id == null,
    )
    .reduce<number>((min, r) => Math.min(min, Number(r.role)), Infinity);

  return lowestRole === 1;
}
