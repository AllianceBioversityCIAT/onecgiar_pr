import { isActiveGlobalAdmin } from './qa-review-lock.constant';

/**
 * PAU-NFR-1 / design DD-1. `isActiveGlobalAdmin` fetches the user's candidate rows with bound
 * parameters and applies the predicate in TypeScript, so the stub executor below returns canned
 * rows and each clause of the predicate (user active, `role_by_user.active`, null scope, lowest
 * role is 1) is observable from the fixtures.
 */
type CandidateRow = {
  user_active: unknown;
  role: unknown;
  rbu_active: unknown;
  initiative_id: unknown;
  action_area_id: unknown;
  center_id: unknown;
};

const row = (overrides: Partial<CandidateRow> = {}): CandidateRow => ({
  user_active: 1,
  role: 1,
  rbu_active: 1,
  initiative_id: null,
  action_area_id: null,
  center_id: null,
  ...overrides,
});

const executorReturning = (rows: CandidateRow[]) => ({
  query: jest.fn().mockResolvedValue(rows),
});

describe('isActiveGlobalAdmin (PAU-NFR-1, DD-1)', () => {
  it('(a) one active role-1 row with no scope -> true', async () => {
    await expect(
      isActiveGlobalAdmin(executorReturning([row()]), 7),
    ).resolves.toBe(true);
  });

  it('(b) role-1 row that is inactive (role_by_user.active = 0) -> false', async () => {
    await expect(
      isActiveGlobalAdmin(executorReturning([row({ rbu_active: 0 })]), 7),
    ).resolves.toBe(false);
  });

  it.each([
    ['initiative', { initiative_id: 12 }],
    ['action area', { action_area_id: 3 }],
    ['center', { center_id: 'CIAT' }],
  ])('(c) role-1 row scoped to an %s -> false', async (_label, scope) => {
    await expect(
      isActiveGlobalAdmin(executorReturning([row(scope)]), 7),
    ).resolves.toBe(false);
  });

  it('(d) user inactive (users.active = 0) -> false', async () => {
    await expect(
      isActiveGlobalAdmin(executorReturning([row({ user_active: 0 })]), 7),
    ).resolves.toBe(false);
  });

  it('(e) active role 1 plus active role 2, both no scope -> true', async () => {
    await expect(
      isActiveGlobalAdmin(
        executorReturning([row({ role: 2 }), row({ role: 1 })]),
        7,
      ),
    ).resolves.toBe(true);
  });

  it('(f) no rows -> false', async () => {
    await expect(isActiveGlobalAdmin(executorReturning([]), 7)).resolves.toBe(
      false,
    );
  });

  it('(g) binds userId as a parameter and never interpolates it', async () => {
    const executor = executorReturning([row()]);
    const userId = 987654321;

    await isActiveGlobalAdmin(executor, userId);

    expect(executor.query).toHaveBeenCalledTimes(1);
    const [sql, params] = executor.query.mock.calls[0];
    expect(params).toEqual([userId]);
    expect(String(sql)).not.toContain(String(userId));
    expect(String(sql)).toContain('?');
  });

  it('role 1 only on a scoped row while the null-scope row is role 2 -> false', async () => {
    await expect(
      isActiveGlobalAdmin(
        executorReturning([
          row({ role: 1, initiative_id: 5 }),
          row({ role: 2 }),
        ]),
        7,
      ),
    ).resolves.toBe(false);
  });

  it('inactive role-1 row plus active role-2 row: lowest ACTIVE role is 2 -> false', async () => {
    await expect(
      isActiveGlobalAdmin(
        executorReturning([row({ role: 1, rbu_active: 0 }), row({ role: 2 })]),
        7,
      ),
    ).resolves.toBe(false);
  });

  it('accepts MySQL values as strings and booleans', async () => {
    await expect(
      isActiveGlobalAdmin(
        executorReturning([
          row({ user_active: '1', role: '1', rbu_active: true }),
        ]),
        7,
      ),
    ).resolves.toBe(true);
  });
});
