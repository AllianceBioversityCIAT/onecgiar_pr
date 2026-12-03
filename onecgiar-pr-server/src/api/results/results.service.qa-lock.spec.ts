import { HttpStatus } from '@nestjs/common';
import { ResultsService } from './results.service';
import { TokenDto } from '../../shared/globalInterfaces/token.dto';
import {
  RESULT_UNDER_QA_REVIEW_EDIT_MESSAGE,
  isResultUnderQaReview,
} from '../../shared/constants/qa-review-lock.constant';

/**
 * QA review lock — General information must not save while QA holds the result
 * (`in_qa = 1` in an open phase). Reproduces the prtest case where a Submitted result that QA had
 * In QA (timeline 40) still accepted `PATCH create/general-information`.
 *
 * `ResultsService` has a very large constructor, so the unit is built off the prototype with only
 * the collaborators `createResultGeneralInformation` touches before its first write.
 */
describe('ResultsService.createResultGeneralInformation — QA review lock', () => {
  const user = { id: 1 } as TokenDto;
  const body: any = {
    result_id: 12619,
    result_type_id: 1,
    result_level_id: 3,
    result_name: 'Some title',
    gender_tag_id: 1,
    climate_change_tag_id: 1,
  };

  const ADMIN_ROW = {
    user_active: 1,
    role: 1,
    rbu_active: 1,
    initiative_id: null,
    action_area_id: null,
    center_id: null,
  };
  const MEMBER_ROW = { ...ADMIN_ROW, role: 4, initiative_id: 7 };

  function makeService(result: any, adminRows: any[] = []) {
    const service: any = Object.create(ResultsService.prototype);
    // The admin check (PAU-R-2) goes through the injected DataSource.
    service._dataSource = { query: jest.fn().mockResolvedValue(adminRows) };
    // Only used on the fail-closed path (admin lookup throws); the unit is built off the prototype.
    service._logger = { warn: jest.fn() };
    service._resultRepository = {
      getResultById: jest.fn().mockResolvedValue(result),
      update: jest.fn(),
      save: jest.fn(),
    };
    // First validation after the lock check. Failing it on purpose keeps the "unlocked" test
    // off every write path while still proving the method went past the lock.
    service._resultTypesService = {
      findOneResultType: jest
        .fn()
        .mockResolvedValue({ status: 404, message: 'stop here' }),
    };
    service._handlersError = {
      returnErrorRes: jest.fn(({ error }) => ({
        response: error?.response ?? {},
        message: error?.message,
        status: error?.status,
      })),
    };
    return service;
  }

  it('rejects with 409 and writes nothing when the result is In QA in an open phase', async () => {
    const service = makeService({ id: 12619, inQA: 1, is_phase_open: 1 });

    const res = await service.createResultGeneralInformation(body, user);

    expect(res.status).toBe(HttpStatus.CONFLICT);
    expect(res.message).toBe(RESULT_UNDER_QA_REVIEW_EDIT_MESSAGE);
    expect(
      service._resultTypesService.findOneResultType,
    ).not.toHaveBeenCalled();
    expect(service._resultRepository.update).not.toHaveBeenCalled();
    expect(service._resultRepository.save).not.toHaveBeenCalled();
  });

  it('lets a global admin past the lock when the result is In QA (PAU-R-2)', async () => {
    const service = makeService({ id: 12619, inQA: 1, is_phase_open: 1 }, [
      ADMIN_ROW,
    ]);

    const res = await service.createResultGeneralInformation(body, {
      id: 5,
    } as TokenDto);

    expect(res.message).not.toBe(RESULT_UNDER_QA_REVIEW_EDIT_MESSAGE);
    expect(service._resultTypesService.findOneResultType).toHaveBeenCalled();
    expect(service._dataSource.query.mock.calls[0][1]).toEqual([5]);
  });

  it('still rejects a non-admin with 409 when the result is In QA (PAU-R-2)', async () => {
    const service = makeService({ id: 12619, inQA: 1, is_phase_open: 1 }, [
      MEMBER_ROW,
    ]);

    const res = await service.createResultGeneralInformation(body, {
      id: 6,
    } as TokenDto);

    expect(res.status).toBe(HttpStatus.CONFLICT);
    expect(res.message).toBe(RESULT_UNDER_QA_REVIEW_EDIT_MESSAGE);
    expect(
      service._resultTypesService.findOneResultType,
    ).not.toHaveBeenCalled();
  });

  /**
   * Fail closed: the lock answers 409 to anyone who is not PROVEN to be an active global admin.
   * An admin lookup that blows up (DB error, deadlock, dropped connection) proves nothing, so it is
   * a non-admin: 409, not the 500 the generic catch would turn the raw error into, and never past
   * the lock.
   */
  it('fails closed with 409 when the admin lookup throws, and writes nothing', async () => {
    const service = makeService({ id: 12619, inQA: 1, is_phase_open: 1 });
    service._dataSource.query.mockRejectedValue(
      new Error('ER_LOCK_DEADLOCK: Deadlock found when trying to get lock'),
    );

    const res = await service.createResultGeneralInformation(body, {
      id: 5,
    } as TokenDto);

    expect(service._dataSource.query).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(HttpStatus.CONFLICT);
    expect(res.message).toBe(RESULT_UNDER_QA_REVIEW_EDIT_MESSAGE);
    expect(
      service._resultTypesService.findOneResultType,
    ).not.toHaveBeenCalled();
    expect(service._resultRepository.update).not.toHaveBeenCalled();
    expect(service._resultRepository.save).not.toHaveBeenCalled();
  });

  it.each([
    ['no user', undefined],
    ['a user without an id', {}],
    ['a zero id', { id: 0 }],
    ['a non-numeric id', { id: 'abc' }],
  ])(
    'fails closed with 409 on %s, without asking the admin query',
    async (_label, who) => {
      const service = makeService({ id: 12619, inQA: 1, is_phase_open: 1 }, [
        ADMIN_ROW,
      ]);

      const res = await service.createResultGeneralInformation(
        body,
        who as unknown as TokenDto,
      );

      expect(res.status).toBe(HttpStatus.CONFLICT);
      expect(res.message).toBe(RESULT_UNDER_QA_REVIEW_EDIT_MESSAGE);
      expect(service._dataSource.query).not.toHaveBeenCalled();
      expect(
        service._resultTypesService.findOneResultType,
      ).not.toHaveBeenCalled();
    },
  );

  it('does not run the admin query when the result is not locked', async () => {
    const service = makeService({ id: 12619, inQA: 0, is_phase_open: 1 }, [
      ADMIN_ROW,
    ]);

    await service.createResultGeneralInformation(body, user);

    expect(service._dataSource.query).not.toHaveBeenCalled();
  });

  it('also rejects when MySQL returns the flags as strings', async () => {
    const service = makeService({ id: 12619, inQA: '1', is_phase_open: '1' });

    const res = await service.createResultGeneralInformation(body, user);

    expect(res.status).toBe(HttpStatus.CONFLICT);
  });

  it.each([
    ['not In QA', { inQA: 0, is_phase_open: 1 }],
    ['In QA but the phase is closed', { inQA: 1, is_phase_open: 0 }],
  ])('does not apply the lock when the result is %s', async (_label, flags) => {
    const service = makeService({ id: 12619, ...flags });

    const res = await service.createResultGeneralInformation(body, user);

    expect(res.message).not.toBe(RESULT_UNDER_QA_REVIEW_EDIT_MESSAGE);
    expect(service._resultTypesService.findOneResultType).toHaveBeenCalled();
  });
});

describe('isResultUnderQaReview', () => {
  it.each([
    [{ inQA: 1, is_phase_open: 1 }, true],
    [{ inQA: '1', is_phase_open: '1' }, true],
    [{ inQA: true, is_phase_open: 1 }, true],
    [{ inQA: 0, is_phase_open: 1 }, false],
    [{ inQA: null, is_phase_open: 1 }, false],
    [{ inQA: 1, is_phase_open: 0 }, false],
    [null, false],
    [undefined, false],
  ])('%j -> %s', (row, expected) => {
    expect(isResultUnderQaReview(row as any)).toBe(expected);
  });
});
