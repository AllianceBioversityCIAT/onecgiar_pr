import { Test, TestingModule } from '@nestjs/testing';
import { NotificationService } from './notification.service';
import { NotificationLevelRepository } from './repositories/notification-level.respository';
import { NotificationTypeRepository } from './repositories/notification-type.respository';
import { NotificationRepository } from './repositories/notification.respository';
import { SocketManagementService } from '../../shared/microservices/socket-management/socket-management.service';
import { ShareResultRequestService } from '../results/share-result-request/share-result-request.service';
import { UserRepository } from '../../auth/modules/user/repositories/user.repository';
import { ResultByInitiativesRepository } from '../results/results_by_inititiatives/resultByInitiatives.repository';
import {
  NotificationLevelEnum,
  NotificationTypeEnum,
} from './enum/notification.enum';
import { TokenDto } from '../../shared/globalInterfaces/token.dto';
import { FindOperator, In, Not } from 'typeorm';
import {
  taggedLinkVisibilityConditions,
  taggedLinkVisibilityFindWhere,
} from './tagged-link-visibility';

const mockNotificationLevelRepository = {
  findOne: jest.fn(),
};

const mockNotificationTypeRepository = {
  findOne: jest.fn(),
};

const mockNotificationRepository = {
  save: jest.fn(),
  findOne: jest.fn(),
  find: jest.fn(),
  count: jest.fn(),
  createQueryBuilder: jest.fn(),
};

const mockSocketManagementService = {
  getActiveUsers: jest.fn(),
  sendNotificationToUsers: jest.fn(),
};

const mockShareResultRequestService = {
  getReceivedResultRequestPopUp: jest.fn(),
  countPendingReceived: jest.fn(),
};
const mockUserRepository = {
  InitiativeByUser: jest.fn(),
  findOne: jest.fn(),
};

const mockResultByInitiativesRepository = {
  getOwnerInitiativeByResult: jest.fn(),
};

