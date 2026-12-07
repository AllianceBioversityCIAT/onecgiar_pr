// @akili-spec notifications/notifications-excel-export NEX-T-3
import { BadRequestException, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { HandlersError } from '../../../../shared/handlers/error.utils';
import { TokenDto } from '../../../../shared/globalInterfaces/token.dto';
import { ClarisaCenter } from '../../../../clarisa/clarisa-centers/entities/clarisa-center.entity';
import { ClarisaInstitution } from '../../../../clarisa/clarisa-institutions/entities/clarisa-institution.entity';
import { ShareResultRequestRepository } from '../share-result-request.repository';
import { ShareResultRequestService } from '../share-result-request.service';
import { NOTIFICATION_EXPORT_COLUMNS } from '../utils/notification-export.mapper';
import { NotificationsExportService } from './notifications-export.service';

const requestRow = (id: number, overrides: Record<string, unknown> = {}) => ({
  notification_id: id,
  result_id: 1000 + id,
  notification_type: 'contribution',
  request_status_id: 1,
  status_name: 'Pending',
  requested_date: '2026-01-01T00:00:00.000Z',
  approved_date: null,
  is_map_to_toc: 0,
  requester_initiative_id: 8,
  requester_code: 'SP08',
  requester_name: 'Program 8',
  approving_initiative_id: 12,
  approving_code: 'SP12',
  approving_name: 'Program 12',
  owner_initiative_id: 12,
  owner_code: 'SP12',
  owner_name: 'Program 12',
  shared_initiative_id: 8,
  shared_code: 'SP08',
  shared_name: 'Program 8',
  sent_by_user: 'Sender Name',
  responded_by_user: null,
  result_code: 1,
  result_title: 'T',
  funding_source: 'W1/W2',
  result_type: 'Policy change',
  result_status: 'Editing',
  phase_name: 'Reporting 2026',
  phase_year: 2026,
  lead_center: 'IWMI',
  ...overrides,
});

describe('NotificationsExportService', () => {
  let service: NotificationsExportService;
  const shareService = { getExportRequestIds: jest.fn() };
  const shareRepo = { getExportRows: jest.fn(), getExportProjects: jest.fn() };
  const centerRepo = { find: jest.fn() };
  const institutionRepo = { find: jest.fn() };
  const handlersError = { returnErrorRes: jest.fn() };
  const user = {
    id: 7,
    email: 'someone@cgiar.org',
    token: 'SECRET.JWT.VALUE',
  } as unknown as TokenDto;

  beforeEach(async () => {
    jest.clearAllMocks();
    shareService.getExportRequestIds.mockResolvedValue(new Map());
    shareRepo.getExportRows.mockResolvedValue([]);
    shareRepo.getExportProjects.mockResolvedValue([]);
    centerRepo.find.mockResolvedValue([]);
    institutionRepo.find.mockResolvedValue([]);
    handlersError.returnErrorRes.mockImplementation(({ error }) => ({
      response: { error: true },
      message: error?.message,
      status: 500,
    }));

    const module = await Test.createTestingModule({
      providers: [
        NotificationsExportService,
        { provide: ShareResultRequestService, useValue: shareService },
        { provide: ShareResultRequestRepository, useValue: shareRepo },
        { provide: getRepositoryToken(ClarisaCenter), useValue: centerRepo },
        {
          provide: getRepositoryToken(ClarisaInstitution),
          useValue: institutionRepo,
        },
        { provide: HandlersError, useValue: handlersError },
      ],
    }).compile();
    service = module.get(NotificationsExportService);
  });

  describe('version_id validation (NEX-R-5, NEX-DD-5)', () => {
    it('missing version_id rejects with BadRequestException and reads nothing (not a 200 envelope)', async () => {
      await expect(service.getExport(user, undefined)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(service.getExport(user, undefined)).rejects.toThrow(
        'Invalid version_id',
      );
      expect(shareService.getExportRequestIds).not.toHaveBeenCalled();
      expect(handlersError.returnErrorRes).not.toHaveBeenCalled();
    });

    it.each(['0', 'abc', '-1', '1.5', '01', '', ' 1', '1e3', '1,2'])(
      'version_id=%j rejects with BadRequestException',
      async (bad) => {
        await expect(service.getExport(user, bad)).rejects.toBeInstanceOf(
          BadRequestException,
        );
        expect(shareService.getExportRequestIds).not.toHaveBeenCalled();
      },
    );

    it('a repeated query param (array) rejects', async () => {
      await expect(
        service.getExport(user, ['1', '2'] as unknown as string),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('passes the parsed numeric phase to the visibility ids', async () => {
      await service.getExport(user, '8');
      expect(shareService.getExportRequestIds).toHaveBeenCalledWith(user, 8);
    });
  });

  describe('empty phase (NEX-R-2) and columns (NEX-R-3)', () => {
    it('returns the 24 columns and rows [] without querying request rows', async () => {
      const result = await service.getExport(user, '8');
      expect(result.status).toBe(200);
      expect(result.response).toEqual({
        columns: [...NOTIFICATION_EXPORT_COLUMNS],
        rows: [],
      });
      expect(shareRepo.getExportRows).not.toHaveBeenCalled();
      // the repository returns early on an empty id list, so no SQL runs
      expect(shareRepo.getExportProjects).toHaveBeenCalledWith([]);
    });

    it('columns deep-equals the mapper constant (24 headers, in order)', async () => {
      const result = (await service.getExport(user, '8')) as any;
      expect(result.response.columns).toEqual([...NOTIFICATION_EXPORT_COLUMNS]);
      expect(result.response.columns).toHaveLength(24);
    });
  });

  describe('bulk reads, no N+1 (NFR)', () => {
    it('1 500 ids: getExportRows in 2 chunks, projects once, centers once, institutions once', async () => {
      const ids = Array.from({ length: 1500 }, (_, i) => i + 1);
      shareService.getExportRequestIds.mockResolvedValue(
        new Map(ids.map((id) => [id, 'received'])),
      );
      shareRepo.getExportRows.mockImplementation(async (chunk: number[]) =>
        chunk.map((id) => requestRow(id)),
      );

      const result = (await service.getExport(user, '8')) as any;

      expect(shareRepo.getExportRows).toHaveBeenCalledTimes(2);
      expect(shareRepo.getExportRows.mock.calls[0][0]).toHaveLength(1000);
      expect(shareRepo.getExportRows.mock.calls[1][0]).toHaveLength(500);
      expect(shareRepo.getExportProjects).toHaveBeenCalledTimes(1);
      expect(shareRepo.getExportProjects.mock.calls[0][0]).toHaveLength(1500);
      expect(centerRepo.find).toHaveBeenCalledTimes(1);
      expect(institutionRepo.find).toHaveBeenCalledTimes(0); // no centers -> no institution ids
      expect(result.response.rows).toHaveLength(1500);
      expect(result.response.rows[0].notification_id).toBe(1);
      expect(result.response.rows[1499].notification_id).toBe(1500);
    });

    it('loads the institution acronyms with exactly one find when centers exist', async () => {
      shareService.getExportRequestIds.mockResolvedValue(
        new Map([[1, 'received']]),
      );
      shareRepo.getExportRows.mockResolvedValue([requestRow(1)]);
      centerRepo.find.mockResolvedValue([
        { code: 'C1', institutionId: 5 },
        { code: 'C2', institutionId: 6 },
      ]);
      institutionRepo.find.mockResolvedValue([]);
      await service.getExport(user, '8');
      expect(centerRepo.find).toHaveBeenCalledTimes(1);
      expect(institutionRepo.find).toHaveBeenCalledTimes(1);
    });
  });

  describe('forward pointers from NEX-T-1 / NEX-T-2', () => {
    it('does not re-filter the ids: every row the repository returns is exported, with its direction', async () => {
      shareService.getExportRequestIds.mockResolvedValue(
        new Map<number, string>([
          [1, 'all'],
          [2, 'sent'],
          [3, 'received'],
        ]),
      );
      shareRepo.getExportRows.mockResolvedValue([
        requestRow(1, { request_status_id: 1, status_name: 'Pending' }),
        requestRow(2, {
          request_status_id: 2,
          status_name: 'Accepted',
          approved_date: '2026-02-01T00:00:00.000Z',
          responded_by_user: 'Resp',
        }),
        requestRow(3, {
          request_status_id: 3,
          status_name: 'Rejected',
          approved_date: '2026-02-02T00:00:00.000Z',
          responded_by_user: 'Resp',
        }),
      ]);

      const rows = ((await service.getExport(user, '8')) as any).response.rows;

      expect(rows.map((r: any) => [r.notification_id, r.direction])).toEqual([
        [1, 'all'],
        [2, 'sent'],
        [3, 'received'],
      ]);
      // statuses pinned to the three visible values (a widened visibility would print another one)
      expect(rows.map((r: any) => r.notification_status)).toEqual([
        'Pending',
        'Accepted',
        'Rejected',
      ]);
    });

    it('fills bilateral_project_centers from ClarisaCenter + ClarisaInstitution acronyms', async () => {
      shareService.getExportRequestIds.mockResolvedValue(
        new Map([[1, 'received']]),
      );
      shareRepo.getExportRows.mockResolvedValue([requestRow(1)]);
      shareRepo.getExportProjects.mockResolvedValue([
        {
          result_id: 1001,
          project_id: 10,
          short_name: 'W-D-0523',
          organization_code: 5,
          source_center_acronym: null,
        },
        {
          result_id: 999999, // another result: must not leak into row 1
          project_id: 11,
          short_name: 'OTHER',
          organization_code: 5,
          source_center_acronym: null,
        },
      ]);
      centerRepo.find.mockResolvedValue([
        { code: 'CGIAR-IWMI', institutionId: 5 },
      ]);
      institutionRepo.find.mockResolvedValue([{ id: 5, acronym: 'IWMI' }]);

      const row = ((await service.getExport(user, '8')) as any).response
        .rows[0];

      expect(row.bilateral_projects).toBe('W-D-0523');
      expect(row.bilateral_project_centers).toBe('IWMI');
    });
  });

  describe('observability and errors', () => {
    it('logs exactly one line with user id, version id, row count and duration; no token, email or name', async () => {
      const logSpy = jest
        .spyOn(Logger.prototype, 'log')
        .mockImplementation(() => undefined);
      shareService.getExportRequestIds.mockResolvedValue(
        new Map([[1, 'received']]),
      );
      shareRepo.getExportRows.mockResolvedValue([requestRow(1)]);

      await service.getExport(user, '8');

      expect(logSpy).toHaveBeenCalledTimes(1);
      const message = String(logSpy.mock.calls[0][0]);
      expect(message).toMatch(/user=7 version=8 rows=1 durationMs=\d+/);
      expect(message).not.toMatch(/SECRET|JWT|auth|someone@|Sender Name/i);
      logSpy.mockRestore();
    });

    it('a failure after validation returns the standard error envelope, not a throw', async () => {
      shareService.getExportRequestIds.mockRejectedValue(new Error('db down'));
      const result = await service.getExport(user, '8');
      expect(handlersError.returnErrorRes).toHaveBeenCalledTimes(1);
      expect(result.status).toBe(500);
      expect(JSON.stringify(result)).not.toMatch(/SECRET/);
    });
  });
});
