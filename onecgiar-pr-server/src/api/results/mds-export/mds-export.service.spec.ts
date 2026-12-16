import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { ResultRepository } from '../result.repository';
import { RoleByUserRepository } from '../../../auth/modules/role-by-user/RoleByUser.repository';
import { MdsExportDto } from './mds-export.dto';
import { MdsExportRepository } from './mds-export.repository';
import { MdsExportService } from './mds-export.service';
import { MdsRepositoryRow } from './mds-export.types';

const user = { id: 7, email: 'u@x.org', first_name: 'U', last_name: 'X' };

const repoRow = (id: number): MdsRepositoryRow => ({
  result_id: id,
  result_code: id * 10,
  title: `T${id}`,
  result_type_id: 1,
  result_type: 'Policy change',
  status: 'Editing',
  phase_name: 'Reporting 2026',
  version_id: 1,
  source: 'Result',
  values: { description: id === 1 ? '' : null, capdev_female: 0 } as any,
});

describe('MdsExportService (CME-T-2)', () => {
  let service: MdsExportService;
  let dataSource: { query: jest.Mock };
  let resultRepository: { getResultsByBilateralCenter: jest.Mock };
  let roleRepo: {
    isUserAdmin: jest.Mock;
    validationCenterPermissions: jest.Mock;
  };
  let mdsRepo: { getMdsRows: jest.Mock };

  const dto = (over: Partial<MdsExportDto> = {}): MdsExportDto => ({
    centerId: 'CIP',
    versionIds: [1, 2],
    scope: 'bilateral',
    resultIds: [1, 3, 99],
    ...over,
  });

  beforeEach(async () => {
    dataSource = { query: jest.fn().mockResolvedValue([{ code: 'CC-CIP' }]) };
    resultRepository = {
      getResultsByBilateralCenter: jest
        .fn()
        .mockImplementation(async (_c: string, v: number) =>
          v === 1
            ? [
                { id: 1, source: 'Result', is_leading_result: 1 },
                { id: 2, source: 'Result', is_leading_result: 0 },
              ]
            : [{ id: 3, source: 'Result', is_leading_result: null }],
        ),
    };
    roleRepo = {
      isUserAdmin: jest.fn().mockResolvedValue(null),
      validationCenterPermissions: jest.fn().mockResolvedValue(1),
    };
    mdsRepo = {
      // Returns every id it is asked for PLUS 99, as a leaky repository would.
      getMdsRows: jest.fn().mockImplementation(async (ids: number[]) => {
        const map = new Map<number, MdsRepositoryRow>();
        for (const id of [...ids, 99]) map.set(id, repoRow(id));
        return map;
      }),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        MdsExportService,
        { provide: DataSource, useValue: dataSource },
        { provide: ResultRepository, useValue: resultRepository },
        { provide: RoleByUserRepository, useValue: roleRepo },
        { provide: MdsExportRepository, useValue: mdsRepo },
      ],
    }).compile();
    service = moduleRef.get(MdsExportService);
  });

  it('(a) role-9 user of another center gets 403 and no data', async () => {
    roleRepo.validationCenterPermissions.mockResolvedValue(0);
    await expect(
      service.exportRows(user, dto({ centerId: 'B' })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(roleRepo.validationCenterPermissions).toHaveBeenCalledWith(
      7,
      'CC-CIP',
    );
    expect(resultRepository.getResultsByBilateralCenter).not.toHaveBeenCalled();
    expect(mdsRepo.getMdsRows).not.toHaveBeenCalled();
  });

  it('(b) an admin is served without the center check', async () => {
    roleRepo.isUserAdmin.mockResolvedValue(true);
    roleRepo.validationCenterPermissions.mockResolvedValue(0);
    const out = await service.exportRows(user, dto());
    expect(out.rows.length).toBe(2);
    expect(roleRepo.validationCenterPermissions).not.toHaveBeenCalled();
  });

  it('(c) unions every version, intersects with resultIds, keeps client order and counts exclusions', async () => {
    const out = await service.exportRows(user, dto({ resultIds: [3, 1, 99] }));
    expect(out.rows.map((r) => r.result_id)).toEqual([3, 1]);
    expect(out.excludedCount).toBe(1);
    expect(mdsRepo.getMdsRows).toHaveBeenCalledWith([3, 1]);
    expect(resultRepository.getResultsByBilateralCenter).toHaveBeenCalledWith(
      'CC-CIP',
      1,
      false,
      true,
    );
    expect(resultRepository.getResultsByBilateralCenter).toHaveBeenCalledWith(
      'CC-CIP',
      2,
      false,
      true,
    );
  });

  it('passes scope=false when the body has no scope', async () => {
    await service.exportRows(user, dto({ scope: undefined }));
    expect(resultRepository.getResultsByBilateralCenter).toHaveBeenCalledWith(
      'CC-CIP',
      1,
      false,
      false,
    );
  });

  it('role follows the list rule: Lead, Contributor, null is_leading counts only for source Result', async () => {
    resultRepository.getResultsByBilateralCenter.mockResolvedValue([
      { id: 1, source: 'Result', is_leading_result: 1 },
      { id: 2, source: 'Result', is_leading_result: 0 },
      { id: 3, source: 'Result', is_leading_result: null },
      { id: 4, source: 'API', is_leading_result: null },
    ]);
    const out = await service.exportRows(
      user,
      dto({ versionIds: [1], resultIds: [1, 2, 3, 4] }),
    );
    expect(out.rows.map((r) => r.role)).toEqual([
      'Lead',
      'Contributor',
      'Contributor',
      null,
    ]);
  });

  // @akili-spec changes/itsm-1927-rejection-rationale-export RRX-R-3, DD-3
  it('carries the rejection fields of the scope row onto the exported row, role untouched', async () => {
    resultRepository.getResultsByBilateralCenter.mockResolvedValue([
      {
        id: 1,
        source: 'Result',
        is_leading_result: 1,
        rejection_comment: 'Evidence link broken',
        rejection_initiative_code: 'SP03',
        rejection_initiative_name: 'Breeding for Tomorrow',
        rejected_at: '2026-11-10',
      },
    ]);
    const out = await service.exportRows(
      user,
      dto({ versionIds: [1], resultIds: [1] }),
    );
    expect(out.rows[0]).toMatchObject({
      result_id: 1,
      role: 'Lead',
      rejection_comment: 'Evidence link broken',
      rejection_initiative_code: 'SP03',
      rejection_initiative_name: 'Breeding for Tomorrow',
      rejected_at: '2026-11-10',
    });
  });

  it('yields null, never undefined, for a scope row without rejection fields', async () => {
    resultRepository.getResultsByBilateralCenter.mockResolvedValue([
      { id: 1, source: 'Result', is_leading_result: 0 },
    ]);
    const out = await service.exportRows(
      user,
      dto({ versionIds: [1], resultIds: [1] }),
    );
    expect(out.rows[0].rejection_comment).toBeNull();
    expect(out.rows[0].rejection_initiative_code).toBeNull();
    expect(out.rows[0].rejection_initiative_name).toBeNull();
    expect(out.rows[0].rejected_at).toBeNull();
    expect(out.rows[0].role).toBe('Contributor');
  });

  it('keeps the first-seen scope row (and its rejection fields) when an id repeats across versions', async () => {
    resultRepository.getResultsByBilateralCenter.mockImplementation(
      async (_c: string, v: number) => [
        {
          id: 1,
          source: 'Result',
          is_leading_result: 1,
          rejection_comment: `from v${v}`,
          rejected_at: '2026-11-10',
        },
      ],
    );
    const out = await service.exportRows(
      user,
      dto({ versionIds: [1, 2], resultIds: [1] }),
    );
    expect(out.rows).toHaveLength(1);
    expect(out.rows[0].rejection_comment).toBe('from v1');
    expect(out.rows[0].rejection_initiative_code).toBeNull();
  });

  it('keeps a real 0 and null/empty values untouched (CME-R-5)', async () => {
    const out = await service.exportRows(user, dto({ resultIds: [1, 3] }));
    expect(out.rows[0].values.capdev_female).toBe(0);
    expect(out.rows[1].values.description).toBeNull();
    expect(out.rows[0].values.description).toBe('');
  });

  it('dedupes repeated ids and skips the repository when nothing is in scope', async () => {
    const dup = await service.exportRows(user, dto({ resultIds: [1, 1, 3] }));
    expect(dup.rows.map((r) => r.result_id)).toEqual([1, 3]);
    expect(dup.excludedCount).toBe(0);
    mdsRepo.getMdsRows.mockClear();
    const none = await service.exportRows(user, dto({ resultIds: [99] }));
    expect(none).toEqual({ rows: [], excludedCount: 1 });
    expect(mdsRepo.getMdsRows).not.toHaveBeenCalled();
  });

  it('(g) a center identifier matching two centers is 400; none is 404', async () => {
    dataSource.query.mockResolvedValue([{ code: 'A' }, { code: 'B' }]);
    await expect(service.exportRows(user, dto())).rejects.toBeInstanceOf(
      BadRequestException,
    );
    dataSource.query.mockResolvedValue([]);
    await expect(service.exportRows(user, dto())).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(roleRepo.isUserAdmin).not.toHaveBeenCalled();
  });

  it('resolves the center with the list rule (code OR acronym)', async () => {
    await service.exportRows(user, dto({ centerId: 'CIP' }));
    const [sql, params] = dataSource.query.mock.calls[0];
    expect(sql).toMatch(/cc\.code = \? OR ci\.acronym = \?/);
    expect(params).toEqual(['CIP', 'CIP']);
  });

  describe('(f) body validation through the route pipe', () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const meta = { type: 'body' as const, metatype: MdsExportDto };
    const ok = { centerId: 'CIP', versionIds: [1], resultIds: [1] };
    const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

    it('accepts a valid body', async () => {
      await expect(pipe.transform(ok, meta)).resolves.toBeInstanceOf(
        MdsExportDto,
      );
    });
    it('coerces numeric strings to numbers (JSON clients that send string ids)', async () => {
      const out = (await pipe.transform(
        { ...ok, versionIds: ['36'], resultIds: ['1', '3'] },
        meta,
      )) as MdsExportDto;
      expect(out.resultIds).toEqual([1, 3]);
      expect(out.versionIds).toEqual([36]);
    });
    it('rejects a non-numeric string id with 400', async () => {
      await expect(
        pipe.transform({ ...ok, resultIds: ['abc'] }, meta),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
    it.each([
      ['includeProjectTagging', { ...ok, includeProjectTagging: true }],
      ['no versionIds', { ...ok, versionIds: [] }],
      ['11 versionIds', { ...ok, versionIds: range(11) }],
      ['5001 resultIds', { ...ok, resultIds: range(5001) }],
      ['non-integer id', { ...ok, resultIds: [1.5] }],
      ['bad scope', { ...ok, scope: 'all' }],
      ['empty centerId', { ...ok, centerId: '' }],
    ])('rejects %s with 400', async (_name, body) => {
      await expect(pipe.transform(body, meta)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });
});