describe('NotificationService', () => {
  let service: NotificationService;

  beforeEach(async () => {
    jest.clearAllMocks();
    // Default: an unmocked `.find()` behaves like a real repository call that matched nothing,
    // not like a call nobody expected — pre-existing tests in this file never mock `.find()`
    // because `getRecentResultActivity` used to call only `.createQueryBuilder()`; the
    // `BILATERAL_AI_JOB_FINISHED` read-path branch (`design.md` §6.4) now calls `.find()` there
    // too, alongside `getAllNotifications`/`getPopUpNotifications`, which already did.
    mockNotificationRepository.find.mockResolvedValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        {
          provide: NotificationLevelRepository,
          useValue: mockNotificationLevelRepository,
        },
        {
          provide: NotificationTypeRepository,
          useValue: mockNotificationTypeRepository,
        },
        {
          provide: NotificationRepository,
          useValue: mockNotificationRepository,
        },
        {
          provide: SocketManagementService,
          useValue: mockSocketManagementService,
        },
        {
          provide: ShareResultRequestService,
          useValue: mockShareResultRequestService,
        },
        {
          provide: UserRepository,
          useValue: mockUserRepository,
        },
        {
          provide: ResultByInitiativesRepository,
          useValue: mockResultByInitiativesRepository,
        },
      ],
    }).compile();

    service = module.get<NotificationService>(NotificationService);
  });

  describe('emitResultNotification', () => {
    beforeEach(() => {
      mockNotificationLevelRepository.findOne.mockResolvedValue({
        notifications_level_id: 1,
      });
      mockNotificationTypeRepository.findOne.mockResolvedValue({
        notifications_type_id: 2,
      });
      mockNotificationRepository.save.mockResolvedValue(null);
      mockNotificationRepository.findOne.mockResolvedValue({
        obj_emitter_user: {
          id: 1,
          first_name: 'John',
          last_name: 'Doe',
          email: 'john@example.com',
        },
        obj_result: {
          result_code: 123,
        },
      });
    });

    it('should persist notifications and emit socket payload with byUser metadata', async () => {
      mockSocketManagementService.getActiveUsers.mockResolvedValue({
        response: [{ userId: 2 }],
        status: 200,
      });
      mockSocketManagementService.sendNotificationToUsers.mockResolvedValue({
        status: 200,
      });

      const response = await service.emitResultNotification(
        NotificationLevelEnum.RESULT,
        NotificationTypeEnum.RESULT_CREATED,
        [1, 2, 3],
        1,
        99,
      );

      expect(mockNotificationRepository.save).toHaveBeenCalledWith([
        {
          target_user: 2,
          emitter_user: 1,
          result_id: 99,
          notification_level: 1,
          notification_type: 2,
        },
        {
          target_user: 3,
          emitter_user: 1,
          result_id: 99,
          notification_level: 1,
          notification_type: 2,
        },
      ]);

      expect(
        mockSocketManagementService.sendNotificationToUsers,
      ).toHaveBeenCalledTimes(1);

      const [, notificationPayload] =
        mockSocketManagementService.sendNotificationToUsers.mock.calls[0];

      expect(notificationPayload).toMatchObject({
        byUser: {
          id: 1,
          name: 'John Doe',
          email: 'john@example.com',
        },
        desc: expect.stringContaining('John Doe'),
      });

      expect(response).toMatchObject({
        message: 'Notification created successfully',
        status: 201,
      });
    });

    it('should return without emitting when no matched online users', async () => {
      mockSocketManagementService.getActiveUsers.mockResolvedValue({
        response: [],
        status: 200,
      });

      const result = await service.emitResultNotification(
        NotificationLevelEnum.RESULT,
        NotificationTypeEnum.RESULT_CREATED,
        [1, 2],
        1,
        99,
      );

      expect(
        mockSocketManagementService.sendNotificationToUsers,
      ).not.toHaveBeenCalled();
      expect(result).toMatchObject({
        message: 'Notifications stored; no online recipients.',
        status: 201,
      });
      expect(mockNotificationRepository.findOne).not.toHaveBeenCalled();
    });
  });

  describe('getRecentResultActivity', () => {
    const user: TokenDto = {
      id: 10,
      email: 'test@example.com',
      first_name: 'Test',
      last_name: 'User',
    };

    it('should resolve initiative data using fallback when missing', async () => {
      mockNotificationLevelRepository.findOne.mockResolvedValue({
        notifications_level_id: 1,
      });
      mockUserRepository.InitiativeByUser.mockResolvedValue([{ id: 1 }]);

      const queryBuilder: any = {
        innerJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([
          {
            notification_id: '1',
            result_id: 200,
            obj_result: {
              result_code: 1234,
              title: 'Result with owner',
              obj_result_by_initiatives: [
                {
                  initiative_role_id: 1,
                  is_active: true,
                  initiative_id: 55,
                  obj_initiative: {
                    name: 'Primary Initiative',
                    official_code: 'PI-1',
                  },
                },
              ],
            },
            obj_notification_type: {
              type: NotificationTypeEnum.RESULT_SUBMITTED,
            },
            obj_emitter_user: {
              first_name: 'Alice',
              last_name: 'Smith',
            },
            emitter_user: 3,
            created_date: new Date('2024-01-01'),
          },
          {
            notification_id: '2',
            result_id: 201,
            obj_result: {
              result_code: 5678,
              title: 'Result without owner',
              obj_result_by_initiatives: [],
            },
            obj_notification_type: {
              type: NotificationTypeEnum.RESULT_CREATED,
            },
            obj_emitter_user: null,
            emitter_user: null,
            created_date: new Date('2024-01-02'),
          },
        ]),
      };

      mockNotificationRepository.createQueryBuilder.mockReturnValue(
        queryBuilder,
      );

      mockResultByInitiativesRepository.getOwnerInitiativeByResult.mockResolvedValueOnce(
        {
          id: 77,
          initiative_name: 'Fallback Initiative',
          official_code: 'FB-01',
        },
      );

      const result = await service.getRecentResultActivity(user, 5);

      expect(mockUserRepository.InitiativeByUser).toHaveBeenCalledWith(user.id);
      expect(
        mockResultByInitiativesRepository.getOwnerInitiativeByResult,
      ).toHaveBeenCalledWith(201);

      expect(result.response).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            initiativeName: 'Primary Initiative',
            initiativeOfficialCode: 'PI-1',
          }),
          expect.objectContaining({
            initiativeName: 'Fallback Initiative',
            initiativeOfficialCode: 'FB-01',
          }),
        ]),
      );
      expect(result.status).toBe(200);
    });

    it('should return global notifications when user lacks initiative roles', async () => {
      mockNotificationLevelRepository.findOne.mockResolvedValue({
        notifications_level_id: 1,
      });
      mockUserRepository.InitiativeByUser.mockResolvedValue([]);

      const rawQueryBuilder: any = {
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([
          { notification_id: '10', result_id: 300 },
          { notification_id: '11', result_id: 301 },
        ]),
      };

      const baseQueryBuilder: any = {
        innerJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([
          {
            notification_id: '10',
            result_id: 300,
            obj_result: {
              result_code: 9001,
              title: 'Global Result 1',
              obj_result_by_initiatives: [],
            },
            obj_notification_type: {
              type: NotificationTypeEnum.RESULT_CREATED,
            },
            obj_emitter_user: null,
            emitter_user: null,
            created_date: new Date('2024-01-03'),
          },
          {
            notification_id: '11',
            result_id: 301,
            obj_result: {
              result_code: 9002,
              title: 'Global Result 2',
              obj_result_by_initiatives: [],
            },
            obj_notification_type: {
              type: NotificationTypeEnum.RESULT_SUBMITTED,
            },
            obj_emitter_user: null,
            emitter_user: null,
            created_date: new Date('2024-01-04'),
          },
        ]),
      };

      mockNotificationRepository.createQueryBuilder
        .mockReturnValueOnce(rawQueryBuilder)
        .mockReturnValueOnce(baseQueryBuilder);
      mockResultByInitiativesRepository.getOwnerInitiativeByResult.mockResolvedValue(
        null,
      );

      const result = await service.getRecentResultActivity(user, 2);

      expect(mockUserRepository.InitiativeByUser).toHaveBeenCalledWith(user.id);
      expect(rawQueryBuilder.getRawMany).toHaveBeenCalled();
      expect(baseQueryBuilder.andWhere).toHaveBeenCalledWith(
        'notification.notification_id IN (:...notificationIds)',
        {
          notificationIds: [10, 11],
        },
      );
      expect(
        mockResultByInitiativesRepository.getOwnerInitiativeByResult,
      ).toHaveBeenNthCalledWith(1, 300);
      expect(
        mockResultByInitiativesRepository.getOwnerInitiativeByResult,
      ).toHaveBeenNthCalledWith(2, 301);
      expect(result.response).toHaveLength(2);
      expect(result.status).toBe(200);
    });

    // NOTIF-T-12 (rework attempt 2, issue 2): this call site used to pass `undefined` for the
    // program code — the only caller that never resolved one — which garbled a bare-label
    // `RESULT_BILATERAL_PROJECT_TAGGED` row's `message`. It must now reuse the same owner
    // initiative's `official_code` already resolved for `initiativeOfficialCode`.
    it('resolves the owner program code into a bare-label tagged-project message', async () => {
      mockNotificationLevelRepository.findOne.mockResolvedValue({
        notifications_level_id: 1,
      });
      mockUserRepository.InitiativeByUser.mockResolvedValue([{ id: 1 }]);

      const queryBuilder: any = {
        innerJoinAndSelect: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([
          {
            notification_id: '1',
            result_id: 200,
            text: 'P-1568-WBS0',
            obj_result: {
              result_code: 1234,
              title: 'Tagged bilateral result',
              obj_result_by_initiatives: [
                {
                  initiative_role_id: 1,
                  is_active: true,
                  initiative_id: 55,
                  obj_initiative: {
                    name: 'Primary Initiative',
                    official_code: 'SP5',
                  },
                },
              ],
            },
            obj_notification_type: {
              type: NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED,
            },
            obj_emitter_user: {
              first_name: 'Jane',
              last_name: 'Doe',
            },
            emitter_user: 3,
            created_date: new Date('2024-01-01'),
          },
        ]),
      };

      mockNotificationRepository.createQueryBuilder.mockReturnValue(
        queryBuilder,
      );

      const result = await service.getRecentResultActivity(user, 5);

      expect(result.response).toEqual([
        expect.objectContaining({
          initiativeOfficialCode: 'SP5',
          message:
            'Jane Doe from SP5 has tagged the bilateral project P-1568-WBS0 from your center to result 1234 - Tagged bilateral result',
        }),
      ]);
    });
  });

  // P2-3157 AC2 — the standardized copy for a bilateral review decision.
  describe('bilateral review notification copy', () => {
    const emitAndReadDescription = async (
      notificationType: NotificationTypeEnum,
      resultOverrides: Record<string, any> = {},
      renderedText?: string,
    ): Promise<string> => {
      mockNotificationLevelRepository.findOne.mockResolvedValue({
        notifications_level_id: 2,
      });
      mockNotificationTypeRepository.findOne.mockResolvedValue({
        notifications_type_id: 6,
      });
      mockNotificationRepository.save.mockResolvedValue(null);
      mockNotificationRepository.findOne.mockResolvedValue({
        obj_emitter_user: {
          id: 9,
          first_name: 'Ana',
          last_name: 'Reviewer',
          email: 'ana@example.com',
        },
        obj_result: {
          result_code: 4321,
          title: 'A bilateral result title',
          obj_result_by_initiatives: [
            {
              initiative_role_id: 1,
              is_active: true,
              obj_initiative: { id: 5, official_code: 'SP5' },
            },
          ],
          ...resultOverrides,
        },
      });
      mockSocketManagementService.getActiveUsers.mockResolvedValue({
        response: [{ userId: 2 }],
        status: 200,
      });
      mockSocketManagementService.sendNotificationToUsers.mockResolvedValue({
        status: 200,
      });

      await service.emitResultNotification(
        NotificationLevelEnum.RESULT,
        notificationType,
        [2],
        9,
        4321,
        renderedText,
      );

      const [, payload] =
        mockSocketManagementService.sendNotificationToUsers.mock.calls.at(-1);
      return payload.desc;
    };

    // SACN-R-3/R-4 (design §7.3): Approve now stores the new-shape lead sentence; the description
    // builder appends the result identity directly (no "The result" prefix, no comma). This
    // replaces the old approve-center assertion (`where your center was tagged … approved`) for
    // NEW rows — the legacy shape is covered separately below (SACN-R-7).
    it('builds the new-shape approved center copy with the SP code and the result identity appended', async () => {
      const desc = await emitAndReadDescription(
        NotificationTypeEnum.BILATERAL_RESULT_APPROVED,
        {},
        "SP06, as primary Science Program, has approved your center's result",
      );

      expect(desc).toBe(
        "SP06, as primary Science Program, has approved your center's result 4321 - A bilateral result title",
      );
      expect(desc).not.toContain('Your Result');
      expect(desc).not.toContain('where your center was tagged');
    });

    it('builds the new-shape approved center copy with the no-code fallback lead when the SP code is unknown', async () => {
      const desc = await emitAndReadDescription(
        NotificationTypeEnum.BILATERAL_RESULT_APPROVED,
        {},
        "The primary Science Program has approved your center's result",
      );

      expect(desc).toBe(
        "The primary Science Program has approved your center's result 4321 - A bilateral result title",
      );
    });

    // SACN-R-7: a legacy approve-center row (stored before this change) keeps rendering as before.
    it('keeps the legacy approve-center rendering for a pre-SACN row', async () => {
      const desc = await emitAndReadDescription(
        NotificationTypeEnum.BILATERAL_RESULT_APPROVED,
        {},
        'where your center was tagged, has been approved by the Science Program SP03.',
      );

      expect(desc).toBe(
        'The result 4321 - A bilateral result title, where your center was tagged, has been approved by the Science Program SP03.',
      );
    });

    // SACN-R-9 / Reject out of scope: the legacy center copy for Reject is unchanged.
    it('builds the center copy from stored text (rejected, no program code)', async () => {
      const desc = await emitAndReadDescription(
        NotificationTypeEnum.BILATERAL_RESULT_REJECTED,
        {},
        'where your center was tagged, has been rejected by the Science Program.',
      );

      expect(desc).toBe(
        'The result 4321 - A bilateral result title, where your center was tagged, has been rejected by the Science Program.',
      );
    });

    it('builds the approved copy with the result identity and the owner program code', async () => {
      const desc = await emitAndReadDescription(
        NotificationTypeEnum.BILATERAL_RESULT_APPROVED,
      );

      expect(desc).toBe(
        '✅ Your Result 4321 - A bilateral result title has been Approved by the Science Program SP5.',
      );
    });

    it('builds the rejected copy', async () => {
      const desc = await emitAndReadDescription(
        NotificationTypeEnum.BILATERAL_RESULT_REJECTED,
      );

      expect(desc).toBe(
        '❌ Your Result 4321 - A bilateral result title has been Rejected by the Science Program SP5.',
      );
    });

    it('truncates a long title', async () => {
      const desc = await emitAndReadDescription(
        NotificationTypeEnum.BILATERAL_RESULT_APPROVED,
        { title: 'x'.repeat(80) },
      );

      expect(desc).toContain(`${'x'.repeat(60)}...`);
      expect(desc).not.toContain('x'.repeat(61));
    });

    it('falls back to a generic program mention when no owner initiative is present', async () => {
      const desc = await emitAndReadDescription(
        NotificationTypeEnum.BILATERAL_RESULT_REJECTED,
        { obj_result_by_initiatives: [] },
      );

      expect(desc).toBe(
        '❌ Your Result 4321 - A bilateral result title has been Rejected by the Science Program.',
      );
    });
  });

  // NOTIF-T-12 (rework attempt 2, issue 2): `buildResultNotificationDescription`'s
  // `RESULT_BILATERAL_PROJECT_TAGGED` branch didn't disambiguate a bare project label from a
  // legacy/BCT-T-4 composed sentence, so the socket push (this describe, via
  // `emitResultNotification`) and `getRecentResultActivity`'s `message` field both garbled bare
  // rows. All 4 text shapes must render correctly here too, mirroring the client fix.
  describe('RESULT_BILATERAL_PROJECT_TAGGED notification copy', () => {
    const emitAndReadDescription = async (
      renderedText?: string,
      resultOverrides: Record<string, any> = {},
      emitterOverride?: Record<string, any> | null,
    ): Promise<string> => {
      mockNotificationLevelRepository.findOne.mockResolvedValue({
        notifications_level_id: 2,
      });
      mockNotificationTypeRepository.findOne.mockResolvedValue({
        notifications_type_id: 7,
      });
      mockNotificationRepository.save.mockResolvedValue(null);
      mockNotificationRepository.findOne.mockResolvedValue({
        obj_emitter_user:
          emitterOverride === undefined
            ? {
                id: 9,
                first_name: 'Jane',
                last_name: 'Doe',
                email: 'jane@example.com',
              }
            : emitterOverride,
        obj_result: {
          result_code: 4321,
          title: 'A bilateral result title',
          obj_result_by_initiatives: [
            {
              initiative_role_id: 1,
              is_active: true,
              obj_initiative: { id: 5, official_code: 'SP5' },
            },
          ],
          ...resultOverrides,
        },
      });
      mockSocketManagementService.getActiveUsers.mockResolvedValue({
        response: [{ userId: 2 }],
        status: 200,
      });
      mockSocketManagementService.sendNotificationToUsers.mockResolvedValue({
        status: 200,
      });

      await service.emitResultNotification(
        NotificationLevelEnum.RESULT,
        NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED,
        [2],
        9,
        4321,
        renderedText,
      );

      const [, payload] =
        mockSocketManagementService.sendNotificationToUsers.mock.calls.at(-1);
      return payload.desc;
    };

    // WPT-T-2 (`w1w2-project-tagged`, design §7.3/§9) — the five-shape table (shared with the
    // client's `notification-type.constants.spec.ts`, DR-2).
    it('builds the full sentence for a legacy bare project label (no Center label)', async () => {
      const desc = await emitAndReadDescription('P-1568-WBS0');

      expect(desc).toBe(
        'Jane Doe from SP5 has tagged the bilateral project P-1568-WBS0 from your center to result 4321 - A bilateral result title',
      );
      expect(desc).not.toContain('as contributor');
      expect(desc).not.toContain('The result');
      expect(desc).not.toContain('created by');
      expect(desc).not.toContain('Click to see the result.');
      expect(desc).not.toContain('()');
    });

    it('builds the full sentence for an enriched bare row, with the Center label in parentheses', async () => {
      const desc = await emitAndReadDescription('B-A1080 (ABC)');

      expect(desc).toBe(
        'Jane Doe from SP5 has tagged the bilateral project B-A1080 from your center (ABC) to result 4321 - A bilateral result title',
      );
    });

    it('treats only the LAST trailing (...) as the Center label, so a project name with its own parentheses keeps them in the code', async () => {
      const desc = await emitAndReadDescription(
        'Seeds (Phase 2) project (ABC)',
      );

      expect(desc).toBe(
        'Jane Doe from SP5 has tagged the bilateral project Seeds (Phase 2) project from your center (ABC) to result 4321 - A bilateral result title',
      );
    });

    it('falls back to "a Science Program" when the owner SP code is missing', async () => {
      const desc = await emitAndReadDescription('B-A1080 (ABC)', {
        obj_result_by_initiatives: [],
      });

      expect(desc).toBe(
        'Jane Doe from a Science Program has tagged the bilateral project B-A1080 from your center (ABC) to result 4321 - A bilateral result title',
      );
    });

    it('falls back to "A user" when the emitter is missing', async () => {
      const desc = await emitAndReadDescription('B-A1080 (ABC)', {}, null);

      expect(desc).toBe(
        'A user from SP5 has tagged the bilateral project B-A1080 from your center (ABC) to result 4321 - A bilateral result title',
      );
    });

    it('falls back to the old rendering for a BCT-T-4 submission-flow composed sentence', async () => {
      const bctText =
        'reported by AR has tagged the P-CIP of your center (CIP). Click to see the result.';
      const desc = await emitAndReadDescription(bctText);

      expect(desc).toBe(
        `The result 4321 - A bilateral result title ${bctText}`,
      );
    });

    it('falls back to the old rendering for a legacy (pre-fix) composed sentence', async () => {
      const legacyText =
        'created by SP04 has tagged the P-1568-WBS0. Click to see the result.';
      const desc = await emitAndReadDescription(legacyText);

      expect(desc).toBe(
        `The result 4321 - A bilateral result title ${legacyText}`,
      );
    });

    it('falls back to the generic update line (no "undefined") when text is empty', async () => {
      const desc = await emitAndReadDescription('   ');

      expect(desc).not.toContain('undefined');
      expect(desc).toBe('There is a new update on result 4321');
    });

    // BPT-T-2 (`bilateral-project-tagged`, design §7.2/§9, DD-3): the Center-reported shape is
    // checked FIRST, before `isComposedTaggedText` — a server twin of the client's (future)
    // `parseCenterReportedProjectText` in `notification-type.constants.ts`. Shape table pinned
    // identically in both specs (BPT-NFR-2).
    describe('Center-reported shape (BPT-R-3/R-4)', () => {
      it.each([
        [
          'ICRISAT has tagged the bilateral project B-A1187 from your center (ABC)',
          'ICRISAT has tagged the bilateral project B-A1187 from your center (ABC) to result 4321 - A bilateral result title',
        ],
        [
          'A CGIAR Center has tagged the bilateral project B-A1187 from your center (ABC)',
          'A CGIAR Center has tagged the bilateral project B-A1187 from your center (ABC) to result 4321 - A bilateral result title',
        ],
        [
          'ICRISAT has tagged the bilateral project Seeds (Phase 2) from your center (ABC)',
          'ICRISAT has tagged the bilateral project Seeds (Phase 2) from your center (ABC) to result 4321 - A bilateral result title',
        ],
      ])(
        'parses %s into the Center-reported sentence',
        async (text, expected) => {
          const desc = await emitAndReadDescription(text);

          expect(desc).toBe(expected);
        },
      );

      // Non-matches fall through to the existing (unchanged) composed/bare/empty paths.
      it.each([
        [
          'reported by AR has tagged the P-CIP of your center (CIP). Click to see the result.',
          'The result 4321 - A bilateral result title reported by AR has tagged the P-CIP of your center (CIP). Click to see the result.',
        ],
        [
          'B-A1080 (ABC)',
          'Jane Doe from SP5 has tagged the bilateral project B-A1080 from your center (ABC) to result 4321 - A bilateral result title',
        ],
        [
          'B-A1080',
          'Jane Doe from SP5 has tagged the bilateral project B-A1080 from your center to result 4321 - A bilateral result title',
        ],
        ['', 'There is a new update on result 4321'],
        [
          'ICRISAT has tagged the bilateral project B-A1187 from your center ()',
          'The result 4321 - A bilateral result title ICRISAT has tagged the bilateral project B-A1187 from your center ()',
        ],
      ])(
        'does NOT match the Center-reported shape for %s',
        async (text, expected) => {
          const desc = await emitAndReadDescription(text);

          expect(desc).toBe(expected);
        },
      );

      it('includes the full identity when both the result code and title resolve', async () => {
        const desc = await emitAndReadDescription(
          'ICRISAT has tagged the bilateral project B-A1187 from your center (ABC)',
        );

        expect(desc).toBe(
          'ICRISAT has tagged the bilateral project B-A1187 from your center (ABC) to result 4321 - A bilateral result title',
        );
      });

      it('drops the title from the identity when only the result code resolves', async () => {
        const desc = await emitAndReadDescription(
          'ICRISAT has tagged the bilateral project B-A1187 from your center (ABC)',
          { title: undefined },
        );

        expect(desc).toBe(
          'ICRISAT has tagged the bilateral project B-A1187 from your center (ABC) to result 4321',
        );
      });

      it('drops the identity entirely when neither the result code nor the title resolve', async () => {
        const desc = await emitAndReadDescription(
          'ICRISAT has tagged the bilateral project B-A1187 from your center (ABC)',
          { title: undefined, result_code: undefined },
        );

        expect(desc).toBe(
          'ICRISAT has tagged the bilateral project B-A1187 from your center (ABC) to result',
        );
      });
    });
  });

  // WCT-T-1 (design.md §7.1, requirements.md WCT-R-5 push clause) — the real-time socket push
  // must mirror the client's bare-shape sentence, not the shared `buildTaggedSuffixDescription`
  // fallback. Composed (legacy) and empty text keep the old rendering, mirroring the
  // `RESULT_BILATERAL_PROJECT_TAGGED` case above.
  describe('RESULT_CENTER_TAGGED notification copy (WCT-R-5 push clause)', () => {
    const emitAndReadDescription = async (
      renderedText?: string,
      resultOverrides: Record<string, any> = {},
    ): Promise<string> => {
      mockNotificationLevelRepository.findOne.mockResolvedValue({
        notifications_level_id: 2,
      });
      mockNotificationTypeRepository.findOne.mockResolvedValue({
        notifications_type_id: 8,
      });
      mockNotificationRepository.save.mockResolvedValue(null);
      mockNotificationRepository.findOne.mockResolvedValue({
        obj_emitter_user: {
          id: 9,
          first_name: 'Jane',
          last_name: 'Doe',
          email: 'jane@example.com',
        },
        obj_result: {
          result_code: 9398,
          title: 'A pooled funding result',
          obj_result_by_initiatives: [
            {
              initiative_role_id: 1,
              is_active: true,
              obj_initiative: { id: 1, official_code: 'SP01' },
            },
          ],
          ...resultOverrides,
        },
      });
      mockSocketManagementService.getActiveUsers.mockResolvedValue({
        response: [{ userId: 2 }],
        status: 200,
      });
      mockSocketManagementService.sendNotificationToUsers.mockResolvedValue({
        status: 200,
      });

      await service.emitResultNotification(
        NotificationLevelEnum.RESULT,
        NotificationTypeEnum.RESULT_CENTER_TAGGED,
        [2],
        9,
        9398,
        renderedText,
      );

      const [, payload] =
        mockSocketManagementService.sendNotificationToUsers.mock.calls.at(-1);
      return payload.desc;
    };

    // Falsifier: the push `desc` for bare 'ABC' on result 9398 owned by SP01 is anything other
    // than `SP01 has tagged your CG Center as a contributor (ABC) to result 9398 - <title>`.
    it('builds the full sentence for a bare center acronym', async () => {
      const desc = await emitAndReadDescription('ABC');

      expect(desc).toBe(
        'SP01 has tagged your CG Center as a contributor (ABC) to result 9398 - A pooled funding result',
      );
    });

    it('falls back to "a Science Program" when the owner SP code is missing', async () => {
      const desc = await emitAndReadDescription('ABC', {
        obj_result_by_initiatives: [],
      });

      expect(desc).toBe(
        'a Science Program has tagged your CG Center as a contributor (ABC) to result 9398 - A pooled funding result',
      );
    });

    // Falsifier: a composed legacy text's push `desc` changes.
    it('falls back to the old suffix rendering for a composed (legacy) sentence', async () => {
      const legacyText =
        'created by SP01 has tagged the International Center X. Click to see the result.';
      const desc = await emitAndReadDescription(legacyText);

      expect(desc).toBe(
        `The result 9398 - A pooled funding result ${legacyText}`,
      );
    });

    it('falls back to the old suffix rendering for a BCT composed sentence', async () => {
      const bctText =
        'reported by AfricaRice has tagged the CIP. Click to see the result.';
      const desc = await emitAndReadDescription(bctText);

      expect(desc).toBe(`The result 9398 - A pooled funding result ${bctText}`);
    });

    it('falls back to the generic update line when text is empty', async () => {
      const desc = await emitAndReadDescription('   ');

      expect(desc).not.toContain('undefined');
      expect(desc).toBe('There is a new update on result 9398');
    });
  });

  // `APF-T-3` / `design.md` §6.4 "Write path".
  describe('emitBilateralAiJobNotification', () => {
    it('writes a direct row: result_id NULL, target_user = the job owner, RESULT level', async () => {
      mockNotificationLevelRepository.findOne.mockResolvedValue({
        notifications_level_id: 2,
      });
      mockNotificationTypeRepository.findOne.mockResolvedValue({
        notifications_type_id: 9,
      });
      mockNotificationRepository.save.mockResolvedValue({
        notification_id: 501,
      });

      const result = await service.emitBilateralAiJobNotification(
        42,
        'AI-assisted processing finished — 2 drafts ready for AfricaRice · 2 documents · 6 min https://x/bilateral/AfricaRice/drafts',
      );

      expect(mockNotificationLevelRepository.findOne).toHaveBeenCalledWith({
        where: { type: NotificationLevelEnum.RESULT },
      });
      expect(mockNotificationTypeRepository.findOne).toHaveBeenCalledWith({
        where: { type: NotificationTypeEnum.BILATERAL_AI_JOB_FINISHED },
      });
      expect(mockNotificationRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          target_user: 42,
          result_id: null,
          notification_level: 2,
          notification_type: 9,
          text: expect.stringContaining('2 documents · 6 min'),
        }),
      );
      expect(result).toEqual({ notification_id: 501 });
    });

    it('never throws — returns null when the notification catalog is missing', async () => {
      mockNotificationLevelRepository.findOne.mockResolvedValue(null);
      mockNotificationTypeRepository.findOne.mockResolvedValue(null);

      const result = await service.emitBilateralAiJobNotification(42, 'text');

      expect(result).toBeNull();
      expect(mockNotificationRepository.save).not.toHaveBeenCalled();
    });

    it('never throws — returns null when the write itself fails', async () => {
      mockNotificationLevelRepository.findOne.mockResolvedValue({
        notifications_level_id: 2,
      });
      mockNotificationTypeRepository.findOne.mockResolvedValue({
        notifications_type_id: 9,
      });
      mockNotificationRepository.save.mockRejectedValue(new Error('db down'));

      await expect(
        service.emitBilateralAiJobNotification(42, 'text'),
      ).resolves.toBeNull();
    });
  });

  // `design.md` §6.4 "Read path": a job notification has no result, so the existing
  // `obj_result`-filtered queries can never return it — each read path gains a branch.
  describe('read-path branch for BILATERAL_AI_JOB_FINISHED (design.md §6.4)', () => {
    const user: TokenDto = {
      id: 42,
      email: 'uploader@cgiar.org',
      first_name: 'Uploader',
      last_name: 'User',
    };

    const jobRow = (overrides: Record<string, any> = {}) => ({
      notification_id: '900',
      target_user: 42,
      result_id: null,
      obj_result: null,
      obj_notification_type: {
        type: NotificationTypeEnum.BILATERAL_AI_JOB_FINISHED,
      },
      text: 'AI-assisted processing finished — 1 draft ready for AfricaRice · 1 document · 3 min https://x/drafts',
      created_date: new Date('2026-09-15T12:00:00Z'),
      read: false,
      ...overrides,
    });

    describe('getAllNotifications', () => {
      it('merges a job-type row into notificationsPending for the uploader', async () => {
        mockNotificationRepository.find
          .mockResolvedValueOnce([]) // notificationsViewed (result-based)
          .mockResolvedValueOnce([]) // notificationsPending (result-based)
          .mockResolvedValueOnce([]) // notificationAnnouncement
          .mockResolvedValueOnce([]) // job-finished, viewed
          .mockResolvedValueOnce([jobRow()]); // job-finished, pending

        const result = await service.getAllNotifications(user);

        expect(result.status).toBe(200);
        expect(result.response.notificationsPending).toEqual([jobRow()]);
        expect(result.response.notificationsViewed).toEqual([]);
        // The job-finished lookups are scoped to the recipient, not to a result.
        expect(mockNotificationRepository.find).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              target_user: 42,
              read: false,
              obj_notification_type: {
                type: NotificationTypeEnum.BILATERAL_AI_JOB_FINISHED,
              },
            }),
          }),
        );
      });

      // NOTIF-T-8 / NOTIF-R-13: the Updates-tab query must select/relate the same
      // row-badge fields `share-result-request.service.ts::getRequestRelations()`
      // already returns on the Requests tab, so `results-notifications.component`
      // can render funding/type/level badges and the bilateral project name for
      // Updates rows too (`NOTIF-T-9`).
      it('widens the obj_result select/relations with source, type, level and bilateral-project fields', async () => {
        mockNotificationRepository.find
          .mockResolvedValueOnce([]) // notificationsViewed
          .mockResolvedValueOnce([]) // notificationsPending
          .mockResolvedValueOnce([]) // notificationAnnouncement
          .mockResolvedValueOnce([]) // job-finished, viewed
          .mockResolvedValueOnce([]); // job-finished, pending

        await service.getAllNotifications(user);

        const resultSelectShape = expect.objectContaining({
          source: true,
          obj_result_type: { id: true, name: true },
          obj_result_level: { id: true, name: true },
          obj_result_by_project: expect.objectContaining({
            id: true,
            project_id: true,
            is_lead: true,
            is_active: true,
            obj_clarisa_project: { id: true, shortName: true, fullName: true },
          }),
        });
        const resultRelationsShape = expect.objectContaining({
          obj_result_type: true,
          obj_result_level: true,
          obj_result_by_project: { obj_clarisa_project: true },
        });

        // First two calls are the result-scoped notificationsViewed/notificationsPending
        // queries — both go through `getNotificattionSelect()`/`getNotificationRelations()`.
        expect(mockNotificationRepository.find).toHaveBeenNthCalledWith(
          1,
          expect.objectContaining({
            select: expect.objectContaining({ obj_result: resultSelectShape }),
            relations: expect.objectContaining({
              obj_result: resultRelationsShape,
            }),
          }),
        );
        expect(mockNotificationRepository.find).toHaveBeenNthCalledWith(
          2,
          expect.objectContaining({
            select: expect.objectContaining({ obj_result: resultSelectShape }),
            relations: expect.objectContaining({
              obj_result: resultRelationsShape,
            }),
          }),
        );
      });

      // NOTIF-T-8 rework: the widened select was copied from the Requests-side query
      // shape, but `share-result-request.service.ts::getRequest()`'s POST-PROCESSING
      // mapper (`source_name` derivation + inactive `obj_result_by_project` filtering)
      // was not. These assert the actual RETURNED payload, not just the query shape.
      it('computes obj_result.source_name on the returned payload (non-Result source -> W3/Bilaterals)', async () => {
        const pendingRow = {
          notification_id: '1',
          target_user: 42,
          result_id: 10,
          read: false,
          obj_result: {
            result_code: 10,
            title: 'A bilateral result',
            source: 'API',
            obj_result_by_project: [],
          },
        };
        mockNotificationRepository.find
          .mockResolvedValueOnce([]) // notificationsViewed
          .mockResolvedValueOnce([pendingRow]) // notificationsPending
          .mockResolvedValueOnce([]) // notificationAnnouncement
          .mockResolvedValueOnce([]) // job-finished, viewed
          .mockResolvedValueOnce([]); // job-finished, pending

        const result = await service.getAllNotifications(user);

        expect(result.response.notificationsPending[0].obj_result).toEqual(
          expect.objectContaining({
            source: 'API',
            source_name: 'W3/Bilaterals',
          }),
        );
      });

      it('computes obj_result.source_name as W1/W2 when source is Result', async () => {
        const viewedRow = {
          notification_id: '2',
          target_user: 42,
          result_id: 11,
          read: true,
          created_date: new Date('2026-09-20T10:00:00Z'),
          obj_result: {
            result_code: 11,
            title: 'A W1/W2 result',
            source: 'Result',
            obj_result_by_project: [],
          },
        };
        mockNotificationRepository.find
          .mockResolvedValueOnce([viewedRow]) // notificationsViewed
          .mockResolvedValueOnce([]) // notificationsPending
          .mockResolvedValueOnce([]) // notificationAnnouncement
          .mockResolvedValueOnce([]) // job-finished, viewed
          .mockResolvedValueOnce([]); // job-finished, pending

        const result = await service.getAllNotifications(user);

        expect(result.response.notificationsViewed[0].obj_result).toEqual(
          expect.objectContaining({ source: 'Result', source_name: 'W1/W2' }),
        );
      });

      it('filters obj_result_by_project down to only is_active links on the returned payload', async () => {
        const pendingRow = {
          notification_id: '3',
          target_user: 42,
          result_id: 12,
          read: false,
          obj_result: {
            result_code: 12,
            title: 'A result tagged to two projects',
            source: 'Result',
            obj_result_by_project: [
              {
                id: 1,
                project_id: 100,
                is_active: true,
                obj_clarisa_project: { id: 100, shortName: 'Active Project' },
              },
              {
                id: 2,
                project_id: 200,
                is_active: false,
                obj_clarisa_project: { id: 200, shortName: 'Removed Project' },
              },
            ],
          },
        };
        mockNotificationRepository.find
          .mockResolvedValueOnce([]) // notificationsViewed
          .mockResolvedValueOnce([pendingRow]) // notificationsPending
          .mockResolvedValueOnce([]) // notificationAnnouncement
          .mockResolvedValueOnce([]) // job-finished, viewed
          .mockResolvedValueOnce([]); // job-finished, pending

        const result = await service.getAllNotifications(user);

        const returnedLinks =
          result.response.notificationsPending[0].obj_result
            .obj_result_by_project;
        expect(returnedLinks).toHaveLength(1);
        expect(returnedLinks[0]).toEqual(
          expect.objectContaining({ project_id: 100, is_active: true }),
        );
      });

      it('leaves obj_result untouched (no-op) for a bilateral-AI-job row with obj_result null', async () => {
        mockNotificationRepository.find
          .mockResolvedValueOnce([]) // notificationsViewed
          .mockResolvedValueOnce([]) // notificationsPending
          .mockResolvedValueOnce([]) // notificationAnnouncement
          .mockResolvedValueOnce([]) // job-finished, viewed
          .mockResolvedValueOnce([jobRow()]); // job-finished, pending

        const result = await service.getAllNotifications(user);

        expect(result.response.notificationsPending).toEqual([jobRow()]);
      });
    });

    describe('getPopUpNotifications', () => {
      it('includes an unread job-type row for the uploader', async () => {
        mockUserRepository.findOne.mockResolvedValue({
          last_pop_up_viewed: null,
        });
        mockNotificationRepository.find
          .mockResolvedValueOnce([]) // result-based pop-ups
          .mockResolvedValueOnce([jobRow()]); // job-finished pop-ups
        mockShareResultRequestService.getReceivedResultRequestPopUp.mockResolvedValue(
          [],
        );

        const result = await service.getPopUpNotifications(user);

        expect(result.response).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ notification_id: '900' }),
          ]),
        );
      });

      it('computes source_name and filters inactive obj_result_by_project links on the returned payload', async () => {
        mockUserRepository.findOne.mockResolvedValue({
          last_pop_up_viewed: null,
        });
        const updateRow = {
          notification_id: '4',
          target_user: 42,
          result_id: 13,
          read: false,
          obj_result: {
            result_code: 13,
            title: 'A tagged result',
            source: 'API',
            obj_result_by_project: [
              {
                id: 1,
                project_id: 100,
                is_active: true,
                obj_clarisa_project: { id: 100, shortName: 'Active Project' },
              },
              {
                id: 2,
                project_id: 200,
                is_active: false,
                obj_clarisa_project: { id: 200, shortName: 'Removed Project' },
              },
            ],
          },
        };
        mockNotificationRepository.find
          .mockResolvedValueOnce([updateRow]) // result-based pop-ups
          .mockResolvedValueOnce([]); // job-finished pop-ups
        mockShareResultRequestService.getReceivedResultRequestPopUp.mockResolvedValue(
          [],
        );

        const result = await service.getPopUpNotifications(user);

        const returnedRow = (result.response as any[]).find(
          (n) => n.notification_id === '4',
        );
        expect(returnedRow.obj_result.source_name).toBe('W3/Bilaterals');
        expect(returnedRow.obj_result.obj_result_by_project).toHaveLength(1);
        expect(returnedRow.obj_result.obj_result_by_project[0]).toEqual(
          expect.objectContaining({ project_id: 100 }),
        );
      });

      it('excludes it for a different recipient (scoped to target_user)', async () => {
        mockUserRepository.findOne.mockResolvedValue({
          last_pop_up_viewed: null,
        });
        mockNotificationRepository.find
          .mockResolvedValueOnce([]) // result-based pop-ups
          .mockResolvedValueOnce([]); // this recipient has no job-finished rows
        mockShareResultRequestService.getReceivedResultRequestPopUp.mockResolvedValue(
          [],
        );

        const result = await service.getPopUpNotifications({
          ...user,
          id: 999,
        });

        expect(result.response).toEqual([]);
        expect(mockNotificationRepository.find).toHaveBeenNthCalledWith(
          2,
          expect.objectContaining({
            where: expect.objectContaining({ target_user: 999 }),
          }),
        );
      });
    });

    describe('getRecentResultActivity', () => {
      it('merges a job-type row for the uploader alongside result-based activity (regression: a result-type row still requires the initiative relation)', async () => {
        mockNotificationLevelRepository.findOne.mockResolvedValue({
          notifications_level_id: 2,
        });
        mockUserRepository.InitiativeByUser.mockResolvedValue([{ id: 1 }]);

        const queryBuilder: any = {
          innerJoinAndSelect: jest.fn().mockReturnThis(),
          innerJoin: jest.fn().mockReturnThis(),
          leftJoinAndSelect: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          orderBy: jest.fn().mockReturnThis(),
          take: jest.fn().mockReturnThis(),
          getMany: jest.fn().mockResolvedValue([
            {
              notification_id: '1',
              result_id: 200,
              obj_result: {
                result_code: 1234,
                title: 'Result with owner',
                obj_result_by_initiatives: [
                  {
                    initiative_role_id: 1,
                    is_active: true,
                    initiative_id: 55,
                    obj_initiative: {
                      name: 'Primary Initiative',
                      official_code: 'PI-1',
                    },
                  },
                ],
              },
              obj_notification_type: {
                type: NotificationTypeEnum.RESULT_SUBMITTED,
              },
              obj_emitter_user: null,
              emitter_user: null,
              created_date: new Date('2026-09-15T09:00:00Z'),
            },
          ]),
        };
        mockNotificationRepository.createQueryBuilder.mockReturnValue(
          queryBuilder,
        );
        mockNotificationRepository.find.mockResolvedValue([
          jobRow({ created_date: new Date('2026-09-15T13:00:00Z') }),
        ]);

        const result = await service.getRecentResultActivity(user, 5);

        expect(result.status).toBe(200);
        // Still-required regression: the result-type row keeps needing the owner initiative
        // relation — it is present here because the fixture carries it, not because the branch
        // relaxed that requirement.
        expect(result.response).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              resultId: 200,
              initiativeOfficialCode: 'PI-1',
            }),
            expect.objectContaining({
              resultId: null,
              eventType: NotificationTypeEnum.BILATERAL_AI_JOB_FINISHED,
              message: expect.stringContaining('1 document · 3 min'),
            }),
          ]),
        );
        // The job row is the most recent (13:00 vs 09:00) so it sorts first.
        expect(result.response[0]).toMatchObject({
          eventType: NotificationTypeEnum.BILATERAL_AI_JOB_FINISHED,
        });
      });
    });
  });

  // `PSR-T-7`/`PSR-DD-7`: the 3 Center-notice types read back through an ownerless path
  // (design.md §6.1, §2.2) — no `initiative_role_id = 1` condition — so a declined/moved
  // notice for a result with no role-1 owner is never silently dropped, and are excluded from
  // the role-1-joined queries so an accepted notice (owned result) is never merged in twice.
  describe('Center notices — ownerless read path (PSR-T-7)', () => {
    const user: TokenDto = {
      id: 42,
      email: 'center-user@cgiar.org',
      first_name: 'Center',
      last_name: 'User',
    };

    const CENTER_NOTICE_TYPES = [
      NotificationTypeEnum.PRIMARY_PROGRAM_REQUEST_ACCEPTED,
      NotificationTypeEnum.PRIMARY_PROGRAM_REQUEST_DECLINED,
      NotificationTypeEnum.PRIMARY_PROGRAM_REQUEST_MOVED,
    ];

    // Disqualifier guard: this fixture has NO `obj_result_by_initiatives` role-1 row at all —
    // the ownerless path must not depend on one being absent-but-present, it must work when
    // there is genuinely no owner.
    const centerNoticeRow = (overrides: Record<string, any> = {}) => ({
      notification_id: '2001',
      target_user: 42,
      result_id: 501,
      read: false,
      text: 'SP12 declined to be the primary Science Program of this result. Pick another primary Science Program. Click to see the result.',
      obj_result: {
        result_code: 501,
        title: 'An ownerless bilateral result',
        source: 'API',
        is_active: true,
        obj_result_by_initiatives: [], // no role-1 owner
        obj_result_by_project: [],
      },
      obj_notification_type: {
        type: NotificationTypeEnum.PRIMARY_PROGRAM_REQUEST_DECLINED,
      },
      created_date: new Date('2026-09-30T10:00:00Z'),
      ...overrides,
    });

    describe('getAllNotifications', () => {
      it('Falsifier 1: a declined notice for an ownerless result is NOT missing from getAllNotifications', async () => {
        mockNotificationRepository.find
          .mockResolvedValueOnce([]) // notificationsViewed (role-1-joined, excludes center notices)
          .mockResolvedValueOnce([]) // notificationsPending (role-1-joined, excludes center notices)
          .mockResolvedValueOnce([]) // notificationAnnouncement
          .mockResolvedValueOnce([]) // job-finished, viewed
          .mockResolvedValueOnce([]) // job-finished, pending
          .mockResolvedValueOnce([]) // center notice, viewed
          .mockResolvedValueOnce([centerNoticeRow()]); // center notice, pending

        const result = await service.getAllNotifications(user);

        expect(result.status).toBe(200);
        expect(result.response.notificationsPending).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              notification_id: '2001',
              text: centerNoticeRow().text,
              obj_notification_type: {
                type: NotificationTypeEnum.PRIMARY_PROGRAM_REQUEST_DECLINED,
              },
              obj_result: expect.objectContaining({
                source: 'API',
                source_name: 'W3/Bilaterals',
              }),
            }),
          ]),
        );

        // The role-1-joined queries must exclude the 3 Center-notice types (PSR-DD-7). Call 1
        // (viewed) is keyset-paged (PAGE-T-3), so its `where` is the cursor-expanded array —
        // with no cursor it is a single-entry array wrapping the original condition.
        expect(mockNotificationRepository.find).toHaveBeenNthCalledWith(
          1,
          expect.objectContaining({
            where: [
              expect.objectContaining({
                obj_notification_type: { type: Not(In(CENTER_NOTICE_TYPES)) },
              }),
            ],
          }),
        );

        // The ownerless query itself carries no `initiative_role_id` condition and is scoped
        // to this recipient only.
        expect(mockNotificationRepository.find).toHaveBeenNthCalledWith(
          7,
          expect.objectContaining({
            where: expect.objectContaining({
              target_user: 42,
              read: false,
              obj_result: { is_active: true },
              obj_notification_type: { type: In(CENTER_NOTICE_TYPES) },
            }),
          }),
        );
      });

      // Reviewer finding 2 (rework attempt 2): a test that only checks the RESULT count can't
      // fail — the mocked role-1 finds return `[]` regardless of `where`, so the row could only
      // ever come back once no matter what the exclusion says. The real guard is the exclusion
      // filter itself, on EVERY role-1-joined call (both viewed AND pending — attempt 1 only
      // asserted call 1). Proven to fail first: deleting either exclusion in the service made
      // this red (recorded below the block), then restored to green.
      it('Falsifier 2: BOTH role-1-joined queries (viewed and pending) exclude the Center-notice types, so neither can ever return this row', async () => {
        mockNotificationRepository.find
          .mockResolvedValueOnce([]) // notificationsViewed — must exclude center-notice types
          .mockResolvedValueOnce([]) // notificationsPending — must exclude center-notice types
          .mockResolvedValueOnce([]) // notificationAnnouncement
          .mockResolvedValueOnce([]) // job-finished, viewed
          .mockResolvedValueOnce([]) // job-finished, pending
          .mockResolvedValueOnce([]) // center notice, viewed
          .mockResolvedValueOnce([centerNoticeRow()]); // center notice, pending

        await service.getAllNotifications(user);

        // Call 1 (viewed) is keyset-paged (PAGE-T-3): its `where` is the cursor-expanded
        // single-entry array; call 2 (pending) is never paged and keeps the plain object.
        expect(mockNotificationRepository.find).toHaveBeenNthCalledWith(
          1,
          expect.objectContaining({
            where: [
              expect.objectContaining({
                obj_notification_type: { type: Not(In(CENTER_NOTICE_TYPES)) },
              }),
            ],
          }),
        );
        expect(mockNotificationRepository.find).toHaveBeenNthCalledWith(
          2,
          expect.objectContaining({
            where: expect.objectContaining({
              obj_notification_type: { type: Not(In(CENTER_NOTICE_TYPES)) },
            }),
          }),
        );
      });

      it('Disqualifier guard: the fixture carries no role-1 row at all', () => {
        expect(centerNoticeRow().obj_result.obj_result_by_initiatives).toEqual(
          [],
        );
      });
    });

    describe('getPopUpNotifications', () => {
      it('Falsifier 1: a declined notice for an ownerless result is NOT missing from getPopUpNotifications', async () => {
        mockUserRepository.findOne.mockResolvedValue({
          last_pop_up_viewed: null,
        });
        mockNotificationRepository.find
          .mockResolvedValueOnce([]) // result-based pop-ups (role-1-joined)
          .mockResolvedValueOnce([]) // job-finished pop-ups
          .mockResolvedValueOnce([centerNoticeRow()]); // center notice pop-ups
        mockShareResultRequestService.getReceivedResultRequestPopUp.mockResolvedValue(
          [],
        );

        const result = await service.getPopUpNotifications(user);

        expect(result.response).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              notification_id: '2001',
              text: centerNoticeRow().text,
              obj_notification_type: {
                type: NotificationTypeEnum.PRIMARY_PROGRAM_REQUEST_DECLINED,
              },
              obj_result: expect.objectContaining({
                source: 'API',
                source_name: 'W3/Bilaterals',
              }),
            }),
          ]),
        );
      });

      // Reviewer finding 2 (rework attempt 2): the real guard is the exclusion on the
      // role-1-joined `whereConditions`, not the count of the mocked (empty-regardless) result.
      it('Falsifier 2: the role-1-joined query excludes the Center-notice types, so it can never return this row', async () => {
        mockUserRepository.findOne.mockResolvedValue({
          last_pop_up_viewed: null,
        });
        mockNotificationRepository.find
          .mockResolvedValueOnce([]) // result-based pop-ups — must exclude center-notice types
          .mockResolvedValueOnce([]) // job-finished pop-ups
          .mockResolvedValueOnce([centerNoticeRow()]); // center notice pop-ups
        mockShareResultRequestService.getReceivedResultRequestPopUp.mockResolvedValue(
          [],
        );

        await service.getPopUpNotifications(user);

        expect(mockNotificationRepository.find).toHaveBeenNthCalledWith(
          1,
          expect.objectContaining({
            where: expect.objectContaining({
              obj_notification_type: { type: Not(In(CENTER_NOTICE_TYPES)) },
            }),
          }),
        );
      });
    });
  });

  // `RSF-T-3` / `RSF-R-3` — only an ACTIVE role-1 row is the owner/primary in the notification
  // readers, but the filter runs on the loaded rows, never on the relation `where` (`DD-3`): an
  // `is_active` in that `where` would also hide every notification of an ownerless result.
  describe('RSF-T-3 — active role-1 only; the notification is never hidden', () => {
    const user: TokenDto = {
      id: 42,
      email: 'sp-user@cgiar.org',
      first_name: 'Sp',
      last_name: 'User',
    };

    const initiativeRow = (
      code: string,
      overrides: Record<string, any> = {},
    ) => ({
      initiative_id: 1,
      initiative_role_id: 1,
      is_active: true,
      obj_initiative: { id: 1, official_code: code },
      ...overrides,
    });

    const notificationRow = (initiatives: Record<string, any>[]) => ({
      notification_id: '3001',
      target_user: 42,
      result_id: 9550,
      read: false,
      obj_result: {
        result_code: 9550,
        title: 'Owner changed result',
        source: 'API',
        obj_result_by_initiatives: initiatives,
        obj_result_by_project: [],
      },
      obj_notification_type: { type: NotificationTypeEnum.RESULT_SUBMITTED },
      created_date: new Date('2026-10-01T10:00:00Z'),
    });

    // SP09 (retired) FIRST, SP11 (active) second — the order that makes `[0]` wrong.
    const ownerChanged = () => [
      initiativeRow('SP09', { is_active: false }),
      initiativeRow('SP11'),
    ];
    const ownerless = () => [initiativeRow('SP09', { is_active: false })];

    const codesOf = (row: any) =>
      row.obj_result.obj_result_by_initiatives.map(
        (i: any) => i.obj_initiative.official_code,
      );

    const ROLE_1_WHERE = {
      is_active: true,
      obj_result_by_initiatives: { initiative_role_id: 1 },
    };

    describe('getAllNotifications', () => {
      it('drops the inactive role-1 row from pending and viewed payloads (owner changed)', async () => {
        mockNotificationRepository.find
          .mockResolvedValueOnce([notificationRow(ownerChanged())]) // viewed
          .mockResolvedValueOnce([notificationRow(ownerChanged())]); // pending

        const result = await service.getAllNotifications(user);

        expect(codesOf(result.response.notificationsPending[0])).toEqual([
          'SP11',
        ]);
        expect(codesOf(result.response.notificationsViewed[0])).toEqual([
          'SP11',
        ]);
      });

      // Ownerless falsifier: the notification must NOT disappear, and the `find` options keep the
      // ORIGINAL relation `where` (no `is_active` on `obj_result_by_initiatives`).
      it('still returns the notification of an ownerless result, with an empty initiatives list', async () => {
        mockNotificationRepository.find
          .mockResolvedValueOnce([]) // viewed
          .mockResolvedValueOnce([notificationRow(ownerless())]); // pending

        const result = await service.getAllNotifications(user);

        expect(result.response.notificationsPending).toHaveLength(1);
        expect(
          result.response.notificationsPending[0].obj_result
            .obj_result_by_initiatives,
        ).toEqual([]);

        const viewedCall = mockNotificationRepository.find.mock.calls[0][0];
        const pendingCall = mockNotificationRepository.find.mock.calls[1][0];
        expect(pendingCall.where.obj_result).toEqual(ROLE_1_WHERE);
        expect(viewedCall.where[0].obj_result).toEqual(ROLE_1_WHERE);
        // The activity flag is selected so the loaded rows can be filtered.
        expect(pendingCall.select.obj_result.obj_result_by_initiatives).toEqual(
          expect.objectContaining({ is_active: true }),
        );
      });
    });

    describe('getPopUpNotifications', () => {
      beforeEach(() => {
        mockUserRepository.findOne.mockResolvedValue({
          last_pop_up_viewed: null,
        });
        mockShareResultRequestService.getReceivedResultRequestPopUp.mockResolvedValue(
          [],
        );
      });

      it('drops the inactive role-1 row from the payload (owner changed)', async () => {
        mockNotificationRepository.find.mockResolvedValueOnce([
          notificationRow(ownerChanged()),
        ]);

        const result = await service.getPopUpNotifications(user);

        expect(codesOf((result.response as any[])[0])).toEqual(['SP11']);
      });

      it('still returns the notification of an ownerless result, with an empty initiatives list', async () => {
        mockNotificationRepository.find.mockResolvedValueOnce([
          notificationRow(ownerless()),
        ]);

        const result = await service.getPopUpNotifications(user);

        expect(result.response as any[]).toHaveLength(1);
        expect(
          (result.response as any[])[0].obj_result.obj_result_by_initiatives,
        ).toEqual([]);

        const findOptions = mockNotificationRepository.find.mock.calls[0][0];
        expect(findOptions.where.obj_result).toEqual(ROLE_1_WHERE);
        expect(findOptions.select.obj_result.obj_result_by_initiatives).toEqual(
          expect.objectContaining({ is_active: true }),
        );
      });
    });

    // The emit path loads EVERY initiative of the result (no relation `where`), so the role and
    // the activity flag both have to be selected and checked.
    describe('resolveOwnerProgramCode (emit path)', () => {
      const emitAndReadDescription = async (
        initiatives: Record<string, any>[],
      ): Promise<string> => {
        mockNotificationLevelRepository.findOne.mockResolvedValue({
          notifications_level_id: 2,
        });
        mockNotificationTypeRepository.findOne.mockResolvedValue({
          notifications_type_id: 6,
        });
        mockNotificationRepository.save.mockResolvedValue(null);
        mockNotificationRepository.findOne.mockResolvedValue({
          obj_emitter_user: { id: 9, first_name: 'Ana', last_name: 'R' },
          obj_result: {
            result_code: 4321,
            title: 'A bilateral result title',
            obj_result_by_initiatives: initiatives,
          },
        });
        mockSocketManagementService.getActiveUsers.mockResolvedValue({
          response: [{ userId: 2 }],
          status: 200,
        });
        mockSocketManagementService.sendNotificationToUsers.mockResolvedValue({
          status: 200,
        });

        await service.emitResultNotification(
          NotificationLevelEnum.RESULT,
          NotificationTypeEnum.BILATERAL_RESULT_APPROVED,
          [2],
          9,
          4321,
        );

        return mockSocketManagementService.sendNotificationToUsers.mock.calls.at(
          -1,
        )[1].desc;
      };

      it('names the active role-1 SP even when a retired role-1 SP comes first', async () => {
        const desc = await emitAndReadDescription(ownerChanged());

        expect(desc).toContain('Science Program SP11.');
        expect(desc).not.toContain('SP09');
      });

      it('names no SP when the only role-1 row is inactive and a role-2 contributor is active', async () => {
        const desc = await emitAndReadDescription([
          initiativeRow('SP09', { is_active: false }),
          initiativeRow('SP22', { initiative_role_id: 2 }),
        ]);

        expect(desc).toContain('by the Science Program.');
        expect(desc).not.toContain('SP22');
        expect(desc).not.toContain('SP09');
      });
    });
  });

  // `PSR-T-7` — the socket-push description for the 3 Center-notice types (`buildResultNotificationDescription`).
  describe('buildResultNotificationDescription — Center notices (PSR-T-7)', () => {
    beforeEach(() => {
      mockNotificationLevelRepository.findOne.mockResolvedValue({
        notifications_level_id: 2,
      });
      mockNotificationTypeRepository.findOne.mockResolvedValue({
        notifications_type_id: 20,
      });
      mockNotificationRepository.save.mockResolvedValue(null);
      mockSocketManagementService.getActiveUsers.mockResolvedValue({
        response: [{ userId: 7 }],
        status: 200,
      });
      mockSocketManagementService.sendNotificationToUsers.mockResolvedValue({
        status: 200,
      });
    });

    // Reviewer finding 1 (rework attempt 2): the stored sentence's SUBJECT is the SP ("SP09
    // accepted ... of this result. Click to see the result."), not a suffix that finishes a
    // sentence started by "The result <id>". The identity replaces "this result" in place —
    // the sentence keeps its own subject/verb and names the result exactly once.
    it.each([
      [
        NotificationTypeEnum.PRIMARY_PROGRAM_REQUEST_ACCEPTED,
        'SP09 accepted to be the primary Science Program of this result. Click to see the result.',
        'SP09 accepted to be the primary Science Program of result 501 - An ownerless bilateral result. Click to see the result.',
      ],
      [
        NotificationTypeEnum.PRIMARY_PROGRAM_REQUEST_DECLINED,
        'SP09 declined to be the primary Science Program of this result. Pick another primary Science Program. Click to see the result.',
        'SP09 declined to be the primary Science Program of result 501 - An ownerless bilateral result. Pick another primary Science Program. Click to see the result.',
      ],
      [
        NotificationTypeEnum.PRIMARY_PROGRAM_REQUEST_MOVED,
        'SP09 declined to be the primary Science Program of this result; the request was moved to SP12. Click to see the result.',
        'SP09 declined to be the primary Science Program of result 501 - An ownerless bilateral result; the request was moved to SP12. Click to see the result.',
      ],
    ])(
      'names the result once, as the object of the SP-subject sentence, for %s',
      async (type, storedSuffix, expectedDesc) => {
        mockNotificationRepository.findOne.mockResolvedValue({
          obj_emitter_user: null,
          obj_result: {
            result_code: 501,
            title: 'An ownerless bilateral result',
          },
        });

        await service.emitResultNotification(
          NotificationLevelEnum.RESULT,
          type,
          [7],
          1,
          501,
          storedSuffix,
        );

        const [, notificationPayload] =
          mockSocketManagementService.sendNotificationToUsers.mock.calls[0];
        expect(notificationPayload.desc).toBe(expectedDesc);
      },
    );

    it('falls back to the stored sentence unchanged when the result has no code/title (no identity to splice in)', async () => {
      mockNotificationRepository.findOne.mockResolvedValue({
        obj_emitter_user: null,
        obj_result: null,
      });

      const storedSuffix =
        'SP09 accepted to be the primary Science Program of this result. Click to see the result.';

      await service.emitResultNotification(
        NotificationLevelEnum.RESULT,
        NotificationTypeEnum.PRIMARY_PROGRAM_REQUEST_ACCEPTED,
        [7],
        1,
        501,
        storedSuffix,
      );

      const [, notificationPayload] =
        mockSocketManagementService.sendNotificationToUsers.mock.calls[0];
      expect(notificationPayload.desc).toBe(storedSuffix);
    });
  });

  // PAGE-T-3 (notifications/inbox-paginated-load): phase scoping, pending/history split,
  // keyset pagination and concurrency for `getAllNotifications` (design.md §5; requirements.md
  // PAGE-R-1, R-2, R-3, R-6, R-7; PAGE-AC-1, -10, -11).
  describe('getAllNotifications — PAGE-T-3 pagination/phase/concurrency', () => {
    const user: TokenDto = {
      id: 42,
      email: 'user@cgiar.org',
      first_name: 'Test',
      last_name: 'User',
    };

    const viewedRow = (
      id: string,
      createdDate: string,
      overrides: Record<string, any> = {},
    ) => ({
      notification_id: id,
      target_user: 42,
      result_id: 10,
      read: true,
      created_date: new Date(createdDate),
      obj_result: {
        result_code: 10,
        title: 'A result',
        source: 'Result',
        obj_result_by_project: [],
      },
      obj_notification_type: { type: NotificationTypeEnum.RESULT_CREATED },
      ...overrides,
    });

    // Falsifier (a): EVERY `find()` call returns its own never-resolving deferred (not just
    // the first) — an inner `await` reintroduced at ANY position (not only element 1) blocks
    // the array literal's evaluation on that element's still-pending promise, so a later
    // element's `find()` is never invoked and `resolvers.length`/call count stays below 7
    // forever. Resolving them all and awaiting the result is what proves the service doesn't
    // actually need them to resolve before invoking the rest (PAGE-R-7, PAGE-AC-11).
    it('Falsifier (a): starts every query concurrently — all 7 find() calls are invoked before any resolves (PAGE-R-7, PAGE-AC-11)', async () => {
      const resolvers: Array<(value: any[]) => void> = [];

      mockNotificationRepository.find.mockImplementation(
        () =>
          new Promise<any[]>((resolve) => {
            resolvers.push(resolve);
          }),
      );

      const pending = service.getAllNotifications(user);

      // Give the microtask queue a few ticks so every call that was going to be invoked
      // synchronously/concurrently has had the chance to run. None of these ticks can ever
      // unblock a sequential `await` on an unresolved `find()` — only resolving it does.
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();

      // All 7 queries (viewed, pending, announcement, job-viewed, job-pending,
      // center-viewed, center-pending) must have been invoked already — none blocked behind
      // another still-unresolved call, no matter which element the dependency is on.
      expect(mockNotificationRepository.find).toHaveBeenCalledTimes(7);
      expect(resolvers).toHaveLength(7);

      resolvers.forEach((resolve) => resolve([]));
      const result = await pending;
      expect(result.status).toBe(200);
    });

    // Falsifier (b), half 1: version_id must reach the result-scoped and Center-notice
    // where-builders, but the AI-job finder must stay unfiltered (PAGE-R-1, PAGE-P-7).
    it('Falsifier (b): version_id reaches the result-scoped and Center-notice queries, never the AI-job finder', async () => {
      mockNotificationRepository.find.mockResolvedValue([]);

      await service.getAllNotifications(user, { versionId: 2026 });

      const calls = mockNotificationRepository.find.mock.calls;
      // Call 1: viewed, result-scoped (keyset-paged -> where is a single-entry array).
      expect(calls[0][0].where).toEqual([
        expect.objectContaining({
          obj_result: expect.objectContaining({ version_id: 2026 }),
        }),
      ]);
      // Call 2: pending, result-scoped (never paged -> plain object).
      expect(calls[1][0].where).toEqual(
        expect.objectContaining({
          obj_result: expect.objectContaining({ version_id: 2026 }),
        }),
      );
      // Call 4: AI-job viewed — must NOT carry a version_id condition anywhere.
      expect(JSON.stringify(calls[3][0].where)).not.toContain('version_id');
      // Call 5: AI-job pending — same.
      expect(JSON.stringify(calls[4][0].where)).not.toContain('version_id');
      // Call 6: Center-notice viewed — must carry version_id.
      expect(calls[5][0].where).toEqual([
        expect.objectContaining({
          obj_result: expect.objectContaining({ version_id: 2026 }),
        }),
      ]);
      // Call 7: Center-notice pending — must carry version_id.
      expect(calls[6][0].where).toEqual(
        expect.objectContaining({
          obj_result: expect.objectContaining({ version_id: 2026 }),
        }),
      );
    });

    // Falsifier (b), half 2: with no version_id, none of the result-scoped/Center-notice
    // queries should carry a version_id condition (today's legacy, all-phases behavior).
    it('omits the version_id condition entirely when no versionId is given', async () => {
      mockNotificationRepository.find.mockResolvedValue([]);

      await service.getAllNotifications(user);

      const calls = mockNotificationRepository.find.mock.calls;
      calls.forEach((call) => {
        expect(JSON.stringify(call[0].where)).not.toContain('version_id');
      });
    });

    // Falsifier (c): 3 viewed lists of 150 each, interleaved dates -> the merged page must be
    // exactly the 200 newest overall, with hasMore = true (PAGE-R-3, PAGE-AC-3).
    it('Falsifier (c): merges 3 viewed sources of 150 each into the 200 newest overall, hasMore = true', async () => {
      const base = new Date('2026-09-30T00:00:00Z').getTime();

      // Result-scoped: ids 1..150, every 3rd minute (0,3,6,...)
      const resultScoped = Array.from({ length: 150 }, (_, i) =>
        viewedRow(`${1000 + i}`, new Date(base - i * 3 * 60000).toISOString()),
      );
      // AI-job: ids 2000..2149, offset by 1 minute (1,4,7,...), no obj_result.
      const jobFinished = Array.from({ length: 150 }, (_, i) => ({
        notification_id: `${2000 + i}`,
        target_user: 42,
        result_id: null,
        obj_result: null,
        read: true,
        created_date: new Date(base - (i * 3 + 1) * 60000),
        obj_notification_type: {
          type: NotificationTypeEnum.BILATERAL_AI_JOB_FINISHED,
        },
      }));
      // Center-notice: ids 3000..3149, offset by 2 minutes (2,5,8,...)
      const centerNotice = Array.from({ length: 150 }, (_, i) =>
        viewedRow(
          `${3000 + i}`,
          new Date(base - (i * 3 + 2) * 60000).toISOString(),
          {
            obj_notification_type: {
              type: NotificationTypeEnum.PRIMARY_PROGRAM_REQUEST_DECLINED,
            },
          },
        ),
      );

      // `scope: 'history'` skips every pending query entirely (PAGE-R-2) — only the 3
      // viewed queries call `find()`, in this order: result-scoped, job-finished, center-notice.
      mockNotificationRepository.find
        .mockResolvedValueOnce(resultScoped) // notificationsViewed (result-scoped)
        .mockResolvedValueOnce(jobFinished) // job-finished, viewed
        .mockResolvedValueOnce(centerNotice); // center notice, viewed

      const result = await service.getAllNotifications(user, {
        scope: 'history',
      });

      // scope=history skips every pending query entirely (PAGE-R-2) — only the 3 viewed
      // sources call find().
      expect(mockNotificationRepository.find).toHaveBeenCalledTimes(3);
      expect(result.response.notificationsViewed).toHaveLength(200);
      expect(result.response.viewedMeta.hasMore).toBe(true);
      // The 200 newest overall are the ids whose offset (0..199 minutes back) is smallest —
      // i.e. every row up to and including minute 199. Minute 199 is id 2066
      // (jobFinished index 66 -> 66*3+1 = 199).
      const returnedIds = result.response.notificationsViewed.map(
        (n: any) => n.notification_id,
      );
      expect(returnedIds).toContain('2066');
      expect(returnedIds).not.toContain('2067'); // minute 202 -> rank 203, excluded
      // notificationsPending/notificationAnnouncement are empty under scope=history (PAGE-R-2).
      expect(result.response.notificationsPending).toEqual([]);
      expect(result.response.notificationAnnouncement).toEqual([]);
    });

    // Falsifier (d): the legacy (no-param) response shape must keep every pre-existing key.
    it('Falsifier (d): legacy call (no options) keeps notificationsPending/notificationsViewed/notificationAnnouncement', async () => {
      mockNotificationRepository.find.mockResolvedValue([]);

      const result = await service.getAllNotifications(user);

      expect(result.response).toEqual(
        expect.objectContaining({
          notificationsPending: expect.any(Array),
          notificationsViewed: expect.any(Array),
          notificationAnnouncement: expect.any(Array),
          viewedMeta: expect.objectContaining({
            hasMore: expect.any(Boolean),
          }),
        }),
      );
    });

    // PAGE-R-2 scenario "pending never paged" / scope table (design.md §4.1): scope=pending
    // must skip the history queries entirely (not run-and-discard) and return an empty,
    // non-paginated history bucket.
    it('scope=pending skips the history queries entirely and returns an empty, non-paginated history bucket', async () => {
      mockNotificationRepository.find.mockResolvedValue([
        viewedRow('1', '2026-09-29T00:00:00Z'),
      ]);

      const result = await service.getAllNotifications(user, {
        scope: 'pending',
      });

      // Only the 4 pending-side queries run (pending, announcement, job-pending,
      // center-pending) — none of the 3 history queries.
      expect(mockNotificationRepository.find).toHaveBeenCalledTimes(4);
      expect(result.response.notificationsViewed).toEqual([]);
      expect(result.response.viewedMeta).toEqual({
        hasMore: false,
        nextCursor: null,
      });
    });

    // PAGE-R-3 "next page": a cursor is forwarded into the keyset expansion for every
    // viewed sub-query.
    it('forwards the cursor into the keyset expansion of every viewed sub-query', async () => {
      mockNotificationRepository.find.mockResolvedValue([]);
      const cursor = Buffer.from(
        '2026-09-29T00:00:00.000Z|500',
        'utf8',
      ).toString('base64url');

      await service.getAllNotifications(user, {
        scope: 'history',
        cursor,
      });

      const calls = mockNotificationRepository.find.mock.calls;
      // Under scope=history, only the 3 viewed queries run (pending calls are skipped), in
      // this order: call 1 = result-scoped viewed, call 2 = AI-job viewed, call 3 =
      // Center-notice viewed. Each carries the cursor's keyset OR (date < d, or date = d AND
      // id < i) — 2 entries per original single condition.
      expect(calls[0][0].where).toHaveLength(2); // call 1: result-scoped viewed
      expect(calls[0][0].take).toBe(201);
      expect(calls[1][0].where).toHaveLength(2); // call 2: AI-job viewed
      expect(calls[2][0].where).toHaveLength(2); // call 3: Center-notice viewed
    });

    // BRS-T-3 (notifications/bell-read-state, BRS-R-8 / BRS-DD-5): optional `limit` on the
    // history page only.
    describe('BRS-T-3 limit', () => {
      it('limit=10, scope=history: every history find() takes 11 and the page holds 10 rows with hasMore', async () => {
        const base = new Date('2026-09-30T00:00:00Z').getTime();
        const resultScoped = Array.from({ length: 11 }, (_, i) =>
          viewedRow(`${1000 + i}`, new Date(base - i * 60000).toISOString()),
        );
        mockNotificationRepository.find
          .mockResolvedValueOnce(resultScoped)
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([]);

        const result = await service.getAllNotifications(user, {
          scope: 'history',
          limit: 10,
        });

        const calls = mockNotificationRepository.find.mock.calls;
        expect(calls).toHaveLength(3);
        calls.forEach((call) => expect(call[0].take).toBe(11));
        expect(result.response.notificationsViewed).toHaveLength(10);
        expect(result.response.viewedMeta.hasMore).toBe(true);
        expect(result.response.viewedMeta.nextCursor).toEqual(
          expect.any(String),
        );
      });

      it('limit=10 with 3 rows in total: hasMore is false', async () => {
        mockNotificationRepository.find
          .mockResolvedValueOnce([
            viewedRow('1', '2026-09-29T00:00:00Z'),
            viewedRow('2', '2026-09-28T00:00:00Z'),
            viewedRow('3', '2026-09-27T00:00:00Z'),
          ])
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([]);

        const result = await service.getAllNotifications(user, {
          scope: 'history',
          limit: 10,
        });

        expect(result.response.notificationsViewed).toHaveLength(3);
        expect(result.response.viewedMeta.hasMore).toBe(false);
      });

      it('no limit: history take stays 201 (unchanged default)', async () => {
        mockNotificationRepository.find.mockResolvedValue([]);

        await service.getAllNotifications(user, { scope: 'history' });

        mockNotificationRepository.find.mock.calls.forEach((call) =>
          expect(call[0].take).toBe(201),
        );
      });

      // PPG-R-4 supersedes the BRS-T-3 'pending never limited' rule: limit under scope=pending now pages pending.
      it('scope=pending with limit: the 3 pending queries are paged (take 11), announcements are not', async () => {
        mockNotificationRepository.find.mockResolvedValue([]);

        await service.getAllNotifications(user, {
          scope: 'pending',
          limit: 10,
        });

        const calls = mockNotificationRepository.find.mock.calls;
        expect(calls).toHaveLength(4);
        expect(calls.filter((call) => call[0].take === 11)).toHaveLength(3);
        expect(calls.filter((call) => call[0].take === undefined)).toHaveLength(
          1,
        );
      });

      it('legacy scope (both) with limit: only the 3 history queries get take 11, pending ones none', async () => {
        mockNotificationRepository.find.mockResolvedValue([]);

        await service.getAllNotifications(user, { limit: 10 });

        const takes = mockNotificationRepository.find.mock.calls.map(
          (call) => call[0].take,
        );
        // order: viewed, pending, announcement, job-viewed, job-pending, center-viewed, center-pending
        expect(takes).toEqual([
          11,
          undefined,
          undefined,
          11,
          undefined,
          11,
          undefined,
        ]);
      });
    });
  });

  // RRC-T-5 (bilateral/rejected-result-correction): RRC-R-13 — the rejection notification is linked
  // to its own `result_review_history` row (`notifications.review_history_id`) and the panel/bell
  // readout returns that row's comment; RRC-R-16 — the other types keep their wording.
  describe('PPG-T-3 — pending paging + attention counts', () => {
    const user: TokenDto = {
      id: 42,
      email: 'user@cgiar.org',
      first_name: 'Test',
      last_name: 'User',
    };
    const CENTER_TYPES = [
      NotificationTypeEnum.PRIMARY_PROGRAM_REQUEST_ACCEPTED,
      NotificationTypeEnum.PRIMARY_PROGRAM_REQUEST_DECLINED,
      NotificationTypeEnum.PRIMARY_PROGRAM_REQUEST_MOVED,
    ];
    type Path = 'result' | 'center' | 'job';
    interface FakeRow {
      notification_id: number;
      path: Path;
      target_user: number;
      read: boolean;
      created_date: Date;
      version_id?: number;
    }
    const BASE = new Date('2026-09-30T00:00:00Z').getTime();

    const pathOfWhere = (entry: any): Path => {
      const type = entry.obj_notification_type?.type;
      if (type === NotificationTypeEnum.BILATERAL_AI_JOB_FINISHED) return 'job';
      if (type instanceof FindOperator && (type as any).type === 'in')
        return 'center';
      return 'result';
    };
    const sortDesc = (a: FakeRow, b: FakeRow) =>
      b.created_date.getTime() - a.created_date.getTime() ||
      b.notification_id - a.notification_id;
    const matches = (row: FakeRow, entry: any): boolean => {
      if (pathOfWhere(entry) !== row.path) return false;
      if (
        entry.target_user !== undefined &&
        entry.target_user !== row.target_user
      )
        return false;
      if (entry.read !== undefined && entry.read !== row.read) return false;
      const version = entry.obj_result?.version_id;
      if (version !== undefined && row.version_id !== version) return false;
      const cd = entry.created_date;
      if (cd instanceof FindOperator) {
        if (!(row.created_date.getTime() < (cd as any).value.getTime()))
          return false;
      } else if (cd instanceof Date) {
        if (row.created_date.getTime() !== cd.getTime()) return false;
      }
      const id = entry.notification_id;
      if (
        id instanceof FindOperator &&
        !(row.notification_id < (id as any).value)
      )
        return false;
      return true;
    };
    // In-memory stand-in for the notification table: `find`/`count` evaluate the where
    // (object or keyset-OR array) against `rows`, which tests may mutate between calls.
    let rows: FakeRow[];
    const installFakeRepo = () => {
      const run = (where: any) => {
        const entries = Array.isArray(where) ? where : [where];
        return rows.filter((r) => entries.some((e) => matches(r, e)));
      };
      mockNotificationRepository.find.mockImplementation(async (opts: any) => {
        if (opts?.where?.obj_notification_level) return []; // announcements
        const found = run(opts.where).sort(sortDesc);
        return (opts.take ? found.slice(0, opts.take) : found).map((r) => ({
          ...r,
        }));
      });
      mockNotificationRepository.count.mockImplementation(
        async (opts: any) => run(opts.where).length,
      );
    };
    const mk = (
      notification_id: number,
      path: Path,
      minutes: number,
      extra: Partial<FakeRow> = {},
    ): FakeRow => ({
      notification_id,
      path,
      target_user: 42,
      read: false,
      created_date: new Date(BASE - minutes * 60000),
      ...extra,
    });

    beforeEach(() => {
      mockNotificationRepository.count.mockReset();
      mockShareResultRequestService.countPendingReceived.mockResolvedValue({
        pendingRequests: 5,
        unseenRequests: 3,
      });
    });

    describe('getAttentionCounts (PPG-R-1)', () => {
      const parityFixture = () => [
        mk(1, 'result', 0),
        mk(2, 'center', 1),
        mk(3, 'job', 2),
        mk(4, 'job', 3),
        // noise that must not be counted: already read, and another user's rows
        mk(5, 'result', 4, { read: true }),
        mk(6, 'job', 5, { target_user: 99 }),
        mk(7, 'center', 6, { target_user: 99 }),
        mk(8, 'result', 7, { target_user: 99 }),
      ];

      it('T1: parity - 1 result-scoped + 1 Center + 2 AI-job unread -> unreadUpdates 4 with the request counts', async () => {
        rows = parityFixture();
        installFakeRepo();
        const result = await service.getAttentionCounts(user);
        expect(result.status).toBe(200);
        expect(result.response).toEqual({
          unseenRequests: 3,
          pendingRequests: 5,
          unreadUpdates: 4,
        });
      });

      it.each([
        ['result', 3],
        ['center', 3],
        ['job', 2],
      ] as Array<[Path, number]>)(
        'T1: removing the %s path changes the count by its share -> %i',
        async (path, expected) => {
          rows = parityFixture().filter((r) => r.path !== path);
          installFakeRepo();
          const result = await service.getAttentionCounts(user);
          expect(result.response.unreadUpdates).toBe(expected);
        },
      );

      it('T2: counts through count(), never find() (admin scale: MUST NOT load rows)', async () => {
        rows = parityFixture();
        installFakeRepo();
        await service.getAttentionCounts(user);
        expect(mockNotificationRepository.find).not.toHaveBeenCalled();
        expect(mockNotificationRepository.count).toHaveBeenCalledTimes(3);
        mockNotificationRepository.count.mock.calls.forEach(([opts]) => {
          expect(opts.where.target_user).toBe(42);
          expect(opts.where.read).toBe(false);
          expect(opts.relations).toBeDefined();
        });
      });

      it('returns the standard 500 envelope when a count fails', async () => {
        rows = [];
        installFakeRepo();
        mockNotificationRepository.count.mockRejectedValueOnce(new Error('x'));
        const result = await service.getAttentionCounts(user);
        expect(result.status).toBe(500);
      });
    });

    describe('getAllNotifications scope=pending with limit (PPG-R-4)', () => {
      const bigFixture = () => {
        const out: FakeRow[] = [];
        // 130 rows over the 3 paths; shared minute slots so date ties cross paths.
        for (let i = 0; i < 130; i++) {
          const path: Path = (['result', 'center', 'job'] as Path[])[i % 3];
          out.push(mk(1000 + i, path, Math.floor(i / 2), { version_id: 8 }));
        }
        return out;
      };

      it('T3: pages cover all 130 rows once, newest first, total=130 on every page', async () => {
        rows = bigFixture();
        installFakeRepo();
        const pages: any[] = [];
        let cursor: string | undefined;
        for (let guard = 0; guard < 10; guard++) {
          const res = await service.getAllNotifications(user, {
            scope: 'pending',
            limit: 50,
            cursor,
          });
          pages.push(res.response);
          if (!res.response.pendingMeta.hasMore) break;
          cursor = res.response.pendingMeta.nextCursor;
        }
        expect(pages.map((p) => p.notificationsPending.length)).toEqual([
          50, 50, 30,
        ]);
        const ids = pages.flatMap((p) =>
          p.notificationsPending.map((r: any) => r.notification_id),
        );
        expect(new Set(ids).size).toBe(130);
        expect(ids).toEqual(
          [...rows].sort(sortDesc).map((r) => r.notification_id),
        );
        pages.forEach((p) => expect(p.pendingMeta.total).toBe(130));
        expect(pages[0].pendingMeta.hasMore).toBe(true);
        expect(pages[2].pendingMeta.hasMore).toBe(false);
      });

      it('T4: a page-1 row marked read before page 2 -> no repeat, no gap among still-pending rows', async () => {
        rows = bigFixture();
        installFakeRepo();
        const p1 = await service.getAllNotifications(user, {
          scope: 'pending',
          limit: 50,
        });
        const page1Ids = p1.response.notificationsPending.map(
          (r: any) => r.notification_id,
        );
        // mutate between pages: a page-1 row leaves pending
        rows.find((r) => r.notification_id === page1Ids[10]).read = true;
        const p2 = await service.getAllNotifications(user, {
          scope: 'pending',
          limit: 50,
          cursor: p1.response.pendingMeta.nextCursor,
        });
        const page2Ids = p2.response.notificationsPending.map(
          (r: any) => r.notification_id,
        );
        const stillPending = [...rows]
          .filter((r) => !r.read && !page1Ids.includes(r.notification_id))
          .sort(sortDesc)
          .map((r) => r.notification_id);
        expect(page2Ids.some((id: number) => page1Ids.includes(id))).toBe(
          false,
        );
        expect(page2Ids).toEqual(stillPending.slice(0, 50));
        expect(p2.response.pendingMeta.total).toBe(129);
      });

      it('T5: version_id=8 -> phase-8 rows plus phase-less AI-job rows only', async () => {
        rows = [
          mk(1, 'result', 0, { version_id: 8 }),
          mk(2, 'result', 1, { version_id: 7 }),
          mk(3, 'center', 2, { version_id: 8 }),
          mk(4, 'center', 3, { version_id: 7 }),
          mk(5, 'job', 4), // phase-less
        ];
        installFakeRepo();
        const res = await service.getAllNotifications(user, {
          scope: 'pending',
          limit: 50,
          versionId: 8,
        });
        expect(
          res.response.notificationsPending.map((r: any) => r.notification_id),
        ).toEqual([1, 3, 5]);
        expect(res.response.pendingMeta.total).toBe(3);
      });

      it('paged mode runs one find per path with take limit+1 and the keyset order', async () => {
        rows = bigFixture();
        installFakeRepo();
        await service.getAllNotifications(user, {
          scope: 'pending',
          limit: 50,
        });
        const withTake = mockNotificationRepository.find.mock.calls.filter(
          ([o]) => o.take,
        );
        expect(withTake).toHaveLength(3);
        withTake.forEach(([o]) => {
          expect(o.take).toBe(51);
          expect(o.order).toEqual({
            created_date: 'DESC',
            notification_id: 'DESC',
          });
        });
      });
    });

    describe('legacy and history unchanged (PPG-NFR-3)', () => {
      it('T6: scope=pending without limit keeps the legacy shape and queries, no count calls', async () => {
        rows = [mk(1, 'result', 0), mk(2, 'center', 1), mk(3, 'job', 2)];
        installFakeRepo();
        const res = await service.getAllNotifications(user, {
          scope: 'pending',
        });
        expect(Object.keys(res.response).sort()).toEqual([
          'notificationAnnouncement',
          'notificationsPending',
          'notificationsViewed',
          'viewedMeta',
        ]);
        expect(res.response.notificationsPending).toHaveLength(3);
        expect(mockNotificationRepository.count).not.toHaveBeenCalled();
        const calls = mockNotificationRepository.find.mock.calls;
        expect(calls).toHaveLength(4);
        expect(calls[0][0].where).toEqual({
          target_user: 42,
          read: false,
          obj_result: {
            is_active: true,
            obj_result_by_initiatives: { initiative_role_id: 1 },
          },
          obj_notification_type: { type: Not(In(CENTER_TYPES)) },
          results_center_id: expect.any(FindOperator),
          result_by_project_id: expect.any(FindOperator),
        });
        expect(calls[0][0].take).toBeUndefined();
        expect(calls[2][0].where).toEqual({
          target_user: 42,
          read: false,
          obj_notification_type: {
            type: NotificationTypeEnum.BILATERAL_AI_JOB_FINISHED,
          },
        });
      });

      it('T6: scope=history&limit=10 stays a history page (take 11), without pendingMeta or counts', async () => {
        rows = [];
        installFakeRepo();
        const res = await service.getAllNotifications(user, {
          scope: 'history',
          limit: 10,
        });
        expect(res.response.pendingMeta).toBeUndefined();
        expect(res.response.viewedMeta).toBeDefined();
        expect(mockNotificationRepository.count).not.toHaveBeenCalled();
        const takes = mockNotificationRepository.find.mock.calls.map(
          ([o]) => o.take,
        );
        expect(takes).toEqual([11, 11, 11]);
      });
    });
  });

  describe('RRC-T-5 — the rejection notification carries its history row', () => {
    const user: TokenDto = {
      id: 42,
      email: 'center-user@cgiar.org',
      first_name: 'Center',
      last_name: 'User',
    };

    // The two rejections of ONE result (same `result_id`), each with its own reason. A readout that
    // looked up "the latest REJECT of the result" would answer B for the first notification.
    const HISTORY_TABLE = [
      { id: '101', action: 'REJECT', comment: 'A - add evidence' },
      { id: '102', action: 'REJECT', comment: 'B - wrong Science Program' },
      { id: '103', action: 'REJECT', comment: null },
    ];

    const rejectedRow = (
      id: string,
      reviewHistoryId: string | null,
      overrides: Record<string, any> = {},
    ) => ({
      notification_id: id,
      target_user: 42,
      result_id: 10,
      read: true,
      review_history_id: reviewHistoryId,
      text: 'where your center was tagged, has been rejected by the Science Program SP09.',
      created_date: new Date('2026-10-06T10:00:00Z'),
      obj_notification_type: {
        type: NotificationTypeEnum.BILATERAL_RESULT_REJECTED,
      },
      obj_result: {
        result_code: 10,
        title: 'A bilateral result',
        source: 'API',
        obj_result_by_initiatives: [],
        obj_result_by_project: [],
      },
      ...overrides,
    });

    /**
     * Stands in for the database on the result-scoped queries: a LEFT JOIN of
     * `result_review_history` ON `notifications.review_history_id = result_review_history.id`,
     * performed ONLY when the query asks for the `obj_review_history` relation. Every other query
     * (job-finished, Center notices, announcements) matches nothing.
     */
    const stubResultScopedFind = (rows: Record<string, any>[]) => {
      mockNotificationRepository.find.mockImplementation(async (opts: any) => {
        const where = Array.isArray(opts.where) ? opts.where[0] : opts.where;
        if (where?.obj_result?.obj_result_by_initiatives === undefined) {
          return [];
        }
        return rows
          .filter((row) => row.read === where.read)
          .map((row) => ({
            ...row,
            ...(opts.relations?.obj_review_history
              ? {
                  obj_review_history:
                    HISTORY_TABLE.find(
                      (history) =>
                        String(history.id) === String(row.review_history_id),
                    ) ?? null,
                }
              : {}),
          }));
      });
    };

    describe('emitResultNotification (write path)', () => {
      beforeEach(() => {
        mockNotificationLevelRepository.findOne.mockResolvedValue({
          notifications_level_id: 2,
        });
        mockNotificationTypeRepository.findOne.mockResolvedValue({
          notifications_type_id: 6,
        });
        mockNotificationRepository.save.mockResolvedValue(null);
        mockSocketManagementService.getActiveUsers.mockResolvedValue({
          response: [],
          status: 200,
        });
      });

      it('stores review_history_id on every row it writes when one is given', async () => {
        await service.emitResultNotification(
          NotificationLevelEnum.RESULT,
          NotificationTypeEnum.BILATERAL_RESULT_REJECTED,
          [2, 3],
          9,
          10,
          'where your center was tagged, has been rejected by the Science Program SP09.',
          101,
        );

        expect(mockNotificationRepository.save).toHaveBeenCalledWith([
          expect.objectContaining({ target_user: 2, review_history_id: 101 }),
          expect.objectContaining({ target_user: 3, review_history_id: 101 }),
        ]);
      });

      it('writes no review_history_id key at all when none is given', async () => {
        await service.emitResultNotification(
          NotificationLevelEnum.RESULT,
          NotificationTypeEnum.BILATERAL_RESULT_APPROVED,
          [2],
          9,
          10,
        );

        const [rows] = mockNotificationRepository.save.mock.calls[0];
        expect(rows).toHaveLength(1);
        expect(rows[0]).not.toHaveProperty('review_history_id');
      });

      // STN-T-2 (STN-R-5, DD-3) — the tagged link reference is written onto every row of the batch.
      it('stores results_center_id on every row when a Center link is given (STN-R-5)', async () => {
        await service.emitResultNotification(
          NotificationLevelEnum.RESULT,
          NotificationTypeEnum.RESULT_CENTER_TAGGED,
          [2, 3],
          9,
          10,
          'ABC',
          undefined,
          { resultsCenterId: 501 },
        );

        const [rows] = mockNotificationRepository.save.mock.calls[0];
        expect(rows).toEqual([
          expect.objectContaining({ target_user: 2, results_center_id: 501 }),
          expect.objectContaining({ target_user: 3, results_center_id: 501 }),
        ]);
        expect(rows[0]).not.toHaveProperty('result_by_project_id');
        expect(rows[0]).not.toHaveProperty('review_history_id');
      });

      it('stores result_by_project_id on every row when a project link is given (STN-R-5)', async () => {
        await service.emitResultNotification(
          NotificationLevelEnum.RESULT,
          NotificationTypeEnum.RESULT_BILATERAL_PROJECT_TAGGED,
          [2, 3],
          9,
          10,
          'P-1 (ABC)',
          undefined,
          { resultByProjectId: 601 },
        );

        const [rows] = mockNotificationRepository.save.mock.calls[0];
        expect(rows).toEqual([
          expect.objectContaining({
            target_user: 2,
            result_by_project_id: 601,
          }),
          expect.objectContaining({
            target_user: 3,
            result_by_project_id: 601,
          }),
        ]);
        expect(rows[0]).not.toHaveProperty('results_center_id');
      });

      it('writes no link keys when no link is given or its id is null (every other emitter)', async () => {
        await service.emitResultNotification(
          NotificationLevelEnum.RESULT,
          NotificationTypeEnum.BILATERAL_RESULT_APPROVED,
          [2],
          9,
          10,
        );
        await service.emitResultNotification(
          NotificationLevelEnum.RESULT,
          NotificationTypeEnum.RESULT_CENTER_TAGGED,
          [2],
          9,
          10,
          'ABC',
          undefined,
          { resultsCenterId: null },
        );

        for (const [rows] of mockNotificationRepository.save.mock.calls) {
          expect(rows[0]).not.toHaveProperty('results_center_id');
          expect(rows[0]).not.toHaveProperty('result_by_project_id');
        }
      });
    });

    describe('getAllNotifications (panel readout)', () => {
      it('asks the repository for the linked history row (relation + comment selected)', async () => {
        stubResultScopedFind([]);

        await service.getAllNotifications(user);

        const resultScopedCalls = mockNotificationRepository.find.mock.calls
          .map(([opts]) => opts)
          .filter((opts) => {
            const where = Array.isArray(opts.where)
              ? opts.where[0]
              : opts.where;
            return where?.obj_result?.obj_result_by_initiatives !== undefined;
          });
        expect(resultScopedCalls).toHaveLength(2); // viewed + pending
        for (const opts of resultScopedCalls) {
          // RRC-T-10-F1: was `{ obj_review_history: true }`; the relation is now nested so the
          // linked row's initiative can be joined as well (still the same LEFT JOIN of the row).
          expect(opts.relations).toEqual(
            expect.objectContaining({
              obj_review_history: expect.anything(),
            }),
          );
          expect(opts.select).toEqual(
            expect.objectContaining({
              obj_review_history: expect.objectContaining({ comment: true }),
            }),
          );
        }
      });

      // RRC-R-13 "Older rejection keeps its own reason" — the falsifier of this task.
      it('two rejections of the same result: each notification returns its OWN comment', async () => {
        stubResultScopedFind([
          rejectedRow('2002', '102', {
            created_date: new Date('2026-10-06T12:00:00Z'),
          }),
          rejectedRow('2001', '101'),
        ]);

        const result = await service.getAllNotifications(user, {
          scope: 'history',
        });

        const byId = Object.fromEntries(
          result.response.notificationsViewed.map((row: any) => [
            row.notification_id,
            row,
          ]),
        );
        expect(byId['2001']).toMatchObject({
          has_review_entry: true,
          review_comment: 'A - add evidence',
        });
        expect(byId['2002']).toMatchObject({
          has_review_entry: true,
          review_comment: 'B - wrong Science Program',
        });
      });

      it('a pending rejection also carries its comment (bigint FK arriving as a string)', async () => {
        stubResultScopedFind([rejectedRow('2003', '102', { read: false })]);

        const result = await service.getAllNotifications(user, {
          scope: 'pending',
        });

        expect(result.response.notificationsPending).toEqual([
          expect.objectContaining({
            notification_id: '2003',
            has_review_entry: true,
            review_comment: 'B - wrong Science Program',
          }),
        ]);
      });

      // RRC-R-13 "Notifications sent before this change" — must NOT read as "no justification".
      it('legacy rejection (review_history_id NULL): has_review_entry false and review_comment null', async () => {
        stubResultScopedFind([rejectedRow('2004', null)]);

        const result = await service.getAllNotifications(user, {
          scope: 'history',
        });

        const [row] = result.response.notificationsViewed;
        expect(row.has_review_entry).toBe(false);
        expect(row.review_comment).toBeNull();
        // ...and the row still reads exactly as before.
        expect(row.text).toBe(
          'where your center was tagged, has been rejected by the Science Program SP09.',
        );
      });

      it('a linked history row with no comment: has_review_entry true, review_comment null (client shows the fallback)', async () => {
        stubResultScopedFind([rejectedRow('2005', '103')]);

        const result = await service.getAllNotifications(user, {
          scope: 'history',
        });

        const [row] = result.response.notificationsViewed;
        expect(row.has_review_entry).toBe(true);
        expect(row.review_comment).toBeNull();
      });

      it('does not leak the joined history object, and only Rejected rows gain the two fields', async () => {
        stubResultScopedFind([
          rejectedRow('2006', '101'),
          rejectedRow('2007', null, {
            obj_notification_type: {
              type: NotificationTypeEnum.BILATERAL_RESULT_APPROVED,
            },
            text: undefined,
          }),
        ]);

        const result = await service.getAllNotifications(user, {
          scope: 'history',
        });

        const byId = Object.fromEntries(
          result.response.notificationsViewed.map((row: any) => [
            row.notification_id,
            row,
          ]),
        );
        expect(byId['2006']).not.toHaveProperty('obj_review_history');
        expect(byId['2007']).not.toHaveProperty('review_comment');
        expect(byId['2007']).not.toHaveProperty('has_review_entry');
      });

      // RRC-T-10-F1 / RRC-R-13 "by which SP" — the code comes from the linked history row, never
      // from the result's current primary (which moved to SP10 after a direct transfer).
      describe('review_program_code (RRC-T-10-F1)', () => {
        const historyWithProgram = (
          id: string,
          initiativeId: number | null,
          officialCode: string | null,
        ) => ({
          id,
          action: 'REJECT',
          comment: `comment ${id}`,
          obj_initiative:
            officialCode === null
              ? null
              : { id: initiativeId, official_code: officialCode },
        });

        const withPrimarySp10 = (id: string, reviewHistoryId: string | null) =>
          rejectedRow(id, reviewHistoryId, {
            obj_result: {
              result_code: 10,
              title: 'A bilateral result',
              source: 'API',
              obj_result_by_initiatives: [
                {
                  is_active: true,
                  initiative_role_id: 1,
                  obj_initiative: { official_code: 'SP10' },
                },
              ],
              obj_result_by_project: [],
            },
          });

        const stubWithPrograms = (
          rows: Record<string, any>[],
          histories: Record<string, any>[],
        ) => {
          mockNotificationRepository.find.mockImplementation(
            async (opts: any) => {
              const where = Array.isArray(opts.where)
                ? opts.where[0]
                : opts.where;
              if (where?.obj_result?.obj_result_by_initiatives === undefined) {
                return [];
              }
              return rows
                .filter((row) => row.read === where.read)
                .map((row) => ({
                  ...row,
                  ...(opts.relations?.obj_review_history
                    ? {
                        obj_review_history:
                          histories.find(
                            (history) =>
                              String(history.id) ===
                              String(row.review_history_id),
                          ) ?? null,
                      }
                    : {}),
                }));
            },
          );
        };

        it('asks the repository for the history row initiative code (relation + official_code selected)', async () => {
          stubWithPrograms([], []);

          await service.getAllNotifications(user);

          const resultScopedCalls = mockNotificationRepository.find.mock.calls
            .map(([opts]) => opts)
            .filter((opts) => {
              const where = Array.isArray(opts.where)
                ? opts.where[0]
                : opts.where;
              return where?.obj_result?.obj_result_by_initiatives !== undefined;
            });
          expect(resultScopedCalls).toHaveLength(2);
          for (const opts of resultScopedCalls) {
            expect(opts.relations).toEqual(
              expect.objectContaining({
                obj_review_history: { obj_initiative: true },
              }),
            );
            expect(opts.select).toEqual(
              expect.objectContaining({
                obj_review_history: expect.objectContaining({
                  obj_initiative: expect.objectContaining({
                    official_code: true,
                  }),
                }),
              }),
            );
          }
        });

        it('two rejections by SP02 while the result primary is now SP10: both rows return SP02', async () => {
          stubWithPrograms(
            [withPrimarySp10('2101', '201'), withPrimarySp10('2102', '202')],
            [
              historyWithProgram('201', 2, 'SP02'),
              historyWithProgram('202', 2, 'SP02'),
            ],
          );

          const result = await service.getAllNotifications(user, {
            scope: 'history',
          });

          const rows = result.response.notificationsViewed;
          expect(rows).toHaveLength(2);
          for (const row of rows) {
            expect(row.review_program_code).toBe('SP02');
          }
        });

        it('a linked history row without a Science Program (pre-RSB-T-1): review_program_code null', async () => {
          stubWithPrograms(
            [withPrimarySp10('2103', '203')],
            [historyWithProgram('203', null, null)],
          );

          const result = await service.getAllNotifications(user, {
            scope: 'history',
          });

          const [row] = result.response.notificationsViewed;
          expect(row.has_review_entry).toBe(true);
          expect(row.review_program_code).toBeNull();
        });

        it('a legacy rejection (no linked row): review_program_code null', async () => {
          stubWithPrograms([withPrimarySp10('2104', null)], []);

          const result = await service.getAllNotifications(user, {
            scope: 'history',
          });

          const [row] = result.response.notificationsViewed;
          expect(row.has_review_entry).toBe(false);
          expect(row.review_program_code).toBeNull();
        });

        it('a pending rejection (bell/pending readout) also carries the code, and the joined initiative is not leaked', async () => {
          stubWithPrograms(
            [{ ...withPrimarySp10('2105', '204'), read: false }],
            [historyWithProgram('204', 2, 'SP02')],
          );

          const result = await service.getAllNotifications(user, {
            scope: 'pending',
          });

          const [row] = result.response.notificationsPending;
          expect(row.review_program_code).toBe('SP02');
          expect(row).not.toHaveProperty('obj_review_history');
        });

        it('rows that are not Rejected gain no review_program_code', async () => {
          stubWithPrograms(
            [
              rejectedRow('2106', null, {
                obj_notification_type: {
                  type: NotificationTypeEnum.BILATERAL_RESULT_APPROVED,
                },
              }),
            ],
            [],
          );

          const result = await service.getAllNotifications(user, {
            scope: 'history',
          });

          const [row] = result.response.notificationsViewed;
          expect(row).not.toHaveProperty('review_program_code');
        });
      });
    });

    describe('getPopUpNotifications (bell readout)', () => {
      it('returns the linked comment for a rejection and the legacy flags for an older one', async () => {
        mockUserRepository.findOne.mockResolvedValue({
          last_pop_up_viewed: null,
        });
        mockShareResultRequestService.getReceivedResultRequestPopUp.mockResolvedValue(
          [],
        );
        stubResultScopedFind([
          rejectedRow('2008', '101', { read: false }),
          rejectedRow('2009', null, { read: false }),
        ]);

        const result = await service.getPopUpNotifications(user);

        const byId = Object.fromEntries(
          (result.response as any[]).map((row) => [row.notification_id, row]),
        );
        expect(byId['2008']).toMatchObject({
          has_review_entry: true,
          review_comment: 'A - add evidence',
        });
        expect(byId['2009']).toMatchObject({
          has_review_entry: false,
          review_comment: null,
        });
      });
    });

    // RRC-R-16 — expected strings are the pre-change builder's literals (that code is untouched by
    // this task), not output captured from a run. They pin the socket description for every type
    // whose wording must not move, alongside the Approved/Rejected strings pinned further up.
    describe('wording of the other notification types is unchanged (RRC-R-16)', () => {
      const describeFor = async (
        notificationType: NotificationTypeEnum,
        reviewHistoryId?: number,
      ): Promise<string> => {
        mockNotificationLevelRepository.findOne.mockResolvedValue({
          notifications_level_id: 2,
        });
        mockNotificationTypeRepository.findOne.mockResolvedValue({
          notifications_type_id: 6,
        });
        mockNotificationRepository.save.mockResolvedValue(null);
        mockNotificationRepository.findOne.mockResolvedValue({
          obj_emitter_user: {
            id: 9,
            first_name: 'Ana',
            last_name: 'Reviewer',
            email: 'ana@example.com',
          },
          obj_result: {
            result_code: 4321,
            title: 'A bilateral result title',
            obj_result_by_initiatives: [
              {
                initiative_role_id: 1,
                is_active: true,
                obj_initiative: { id: 5, official_code: 'SP5' },
              },
            ],
          },
        });
        mockSocketManagementService.getActiveUsers.mockResolvedValue({
          response: [{ userId: 2 }],
          status: 200,
        });
        mockSocketManagementService.sendNotificationToUsers.mockResolvedValue({
          status: 200,
        });

        await service.emitResultNotification(
          NotificationLevelEnum.RESULT,
          notificationType,
          [2],
          9,
          4321,
          undefined,
          reviewHistoryId,
        );

        const [, payload] =
          mockSocketManagementService.sendNotificationToUsers.mock.calls.at(-1);
        return payload.desc;
      };

      it.each([
        [
          NotificationTypeEnum.RESULT_CREATED,
          'The result 4321 has been created by Ana Reviewer',
        ],
        [
          NotificationTypeEnum.RESULT_SUBMITTED,
          'The result 4321 has been submitted by Ana Reviewer',
        ],
        [
          NotificationTypeEnum.RESULT_UNSUBMITTED,
          'The result 4321 has been unsubmitted by Ana Reviewer',
        ],
        [
          NotificationTypeEnum.RESULT_QUALITY_ASSESED,
          'The result 4321 has been quality assessed by Ana Reviewer',
        ],
        [
          NotificationTypeEnum.BILATERAL_RESULT_APPROVED,
          '✅ Your Result 4321 - A bilateral result title has been Approved by the Science Program SP5.',
        ],
        [
          NotificationTypeEnum.BILATERAL_RESULT_REJECTED,
          '❌ Your Result 4321 - A bilateral result title has been Rejected by the Science Program SP5.',
        ],
      ])('%s keeps its exact description', async (type, expected) => {
        expect(await describeFor(type)).toBe(expected);
      });

      it('a linked rejection keeps the same description (the reason is a separate field, not text)', async () => {
        expect(
          await describeFor(
            NotificationTypeEnum.BILATERAL_RESULT_REJECTED,
            101,
          ),
        ).toBe(
          '❌ Your Result 4321 - A bilateral result title has been Rejected by the Science Program SP5.',
        );
      });
    });
  });

  // STN-T-1 — tagged-notification visibility at every read site (STN-R-1, R-2, R-4;
  // design P-13). Seam-level presence assertions: each case first asserts the site's
  // find/count/builder WAS called, then that the query carries the visibility predicate on BOTH
  // link columns. TypeORM is mocked, so this proves wiring, not that SQL hides rows.
  describe('STN — tagged notification visibility', () => {
    const user: TokenDto = {
      id: 42,
      email: 'user@cgiar.org',
      first_name: 'Test',
      last_name: 'User',
    };

    /** `where` may be an object or a keyset-OR array; every entry must carry the predicate. */
    const whereEntries = (where: any): any[] =>
      Array.isArray(where) ? where : [where];

    const expectRawVisibilityKeys = (where: any) => {
      for (const entry of whereEntries(where)) {
        expect(entry).toHaveProperty('results_center_id');
        expect(entry).toHaveProperty('result_by_project_id');
        expect((entry.results_center_id as FindOperator<unknown>).type).toBe(
          'raw',
        );
        expect((entry.result_by_project_id as FindOperator<unknown>).type).toBe(
          'raw',
        );
      }
    };

    const isOp = (value: unknown, type: string) =>
      value instanceof FindOperator && (value as any).type === type;

    /** Result-scoped (non Center-notice) path: `obj_notification_type.type` is `Not(In(..))`. */
    const resultScopedFinds = (read: boolean) =>
      mockNotificationRepository.find.mock.calls
        .map((call) => call[0])
        .filter((opts) =>
          whereEntries(opts?.where).every(
            (entry) =>
              entry?.read === read &&
              entry?.obj_result &&
              isOp(entry?.obj_notification_type?.type, 'not'),
          ),
        );

    const sqlOf = (qb: any): string =>
      [...qb.where.mock.calls, ...qb.andWhere.mock.calls]
        .map((call) => String(call[0]))
        .join(' AND ');

    const makeBuilder = (rawOrMany: Record<string, jest.Mock> = {}): any => ({
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      innerJoin: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([]),
      getMany: jest.fn().mockResolvedValue([]),
      ...rawOrMany,
    });

    beforeEach(() => {
      mockNotificationRepository.find.mockResolvedValue([]);
      mockNotificationRepository.count.mockResolvedValue(0);
      mockNotificationLevelRepository.findOne.mockResolvedValue({
        notifications_level_id: 1,
      });
      mockShareResultRequestService.countPendingReceived.mockResolvedValue({
        pendingRequests: 0,
        unseenRequests: 0,
      });
      mockShareResultRequestService.getReceivedResultRequestPopUp.mockResolvedValue(
        [],
      );
      mockUserRepository.findOne.mockResolvedValue({
        last_pop_up_viewed: null,
      });
    });

    it('site 1 history find carries Raw visibility keys on both link columns (STN-R-4)', async () => {
      await service.getAllNotifications(user);

      const history = resultScopedFinds(true);
      // Presence: the history find was made (passes on today's code).
      expect(history).toHaveLength(1);
      expectRawVisibilityKeys(history[0].where);
    });

    it('site 2 pending find carries Raw visibility keys on both link columns (STN-R-4)', async () => {
      await service.getAllNotifications(user);

      const pending = resultScopedFinds(false);
      // Presence: the pending find was made (passes on today's code).
      expect(pending).toHaveLength(1);
      expectRawVisibilityKeys(pending[0].where);
    });

    it('site 3 countPendingUpdates carries Raw visibility keys on both link columns (STN-R-4)', async () => {
      await service.getAttentionCounts(user);

      const counts = mockNotificationRepository.count.mock.calls
        .map((call) => call[0])
        .filter((opts) =>
          isOp(opts?.where?.obj_notification_type?.type, 'not'),
        );
      // Presence: the result-scoped count was made (passes on today's code).
      expect(counts).toHaveLength(1);
      expectRawVisibilityKeys(counts[0].where);
    });

    it('site 4 pop-up find carries Raw visibility keys on both link columns (STN-R-4)', async () => {
      await service.getPopUpNotifications(user);

      const popUps = mockNotificationRepository.find.mock.calls
        .map((call) => call[0])
        .filter(
          (opts) =>
            opts?.where?.read === false &&
            opts?.where?.obj_result?.obj_result_by_initiatives,
        );
      // Presence: the pop-up find was made (passes on today's code).
      expect(popUps).toHaveLength(1);
      expectRawVisibilityKeys(popUps[0].where);
    });

    it('site 5 recent activity base query references both link columns (STN-R-1, R-2, R-4)', async () => {
      mockUserRepository.InitiativeByUser.mockResolvedValue([{ id: 1 }]);
      const baseQb = makeBuilder();
      mockNotificationRepository.createQueryBuilder.mockReturnValue(baseQb);

      await service.getRecentResultActivity(user, 5);

      // Presence: the per-user base query ran (passes on today's code).
      expect(baseQb.where).toHaveBeenCalled();
      expect(baseQb.getMany).toHaveBeenCalled();
      const sql = sqlOf(baseQb);
      expect(sql).toContain('results_center_id');
      expect(sql).toContain('result_by_project_id');
    });

    it('site 6 global feed MAX() subquery references both link columns (STN-R-4, DD-6)', async () => {
      mockUserRepository.InitiativeByUser.mockResolvedValue([]);
      const maxQb = makeBuilder({
        getRawMany: jest
          .fn()
          .mockResolvedValue([{ notification_id: 10, result_id: 200 }]),
      });
      const baseQb = makeBuilder();
      mockNotificationRepository.createQueryBuilder
        .mockReturnValueOnce(maxQb)
        .mockReturnValueOnce(baseQb);

      await service.getRecentResultActivity(user, 5);

      // Presence: the MAX() builder ran, and the base query after it (passes on today's code).
      expect(maxQb.select).toHaveBeenCalledWith(
        'MAX(notification.notification_id)',
        'notification_id',
      );
      expect(maxQb.getRawMany).toHaveBeenCalled();
      expect(baseQb.getMany).toHaveBeenCalled();
      // The predicate must be inside the MAX() builder itself (DD-6, JD-8), not only the base.
      const sql = sqlOf(maxQb);
      expect(sql).toContain('results_center_id');
      expect(sql).toContain('result_by_project_id');
    });

    // STN-T-3 — the predicate text itself (DD-1, JD-1): NULL, or a link row with that id EXISTS
    // and is active. A dangling id (deleted link) must hide the row, so "exists" is mandatory.
    describe('predicate SQL text', () => {
      it('QueryBuilder form: NULL or an EXISTS active link row, for both columns', () => {
        const [center, project] =
          taggedLinkVisibilityConditions('notification');
        expect(center).toBe(
          '(notification.results_center_id IS NULL OR EXISTS (SELECT 1 FROM results_center stn_rc WHERE stn_rc.id = notification.results_center_id AND stn_rc.is_active = 1))',
        );
        expect(project).toBe(
          '(notification.result_by_project_id IS NULL OR EXISTS (SELECT 1 FROM results_by_projects stn_rbp WHERE stn_rbp.id = notification.result_by_project_id AND stn_rbp.is_active = 1))',
        );
      });

      it('find form: the Raw keys render the same condition on the root alias', () => {
        const where = taggedLinkVisibilityFindWhere();
        const centerSql = (where.results_center_id as any).getSql(
          'Notification.results_center_id',
        );
        const projectSql = (where.result_by_project_id as any).getSql(
          'Notification.result_by_project_id',
        );
        expect(centerSql).toContain(
          'IS NULL OR EXISTS (SELECT 1 FROM results_center',
        );
        expect(centerSql).toContain('stn_rc.is_active = 1');
        expect(projectSql).toContain(
          'IS NULL OR EXISTS (SELECT 1 FROM results_by_projects',
        );
        expect(projectSql).toContain('stn_rbp.is_active = 1');
      });
    });
  });
});
