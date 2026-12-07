import { Test, TestingModule } from '@nestjs/testing';
import { ShareResultRequestService } from './share-result-request.service';
import { ShareResultRequestRepository } from './share-result-request.repository';
import { HandlersError } from '../../../shared/handlers/error.utils';
import { ResultRepository } from '../result.repository';
import { ResultByInitiativesRepository } from '../results_by_inititiatives/resultByInitiatives.repository';
import { ResultsTocResultRepository } from '../results-toc-results/repositories/results-toc-results.repository';
import { ResultInitiativeBudgetRepository } from '../result_budget/repositories/result_initiative_budget.repository';
import { RoleByUserRepository } from '../../../auth/modules/role-by-user/RoleByUser.repository';
import { EmailNotificationManagementService } from '../../../shared/microservices/email-notification-management/email-notification-management.service';
import { ClarisaInitiativesRepository } from '../../../clarisa/clarisa-initiatives/ClarisaInitiatives.repository';
import { TemplateRepository } from '../../platform-report/repositories/template.repository';
import { ResultsTocResultsService } from '../results-toc-results/results-toc-results.service';
import { GlobalParameterRepository } from '../../global-parameter/repositories/global-parameter.repository';
import { UserNotificationSettingRepository } from '../../user-notification-settings/user-notification-settings.repository';
import { VersioningService } from '../../versioning/versioning.service';
import { UserRepository } from '../../../auth/modules/user/repositories/user.repository';
import { ResultsCenterRepository } from '../results-centers/results-centers.repository';
import { NotificationService } from '../../notification/notification.service';
import { TokenDto } from '../../../shared/globalInterfaces/token.dto';
import { PrimaryProgramRequestService } from './services/primary-program-request.service';
import { HttpStatus } from '@nestjs/common';
import { FindOperator } from 'typeorm';
import { ResultStatusData } from '../../../shared/constants/result-status.enum';
import {
  applyKeysetCursor,
  encodeCursor,
} from '../../../shared/utils/keyset-cursor.util';
import { ShareResultRequestSeenRepository } from './repositories/share-result-request-seen.repository';
import {
  NotificationLevelEnum,
  NotificationTypeEnum,
} from '../../notification/enum/notification.enum';

describe('ShareResultRequestService', () => {
  let service: ShareResultRequestService;

  const mockShareResultRequestRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    softDelete: jest.fn(),
    remove: jest.fn(),
    // @akili-spec notifications/detail-side-panel (DSP-T-1)
    getResultForApprovalChain: jest.fn(),
    getApprovalChainData: jest.fn(),
  };
  // `PSR-T-4`
  const mockPrimaryProgramRequestService = {
    accept: jest.fn(),
    decline: jest.fn(),
  };
  const mockResultRepository = {
    findOne: jest.fn(),
  };
  const mockNotificationService = {
    emitResultNotification: jest.fn(),
  };
  const mockResultsTocResultRepository = {
    getContributionReviewTocByResultAndInitiative: jest.fn(),
    // CDA-T-1: the contribution decision writes ToC rows (accept) or deactivates them (decline).
    save: jest.fn(),
    update: jest.fn(),
    saveIndicatorsPrimarySubmitter: jest.fn(),
  };
  const mockRoleByUserRepository = {
    $_getMaxRoleByUser: jest.fn(),
    find: jest.fn(),
    // CDA-T-1: membership comes from these two (design.md §5).
    isUserAdmin: jest.fn(),
    hasActiveRoleOnInitiative: jest.fn(),
    // CDA-T-1: recipients of the contribution-decision notification (lead-centre users).
    getUserIdsByCenter: jest.fn(),
  };
  // CDA-T-1: named doubles (were bare `{}` / an inline object) so the decision specs can observe
  // the side effects of an accept/decline at the repository boundary.
  const mockResultByInitiativesRepository = {
    getResultsByInitiativeByResultIdAndInitiativeIdAndRole: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
  };
  const mockResultInitiativeBudgetRepository = {
    save: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
  };
  const mockResultsCenterRepository = {
    getAllResultsCenterByResultId: jest.fn(),
  };
  const mockClarisaInitiativesRepository = {
    findOne: jest.fn(),
  };
  // PERF-T-1: getReceivedResultRequestPopUp needs these resolvable with real values.
  const mockUserRepository = {
    findOne: jest.fn(),
  };
  const mockVersioningService = {
    $_findActivePhase: jest.fn(),
  };

  // `BRS-T-2`
  const mockSeenRepository = {
    findSeenIds: jest.fn(),
    insertIgnore: jest.fn(),
  };

  const user = { id: 10 } as TokenDto;

  // @akili-spec notifications/inbox-paginated-load (PAGE-T-2) — named so paging tests can assert
  // the error object the catch block hands it (e.g. `status === 400`) without reimplementing the
  // existing inline-mock pattern used elsewhere in this file.
  const mockHandlersError = { returnErrorRes: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockSeenRepository.findSeenIds.mockResolvedValue(new Set<number>());
    mockSeenRepository.insertIgnore.mockResolvedValue(0);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ShareResultRequestService,
        { provide: HandlersError, useValue: mockHandlersError },
        {
          provide: ShareResultRequestRepository,
          useValue: mockShareResultRequestRepository,
        },
        { provide: ResultRepository, useValue: mockResultRepository },
        {
          provide: PrimaryProgramRequestService,
          useValue: mockPrimaryProgramRequestService,
        },
        // P2-3188 additions. Both are only exercised by the contribution-decision emission, which
        // these suites do not reach — but the constructor needs them resolvable.
        {
          provide: ResultsCenterRepository,
          useValue: mockResultsCenterRepository,
        },
        {
          provide: NotificationService,
          useValue: mockNotificationService,
        },
        {
          provide: ResultByInitiativesRepository,
          useValue: mockResultByInitiativesRepository,
        },
        {
          provide: ResultsTocResultRepository,
          useValue: mockResultsTocResultRepository,
        },
        {
          provide: ResultInitiativeBudgetRepository,
          useValue: mockResultInitiativeBudgetRepository,
        },
        {
          provide: RoleByUserRepository,
          useValue: mockRoleByUserRepository,
        },
        { provide: EmailNotificationManagementService, useValue: {} },
        {
          provide: ClarisaInitiativesRepository,
          useValue: mockClarisaInitiativesRepository,
        },
        { provide: TemplateRepository, useValue: {} },
        { provide: ResultsTocResultsService, useValue: {} },
        { provide: GlobalParameterRepository, useValue: {} },
        { provide: UserNotificationSettingRepository, useValue: {} },
        { provide: VersioningService, useValue: mockVersioningService },
        { provide: UserRepository, useValue: mockUserRepository },
        {
          provide: ShareResultRequestSeenRepository,
          useValue: mockSeenRepository,
        },
      ],
    }).compile();

    service = module.get(ShareResultRequestService);
  });

  describe('getReceivedResultRequest (P2-3086)', () => {
    beforeEach(() => {
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3);
      mockRoleByUserRepository.find.mockResolvedValue([{ initiative_id: 100 }]);
    });

    it('should attach toc_contribution_review for is_map_to_toc requests', async () => {
      const tocReview = [
        {
          level: 'High Level Outcome',
          outcome_label: 'Outcome A',
          outcome_statement: 'Statement text',
          indicator_typology: 'Number of people',
          unit_of_measurement: 'People',
          target: 200,
          contribution_target: 45,
        },
      ];

      mockShareResultRequestRepository.find
        .mockResolvedValueOnce([
          {
            share_result_request_id: 1,
            result_id: 500,
            shared_inititiative_id: 42,
            request_status_id: 1,
            is_map_to_toc: true,
            obj_result: { source: 'Result', result_code: 'R-500' },
            obj_shared_inititiative: { id: 42, official_code: 'SP02' },
          },
        ])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative.mockResolvedValue(
        tocReview,
      );

      const response: any = await service.getReceivedResultRequest(user);

      expect(
        mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
      ).toHaveBeenCalledWith(500, 42);
      expect(
        response.response.receivedContributionsPending[0]
          .toc_contribution_review,
      ).toEqual(tocReview);
    });

    it('should not attach toc_contribution_review for non-toc requests', async () => {
      mockShareResultRequestRepository.find
        .mockResolvedValueOnce([
          {
            share_result_request_id: 2,
            result_id: 501,
            shared_inititiative_id: 43,
            request_status_id: 1,
            is_map_to_toc: false,
            obj_result: { source: 'Result', result_code: 'R-501' },
          },
        ])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const response: any = await service.getReceivedResultRequest(user);

      expect(
        mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
      ).not.toHaveBeenCalled();
      expect(
        response.response.receivedContributionsPending[0]
          .toc_contribution_review,
      ).toBeUndefined();
    });

    // NOTIF-T-16 REWORK (Reviewer fail, attempt 2): `results_by_projects` is soft-deleted
    // (`is_active: false`), not removed, when a project is unlinked from a result
    // (`results_by_projects.service.ts:92-100`). `getRequest()` must drop inactive links before
    // the response reaches the client, mirroring `ResultTaggedNotificationService` /
    // `BilateralProjectsService.getProjectsByCenter`.
    it('drops inactive obj_result_by_project links and keeps only the active one', async () => {
      mockShareResultRequestRepository.find
        .mockResolvedValueOnce([
          {
            share_result_request_id: 5,
            result_id: 700,
            shared_inititiative_id: 60,
            request_status_id: 1,
            is_map_to_toc: false,
            obj_result: {
              source: 'Result',
              result_code: 'R-700',
              obj_result_by_project: [
                {
                  id: 1,
                  project_id: 10,
                  is_active: true,
                  obj_clarisa_project: { id: 10, shortName: 'B-A1080' },
                },
                {
                  id: 2,
                  project_id: 11,
                  is_active: false,
                  obj_clarisa_project: { id: 11, shortName: 'B-A9999' },
                },
              ],
            },
          },
        ])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const response: any = await service.getReceivedResultRequest(user);

      const links =
        response.response.receivedContributionsPending[0].obj_result
          .obj_result_by_project;
      expect(links).toHaveLength(1);
      expect(links[0].id).toBe(1);
      expect(links[0].is_active).toBe(true);
    });

    it('should cache toc review lookups for duplicate result/initiative pairs', async () => {
      mockShareResultRequestRepository.find
        .mockResolvedValueOnce([
          {
            share_result_request_id: 3,
            result_id: 600,
            shared_inititiative_id: 55,
            request_status_id: 1,
            is_map_to_toc: true,
            obj_result: { source: 'Result' },
          },
          {
            share_result_request_id: 4,
            result_id: 600,
            shared_inititiative_id: 55,
            request_status_id: 1,
            is_map_to_toc: true,
            obj_result: { source: 'Result' },
          },
        ])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative.mockResolvedValue(
        [],
      );

      await service.getReceivedResultRequest(user);

      expect(
        mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
      ).toHaveBeenCalledTimes(1);
    });
  });

  // P2-3430 (2026-09-08). A contribution request is its own durable in-app notification: the bell
  // merges pending received requests into the pop-up (`getReceivedResultRequestPopUp`) and the
  // Requests tab lists them. Writing a `notification` row here as well would show the same request
  // twice, so creating requests must persist the request and mail — and emit nothing else.
  describe('saveShareResultRequests (P2-3430)', () => {
    it('persists the requests, mails the programme, and emits no notification row', async () => {
      const sendEmails = jest
        .spyOn(service as any, 'sendEmailsForShareRequests')
        .mockResolvedValue(undefined);
      mockShareResultRequestRepository.save.mockResolvedValue([]);
      mockShareResultRequestRepository.update.mockResolvedValue(undefined);

      const fresh = { shared_inititiative_id: 42, request_status_id: 1 } as any;
      const existing = {
        share_result_request_id: 9,
        shared_inititiative_id: 43,
        request_status_id: 1,
        is_active: true,
      } as any;

      await (service as any).saveShareResultRequests(
        [fresh, existing],
        'email_template_contribution',
        500,
        user,
      );

      expect(mockShareResultRequestRepository.save).toHaveBeenCalledWith([
        fresh,
      ]);
      expect(mockShareResultRequestRepository.update).toHaveBeenCalledWith(
        9,
        expect.objectContaining({ request_status_id: 1, is_active: true }),
      );
      expect(sendEmails).toHaveBeenCalledWith(
        [fresh, existing],
        user,
        500,
        'email_template_contribution',
      );
      expect(
        mockNotificationService.emitResultNotification,
      ).not.toHaveBeenCalled();
    });

    it('no longer knows about the socket push that had no caller', () => {
      expect((service as any).sendSocketNotification).toBeUndefined();
      expect((service as any)._socketManagementService).toBeUndefined();
    });
  });

  // PERF-T-1 (bugfix/notifications-inbox-slow-load): parallelize the 3 per-feed getRequest()
  // calls and dedupe the admin's pendingOwner/pendingShared fetch. Falsifier per tasks.md: a
  // tracer proves all calls are ISSUED before any RESOLVES (not sequential awaits), and the
  // admin branch proves the repository .find() runs once, not twice, for the shared condition.
  describe('PERF-T-1 — concurrency and admin dedupe', () => {
    /**
     * Tracer double for `ShareResultRequestRepository.find`: records `issued:N` synchronously
     * when called, then `resolved:N` after a macrotask tick. If calls are sequential awaits,
     * `resolved:N` always appears before `issued:N+1`; if concurrent, all `issued:*` entries
     * appear back-to-back before any `resolved:*`.
     */
    function installFindTracer(order: string[]) {
      let callIndex = 0;
      mockShareResultRequestRepository.find.mockImplementation(() => {
        const idx = callIndex++;
        order.push(`issued:${idx}`);
        return new Promise((resolve) => {
          setTimeout(() => {
            order.push(`resolved:${idx}`);
            resolve([]);
          }, 0);
        });
      });
    }

    describe('getReceivedResultRequest', () => {
      it('issues all 3 getRequest calls concurrently for a non-admin user', async () => {
        mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3);
        mockRoleByUserRepository.find.mockResolvedValue([
          { initiative_id: 100 },
        ]);
        const order: string[] = [];
        installFindTracer(order);

        await service.getReceivedResultRequest(user);

        expect(order.slice(0, 3)).toEqual(['issued:0', 'issued:1', 'issued:2']);
      });

      it('reuses the single admin fetch instead of issuing the identical query twice', async () => {
        mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(1);
        mockRoleByUserRepository.find.mockResolvedValue([
          { initiative_id: 100 },
        ]);
        mockShareResultRequestRepository.find.mockResolvedValue([]);

        await service.getReceivedResultRequest(user);

        expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(2);
      });
    });

    describe('getSentResultRequest', () => {
      it('issues all 3 getRequest calls concurrently for a non-admin user', async () => {
        mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3);
        mockRoleByUserRepository.find.mockResolvedValue([
          { initiative_id: 100 },
        ]);
        const order: string[] = [];
        installFindTracer(order);

        await service.getSentResultRequest(user);

        expect(order.slice(0, 3)).toEqual(['issued:0', 'issued:1', 'issued:2']);
      });

      it('reuses the single admin fetch instead of issuing the identical query twice', async () => {
        mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(1);
        mockRoleByUserRepository.find.mockResolvedValue([
          { initiative_id: 100 },
        ]);
        mockShareResultRequestRepository.find.mockResolvedValue([]);

        await service.getSentResultRequest(user);

        expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(2);
      });
    });

    describe('getReceivedResultRequestPopUp (2-bucket case, consumer per PERF-P-5)', () => {
      beforeEach(() => {
        mockUserRepository.findOne.mockResolvedValue({
          last_pop_up_viewed: null,
        });
        mockVersioningService.$_findActivePhase.mockResolvedValue({ id: 99 });
      });

      it('issues both getRequest calls concurrently for a non-admin user', async () => {
        mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3);
        mockRoleByUserRepository.find.mockResolvedValue([
          { initiative_id: 100 },
        ]);
        const order: string[] = [];
        installFindTracer(order);

        await service.getReceivedResultRequestPopUp(user);

        expect(order.slice(0, 2)).toEqual(['issued:0', 'issued:1']);
      });

      it('reuses the single admin fetch instead of issuing the identical query twice', async () => {
        mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(1);
        mockRoleByUserRepository.find.mockResolvedValue([
          { initiative_id: 100 },
        ]);
        mockShareResultRequestRepository.find.mockResolvedValue([]);

        await service.getReceivedResultRequestPopUp(user);

        expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(1);
      });
    });
  });

  // PERF-T-2 (bugfix/notifications-inbox-slow-load): `enrichRequestsWithTocContributionReview`
  // moves out of `getRequest` into a single per-feed orchestration pass. Falsifier per tasks.md:
  // the same (result_id, initiative_id) pair appears in two DIFFERENT buckets — the repository
  // lookup MUST fire exactly once for that pair, and BOTH rows in the response MUST carry the
  // same `toc_contribution_review`. Covers Received, Sent, and the popup (its 2-bucket case).
  describe('PERF-T-2 — batch ToC enrichment once per feed across all buckets', () => {
    const tocReview = [
      {
        level: 'High Level Outcome',
        outcome_label: 'Outcome A',
        outcome_statement: 'Statement text',
        indicator_typology: 'Number of people',
        unit_of_measurement: 'People',
        target: 200,
        contribution_target: 45,
      },
    ];

    beforeEach(() => {
      mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative.mockResolvedValue(
        tocReview,
      );
    });

    it('Received: enriches a pair spanning pendingOwner and done exactly once, on both rows', async () => {
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3);
      mockRoleByUserRepository.find.mockResolvedValue([{ initiative_id: 100 }]);

      mockShareResultRequestRepository.find
        .mockResolvedValueOnce([
          {
            share_result_request_id: 10,
            result_id: 900,
            shared_inititiative_id: 77,
            request_status_id: 1,
            is_map_to_toc: true,
            obj_result: { source: 'Result' },
          },
        ]) // pendingOwner
        .mockResolvedValueOnce([]) // pendingShared
        .mockResolvedValueOnce([
          {
            share_result_request_id: 11,
            result_id: 900,
            shared_inititiative_id: 77,
            request_status_id: 2,
            is_map_to_toc: true,
            requested_date: '2026-01-05T00:00:00.000Z',
            obj_result: { source: 'Result' },
          },
        ]); // done

      const response: any = await service.getReceivedResultRequest(user);

      expect(
        mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
      ).toHaveBeenCalledTimes(1);
      expect(
        mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
      ).toHaveBeenCalledWith(900, 77);
      expect(
        response.response.receivedContributionsPending[0]
          .toc_contribution_review,
      ).toEqual(tocReview);
      expect(
        response.response.receivedContributionsDone[0].toc_contribution_review,
      ).toEqual(tocReview);
    });

    it('Sent: enriches a pair spanning pendingOwner and done exactly once, on both rows', async () => {
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3);
      mockRoleByUserRepository.find.mockResolvedValue([{ initiative_id: 100 }]);

      mockShareResultRequestRepository.find
        .mockResolvedValueOnce([
          {
            share_result_request_id: 20,
            result_id: 901,
            shared_inititiative_id: 78,
            request_status_id: 1,
            is_map_to_toc: true,
            obj_result: { source: 'Result' },
          },
        ]) // pendingOwner
        .mockResolvedValueOnce([]) // pendingShared
        .mockResolvedValueOnce([
          {
            share_result_request_id: 21,
            result_id: 901,
            shared_inititiative_id: 78,
            request_status_id: 2,
            is_map_to_toc: true,
            requested_date: '2026-01-06T00:00:00.000Z',
            obj_result: { source: 'Result' },
          },
        ]); // done

      const response: any = await service.getSentResultRequest(user);

      expect(
        mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
      ).toHaveBeenCalledTimes(1);
      expect(
        mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
      ).toHaveBeenCalledWith(901, 78);
      expect(
        response.response.sentContributionsPending[0].toc_contribution_review,
      ).toEqual(tocReview);
      expect(
        response.response.sentContributionsDone[0].toc_contribution_review,
      ).toEqual(tocReview);
    });

    it('PopUp (Disqualifier guard): enriches a pair spanning its 2 buckets exactly once, on both rows', async () => {
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3);
      mockRoleByUserRepository.find.mockResolvedValue([{ initiative_id: 100 }]);
      mockUserRepository.findOne.mockResolvedValue({
        last_pop_up_viewed: null,
      });
      mockVersioningService.$_findActivePhase.mockResolvedValue({ id: 99 });

      mockShareResultRequestRepository.find
        .mockResolvedValueOnce([
          {
            share_result_request_id: 30,
            result_id: 902,
            shared_inititiative_id: 79,
            request_status_id: 1,
            is_map_to_toc: true,
            obj_result: { source: 'Result' },
          },
        ]) // pendingOwner
        .mockResolvedValueOnce([
          {
            share_result_request_id: 31,
            result_id: 902,
            shared_inititiative_id: 79,
            request_status_id: 1,
            is_map_to_toc: true,
            obj_result: { source: 'Result' },
          },
        ]); // pendingShared

      const response: any = await service.getReceivedResultRequestPopUp(user);

      expect(
        mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
      ).toHaveBeenCalledTimes(1);
      expect(
        mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
      ).toHaveBeenCalledWith(902, 79);

      const bySharedId = new Map<number, any>(
        response.map((row: any) => [row.share_result_request_id, row]),
      );
      expect(bySharedId.get(30).toc_contribution_review).toEqual(tocReview);
      expect(bySharedId.get(31).toc_contribution_review).toEqual(tocReview);
    });

    it('admin dedupe case: does not double-count the shared pendingOwner/pendingShared array in the union', async () => {
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(1); // admin
      mockRoleByUserRepository.find.mockResolvedValue([{ initiative_id: 100 }]);

      mockShareResultRequestRepository.find
        .mockResolvedValueOnce([
          {
            share_result_request_id: 40,
            result_id: 903,
            shared_inititiative_id: 80,
            request_status_id: 1,
            is_map_to_toc: true,
            obj_result: { source: 'Result' },
          },
        ]) // shared admin condition (pendingOwner === pendingShared)
        .mockResolvedValueOnce([]); // done

      const response: any = await service.getReceivedResultRequest(user);

      expect(
        mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
      ).toHaveBeenCalledTimes(1);
      expect(
        response.response.receivedContributionsPending[0]
          .toc_contribution_review,
      ).toEqual(tocReview);
    });

    // NOTIF-BUG-1 (2026-09-30, user-reported): an application-level admin (role 1) with NO
    // initiative-level role_by_user row (`mockRoleByUserRepository.find` → []) got an
    // `In([])`-scoped `done` query — matching zero rows regardless of what resolved requests
    // actually exist — even though the `pendingOwner`/`pendingShared` buckets already bypass that
    // scoping for the same admin. Both Received and Sent must show resolved requests unfiltered
    // for an admin, exactly like pending ones.
    it('Received: an admin with no initiative-level role still sees resolved (accepted/declined) requests', async () => {
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(1); // admin
      mockRoleByUserRepository.find.mockResolvedValue([]); // no initiative-level role rows

      mockShareResultRequestRepository.find
        .mockResolvedValueOnce([]) // shared admin condition (pendingOwner === pendingShared)
        .mockResolvedValueOnce([
          {
            share_result_request_id: 50,
            result_id: 904,
            shared_inititiative_id: 80,
            request_status_id: 2,
            is_map_to_toc: false,
            requested_date: '2026-01-07T00:00:00.000Z',
            obj_result: { source: 'Result' },
          },
        ]); // done

      const response: any = await service.getReceivedResultRequest(user);

      const doneWhere =
        mockShareResultRequestRepository.find.mock.calls[1][0].where;
      expect(Array.isArray(doneWhere)).toBe(true);
      // PNR-T-1: admin entry split into contribution / primary
      expect(doneWhere).toHaveLength(2);
      for (const entry of doneWhere) {
        expect(entry).not.toHaveProperty('shared_inititiative_id');
        expect(entry).not.toHaveProperty('owner_initiative_id');
      }
      expect(response.response.receivedContributionsDone).toHaveLength(1);
      expect(
        response.response.receivedContributionsDone[0].share_result_request_id,
      ).toBe(50);
    });

    it('Sent: an admin with no initiative-level role still sees resolved (accepted/declined) requests', async () => {
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(1); // admin
      mockRoleByUserRepository.find.mockResolvedValue([]); // no initiative-level role rows

      mockShareResultRequestRepository.find
        .mockResolvedValueOnce([]) // shared admin condition (pendingOwner === pendingShared)
        .mockResolvedValueOnce([
          {
            share_result_request_id: 51,
            result_id: 905,
            owner_initiative_id: 80,
            request_status_id: 3,
            is_map_to_toc: false,
            requested_date: '2026-01-08T00:00:00.000Z',
            obj_result: { source: 'Result' },
          },
        ]); // done

      const response: any = await service.getSentResultRequest(user);

      const doneWhere =
        mockShareResultRequestRepository.find.mock.calls[1][0].where;
      expect(Array.isArray(doneWhere)).toBe(true);
      expect(doneWhere).toHaveLength(1);
      expect(doneWhere[0]).not.toHaveProperty('shared_inititiative_id');
      expect(doneWhere[0]).not.toHaveProperty('owner_initiative_id');
      expect(response.response.sentContributionsDone).toHaveLength(1);
      expect(
        response.response.sentContributionsDone[0].share_result_request_id,
      ).toBe(51);
    });
  });

  // PERF-T-3 (bugfix/notifications-inbox-slow-load): mandatory Bug Mode regression test for
  // PERF-R-4 / PERF-AC-1 — content-parity across Received/Sent/Popup once PERF-T-1 + PERF-T-2 are
  // both applied. Leader ruling: a pure content-parity assertion necessarily passes on pre-fix code
  // too, so each scenario asserts BOTH (a) response content deep-equals a hand-authored fixture,
  // and (b) total `ShareResultRequestRepository.find` calls + total
  // `getContributionReviewTocByResultAndInitiative` calls per feed. Red run = (b) fails on pre-fix
  // code while (a) passes; green = both pass on current code. NOTIF-BUG-1's unscoped admin `done`
  // is treated as intended (per Leader ruling) — this suite never asserts on the `done` where-shape,
  // only on response content and call counts, both of which are independent of that where-shape
  // change under a mocked repository.
  describe('PERF-T-3 — content-parity regression across Received/Sent/Popup', () => {
    /**
     * Routes `ShareResultRequestRepository.find` by the STRUCTURAL shape of its `where` argument,
     * not by call order/count — this lets the exact same fixture and test body run unmodified
     * whether the code issues 2 or 3 calls (admin dedupe) and regardless of call ordering
     * (concurrent vs sequential). Bucket identity is structural and endpoint-agnostic:
     *   - `Array.isArray(where)`            -> the `done` bucket (2- or 1-part OR array).
     *   - `'shared_inititiative_id' in where` -> whichever pending bucket scopes on it
     *     (`pendingOwner` for Received, `pendingShared` for Sent).
     *   - `'owner_initiative_id' in where`     -> the other pending bucket.
     *   - neither key present                 -> the admin (`role===1`) shared `commonConditions`
     *     bucket, reused verbatim for both `pendingOwner`/`pendingShared` positions.
     */
    function installRoutedFind(routes: {
      sharedKey?: any[];
      ownerKey?: any[];
      done?: any[];
      admin?: any[];
    }) {
      mockShareResultRequestRepository.find.mockImplementation(
        async ({ where }: any) => {
          if (Array.isArray(where)) return routes.done ?? [];
          if ('shared_inititiative_id' in where) return routes.sharedKey ?? [];
          if ('owner_initiative_id' in where) return routes.ownerKey ?? [];
          return routes.admin ?? [];
        },
      );
    }

    /**
     * Mirrors `getRequest`'s fetch-and-map step so expected fixtures aren't duplicating it.
     * `PSR-T-4`: every row now also carries `request_type` (defaults to `contribution`) and
     * `creating_center` (derived from `obj_result.result_center_array`, which none of these
     * fixtures set, so it resolves to `null`) — see `attachPrimaryRequestFields`. None of these
     * fixtures are Bilateral-sourced, so `owner_program_code` is never added.
     */
    function mapExpectedRow(row: any, toc?: any[]) {
      const mapped = {
        ...row,
        obj_result: {
          ...row.obj_result,
          source_name:
            row.obj_result.source === 'Result' ? 'W1/W2' : 'W3/Bilaterals',
          obj_result_by_project: (
            row.obj_result.obj_result_by_project ?? []
          ).filter((l: any) => l.is_active),
        },
        request_type: row.request_type ?? 'contribution',
        creating_center: null,
      };
      return toc !== undefined
        ? { ...mapped, toc_contribution_review: toc }
        : mapped;
    }

    beforeEach(() => {
      mockUserRepository.findOne.mockResolvedValue({
        last_pop_up_viewed: null,
      });
      mockVersioningService.$_findActivePhase.mockResolvedValue({ id: 99 });
    });

    // Scenario 1 — non-admin user with both owner-side and shared-side pending/done rows.
    describe('Scenario 1 — non-admin, owner-side + shared-side pending/done rows', () => {
      const tocReviewS1 = [
        {
          level: 'Scenario1 Outcome',
          outcome_label: 'O1',
          outcome_statement: 'S1',
          indicator_typology: 'T1',
          unit_of_measurement: 'U1',
          target: 100,
          contribution_target: 10,
        },
      ];
      const sharedKeyRow = {
        share_result_request_id: 1001,
        result_id: 6001,
        shared_inititiative_id: 310,
        request_status_id: 1,
        is_map_to_toc: false,
        obj_result: { source: 'Result' },
      };
      const ownerKeyRow = {
        share_result_request_id: 1002,
        result_id: 6002,
        shared_inititiative_id: 311,
        request_status_id: 1,
        is_map_to_toc: true,
        obj_result: { source: 'Result' },
      };
      const doneRow = {
        share_result_request_id: 1003,
        result_id: 6003,
        shared_inititiative_id: 312,
        request_status_id: 2,
        is_map_to_toc: false,
        requested_date: '2026-01-01T00:00:00.000Z',
        obj_result: { source: 'Result' },
      };

      beforeEach(() => {
        mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3);
        mockRoleByUserRepository.find.mockResolvedValue([
          { initiative_id: 400 },
        ]);
        mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative.mockResolvedValue(
          tocReviewS1,
        );
        installRoutedFind({
          sharedKey: [sharedKeyRow],
          ownerKey: [ownerKeyRow],
          done: [doneRow],
        });
      });

      it('getReceivedResultRequest: content matches the pre-fix fixture; find=3, toc lookups=1', async () => {
        const response: any = await service.getReceivedResultRequest(user);

        expect(response.response.receivedContributionsPending).toEqual([
          { ...mapExpectedRow(sharedKeyRow), seen: false },
          { ...mapExpectedRow(ownerKeyRow, tocReviewS1), seen: false },
        ]);
        expect(response.response.receivedContributionsDone).toEqual([
          mapExpectedRow(doneRow),
        ]);
        expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(3);
        expect(
          mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
        ).toHaveBeenCalledTimes(1);
      });

      it('getSentResultRequest: content matches the pre-fix fixture; find=3, toc lookups=1', async () => {
        const response: any = await service.getSentResultRequest(user);

        // buildWhereSentConditions swaps which key each pending position scopes on: pendingOwner
        // -> owner_initiative_id, pendingShared -> shared_inititiative_id.
        expect(response.response.sentContributionsPending).toEqual([
          mapExpectedRow(ownerKeyRow, tocReviewS1),
          mapExpectedRow(sharedKeyRow),
        ]);
        expect(response.response.sentContributionsDone).toEqual([
          mapExpectedRow(doneRow),
        ]);
        expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(3);
        expect(
          mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
        ).toHaveBeenCalledTimes(1);
      });

      it('getReceivedResultRequestPopUp: content matches the pre-fix fixture; find=2, toc lookups=1', async () => {
        const response: any = await service.getReceivedResultRequestPopUp(user);

        // Order is deterministic both pre- and post-fix: combineAndDistinct(pendingOwner,
        // pendingShared) flattens in that positional order, and pendingOwner here scopes on
        // `shared_inititiative_id` -> sharedKeyRow first, then pendingShared's ownerKeyRow.
        expect(response).toEqual([
          mapExpectedRow(sharedKeyRow),
          mapExpectedRow(ownerKeyRow, tocReviewS1),
        ]);
        expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(2);
        expect(
          mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
        ).toHaveBeenCalledTimes(1);
      });
    });

    // Scenario 2 — admin user (role === 1). Also has no initiative-level role row (NOTIF-BUG-1's
    // trigger), but this suite intentionally asserts only content + call counts, never the `done`
    // where-shape (Leader ruling 3).
    describe('Scenario 2 — admin user (role === 1)', () => {
      const tocReviewS2 = [
        {
          level: 'Scenario2 Outcome',
          outcome_label: 'O2',
          outcome_statement: 'S2',
          indicator_typology: 'T2',
          unit_of_measurement: 'U2',
          target: 200,
          contribution_target: 20,
        },
      ];
      const adminRow = {
        share_result_request_id: 2001,
        result_id: 7001,
        shared_inititiative_id: 320,
        request_status_id: 1,
        is_map_to_toc: true,
        obj_result: { source: 'Result' },
      };
      const adminDoneRow = {
        share_result_request_id: 2002,
        result_id: 7002,
        shared_inititiative_id: 321,
        request_status_id: 2,
        is_map_to_toc: false,
        requested_date: '2026-01-02T00:00:00.000Z',
        obj_result: { source: 'Result' },
      };

      beforeEach(() => {
        mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(1);
        mockRoleByUserRepository.find.mockResolvedValue([]);
        mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative.mockResolvedValue(
          tocReviewS2,
        );
        installRoutedFind({
          admin: [adminRow],
          done: [adminDoneRow],
        });
      });

      it('getReceivedResultRequest: content matches the pre-fix fixture; find count and toc lookups drop with the admin dedupe', async () => {
        const response: any = await service.getReceivedResultRequest(user);

        expect(response.response.receivedContributionsPending).toEqual([
          { ...mapExpectedRow(adminRow, tocReviewS2), seen: false },
        ]);
        expect(response.response.receivedContributionsDone).toEqual([
          mapExpectedRow(adminDoneRow),
        ]);
        // Pre-fix: 3 (no dedupe, 2 identical pending awaits + done). Post-fix: 2 (shared fetch
        // reused for pendingShared, + done).
        expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(2);
        // Pre-fix: 2 (each of the 2 identical pending fetches enriches its own copy separately).
        // Post-fix: 1 (enrichBucketsOnce dedupes the shared array by reference before enriching).
        expect(
          mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
        ).toHaveBeenCalledTimes(1);
      });

      it('getSentResultRequest: content matches the pre-fix fixture; find count and toc lookups drop with the admin dedupe', async () => {
        const response: any = await service.getSentResultRequest(user);

        expect(response.response.sentContributionsPending).toEqual([
          mapExpectedRow(adminRow, tocReviewS2),
        ]);
        expect(response.response.sentContributionsDone).toEqual([
          mapExpectedRow(adminDoneRow),
        ]);
        expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(2);
        expect(
          mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
        ).toHaveBeenCalledTimes(1);
      });

      it('getReceivedResultRequestPopUp: content matches the pre-fix fixture; find count and toc lookups drop with the admin dedupe', async () => {
        const response: any = await service.getReceivedResultRequestPopUp(user);

        expect(response).toEqual([mapExpectedRow(adminRow, tocReviewS2)]);
        // Pre-fix: 2 (pendingOwner + pendingShared, both identical, no dedupe). Post-fix: 1
        // (fetchTwoBucketsDeduped reuses the single fetch).
        expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(1);
        // Pre-fix: 2 (each of the 2 identical fetches enriches separately). Post-fix: 1.
        expect(
          mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
        ).toHaveBeenCalledTimes(1);
      });
    });

    // Scenario 3 — a user whose `is_map_to_toc` rows span more than one bucket for the SAME
    // (result_id, initiative_id) pair. Exercises PERF-R-3's cross-bucket dedupe on top of content
    // parity: PERF-T-2's own tests already cover the isolated behaviour; this scenario re-asserts
    // it as part of the combined PERF-T-1+PERF-T-2 regression, with full content deep-equality.
    describe('Scenario 3 — is_map_to_toc rows spanning multiple buckets (non-admin)', () => {
      const tocReviewS3 = [
        {
          level: 'Scenario3 Outcome',
          outcome_label: 'O3',
          outcome_statement: 'S3',
          indicator_typology: 'T3',
          unit_of_measurement: 'U3',
          target: 300,
          contribution_target: 30,
        },
      ];

      beforeEach(() => {
        mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3);
        mockRoleByUserRepository.find.mockResolvedValue([
          { initiative_id: 500 },
        ]);
        mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative.mockResolvedValue(
          tocReviewS3,
        );
      });

      it('getReceivedResultRequest: pair spans pendingOwner + done — content matches the pre-fix fixture, toc lookups collapse to 1', async () => {
        const pendingRow = {
          share_result_request_id: 3001,
          result_id: 8001,
          shared_inititiative_id: 330,
          request_status_id: 1,
          is_map_to_toc: true,
          obj_result: { source: 'Result' },
        };
        const doneRow = {
          share_result_request_id: 3002,
          result_id: 8001,
          shared_inititiative_id: 330,
          request_status_id: 2,
          is_map_to_toc: true,
          requested_date: '2026-01-03T00:00:00.000Z',
          obj_result: { source: 'Result' },
        };
        installRoutedFind({ sharedKey: [pendingRow], done: [doneRow] });

        const response: any = await service.getReceivedResultRequest(user);

        expect(response.response.receivedContributionsPending).toEqual([
          { ...mapExpectedRow(pendingRow, tocReviewS3), seen: false },
        ]);
        expect(response.response.receivedContributionsDone).toEqual([
          mapExpectedRow(doneRow, tocReviewS3),
        ]);
        expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(3);
        // Pre-fix: 2 (pendingOwner enriches its row; done enriches its row, separately).
        // Post-fix: 1 (enrichBucketsOnce resolves the shared (result_id, initiative_id) pair once
        // across the combined union).
        expect(
          mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
        ).toHaveBeenCalledTimes(1);
      });

      it('getSentResultRequest: pair spans pendingOwner + done — content matches the pre-fix fixture, toc lookups collapse to 1', async () => {
        const pendingRow = {
          share_result_request_id: 3011,
          result_id: 8011,
          shared_inititiative_id: 331,
          request_status_id: 1,
          is_map_to_toc: true,
          obj_result: { source: 'Result' },
        };
        const doneRow = {
          share_result_request_id: 3012,
          result_id: 8011,
          shared_inititiative_id: 331,
          request_status_id: 2,
          is_map_to_toc: true,
          requested_date: '2026-01-04T00:00:00.000Z',
          obj_result: { source: 'Result' },
        };
        // buildWhereSentConditions: pendingOwner scopes on owner_initiative_id.
        installRoutedFind({ ownerKey: [pendingRow], done: [doneRow] });

        const response: any = await service.getSentResultRequest(user);

        expect(response.response.sentContributionsPending).toEqual([
          mapExpectedRow(pendingRow, tocReviewS3),
        ]);
        expect(response.response.sentContributionsDone).toEqual([
          mapExpectedRow(doneRow, tocReviewS3),
        ]);
        expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(3);
        expect(
          mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
        ).toHaveBeenCalledTimes(1);
      });

      it('getReceivedResultRequestPopUp: pair spans pendingOwner + pendingShared — content matches the pre-fix fixture, toc lookups collapse to 1', async () => {
        const ownerSideRow = {
          share_result_request_id: 3101,
          result_id: 8101,
          shared_inititiative_id: 340,
          request_status_id: 1,
          is_map_to_toc: true,
          obj_result: { source: 'Result' },
        };
        const sharedSideRow = {
          share_result_request_id: 3102,
          result_id: 8101,
          shared_inititiative_id: 340,
          request_status_id: 1,
          is_map_to_toc: true,
          obj_result: { source: 'Result' },
        };
        installRoutedFind({
          sharedKey: [ownerSideRow],
          ownerKey: [sharedSideRow],
        });

        const response: any = await service.getReceivedResultRequestPopUp(user);

        // Order is deterministic both pre- and post-fix: combineAndDistinct(pendingOwner,
        // pendingShared) flattens positionally, and pendingOwner here is routed via the
        // `shared_inititiative_id` key (ownerSideRow), pendingShared via `owner_initiative_id`
        // (sharedSideRow).
        expect(response).toEqual([
          mapExpectedRow(ownerSideRow, tocReviewS3),
          mapExpectedRow(sharedSideRow, tocReviewS3),
        ]);
        expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(2);
        // Pre-fix: 2 (each bucket enriches its own row separately). Post-fix: 1 (both rows share
        // the same (result_id, initiative_id) key in the merged pairMap).
        expect(
          mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
        ).toHaveBeenCalledTimes(1);
      });
    });
  });

  // @akili-spec notifications/bilateral-primary-sp-request PSR-T-4
  // updateResultRequestByUser(V2) must dispatch on the LOADED row's request_type, never on a DTO
  // field, and never reach the primary service for a contribution row.
  describe('PSR-T-4 — decide endpoint dispatch on request_type', () => {
    const actingUser = { id: 77 } as TokenDto;

    function contributionRow(overrides: any = {}) {
      return {
        share_result_request_id: 500,
        request_type: 'contribution',
        shared_inititiative_id: 10,
        owner_initiative_id: 20,
        is_map_to_toc: false,
        from_toc: false,
        // CDA-T-2: the guard reads the stored row — a pending, active request on result 1.
        request_status_id: 1,
        is_active: true,
        result_id: 1,
        ...overrides,
      };
    }

    function primaryRow(overrides: any = {}) {
      return {
        share_result_request_id: 700,
        request_type: 'primary',
        shared_inititiative_id: 55,
        owner_initiative_id: 55,
        request_status_id: 1,
        is_active: true,
        ...overrides,
      };
    }

    function buildDto(
      rr: any,
      requestStatusId: number,
      justification?: string,
    ) {
      return {
        result_request: rr,
        result_toc_result: { planned_result: false, result_toc_results: [] },
        request_status_id: requestStatusId,
        justification,
      } as any;
    }

    beforeEach(() => {
      mockResultRepository.findOne.mockResolvedValue({
        id: 1,
        is_active: true,
      });
      // CDA-T-2: a contribution decision is authorized against the row's deciding initiative —
      // here the acting user is an active member of it (the primary cases never reach this).
      mockRoleByUserRepository.isUserAdmin.mockResolvedValue(false);
      mockRoleByUserRepository.hasActiveRoleOnInitiative.mockResolvedValue(
        true,
      );
    });

    it('a contribution request never calls the primary service and runs the existing flow', async () => {
      mockShareResultRequestRepository.findOne.mockResolvedValue(
        contributionRow(),
      );
      const updateSpy = jest
        .spyOn(service as any, 'updateShareResultRequest')
        .mockResolvedValue(true);
      const approvalSpy = jest
        .spyOn(service as any, 'handleRequestApproval')
        .mockResolvedValue(undefined);
      const notifySpy = jest
        .spyOn(service as any, 'emitContributionDecisionNotification')
        .mockResolvedValue(undefined);

      const response: any = await service.updateResultRequestByUser(
        buildDto({ share_result_request_id: 500, result_id: 1 }, 2),
        actingUser,
      );

      expect(mockPrimaryProgramRequestService.accept).not.toHaveBeenCalled();
      expect(mockPrimaryProgramRequestService.decline).not.toHaveBeenCalled();
      expect(updateSpy).toHaveBeenCalled();
      expect(approvalSpy).toHaveBeenCalled();
      expect(notifySpy).toHaveBeenCalled();
      expect(response.status).toBe(HttpStatus.OK);
    });

    it.each([
      ['updateResultRequestByUser', 2, 'accept'],
      ['updateResultRequestByUser', 3, 'decline'],
      ['updateResultRequestByUserV2', 2, 'accept'],
      ['updateResultRequestByUserV2', 3, 'decline'],
    ] as const)(
      '%s: a primary row with request_status_id=%i calls PrimaryProgramRequestService.%s, never the contribution path',
      async (method, statusId, fn) => {
        mockShareResultRequestRepository.findOne.mockResolvedValue(
          primaryRow(),
        );
        const updateSpy = jest.spyOn(
          service as any,
          'updateShareResultRequest',
        );
        mockPrimaryProgramRequestService.accept.mockResolvedValue({
          ok: true,
          shareResultRequestId: 700,
          state: 'accepted',
        });
        mockPrimaryProgramRequestService.decline.mockResolvedValue({
          ok: true,
          shareResultRequestId: 700,
          state: 'declined',
        });

        // PDR-T-2: a primary decline now needs a non-blank `justification` on the DTO — the
        // dispatcher 400s before reaching the service otherwise (see the dedicated 400 describe
        // block below for that guard). This test is about dispatch routing, so it supplies one.
        const response: any = await (service as any)[method](
          buildDto(
            { share_result_request_id: 700, result_id: 1 },
            statusId,
            fn === 'decline' ? 'Outside portfolio' : undefined,
          ),
          actingUser,
        );

        if (fn === 'decline') {
          expect(mockPrimaryProgramRequestService[fn]).toHaveBeenCalledWith(
            700,
            actingUser,
            'Outside portfolio',
          );
        } else {
          expect(mockPrimaryProgramRequestService[fn]).toHaveBeenCalledWith(
            700,
            actingUser,
          );
        }
        expect(updateSpy).not.toHaveBeenCalled();
        expect(response.response.request_type).toBe('primary');
        expect(response.status).toBe(HttpStatus.OK);
      },
    );

    it('dispatch uses the JWT-decoded user only — never a DTO field (forward pointer 1)', async () => {
      mockShareResultRequestRepository.findOne.mockResolvedValue(primaryRow());
      mockPrimaryProgramRequestService.accept.mockResolvedValue({
        ok: true,
        shareResultRequestId: 700,
        state: 'accepted',
      });

      await service.updateResultRequestByUser(
        buildDto(
          {
            share_result_request_id: 700,
            result_id: 1,
            approved_by: 999999, // a DTO-borne id that must NOT reach the primary service
          } as any,
          2,
        ),
        actingUser,
      );

      expect(mockPrimaryProgramRequestService.accept).toHaveBeenCalledWith(
        700,
        actingUser,
      );
    });

    it.each([
      ['forbidden', HttpStatus.FORBIDDEN],
      ['conflict', HttpStatus.CONFLICT],
      ['not_found', HttpStatus.NOT_FOUND],
      ['internal_error', HttpStatus.INTERNAL_SERVER_ERROR],
    ] as const)(
      'maps a %s outcome to HTTP %i without leaking the underlying error',
      async (reason, expectedStatus) => {
        mockShareResultRequestRepository.findOne.mockResolvedValue(
          primaryRow(),
        );
        mockPrimaryProgramRequestService.accept.mockResolvedValue({
          ok: false,
          reason,
        });

        const response: any = await service.updateResultRequestByUser(
          buildDto({ share_result_request_id: 700, result_id: 1 }, 2),
          actingUser,
        );

        expect(response.status).toBe(expectedStatus);
        if (reason === 'conflict') {
          expect(response.message).toBe('This request was already answered');
        }
        expect(JSON.stringify(response)).not.toMatch(/stack|Error:/i);
      },
    );

    it('rejects a non-accept/decline status for a primary row without reaching the primary service', async () => {
      mockShareResultRequestRepository.findOne.mockResolvedValue(primaryRow());

      const response: any = await service.updateResultRequestByUser(
        buildDto({ share_result_request_id: 700, result_id: 1 }, 1),
        actingUser,
      );

      expect(mockPrimaryProgramRequestService.accept).not.toHaveBeenCalled();
      expect(mockPrimaryProgramRequestService.decline).not.toHaveBeenCalled();
      expect(response.status).toBe(HttpStatus.BAD_REQUEST);
    });

    // `PSR-T-4` rework attempt 2 (Reviewer FAIL, issue 1): a Center re-pick cancels the round by
    // setting `is_active=false` on the old round's rows ONLY — `request_status_id` stays `1`
    // (`primary-program-request.service.ts` L244-247; design.md §2.2 "Center re-picks SP12").
    // Without an `is_active` check here, that cancelled-but-still-status-1 row is still
    // "actionable" through this endpoint (requirements.md PSR-R-2: "no longer actionable").
    it.each([
      ['updateResultRequestByUser', 2],
      ['updateResultRequestByUser', 3],
      ['updateResultRequestByUserV2', 2],
      ['updateResultRequestByUserV2', 3],
    ] as const)(
      '%s: a cancelled (is_active=false) primary row with request_status_id=1 is answered 409, never reaching the primary service',
      async (method, statusId) => {
        mockShareResultRequestRepository.findOne.mockResolvedValue(
          primaryRow({ is_active: false, request_status_id: 1 }),
        );

        const response: any = await (service as any)[method](
          buildDto({ share_result_request_id: 700, result_id: 1 }, statusId),
          actingUser,
        );

        expect(mockPrimaryProgramRequestService.accept).not.toHaveBeenCalled();
        expect(mockPrimaryProgramRequestService.decline).not.toHaveBeenCalled();
        expect(response.status).toBe(HttpStatus.CONFLICT);
        expect(response.message).toBe('This request was already answered');
      },
    );

    it('a contribution request from updateResultRequestByUserV2 never calls the primary service either', async () => {
      mockShareResultRequestRepository.findOne.mockResolvedValue(
        contributionRow(),
      );
      const updateSpyV2 = jest
        .spyOn(service as any, 'updateShareResultRequestV2')
        .mockResolvedValue(true);
      const approvalSpyV2 = jest
        .spyOn(service as any, 'handleRequestApprovalV2')
        .mockResolvedValue(undefined);
      const notifySpy = jest
        .spyOn(service as any, 'emitContributionDecisionNotification')
        .mockResolvedValue(undefined);

      const response: any = await service.updateResultRequestByUserV2(
        buildDto({ share_result_request_id: 500, result_id: 1 }, 2),
        actingUser,
      );

      expect(mockPrimaryProgramRequestService.accept).not.toHaveBeenCalled();
      expect(mockPrimaryProgramRequestService.decline).not.toHaveBeenCalled();
      expect(updateSpyV2).toHaveBeenCalled();
      expect(approvalSpyV2).toHaveBeenCalled();
      expect(notifySpy).toHaveBeenCalled();
      expect(response.status).toBe(HttpStatus.OK);
    });

    // `PDR-T-2` (design.md §7.2, §9, requirements.md PDR-R-3): the dispatcher 400s a blank
    // justification on a primary decline BEFORE calling the service, on both V1 and V2.
    it.each([
      ['updateResultRequestByUser', '  '],
      ['updateResultRequestByUserV2', '  '],
      ['updateResultRequestByUser', undefined],
      ['updateResultRequestByUserV2', undefined],
    ] as const)(
      '%s: request_status_id=3 with justification %p on a primary row returns 400 and never calls decline',
      async (method, blankJustification) => {
        mockShareResultRequestRepository.findOne.mockResolvedValue(
          primaryRow(),
        );

        const response: any = await (service as any)[method](
          buildDto(
            { share_result_request_id: 700, result_id: 1 },
            3,
            blankJustification,
          ),
          actingUser,
        );

        expect(mockPrimaryProgramRequestService.decline).not.toHaveBeenCalled();
        expect(response.status).toBe(HttpStatus.BAD_REQUEST);
        expect(response.message).toBe(
          'Justification is required when declining a primary request',
        );
      },
    );

    // `PDR-R-3`: a justification on an accept MUST be ignored — never reaches `accept()`.
    it('updateResultRequestByUserV2: request_status_id=2 with a justification does not pass it to accept, nothing stored', async () => {
      mockShareResultRequestRepository.findOne.mockResolvedValue(primaryRow());
      mockPrimaryProgramRequestService.accept.mockResolvedValue({
        ok: true,
        shareResultRequestId: 700,
        state: 'accepted',
      });

      const response: any = await service.updateResultRequestByUserV2(
        buildDto({ share_result_request_id: 700, result_id: 1 }, 2, 'x'),
        actingUser,
      );

      expect(mockPrimaryProgramRequestService.accept).toHaveBeenCalledWith(
        700,
        actingUser,
      );
      expect(mockPrimaryProgramRequestService.decline).not.toHaveBeenCalled();
      expect(response.status).toBe(HttpStatus.OK);
    });

    // `PDR-R-2` regression guard: a contribution row declined without a justification MUST NOT
    // get 400 — the dispatcher's justification guard only applies to the primary branch.
    it('a contribution row declined without a justification is not rejected with 400 (PDR-R-2 unaffected)', async () => {
      mockShareResultRequestRepository.findOne.mockResolvedValue(
        contributionRow(),
      );
      jest
        .spyOn(service as any, 'updateShareResultRequest')
        .mockResolvedValue(true);
      jest
        .spyOn(service as any, 'handleRequestApproval')
        .mockResolvedValue(undefined);
      jest
        .spyOn(service as any, 'emitContributionDecisionNotification')
        .mockResolvedValue(undefined);

      const response: any = await service.updateResultRequestByUser(
        buildDto({ share_result_request_id: 500, result_id: 1 }, 3),
        actingUser,
      );

      expect(mockPrimaryProgramRequestService.decline).not.toHaveBeenCalled();
      expect(response.status).not.toBe(HttpStatus.BAD_REQUEST);
      expect(response.status).toBe(HttpStatus.OK);
    });

    // `PDR-T-2` / design.md §7.2: `mapPrimaryDecisionOutcomeToResponse` maps the service's
    // `invalid_input` outcome to 400 with the exact PDR-R-3 message.
    it('maps an invalid_input outcome from the service to 400 with the exact PDR-R-3 message', async () => {
      mockShareResultRequestRepository.findOne.mockResolvedValue(primaryRow());
      mockPrimaryProgramRequestService.decline.mockResolvedValue({
        ok: false,
        reason: 'invalid_input',
      });

      const response: any = await service.updateResultRequestByUser(
        buildDto(
          { share_result_request_id: 700, result_id: 1 },
          3,
          'Outside portfolio',
        ),
        actingUser,
      );

      expect(mockPrimaryProgramRequestService.decline).toHaveBeenCalledWith(
        700,
        actingUser,
        'Outside portfolio',
      );
      expect(response.status).toBe(HttpStatus.BAD_REQUEST);
      expect(response.message).toBe(
        'Justification is required when declining a primary request',
      );
    });

    // A valid primary decline passes the raw (untrimmed) text through to `decline()`, which owns
    // trimming itself (design.md §7.1) — the dispatcher only checks for blank-after-trim.
    it('a valid primary decline passes the justification text through to decline, untouched', async () => {
      mockShareResultRequestRepository.findOne.mockResolvedValue(primaryRow());
      mockPrimaryProgramRequestService.decline.mockResolvedValue({
        ok: true,
        shareResultRequestId: 700,
        state: 'rejected',
      });

      const response: any = await service.updateResultRequestByUserV2(
        buildDto(
          { share_result_request_id: 700, result_id: 1 },
          3,
          '  Outside portfolio  ',
        ),
        actingUser,
      );

      expect(mockPrimaryProgramRequestService.decline).toHaveBeenCalledWith(
        700,
        actingUser,
        '  Outside portfolio  ',
      );
      expect(response.status).toBe(HttpStatus.OK);
      expect(response.response.state).toBe('rejected');
    });
  });

  // `PSR-T-4` rework attempt 2 (Reviewer FAIL, issue 2): the tasks.md Falsifier ("a pending primary
  // row is missing from an SP09 member's received list or from a platform admin's") had no test
  // that actually evaluates the `where` shape against a row fixture — the only earlier GET test
  // mocked `find` to return its data regardless of `where`, which would pass even if the real
  // filter dropped the row. These evaluate the condition object `buildWhereReceivedConditions`
  // builds (design.md P-1/P-2) against a pending primary row directly.
  describe('PSR-T-4 — visibility: received-list condition covers a pending primary row', () => {
    function evaluateCondition(row: any, condition: any): boolean {
      return Object.entries(condition).every(([key, expected]) => {
        if (expected instanceof FindOperator) {
          return (expected.value as any[]).includes(row[key]);
        }
        if (key === 'obj_result' && expected && typeof expected === 'object') {
          return evaluateCondition(row.obj_result ?? {}, expected);
        }
        return row[key] === expected;
      });
    }

    function conditionMatchesRow(conditions: any, row: any): boolean {
      const list = Array.isArray(conditions) ? conditions : [conditions];
      return list.some((condition) => evaluateCondition(row, condition));
    }

    // A pending primary row to SP 55: `shared_inititiative_id = owner_initiative_id = 55`,
    // `is_map_to_toc = false`, no role-1 owner on the result (design.md §3.1 / P-1).
    const pendingPrimaryRowToSp55 = {
      request_type: 'primary',
      shared_inititiative_id: 55,
      owner_initiative_id: 55,
      is_map_to_toc: false,
      request_status_id: 1,
      is_active: true,
      obj_result: { is_active: true },
    };

    it('an SP member (role=3, user of initiative 55) has a bucket condition satisfied by the pending primary row to SP 55', () => {
      const where = (service as any).buildWhereReceivedConditions(
        [{ initiative_id: 55 }],
        3,
      );

      expect(
        conditionMatchesRow(where.pendingOwner, pendingPrimaryRowToSp55) ||
          conditionMatchesRow(where.pendingShared, pendingPrimaryRowToSp55),
      ).toBe(true);
    });

    it('a platform admin (role=1) condition scopes on no shared/owner initiative and still matches the row', () => {
      const where = (service as any).buildWhereReceivedConditions([], 1);

      expect(where.pendingOwner).not.toHaveProperty('shared_inititiative_id');
      expect(where.pendingOwner).not.toHaveProperty('owner_initiative_id');
      expect(
        conditionMatchesRow(where.pendingOwner, pendingPrimaryRowToSp55),
      ).toBe(true);
    });

    it('getReceivedResultRequestPopUp: the merged (extraConditions) shape still matches the row', () => {
      const where = (service as any).buildWhereReceivedConditions(
        [{ initiative_id: 55 }],
        3,
        { obj_result: { version_id: 99 } },
      );
      const rowWithVersion = {
        ...pendingPrimaryRowToSp55,
        obj_result: { ...pendingPrimaryRowToSp55.obj_result, version_id: 99 },
      };

      expect(
        conditionMatchesRow(where.pendingOwner, rowWithVersion) ||
          conditionMatchesRow(where.pendingShared, rowWithVersion),
      ).toBe(true);
    });
  });

  // @akili-spec bugfix/primary-notify-on-submit-regression PNR-T-1
  // PNR-R-1 / PNR-R-3: the `done` (history) bucket must not surface a `primary` card while the
  // result is in preparation (Editing 1, Rejected 7, Draft 8). The evaluator below interprets
  // `FindOperator` (in / not / lessThan) and nested `obj_result`, so the status-5 primary fixture
  // being INCLUDED in the same run proves it is not "excluding everything".
  describe('PNR-T-1 — done bucket hides primary cards while the result is in preparation', () => {
    const matchesValue = (actual: any, expected: any): boolean => {
      if (expected instanceof FindOperator) {
        switch (expected.type) {
          case 'in':
            return (expected.value as any[]).includes(actual);
          case 'not':
            return !matchesValue(actual, expected.child);
          case 'lessThan':
            return (
              new Date(actual).getTime() < new Date(expected.value).getTime()
            );
          default:
            throw new Error(`Unsupported operator ${expected.type}`);
        }
      }
      if (expected instanceof Date) {
        return new Date(actual).getTime() === expected.getTime();
      }
      return actual === expected;
    };
    const evaluateEntry = (row: any, entry: any): boolean =>
      Object.entries(entry).every(([key, expected]) =>
        key === 'obj_result'
          ? evaluateEntry(row.obj_result ?? {}, expected)
          : matchesValue(row[key], expected),
      );
    const inDone = (done: any, row: any): boolean =>
      (Array.isArray(done) ? done : [done]).some((e) => evaluateEntry(row, e));

    const ACCEPTED = 2;
    const DECLINED = 3;
    const row = (id: number, extra: any, resultStatus: number) => ({
      share_result_request_id: id,
      request_type: 'primary',
      shared_inititiative_id: 100,
      owner_initiative_id: 100,
      is_map_to_toc: false,
      request_status_id: ACCEPTED,
      is_active: true,
      requested_date: new Date(Date.UTC(2026, 0, 1, 0, 0, id < 4 ? 30 : id)),
      obj_result: { is_active: true, status_id: resultStatus },
      ...extra,
    });

    const buildDone = (role: number, extra?: any) =>
      (service as any).buildWhereReceivedConditions(
        role === 1 ? [] : [{ initiative_id: 100 }],
        role,
        extra,
      ).done;

    describe.each([
      ['non-admin (role 3)', 3],
      ['admin (role 1)', 1],
    ])('%s', (_label, role) => {
      it.each([
        ['Editing (1) - the reported case', ResultStatusData.Editing.value],
        ['Rejected (7)', ResultStatusData.Rejected.value],
        ['Draft (8)', ResultStatusData.Draft.value],
      ])('excludes an ACCEPTED primary row of a result in %s', (_n, status) => {
        expect(inDone(buildDone(role), row(1, {}, status))).toBe(false);
      });

      it.each([
        ['PendingReview (5)', ResultStatusData.PendingReview.value],
        ['Approved (6)', ResultStatusData.Approved.value],
        ['Submitted (3)', ResultStatusData.Submitted.value],
      ])('includes an ACCEPTED primary row of a result in %s', (_n, status) => {
        expect(inDone(buildDone(role), row(1, {}, status))).toBe(true);
      });

      it.each([ACCEPTED, DECLINED])(
        'includes a contribution row (request_status %i) of a result in Editing',
        (requestStatus) => {
          const contribution = row(
            2,
            { request_type: 'contribution', request_status_id: requestStatus },
            ResultStatusData.Editing.value,
          );
          expect(inDone(buildDone(role), contribution)).toBe(true);
        },
      );

      it('keeps the merged obj_result.version_id on the primary entry (status 5 in-version included, other version excluded)', () => {
        const done = buildDone(role, { obj_result: { version_id: 99 } });
        const inVersion = row(1, {}, ResultStatusData.PendingReview.value);
        inVersion.obj_result['version_id'] = 99;
        const otherVersion = row(1, {}, ResultStatusData.PendingReview.value);
        otherVersion.obj_result['version_id'] = 98;
        expect(inDone(done, inVersion)).toBe(true);
        expect(inDone(done, otherVersion)).toBe(false);
      });
    });

    it('non-admin: a map-to-ToC row of a result in Editing stays in done (entry unchanged)', () => {
      const mapToToc = row(
        3,
        { request_type: 'contribution', is_map_to_toc: true },
        ResultStatusData.Editing.value,
      );
      expect(inDone(buildDone(3), mapToToc)).toBe(true);
    });

    it('keyset paging keeps the same inclusion and yields no duplicate ids across two pages', () => {
      const editing = ResultStatusData.Editing.value;
      const fixtures = [
        row(1, {}, ResultStatusData.PendingReview.value), // included
        row(2, {}, ResultStatusData.Approved.value), // included
        row(3, {}, ResultStatusData.Submitted.value), // included (same date as 1, 2: tie-break by id)
        row(4, { request_type: 'contribution' }, editing), // included
        row(
          5,
          { request_type: 'contribution', request_status_id: DECLINED },
          editing,
        ), // included
        row(6, { request_type: 'contribution', is_map_to_toc: true }, editing), // included
        row(7, {}, editing), // excluded
        row(8, {}, ResultStatusData.Rejected.value), // excluded
        row(9, {}, ResultStatusData.Draft.value), // excluded
      ];
      const expectedIds = [1, 2, 3, 4, 5, 6];
      const fields = {
        dateField: 'requested_date',
        idField: 'share_result_request_id',
      };
      const PAGE = 3;
      const fetchPage = (done: any, cursor?: string) =>
        fixtures
          .filter((r) => inDone(applyKeysetCursor(done, cursor, fields), r))
          .sort(
            (a, b) =>
              b.requested_date.getTime() - a.requested_date.getTime() ||
              b.share_result_request_id - a.share_result_request_id,
          )
          .slice(0, PAGE);

      for (const role of [3, 1]) {
        const done = buildDone(role);
        const page1 = fetchPage(done);
        const last = page1[page1.length - 1];
        const cursor = encodeCursor(
          last.requested_date,
          last.share_result_request_id,
        );
        const page2 = fetchPage(done, cursor);
        const ids = [...page1, ...page2].map((r) => r.share_result_request_id);

        expect(new Set(ids).size).toBe(ids.length);
        expect([...ids].sort((a, b) => a - b)).toEqual(expectedIds);
      }
    });
  });

  // @akili-spec notifications/bilateral-primary-sp-request PSR-T-4
  // Received/sent/pop-up rows gain request_type, creating_center and (bilateral contribution
  // rows only) owner_program_code — all derived from the SAME query, batched, never per row.
  describe('PSR-T-4 — GET rows gain request_type / creating_center / owner_program_code', () => {
    beforeEach(() => {
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3);
      mockRoleByUserRepository.find.mockResolvedValue([{ initiative_id: 100 }]);
    });

    it('defaults request_type to contribution and sends both acronym and name as-is (missing acronym scenario, PSR-R-9)', async () => {
      mockShareResultRequestRepository.find
        .mockResolvedValueOnce([
          {
            share_result_request_id: 1,
            result_id: 900,
            shared_inititiative_id: 10,
            request_status_id: 1,
            is_map_to_toc: false,
            obj_result: {
              source: 'Result',
              result_center_array: [
                {
                  is_active: true,
                  is_leading_result: 1,
                  clarisa_center_object: {
                    clarisa_institution: {
                      acronym: null,
                      name: 'Bioversity (Alliance)',
                    },
                  },
                },
              ],
            },
          },
        ])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const response: any = await service.getReceivedResultRequest(user);
      const row = response.response.receivedContributionsPending[0];

      expect(row.request_type).toBe('contribution');
      // Server sends both fields raw; it never collapses a missing acronym itself.
      expect(row.creating_center).toEqual({
        acronym: null,
        name: 'Bioversity (Alliance)',
      });
      expect(row.owner_program_code).toBeUndefined();
    });

    it('preserves request_type=primary and never adds owner_program_code to a primary row', async () => {
      mockShareResultRequestRepository.find
        .mockResolvedValueOnce([
          {
            share_result_request_id: 2,
            result_id: 901,
            request_type: 'primary',
            shared_inititiative_id: 11,
            owner_initiative_id: 11,
            obj_owner_initiative: { id: 11, official_code: 'SP11' },
            request_status_id: 1,
            is_map_to_toc: false,
            obj_result: { source: 'API', result_center_array: [] },
          },
        ])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const response: any = await service.getReceivedResultRequest(user);
      const row = response.response.receivedContributionsPending[0];

      expect(row.request_type).toBe('primary');
      expect(row.owner_program_code).toBeUndefined();
    });

    it('a bilateral contribution row gets owner_program_code (the primary SP official code); a non-bilateral row does not', async () => {
      mockShareResultRequestRepository.find
        .mockResolvedValueOnce([
          {
            share_result_request_id: 3,
            result_id: 902,
            shared_inititiative_id: 12,
            owner_initiative_id: 13,
            obj_owner_initiative: { id: 13, official_code: 'SP09' },
            request_status_id: 1,
            is_map_to_toc: false,
            obj_result: { source: 'API', result_center_array: [] },
          },
          {
            share_result_request_id: 4,
            result_id: 903,
            shared_inititiative_id: 14,
            owner_initiative_id: 15,
            obj_owner_initiative: { id: 15, official_code: 'SP12' },
            request_status_id: 1,
            is_map_to_toc: false,
            obj_result: { source: 'Result', result_center_array: [] },
          },
        ])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const response: any = await service.getReceivedResultRequest(user);
      const rows = response.response.receivedContributionsPending;
      const bilateralRow = rows.find(
        (r: any) => r.share_result_request_id === 3,
      );
      const nonBilateralRow = rows.find(
        (r: any) => r.share_result_request_id === 4,
      );

      expect(bilateralRow.owner_program_code).toBe('SP09');
      expect(nonBilateralRow.owner_program_code).toBeUndefined();
    });

    it('Falsifier: no extra repository query fires as the number of enriched rows grows (no per-row lookup)', async () => {
      const manyRows = Array.from({ length: 25 }, (_, i) => ({
        share_result_request_id: 100 + i,
        result_id: 1000 + i,
        shared_inititiative_id: 20 + i,
        owner_initiative_id: 30 + i,
        obj_owner_initiative: { id: 30 + i, official_code: `SP${i}` },
        request_status_id: 1,
        is_map_to_toc: false,
        obj_result: {
          source: 'API',
          result_center_array: [
            {
              is_active: true,
              is_leading_result: 1,
              clarisa_center_object: {
                clarisa_institution: { acronym: 'CTR', name: 'Center' },
              },
            },
          ],
        },
      }));

      mockShareResultRequestRepository.find
        .mockResolvedValueOnce(manyRows)
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      await service.getReceivedResultRequest(user);

      // `find()` is only ever called for the 3 buckets — enriching 25 rows adds zero extra calls.
      expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(3);
    });
  });

  // @akili-spec notifications/inbox-paginated-load (PAGE-T-2)
  // PAGE-R-1, R-2, R-3, R-6 — `version_id`/`scope`/`cursor` on Received/Sent. Falsifiers (a)-(f)
  // from tasks.md are each a named `it` below.
  describe('PAGE-T-2 — version_id / scope / cursor paging (Received/Sent)', () => {
    beforeEach(() => {
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3);
      mockRoleByUserRepository.find.mockResolvedValue([{ initiative_id: 100 }]);
    });

    // Falsifier (a): with version_id=5, a captured `find` where for EACH bucket (pendingOwner,
    // pendingShared, every done entry) lacking obj_result.version_id = 5 fails.
    it('(a) version_id=5 reaches obj_result.version_id on pendingOwner, pendingShared and every done entry — Received', async () => {
      mockShareResultRequestRepository.find.mockResolvedValue([]);

      await service.getReceivedResultRequest(user, { versionId: '5' });

      const whereArgs = mockShareResultRequestRepository.find.mock.calls.map(
        (call: any) => call[0].where,
      );
      expect(whereArgs).toHaveLength(3); // pendingOwner, pendingShared, done (non-admin, no cursor)
      for (const where of whereArgs) {
        const entries = Array.isArray(where) ? where : [where];
        for (const entry of entries) {
          expect(entry.obj_result).toMatchObject({ version_id: 5 });
        }
      }
    });

    it('(a) version_id=5 reaches obj_result.version_id on pendingOwner, pendingShared and every done entry — Sent', async () => {
      mockShareResultRequestRepository.find.mockResolvedValue([]);

      await service.getSentResultRequest(user, { versionId: '5' });

      const whereArgs = mockShareResultRequestRepository.find.mock.calls.map(
        (call: any) => call[0].where,
      );
      expect(whereArgs).toHaveLength(3);
      for (const where of whereArgs) {
        const entries = Array.isArray(where) ? where : [where];
        for (const entry of entries) {
          expect(entry.obj_result).toMatchObject({ version_id: 5 });
        }
      }
    });

    // Falsifier (b): scope=pending calling find for done, or scope=history calling it for
    // pending, fails.
    it('(b) scope=pending fetches only the 2 pending buckets, never done', async () => {
      mockShareResultRequestRepository.find.mockResolvedValue([]);

      await service.getReceivedResultRequest(user, { scope: 'pending' });

      expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(2);
      for (const call of mockShareResultRequestRepository.find.mock.calls) {
        expect(Array.isArray((call[0] as any).where)).toBe(false);
      }
    });

    it('(b) scope=history fetches only the done bucket, never pending', async () => {
      mockShareResultRequestRepository.find.mockResolvedValue([]);

      await service.getReceivedResultRequest(user, { scope: 'history' });

      expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(1);
      expect(
        Array.isArray(
          (mockShareResultRequestRepository.find.mock.calls[0][0] as any).where,
        ),
      ).toBe(true);
    });

    it('(b) scope=pending returns [] for done with hasMore:false/nextCursor:null; scope=history returns [] for pending', async () => {
      mockShareResultRequestRepository.find.mockResolvedValue([]);

      const pendingOnly: any = await service.getReceivedResultRequest(user, {
        scope: 'pending',
      });
      expect(pendingOnly.response.receivedContributionsDone).toEqual([]);
      expect(pendingOnly.response.doneMeta).toEqual({
        hasMore: false,
        nextCursor: null,
      });

      const historyOnly: any = await service.getReceivedResultRequest(user, {
        scope: 'history',
      });
      expect(historyOnly.response.receivedContributionsPending).toEqual([]);
    });

    // Falsifier (c): admin with 201 mocked done rows returns 200 + hasMore=true.
    it('(c) admin with 201 mocked done rows: done is cut to 200 with hasMore=true', async () => {
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(1); // admin
      mockRoleByUserRepository.find.mockResolvedValue([]);

      const manyDoneRows = Array.from({ length: 201 }, (_, i) => ({
        share_result_request_id: 9000 + i,
        result_id: 9000 + i,
        request_status_id: 2,
        is_map_to_toc: false,
        requested_date: new Date(2026, 0, 1, 0, 0, i).toISOString(),
        obj_result: { source: 'Result' },
      }));

      mockShareResultRequestRepository.find.mockImplementation(
        async ({ where }: any) => (Array.isArray(where) ? manyDoneRows : []),
      );

      const response: any = await service.getReceivedResultRequest(user);

      expect(response.response.receivedContributionsDone).toHaveLength(200);
      expect(response.response.doneMeta.hasMore).toBe(true);
      expect(response.response.doneMeta.nextCursor).toEqual(expect.any(String));
    });

    // Falsifier (d): no-param call missing any legacy key fails.
    it('(d) no-param (legacy) call keeps every existing response key and adds doneMeta', async () => {
      mockShareResultRequestRepository.find.mockResolvedValue([]);

      const received: any = await service.getReceivedResultRequest(user);
      expect(received.response).toEqual(
        expect.objectContaining({
          receivedContributionsPending: expect.any(Array),
          receivedContributionsDone: expect.any(Array),
          doneMeta: expect.objectContaining({ hasMore: expect.any(Boolean) }),
        }),
      );

      const sent: any = await service.getSentResultRequest(user);
      expect(sent.response).toEqual(
        expect.objectContaining({
          sentContributionsPending: expect.any(Array),
          sentContributionsDone: expect.any(Array),
          doneMeta: expect.objectContaining({ hasMore: expect.any(Boolean) }),
        }),
      );
    });

    // Falsifier (e): version_id=abc or bad cursor not -> 400 fails.
    it('(e) version_id=abc -> 400, never reaching the repository', async () => {
      const response: any = await service.getReceivedResultRequest(user, {
        versionId: 'abc',
      });

      expect(mockShareResultRequestRepository.find).not.toHaveBeenCalled();
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({ status: 400 }),
        }),
      );
      expect(response).toBe(
        mockHandlersError.returnErrorRes.mock.results[0].value,
      );
    });

    it('(e) malformed cursor -> 400, never reaching the repository (even though scope=pending would otherwise skip history)', async () => {
      await service.getReceivedResultRequest(user, {
        scope: 'pending',
        cursor: 'not-a-valid-cursor!!',
      });

      expect(mockShareResultRequestRepository.find).not.toHaveBeenCalled();
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({ status: 400 }),
        }),
      );
    });

    // Falsifier (f): 350 mocked pending rows returned < 350 fails (pending is never paged).
    it('(f) 350 mocked pending rows on pendingOwner are all returned, never truncated', async () => {
      const manyPendingRows = Array.from({ length: 350 }, (_, i) => ({
        share_result_request_id: 10000 + i,
        result_id: 10000 + i,
        shared_inititiative_id: 100,
        request_status_id: 1,
        is_map_to_toc: false,
        obj_result: { source: 'Result' },
      }));

      mockShareResultRequestRepository.find
        .mockResolvedValueOnce(manyPendingRows) // pendingOwner
        .mockResolvedValueOnce([]) // pendingShared
        .mockResolvedValueOnce([]); // done

      const response: any = await service.getReceivedResultRequest(user);

      expect(response.response.receivedContributionsPending).toHaveLength(350);
    });

    // PAGE-R-3 — order and take reach the repository for the `done` bucket only.
    it('passes order (requested_date DESC, share_result_request_id DESC) and take=201 only on the done fetch', async () => {
      mockShareResultRequestRepository.find.mockResolvedValue([]);

      await service.getReceivedResultRequest(user);

      const calls = mockShareResultRequestRepository.find.mock.calls as any[];
      const doneCall = calls.find((call) => Array.isArray(call[0].where));
      const pendingCalls = calls.filter(
        (call) => !Array.isArray(call[0].where),
      );

      expect(doneCall[0].take).toBe(201);
      expect(doneCall[0].order).toEqual({
        requested_date: 'DESC',
        share_result_request_id: 'DESC',
      });
      for (const call of pendingCalls) {
        expect(call[0].take).toBeUndefined();
        expect(call[0].order).toBeUndefined();
      }
    });

    // PAGE-R-3 — a valid cursor expands the done `where` into the keyset OR (3 entries -> 6 for
    // non-admin, PNR-T-1 split) instead of the plain 3-entry array.
    it('a valid cursor expands the non-admin done where from 3 entries to 6 (keyset OR)', async () => {
      mockShareResultRequestRepository.find.mockResolvedValue([]);
      const cursor = Buffer.from(
        '2026-01-01T00:00:00.000Z|123',
        'utf8',
      ).toString('base64url');

      await service.getReceivedResultRequest(user, { cursor });

      const calls = mockShareResultRequestRepository.find.mock.calls as any[];
      const doneCall = calls.find((call) => Array.isArray(call[0].where));
      expect(doneCall[0].where).toHaveLength(6);
    });
  });

  // @akili-spec notifications/detail-side-panel (DSP-T-1)
  // DSP-R-12, design.md §4.1/§7 — the service wires real authorization (role +
  // role_by_user-derived initiatives) around the pure `composeApprovalChain`.
  describe('getApprovalChain (DSP-T-1)', () => {
    const activeResultRow = {
      id: 9400,
      is_active: 1,
      status_id: 3,
      result_status_name: 'Submitted',
    };

    beforeEach(() => {
      mockShareResultRequestRepository.getResultForApprovalChain.mockReset();
      mockShareResultRequestRepository.getApprovalChainData.mockReset();
    });

    it('400s when resultId is not a positive integer', async () => {
      mockHandlersError.returnErrorRes.mockReturnValue({
        response: {},
        message: 'resultId must be a positive integer',
        status: HttpStatus.BAD_REQUEST,
      });

      const result = await service.getApprovalChain('abc', user);

      expect(
        mockShareResultRequestRepository.getResultForApprovalChain,
      ).not.toHaveBeenCalled();
      expect(mockHandlersError.returnErrorRes).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({ status: HttpStatus.BAD_REQUEST }),
        }),
      );
      expect(result.status).toBe(HttpStatus.BAD_REQUEST);
    });

    it('404s when the result does not exist', async () => {
      mockShareResultRequestRepository.getResultForApprovalChain.mockResolvedValue(
        undefined,
      );
      mockHandlersError.returnErrorRes.mockReturnValue({
        response: {},
        message: 'The result was not found',
        status: HttpStatus.NOT_FOUND,
      });

      const result = await service.getApprovalChain(9400, user);

      expect(result.status).toBe(HttpStatus.NOT_FOUND);
      expect(
        mockShareResultRequestRepository.getApprovalChainData,
      ).not.toHaveBeenCalled();
    });

    it('404s when the result exists but is inactive', async () => {
      mockShareResultRequestRepository.getResultForApprovalChain.mockResolvedValue(
        { ...activeResultRow, is_active: 0 },
      );
      mockHandlersError.returnErrorRes.mockReturnValue({
        response: {},
        message: 'The result was not found',
        status: HttpStatus.NOT_FOUND,
      });

      const result = await service.getApprovalChain(9400, user);

      expect(result.status).toBe(HttpStatus.NOT_FOUND);
    });

    // Falsifier: "a user with no involved initiative and a role ≠ 1 gets 200" — this test proves
    // the opposite (403), going through the SERVICE's real `$_getMaxRoleByUser` +
    // role_by_user-derived initiatives (mocked at the repository boundary only), never a stubbed
    // `isAuthorized`.
    it('403s a user who is not admin and holds no initiative involved in the result', async () => {
      mockShareResultRequestRepository.getResultForApprovalChain.mockResolvedValue(
        activeResultRow,
      );
      mockShareResultRequestRepository.getApprovalChainData.mockResolvedValue({
        submissionRow: undefined,
        initiativeRoleRows: [
          { initiative_id: 4, initiative_role_id: 1 /* SP04 owner */ },
        ],
        requestRows: [
          {
            shared_inititiative_id: 7,
            owner_initiative_id: 4,
            requester_initiative_id: 4,
            approving_inititiative_id: 7,
            request_type: 'contribution',
            request_status_id: 2,
          },
        ],
      });
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3); // not admin
      // The viewer's own initiatives (role_by_user) do not include 4 or 7.
      mockRoleByUserRepository.find.mockResolvedValue([{ initiative_id: 99 }]);
      mockHandlersError.returnErrorRes.mockImplementation(({ error }) => ({
        response: {},
        message: error.message,
        status: error.status,
      }));

      const result = await service.getApprovalChain(9400, user);

      expect(result.status).toBe(HttpStatus.FORBIDDEN);
    });

    it('200s and composes the chain for an admin, even with no involved initiative', async () => {
      mockShareResultRequestRepository.getResultForApprovalChain.mockResolvedValue(
        activeResultRow,
      );
      mockShareResultRequestRepository.getApprovalChainData.mockResolvedValue({
        submissionRow: undefined,
        initiativeRoleRows: [{ initiative_id: 4, initiative_role_id: 1 }],
        requestRows: [],
      });
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(1); // admin
      mockRoleByUserRepository.find.mockResolvedValue([]);

      const result = await service.getApprovalChain(9400, user);

      expect(result.status).toBe(HttpStatus.OK);
      expect((result.response as any).result_id).toBe(9400);
    });

    // Reviewer FAIL (attempt 1), issue 2: every prior 200 test used role 1 (admin), so a real
    // non-admin viewer going through `isViewerInvolvedInApprovalChain` end to end was never
    // exercised. Here the viewer holds initiative 7 only via `role_by_user` (role 3, not admin),
    // and initiative 7 appears ONLY as `approving_inititiative_id`/`shared_inititiative_id` on a
    // request row — never in `initiativeRoleRows` — so a pass requires the service's real
    // involvement check (not a stub) to treat request-row participation as involvement.
    it('200s an authorized non-admin viewer involved only through a request row, with is_viewer_program set', async () => {
      mockShareResultRequestRepository.getResultForApprovalChain.mockResolvedValue(
        activeResultRow,
      );
      mockShareResultRequestRepository.getApprovalChainData.mockResolvedValue({
        submissionRow: undefined,
        initiativeRoleRows: [
          { initiative_id: 4, initiative_role_id: 1 /* SP04 owner */ },
        ],
        requestRows: [
          {
            shared_inititiative_id: 7,
            owner_initiative_id: 4,
            requester_initiative_id: 4,
            approving_inititiative_id: 7,
            official_code: 'SP07',
            short_name: 'SP07',
            name: 'Science Program 07',
            request_type: 'contribution',
            request_status_id: 1,
            requested_date: new Date('2026-09-24'),
            aprovaed_date: null,
            requested_by_first_name: 'Ana',
            requested_by_last_name: 'Diaz',
            approved_by_first_name: null,
            approved_by_last_name: null,
          },
        ],
      });
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3); // not admin
      // The viewer's own initiative (7) appears only as approving/shared on the request row above.
      mockRoleByUserRepository.find.mockResolvedValue([{ initiative_id: 7 }]);

      const result = await service.getApprovalChain(9400, user);

      expect(result.status).toBe(HttpStatus.OK);
      const sp07 = (result.response as any).steps.find(
        (s: any) => s.official_code === 'SP07',
      );
      expect(sp07).toBeDefined();
      expect(sp07.is_viewer_program).toBe(true);
    });

    // Falsifier: "the response contains an email or a user id" — the composed response must
    // never carry a user id or email, only names/codes/dates/statuses.
    it('never puts a user id or an email in the response', async () => {
      mockShareResultRequestRepository.getResultForApprovalChain.mockResolvedValue(
        activeResultRow,
      );
      mockShareResultRequestRepository.getApprovalChainData.mockResolvedValue({
        submissionRow: {
          status: 1,
          created_date: new Date('2026-09-25'),
          actor_first_name: 'Samuel',
          actor_last_name: 'Otieno',
        },
        initiativeRoleRows: [
          {
            initiative_id: 4,
            official_code: 'SP04',
            short_name: 'SP04',
            name: 'Science Program 04',
            initiative_role_id: 1,
            created_by_first_name: 'Samuel',
            created_by_last_name: 'Otieno',
            created_date: new Date('2026-09-20'),
          },
        ],
        requestRows: [],
      });
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(1);
      mockRoleByUserRepository.find.mockResolvedValue([]);

      const result = await service.getApprovalChain(9400, user);

      const serialized = JSON.stringify(result.response);
      expect(serialized).not.toMatch(/email/i);
      expect(serialized).not.toMatch(/"user_id"/);
      expect(serialized).not.toMatch(/"requested_by"/);
      expect(serialized).not.toMatch(/"approved_by"/);
    });
  });

  // `BRS-T-2` (notifications/bell-read-state) - per-user `seen` flag, markSeen, markAllSeen.
  describe('bell read state (BRS-T-2)', () => {
    const pendingRow = (id: number) => ({
      share_result_request_id: id,
      result_id: 900 + id,
      shared_inititiative_id: 42,
      request_status_id: 1,
      is_map_to_toc: false,
      obj_result: { source: 'Result', result_code: `R-${id}` },
    });
    const doneRow = (id: number) => ({
      requested_date: new Date('2026-09-01T00:00:00Z'),
      share_result_request_id: id,
      result_id: 900 + id,
      shared_inititiative_id: 42,
      request_status_id: 2,
      is_map_to_toc: false,
      obj_result: { source: 'Result', result_code: `R-${id}` },
    });

    beforeEach(() => {
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3);
      mockRoleByUserRepository.find.mockResolvedValue([{ initiative_id: 100 }]);
    });

    describe('getReceivedResultRequest seen tagging', () => {
      it('tags pending rows with seen for the caller, one lookup, and leaves done untagged', async () => {
        mockShareResultRequestRepository.find
          .mockResolvedValueOnce([pendingRow(1), pendingRow(2), pendingRow(3)])
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([doneRow(9)]);
        mockSeenRepository.findSeenIds.mockResolvedValue(new Set([2]));

        const res: any = await service.getReceivedResultRequest(user);

        expect(
          res.response.receivedContributionsPending.map((r: any) => r.seen),
        ).toEqual([false, true, false]);
        expect(res.response.receivedContributionsDone).toHaveLength(1);
        expect(res.response.receivedContributionsDone[0]).not.toHaveProperty(
          'seen',
        );
        expect(mockSeenRepository.findSeenIds).toHaveBeenCalledTimes(1);
        expect(mockSeenRepository.findSeenIds).toHaveBeenCalledWith(
          user.id,
          [1, 2, 3],
        );
      });

      it('does not query seen when there are no pending rows', async () => {
        mockShareResultRequestRepository.find.mockResolvedValue([]);

        await service.getReceivedResultRequest(user);

        expect(mockSeenRepository.findSeenIds).not.toHaveBeenCalled();
      });

      it('never passes another user id (isolation)', async () => {
        mockShareResultRequestRepository.find
          .mockResolvedValueOnce([pendingRow(1)])
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([]);

        await service.getReceivedResultRequest({ id: 77 } as TokenDto);

        expect(mockSeenRepository.findSeenIds.mock.calls[0][0]).toBe(77);
      });
    });

    // BRS-R-2 / BRS-R-4 / D4: the seen flag never writes to the request itself.
    const expectNoRequestWrites = () => {
      const repo = mockShareResultRequestRepository;
      expect(repo.save).not.toHaveBeenCalled();
      expect(repo.update).not.toHaveBeenCalled();
      expect(repo.delete).not.toHaveBeenCalled();
      expect(repo.softDelete).not.toHaveBeenCalled();
      expect(repo.remove).not.toHaveBeenCalled();
    };

    describe('markSeen', () => {
      it('records the seen row for the caller when the request is active and pending', async () => {
        mockShareResultRequestRepository.findOne.mockResolvedValue({
          share_result_request_id: 5,
        });
        mockSeenRepository.insertIgnore.mockResolvedValue(1);

        const res: any = await service.markSeen(user, 5);

        expect(mockShareResultRequestRepository.findOne).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              share_result_request_id: 5,
              is_active: true,
              request_status_id: 1,
            },
          }),
        );
        expect(mockSeenRepository.insertIgnore).toHaveBeenCalledWith(10, [5]);
        expect(res.status).toBe(HttpStatus.OK);
        expect(res.response).toEqual({ seen: true });
        expectNoRequestWrites();
      });

      it('is still seen: true when the insert reports 0 (already seen)', async () => {
        mockShareResultRequestRepository.findOne.mockResolvedValue({
          share_result_request_id: 5,
        });
        mockSeenRepository.insertIgnore.mockResolvedValue(0);

        const res: any = await service.markSeen(user, 5);

        expect(res.status).toBe(HttpStatus.OK);
        expect(res.response).toEqual({ seen: true });
      });

      it('returns 404 and inserts nothing when the request is missing, inactive or not pending', async () => {
        mockShareResultRequestRepository.findOne.mockResolvedValue(null);

        const res: any = await service.markSeen(user, 404);

        expect(res.status).toBe(HttpStatus.NOT_FOUND);
        expect(mockSeenRepository.insertIgnore).not.toHaveBeenCalled();
        expectNoRequestWrites();
      });

      it('routes unexpected failures through the module error handler', async () => {
        mockShareResultRequestRepository.findOne.mockRejectedValue(
          new Error('db down'),
        );
        mockHandlersError.returnErrorRes.mockReturnValue({ status: 500 });

        const res: any = await service.markSeen(user, 5);

        expect(mockHandlersError.returnErrorRes).toHaveBeenCalled();
        expect(res.status).toBe(500);
      });
    });

    describe('markAllSeen', () => {
      it('inserts the callers pending ids once, with no version filter and no request writes', async () => {
        mockShareResultRequestRepository.find
          .mockResolvedValueOnce([
            { share_result_request_id: 1 },
            { share_result_request_id: 2 },
          ])
          .mockResolvedValueOnce([
            { share_result_request_id: 2 },
            { share_result_request_id: 3 },
          ]);
        mockSeenRepository.insertIgnore.mockResolvedValue(3);

        const res: any = await service.markAllSeen(user);

        expect(mockSeenRepository.insertIgnore).toHaveBeenCalledTimes(1);
        expect(mockSeenRepository.insertIgnore).toHaveBeenCalledWith(
          10,
          [1, 2, 3],
        );
        expect(res.status).toBe(HttpStatus.OK);
        expect(res.response).toEqual({ recorded: 3 });

        for (const [arg] of mockShareResultRequestRepository.find.mock.calls) {
          expect(arg.relations).toBeUndefined();
          expect(arg.select).toEqual({ share_result_request_id: true });
          expect(arg.where.request_status_id).toBe(1);
          expect(arg.where.is_active).toBe(true);
          expect(arg.where.obj_result).toEqual({ is_active: true });
          expect(arg.where.obj_result).not.toHaveProperty('version_id');
        }
        expectNoRequestWrites();
        expect(
          mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative,
        ).not.toHaveBeenCalled();
      });

      it('scopes non-admin buckets to the caller initiatives like the inbox', async () => {
        mockShareResultRequestRepository.find.mockResolvedValue([]);

        await service.markAllSeen(user);

        const wheres = mockShareResultRequestRepository.find.mock.calls.map(
          ([arg]) => arg.where,
        );
        expect(wheres).toHaveLength(2);
        expect(wheres[0].is_map_to_toc).toBe(false);
        expect(wheres[0].shared_inititiative_id).toBeInstanceOf(FindOperator);
        expect(wheres[1].is_map_to_toc).toBe(true);
        expect(wheres[1].owner_initiative_id).toBeInstanceOf(FindOperator);
      });

      it('runs a single query for admins (identical buckets) and still returns recorded', async () => {
        mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(1);
        mockShareResultRequestRepository.find.mockResolvedValue([
          { share_result_request_id: 8 },
        ]);
        mockSeenRepository.insertIgnore.mockResolvedValue(1);

        const res: any = await service.markAllSeen(user);

        expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(1);
        expect(mockSeenRepository.insertIgnore).toHaveBeenCalledWith(10, [8]);
        expect(res.response).toEqual({ recorded: 1 });
      });

      it('returns recorded: 0 (not an error) when nothing is pending', async () => {
        mockShareResultRequestRepository.find.mockResolvedValue([]);

        const res: any = await service.markAllSeen(user);

        expect(res.status).toBe(HttpStatus.OK);
        expect(res.response).toEqual({ recorded: 0 });
      });

      it('never uses another user id (isolation)', async () => {
        mockShareResultRequestRepository.find.mockResolvedValue([
          { share_result_request_id: 1 },
        ]);

        await service.markAllSeen({ id: 77 } as TokenDto);

        expect(
          mockRoleByUserRepository.$_getMaxRoleByUser,
        ).toHaveBeenCalledWith(77);
        expect(mockSeenRepository.insertIgnore.mock.calls[0][0]).toBe(77);
      });
    });
  });

  // @akili-spec notifications/admin-pending-paging (PPG-T-2)
  // PPG-R-1 (request counts), PPG-R-2 (server side), PPG-R-4 (400s), PPG-R-6 (paged received
  // pending), PPG-NFR-3 (legacy untouched), PPG-NFR-5 (caller-scoped). The repository is a small
  // fake that evaluates the `where` objects the service builds, so the light index, the heavy
  // fetch and the legacy path all read the same fixture.
  describe('PPG-T-2 — received pending: index, counts, id-first paging', () => {
    const BASE = Date.UTC(2026, 0, 1, 0, 0, 0);
    const iso = (offsetSeconds: number) =>
      new Date(BASE + offsetSeconds * 1000).toISOString();

    const asArray = (v: any) =>
      v instanceof FindOperator ? (v.value as any[]) : [v];
    const entryMatches = (row: any, entry: any): boolean =>
      Object.entries(entry).every(([key, expected]) => {
        if (key === 'obj_result') {
          const want: any = expected;
          return (
            want.version_id === undefined ||
            row.obj_result?.version_id === want.version_id
          );
        }
        if (key === 'requested_date') return true;
        return asArray(expected).includes(row[key]);
      });
    const rowMatches = (row: any, where: any) =>
      (Array.isArray(where) ? where : [where]).some((e) =>
        entryMatches(row, e),
      );

    /** Light query = no `relations`; heavy `getRequest` = with relations. */
    const installFakeRepo = (rows: any[]) => {
      const lightCalls: any[] = [];
      const heavyCalls: any[] = [];
      mockShareResultRequestRepository.find.mockImplementation(
        async (arg: any) => {
          const hit = rows.filter((r) => rowMatches(r, arg.where));
          if (arg.relations === undefined) {
            lightCalls.push(arg);
            return hit.map((r) => ({
              share_result_request_id: r.share_result_request_id,
              requested_date: r.requested_date,
            }));
          }
          heavyCalls.push(arg);
          // id-first page fetch: deliberately scrambled so the service must re-order;
          // legacy bucket fetches keep fixture order (as today).
          const copies = hit.map((r) => ({ ...r }));
          return arg.where.share_result_request_id ? copies.reverse() : copies;
        },
      );
      return { lightCalls, heavyCalls };
    };

    const makeRow = (id: number, extra: any = {}) => ({
      share_result_request_id: id,
      result_id: 5000 + id,
      requested_date: iso(0),
      request_status_id: 1,
      is_active: true,
      is_map_to_toc: false,
      shared_inititiative_id: 100,
      owner_initiative_id: 7,
      obj_result: { source: 'Result', version_id: 8 },
      ...extra,
    });

    // Non-admin fixture: 3 owner-side (map=false, shared=100), 2 shared-side (map=true,
    // owner=100), 2 rows of other initiatives (must never count).
    const nonAdminRows = () => [
      makeRow(1, { requested_date: iso(10) }),
      makeRow(2, { requested_date: iso(20) }),
      makeRow(3, { requested_date: iso(30) }),
      makeRow(4, {
        is_map_to_toc: true,
        shared_inititiative_id: 55,
        owner_initiative_id: 100,
        requested_date: iso(40),
      }),
      makeRow(5, {
        is_map_to_toc: true,
        shared_inititiative_id: 55,
        owner_initiative_id: 100,
        requested_date: iso(50),
      }),
      makeRow(6, { shared_inititiative_id: 999 }),
      makeRow(7, {
        is_map_to_toc: true,
        shared_inititiative_id: 55,
        owner_initiative_id: 999,
      }),
    ];

    // 130 pending rows for an admin, in 26 groups of 5 sharing the same requested_date. Dates
    // rise with the id so the expected order is simply 130..1: a wrong tiebreak (id ASC inside a
    // group) or a wrong date direction both break it. Fixture order is scrambled.
    const pagingRows = () =>
      Array.from({ length: 130 }, (_, k) => {
        const id = ((k * 37) % 130) + 1;
        return makeRow(id, { requested_date: iso(Math.floor((id - 1) / 5)) });
      });

    const seenBy = (byUser: Record<number, (id: number) => boolean>) =>
      mockSeenRepository.findSeenIds.mockImplementation(
        async (userId: number, ids: number[]) =>
          new Set(ids.filter((id) => byUser[userId]?.(Number(id)))),
      );

    const idsOf = (pages: any[]) =>
      pages.flatMap((p) =>
        p.receivedContributionsPending.map(
          (r: any) => r.share_result_request_id,
        ),
      );

    beforeEach(() => {
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3);
      mockRoleByUserRepository.find.mockResolvedValue([{ initiative_id: 100 }]);
      mockResultsTocResultRepository.getContributionReviewTocByResultAndInitiative.mockResolvedValue(
        [],
      );
    });

    const pageRequest = (
      cursor: string | undefined,
      extra: any = {},
    ): Promise<any> =>
      service.getReceivedResultRequest(user, {
        scope: 'pending',
        limit: 50,
        cursor,
        ...extra,
      }) as any;

    const walk = async (extra: any = {}) => {
      const pages: any[] = [];
      let cursor: string | undefined;
      for (;;) {
        const res = await pageRequest(cursor, extra);
        pages.push(res.response);
        if (!res.response.pendingMeta.hasMore) break;
        cursor = res.response.pendingMeta.nextCursor;
      }
      return pages;
    };

    // (1) PPG-R-1 parity, (6) other users' data
    describe('countPendingReceived — parity with today (PPG-R-1)', () => {
      it('non-admin: counts equal the legacy pending list (owner + shared, deduped) and its unseen subset', async () => {
        installFakeRepo(nonAdminRows());
        seenBy({ 10: (id) => id === 2 || id === 5 });

        const legacy: any = await service.getReceivedResultRequest(user);
        const legacyPending = legacy.response.receivedContributionsPending;
        expect(
          legacyPending.map((r: any) => r.share_result_request_id),
        ).toEqual([1, 2, 3, 4, 5]);

        const counts = await service.countPendingReceived(user);

        expect(counts).toEqual({ pendingRequests: 5, unseenRequests: 3 });
        expect(counts.pendingRequests).toBe(legacyPending.length);
        expect(counts.unseenRequests).toBe(
          legacyPending.filter((r: any) => !r.seen).length,
        );
      });

      it('admin: counts equal the legacy pending list (single bucket) and its unseen subset', async () => {
        mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(1);
        mockRoleByUserRepository.find.mockResolvedValue([]);
        installFakeRepo(nonAdminRows());
        seenBy({ 10: (id) => id <= 3 });

        const legacy: any = await service.getReceivedResultRequest(user);
        const legacyPending = legacy.response.receivedContributionsPending;
        const counts = await service.countPendingReceived(user);

        expect(legacyPending).toHaveLength(7);
        expect(counts).toEqual({ pendingRequests: 7, unseenRequests: 4 });
        expect(counts.unseenRequests).toBe(
          legacyPending.filter((r: any) => !r.seen).length,
        );
      });

      it('runs one light id+date query (owner/shared as a where-array) and no heavy relation fetch', async () => {
        const { lightCalls, heavyCalls } = installFakeRepo(nonAdminRows());

        await service.countPendingReceived(user);

        expect(heavyCalls).toHaveLength(0);
        expect(lightCalls).toHaveLength(1);
        expect(lightCalls[0].select).toEqual({
          share_result_request_id: true,
          requested_date: true,
        });
        expect(Array.isArray(lightCalls[0].where)).toBe(true);
        expect(lightCalls[0].where).toHaveLength(2);
        expect(mockSeenRepository.findSeenIds).toHaveBeenCalledTimes(1);
      });

      it('another user seen rows do not change the callers counts, and only the callers id is queried', async () => {
        installFakeRepo(nonAdminRows());
        seenBy({
          10: (id) => id === 1,
          77: () => true, // someone else has seen everything
        });

        const counts = await service.countPendingReceived(user);

        expect(counts).toEqual({ pendingRequests: 5, unseenRequests: 4 });
        for (const call of mockSeenRepository.findSeenIds.mock.calls) {
          expect(call[0]).toBe(10);
        }
      });

      it('counts all phases (no version filter)', async () => {
        const { lightCalls } = installFakeRepo(nonAdminRows());

        await service.countPendingReceived(user);

        for (const entry of lightCalls[0].where) {
          expect(entry.obj_result).not.toHaveProperty('version_id');
        }
      });
    });

    // (2) paging: 130 rows, limit 50, ties on requested_date
    describe('paged pending (PPG-R-6)', () => {
      beforeEach(() => {
        mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(1);
        mockRoleByUserRepository.find.mockResolvedValue([]);
      });

      it('130 pending, limit=50 -> 50/50/30, every id once, (requested_date DESC, id DESC), total=130 on each page', async () => {
        installFakeRepo(pagingRows());

        const pages = await walk();

        expect(pages.map((p) => p.receivedContributionsPending.length)).toEqual(
          [50, 50, 30],
        );
        const ids = idsOf(pages);
        expect(ids).toEqual(Array.from({ length: 130 }, (_, i) => 130 - i));
        expect(new Set(ids).size).toBe(130);
        expect(pages.map((p) => p.pendingMeta.total)).toEqual([130, 130, 130]);
        expect(pages.map((p) => p.pendingMeta.hasMore)).toEqual([
          true,
          true,
          false,
        ]);
        expect(pages[0].pendingMeta.nextCursor).toEqual(expect.any(String));
        expect(pages[0].receivedContributionsDone).toEqual([]);
      });

      it('a page boundary that falls inside a tie group neither repeats nor skips rows', async () => {
        installFakeRepo(pagingRows());

        // groups of 5: limit=7 cuts mid-group on most page boundaries
        const pages = await walk({ limit: 7 });

        expect(idsOf(pages)).toEqual(
          Array.from({ length: 130 }, (_, i) => 130 - i),
        );
      });

      it('the heavy getRequest runs once per page with at most limit+1 ids', async () => {
        const { heavyCalls } = installFakeRepo(pagingRows());

        const pages = await walk();

        expect(heavyCalls).toHaveLength(pages.length);
        const sizes = heavyCalls.map((c) => {
          const filter = c.where.share_result_request_id;
          expect(filter).toBeInstanceOf(FindOperator);
          return filter.value.length;
        });
        expect(sizes).toEqual([51, 51, 30]);
      });

      it('passes the version filter to the light query when version_id is given', async () => {
        const { lightCalls } = installFakeRepo(pagingRows());

        await pageRequest(undefined, { versionId: '8' });

        expect(lightCalls[0].where.obj_result).toMatchObject({ version_id: 8 });
      });

      it('empty pending set -> empty page, hasMore=false, total=0, no heavy fetch', async () => {
        const { heavyCalls } = installFakeRepo([]);

        const res = await pageRequest(undefined);

        expect(res.response.receivedContributionsPending).toEqual([]);
        expect(res.response.pendingMeta).toEqual({
          hasMore: false,
          nextCursor: null,
          total: 0,
        });
        expect(heavyCalls).toHaveLength(0);
      });

      // (3) seen partition
      it('seen=false / seen=true partition the index exactly and rows carry seen', async () => {
        installFakeRepo(pagingRows());
        seenBy({ 10: (id) => id % 3 === 0, 77: () => true });

        const unseen = await walk({ seen: false });
        const seen = await walk({ seen: true });
        const all = await walk();

        const unseenIds = idsOf(unseen);
        const seenIds = idsOf(seen);

        expect(unseen.map((p) => p.pendingMeta.total)).toEqual([87, 87]);
        expect(seen.map((p) => p.pendingMeta.total)).toEqual([43]);
        expect(unseenIds).toHaveLength(87);
        expect(seenIds).toHaveLength(43);
        expect(unseenIds.filter((id: number) => seenIds.includes(id))).toEqual(
          [],
        );
        expect([...unseenIds, ...seenIds].sort((a, b) => a - b)).toEqual(
          idsOf(all).sort((a: number, b: number) => a - b),
        );
        expect(
          unseen
            .flatMap((p) => p.receivedContributionsPending)
            .every((r: any) => r.seen === false),
        ).toBe(true);
        expect(
          seen
            .flatMap((p) => p.receivedContributionsPending)
            .every(
              (r: any) =>
                r.seen === true && r.share_result_request_id % 3 === 0,
            ),
        ).toBe(true);
        expect(
          mockSeenRepository.findSeenIds.mock.calls.every((c) => c[0] === 10),
        ).toBe(true);
      });

      it('keeps seen on rows when seen is not sent', async () => {
        installFakeRepo(pagingRows());
        seenBy({ 10: (id) => id === 130 });

        const res = await pageRequest(undefined);
        const rows = res.response.receivedContributionsPending;

        expect(rows[0]).toMatchObject({
          share_result_request_id: 130,
          seen: true,
        });
        expect(rows[1]).toMatchObject({
          share_result_request_id: 129,
          seen: false,
        });
      });
    });

    // (4) legacy path untouched
    describe('legacy call (no limit) — PPG-NFR-3', () => {
      it('returns exactly today response shape and content, no pendingMeta, 3 buckets fetched', async () => {
        installFakeRepo(nonAdminRows());
        seenBy({ 10: (id) => id === 2 });

        const res: any = await service.getReceivedResultRequest(user);

        expect(res.status).toBe(HttpStatus.OK);
        expect(Object.keys(res.response).sort()).toEqual([
          'doneMeta',
          'receivedContributionsDone',
          'receivedContributionsPending',
        ]);
        expect(res.response.receivedContributionsDone).toEqual([]);
        expect(res.response.doneMeta).toEqual({
          hasMore: false,
          nextCursor: null,
        });
        expect(
          res.response.receivedContributionsPending.map((r: any) => [
            r.share_result_request_id,
            r.seen,
          ]),
        ).toEqual([
          [1, false],
          [2, true],
          [3, false],
          [4, false],
          [5, false],
        ]);
        // owner, shared, done — and no light index query
        expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(3);
        for (const [arg] of mockShareResultRequestRepository.find.mock.calls) {
          expect(arg.relations).toBeDefined();
        }
      });

      it('scope=pending without limit is legacy too (2 heavy buckets, no pendingMeta)', async () => {
        installFakeRepo(nonAdminRows());

        const res: any = await service.getReceivedResultRequest(user, {
          scope: 'pending',
        });

        expect(res.response).not.toHaveProperty('pendingMeta');
        expect(mockShareResultRequestRepository.find).toHaveBeenCalledTimes(2);
      });

      it('limit without scope=pending does not switch to paged mode', async () => {
        installFakeRepo(nonAdminRows());

        const res: any = await service.getReceivedResultRequest(user, {
          limit: 2,
          seen: false,
        });

        expect(res.response).not.toHaveProperty('pendingMeta');
        expect(res.response.receivedContributionsPending).toHaveLength(5);
      });
    });

    // (7) 400s at the service level (cursor); limit/seen live in the controller spec
    describe('malformed cursor (PPG-R-4)', () => {
      it('paged mode with a bad cursor -> 400 before touching the repository', async () => {
        installFakeRepo(pagingRows());

        await service.getReceivedResultRequest(user, {
          scope: 'pending',
          limit: 50,
          cursor: 'not-a-valid-cursor!!',
        });

        expect(mockShareResultRequestRepository.find).not.toHaveBeenCalled();
        expect(mockHandlersError.returnErrorRes).toHaveBeenCalledWith(
          expect.objectContaining({
            error: expect.objectContaining({ status: 400 }),
          }),
        );
      });
    });
  });

  // @akili-spec bugfix/contribution-decision-authorization CDA-T-1
  // Security regression gate for `PATCH request/update` (V1) and `PATCH v2/request/update` (V2) on
  // the CONTRIBUTION branch: who may decide, once only, accept/decline only, from the stored row,
  // and the status write is conditional (a lost race yields 409, no side effects).
  //
  // Expected values come from requirements.md §6/§8 and design.md §4/§5 (literals below), never
  // from the service. Every refusal asserts, on the same call: the status, the exact message, no
  // write to `share_result_request`, no contributor / ToC / budget write, no notification.
  // Observation happens at the repository boundary, so the cases do not depend on how the
  // service splits the guard internally.
  describe('CDA — contribution decision authorization', () => {
    const METHODS = [
      'updateResultRequestByUser',
      'updateResultRequestByUserV2',
    ] as const;
    type DecideMethod = (typeof METHODS)[number];
    type Decision = 2 | 3;

    // `[method, decision]` for every method x {accept, decline}.
    const METHODS_X_DECISIONS: ReadonlyArray<
      readonly [DecideMethod, Decision]
    > = METHODS.flatMap((method) =>
      ([2, 3] as const).map((decision) => [method, decision] as const),
    );

    const REQUEST_ID = 77;
    const RESULT_ID = 500; // the result stored on the request row
    const OTHER_RESULT_ID = 999; // an unrelated, active result (the DTO "mismatch" id)
    const SHARED_INIT = 100; // X: `shared_inititiative_id`
    const OWNER_INIT = 200; // Y: `owner_initiative_id`
    const UNRELATED_INIT = 300; // Z: an initiative the caller belongs to, not related to R
    const caller = { id: 10 } as TokenDto;

    const MSG = {
      FORBIDDEN: 'You are not authorized to decide this request',
      ANSWERED: 'This request was already answered',
      NOT_FOUND: 'The request was not found',
      INVALID_DECISION:
        'A contribution request can only be accepted or declined',
      RESULT_NOT_FOUND: 'The result was not found',
      SUCCESS: 'The requests have been updated successfully',
    } as const;

    // A pending contribution request addressed to X (`is_map_to_toc = 0`), owned by Y.
    const requestRow = (overrides: Record<string, any> = {}) => ({
      share_result_request_id: REQUEST_ID,
      request_type: 'contribution',
      request_status_id: 1,
      is_active: true,
      is_map_to_toc: false,
      shared_inititiative_id: SHARED_INIT,
      owner_initiative_id: OWNER_INIT,
      result_id: RESULT_ID,
      from_toc: false,
      ...overrides,
    });

    // `resultId` is what the CALLER sends; the row's own `result_id` is what the server stores.
    const decisionDto = (
      request_status_id: any,
      { resultId = RESULT_ID, withRequestId = true } = {},
    ) =>
      ({
        result_request: withRequestId
          ? { share_result_request_id: REQUEST_ID, result_id: resultId }
          : { result_id: resultId },
        result_toc_result: { planned_result: false, result_toc_results: [] },
        request_status_id,
      }) as any;

    /**
     * Installs the world one decision call runs in.
     * - `row`: what `findOne` returns for the request id (`null` = unknown id).
     * - `admin`: what `isUserAdmin` resolves (the real repository returns `null` for "no row").
     * - `memberOf`: initiatives the caller has an ACTIVE role on, or `'any'` (decoy: says yes for
     *   every initiative id, including `null`, so a guard that skips the NULL-id rule is caught).
     *   The double honours the argument order `(userId, initiativeId)`.
     * - `activeResultIds`: results `findOne({ where: { id, is_active: true } })` finds.
     */
    function arrange({
      row = requestRow() as any,
      admin = false as boolean | null,
      memberOf = [SHARED_INIT] as number[] | 'any',
      activeResultIds = [RESULT_ID, OTHER_RESULT_ID],
    } = {}) {
      mockShareResultRequestRepository.findOne.mockResolvedValue(row);
      mockRoleByUserRepository.isUserAdmin.mockResolvedValue(admin);
      mockRoleByUserRepository.hasActiveRoleOnInitiative.mockImplementation(
        async (userId: number, initiativeId: number) =>
          memberOf === 'any' ||
          (userId === caller.id && memberOf.includes(initiativeId)),
      );
      mockResultRepository.findOne.mockImplementation(async (options: any) =>
        activeResultIds.includes(options?.where?.id)
          ? { id: options.where.id, is_active: true }
          : null,
      );
    }

    const decide = (method: DecideMethod, dto: any): Promise<any> =>
      (service as any)[method](dto, caller);

    // The same `{ response, message, status }` the real `HandlersError` builds, so a failure
    // swallowed by the service's catch surfaces as that status instead of an `undefined` reply.
    const realisticErrorRes = ({ error }: { error: any }) => ({
      response: error?.response ? error.response : { error: true },
      message: error?.message ? error.message : 'INTERNAL_SERVER_ERROR',
      status: error?.status ? error.status : HttpStatus.INTERNAL_SERVER_ERROR,
    });

    // Fixture-integrity guard: nothing in these worlds should throw inside the service. It is
    // asserted FIRST, so a red caused by a test-side setup error shows up as this assertion
    // rather than being mistaken for a behavioural red on the status. (Not used where today's
    // code legitimately fails inside the service: CDA-AC-10.)
    const expectNoSwallowedError = () =>
      expect(mockHandlersError.returnErrorRes).not.toHaveBeenCalled();

    // Nothing downstream of an accepted decision happened: no contributor row, no ToC, no budget
    // (accept: created or reactivated; decline: ToC deactivation) and no notification.
    function expectNoApprovalSideEffects() {
      expect(mockResultByInitiativesRepository.save).not.toHaveBeenCalled();
      expect(mockResultByInitiativesRepository.update).not.toHaveBeenCalled();
      expect(mockResultInitiativeBudgetRepository.save).not.toHaveBeenCalled();
      expect(
        mockResultInitiativeBudgetRepository.update,
      ).not.toHaveBeenCalled();
      expect(mockResultsTocResultRepository.save).not.toHaveBeenCalled();
      expect(mockResultsTocResultRepository.update).not.toHaveBeenCalled();
      expect(
        mockResultsTocResultRepository.saveIndicatorsPrimarySubmitter,
      ).not.toHaveBeenCalled();
      expect(
        mockNotificationService.emitResultNotification,
      ).not.toHaveBeenCalled();
    }

    // The five assertions every refusal makes on the same call (tasks CDA-T-1).
    function expectRefused(response: any, status: number, message: string) {
      expect(response.status).toBe(status);
      expect(response.message).toBe(message);
      expect(mockShareResultRequestRepository.update).not.toHaveBeenCalled();
      expectNoApprovalSideEffects();
    }

    // "As today" for an authorized decision: stored decision, contributor/budget/ToC effects and
    // the lead-centre notification (CDA-R-1/R-8). Green before and after the fix.
    function expectApplied(response: any, decision: Decision) {
      expectNoSwallowedError();
      expect(response.status).toBe(HttpStatus.OK);
      expect(response.message).toBe(MSG.SUCCESS);
      expect(response.response).toBe('requestData');

      expect(mockShareResultRequestRepository.update).toHaveBeenCalledTimes(1);
      expect(mockShareResultRequestRepository.update.mock.calls[0][1]).toEqual(
        expect.objectContaining({
          approved_by: caller.id,
          request_status_id: decision,
          aprovaed_date: expect.any(Date),
        }),
      );

      if (decision === 2) {
        expect(mockResultByInitiativesRepository.save).toHaveBeenCalledTimes(1);
        expect(mockResultByInitiativesRepository.save).toHaveBeenCalledWith(
          expect.objectContaining({
            initiative_id: SHARED_INIT,
            initiative_role_id: 2,
            result_id: RESULT_ID,
            created_by: caller.id,
          }),
        );
        expect(mockResultInitiativeBudgetRepository.save).toHaveBeenCalledWith(
          expect.objectContaining({
            result_initiative_id: 900,
            created_by: caller.id,
          }),
        );
      } else {
        expect(mockResultByInitiativesRepository.save).not.toHaveBeenCalled();
        expect(mockResultsTocResultRepository.update).toHaveBeenCalledWith(
          { result_id: RESULT_ID, initiative_id: SHARED_INIT },
          { is_active: false },
        );
      }

      expect(
        mockNotificationService.emitResultNotification,
      ).toHaveBeenCalledTimes(1);
      expect(
        mockNotificationService.emitResultNotification,
      ).toHaveBeenCalledWith(
        NotificationLevelEnum.RESULT,
        decision === 2
          ? NotificationTypeEnum.RESULT_CONTRIBUTION_ACCEPTED
          : NotificationTypeEnum.RESULT_CONTRIBUTION_DECLINED,
        [21, 22], // lead-centre users minus the caller (10)
        caller.id,
        RESULT_ID,
        expect.stringContaining(decision === 2 ? 'accepted' : 'declined'),
      );
    }

    beforeEach(() => {
      // `jest.clearAllMocks()` (outer beforeEach) keeps implementations and `...Once` queues that
      // earlier describes left behind, so every double used here is reset explicitly.
      for (const double of [
        mockShareResultRequestRepository,
        mockResultRepository,
        mockRoleByUserRepository,
        mockResultByInitiativesRepository,
        mockResultInitiativeBudgetRepository,
        mockResultsTocResultRepository,
        mockResultsCenterRepository,
        mockClarisaInitiativesRepository,
        mockNotificationService,
        mockHandlersError,
        mockPrimaryProgramRequestService,
      ]) {
        Object.values(double).forEach((fn: any) => fn.mockReset());
      }

      mockHandlersError.returnErrorRes.mockImplementation(realisticErrorRes);

      // Real-DB shaped defaults: an update that matches the pending row affects 1 row.
      mockShareResultRequestRepository.update.mockResolvedValue({
        affected: 1,
      });
      // No contributor row yet, so an accept creates one (and a budget row) — the observable
      // side effect a refusal must never produce.
      mockResultByInitiativesRepository.getResultsByInitiativeByResultIdAndInitiativeIdAndRole.mockResolvedValue(
        null,
      );
      mockResultByInitiativesRepository.save.mockResolvedValue({ id: 900 });
      mockResultByInitiativesRepository.update.mockResolvedValue(undefined);
      mockResultInitiativeBudgetRepository.findOne.mockResolvedValue(null);
      mockResultInitiativeBudgetRepository.save.mockResolvedValue({});
      mockResultInitiativeBudgetRepository.update.mockResolvedValue(undefined);
      mockResultsTocResultRepository.save.mockResolvedValue({});
      mockResultsTocResultRepository.update.mockResolvedValue(undefined);
      // A lead centre with two other users, so a decision WOULD notify if it got that far.
      mockResultsCenterRepository.getAllResultsCenterByResultId.mockResolvedValue(
        [
          { code: 'CTR-CONTRIB', is_leading_result: 0 },
          { code: 'CTR-LEAD', is_leading_result: 1 },
        ],
      );
      mockRoleByUserRepository.getUserIdsByCenter.mockResolvedValue([
        caller.id,
        21,
        22,
      ]);
      mockClarisaInitiativesRepository.findOne.mockResolvedValue({
        official_code: 'SP04',
      });
      mockNotificationService.emitResultNotification.mockResolvedValue(
        undefined,
      );

      arrange();
    });

    // ------------------------------------------------------------------------------------------
    // CDA-R-1 — only an admin or a member of the deciding initiative may decide
    // ------------------------------------------------------------------------------------------
    describe('CDA-R-1 / CDA-AC-1 — a non-member is refused', () => {
      beforeEach(() => {
        // A real user with a role somewhere else (Z) — not X, not an admin.
        arrange({ memberOf: [UNRELATED_INIT] });
      });

      it.each(METHODS_X_DECISIONS)(
        'CDA-AC-1 %s: non-admin without a role on X cannot decide %i — 403, nothing written, no notification',
        async (method, decision) => {
          const response = await decide(method, decisionDto(decision));

          expectNoSwallowedError();
          expectRefused(response, HttpStatus.FORBIDDEN, MSG.FORBIDDEN);
        },
      );

      // `isUserAdmin` resolves `null` (not `false`) for a user with no app-level role row.
      it.each(METHODS)(
        'CDA-AC-1 %s: isUserAdmin → null (no app-level role row) is not an admin — 403',
        async (method) => {
          arrange({ admin: null, memberOf: [UNRELATED_INIT] });

          const response = await decide(method, decisionDto(2));

          expectNoSwallowedError();
          expectRefused(response, HttpStatus.FORBIDDEN, MSG.FORBIDDEN);
        },
      );
    });

    describe('CDA-R-1 / CDA-AC-3 — a platform admin decides', () => {
      it.each(METHODS)(
        'CDA-AC-3 %s: an admin with no role on X declines — applied as today (green today, must stay green)',
        async (method) => {
          arrange({ admin: true, memberOf: [] });

          const response = await decide(method, decisionDto(3));

          expectApplied(response, 3);
        },
      );
    });

    // ------------------------------------------------------------------------------------------
    // CDA-R-2 — the deciding initiative follows the Received list
    // ------------------------------------------------------------------------------------------
    describe('CDA-R-2 / CDA-AC-4 — owner-side vs shared-side', () => {
      it.each(METHODS)(
        'CDA-AC-4 %s: is_map_to_toc=1 — a member of the OWNER Y (not of X) accepts — applied (green today, must stay green)',
        async (method) => {
          arrange({
            row: requestRow({ is_map_to_toc: true }),
            memberOf: [OWNER_INIT],
          });

          const response = await decide(method, decisionDto(2));

          expectApplied(response, 2);
        },
      );

      it.each(METHODS_X_DECISIONS)(
        'CDA-AC-4 %s: is_map_to_toc=1 — a member of X only (not Y, not admin) cannot decide %i — 403',
        async (method, decision) => {
          arrange({
            row: requestRow({ is_map_to_toc: true }),
            memberOf: [SHARED_INIT],
          });

          const response = await decide(method, decisionDto(decision));

          expectNoSwallowedError();
          expectRefused(response, HttpStatus.FORBIDDEN, MSG.FORBIDDEN);
        },
      );

      // CDA-OQ-1 default / CDA-DD-2: with is_map_to_toc=0 the deciding initiative is X, so the
      // owner Y has no say (mirrors what Received shows).
      it.each(METHODS)(
        'CDA-AC-4 %s: is_map_to_toc=0 — a member of the owner Y only (not X) cannot decide — 403',
        async (method) => {
          arrange({
            row: requestRow({ is_map_to_toc: false }),
            memberOf: [OWNER_INIT],
          });

          const response = await decide(method, decisionDto(2));

          expectNoSwallowedError();
          expectRefused(response, HttpStatus.FORBIDDEN, MSG.FORBIDDEN);
        },
      );
    });

    describe('CDA-R-2 / CDA-AC-5 — no deciding initiative: admin only', () => {
      // `memberOf: 'any'` makes `hasActiveRoleOnInitiative` say yes to every id, null included.
      it.each(METHODS)(
        'CDA-AC-5 %s: is_map_to_toc=0 and shared_inititiative_id NULL — a non-admin gets 403',
        async (method) => {
          arrange({
            row: requestRow({ shared_inititiative_id: null }),
            memberOf: 'any',
          });

          const response = await decide(method, decisionDto(2));

          expectNoSwallowedError();
          expectRefused(response, HttpStatus.FORBIDDEN, MSG.FORBIDDEN);
        },
      );

      it.each(METHODS)(
        'CDA-AC-5 %s: is_map_to_toc=1 and owner_initiative_id NULL — a non-admin (even a member of X) gets 403',
        async (method) => {
          arrange({
            row: requestRow({ is_map_to_toc: true, owner_initiative_id: null }),
            memberOf: 'any',
          });

          const response = await decide(method, decisionDto(2));

          expectNoSwallowedError();
          expectRefused(response, HttpStatus.FORBIDDEN, MSG.FORBIDDEN);
        },
      );

      it.each(METHODS)(
        'CDA-AC-5 %s: a platform admin MAY decide a request with a NULL deciding id (green today, must stay green)',
        async (method) => {
          arrange({
            row: requestRow({ shared_inititiative_id: null }),
            admin: true,
            memberOf: [],
          });

          const response = await decide(method, decisionDto(3));

          expectNoSwallowedError();
          expect(response.status).toBe(HttpStatus.OK);
          expect(response.message).toBe(MSG.SUCCESS);
          expect(mockShareResultRequestRepository.update).toHaveBeenCalledTimes(
            1,
          );
        },
      );
    });

    describe('CDA-R-2 / CDA-AC-6 — inactive membership', () => {
      // `hasActiveRoleOnInitiative` is the repository contract for "active role on an active
      // initiative" (RoleByUser.repository.ts:277-292): false for both labels below. The decoys
      // (`find`, `$_getMaxRoleByUser`) still describe the user as holding some role, so a guard
      // that decides membership any other way than that method authorizes and is caught.
      it.each(
        METHODS.flatMap((method) =>
          (
            [
              [
                'the only role on X is inactive',
                [{ initiative_id: SHARED_INIT, active: 0 }],
              ],
              [
                'X itself is an inactive initiative',
                [{ initiative_id: SHARED_INIT, active: 1 }],
              ],
            ] as const
          ).map(([label, roles]) => [method, label, roles] as const),
        ),
      )('CDA-AC-6 %s: %s — 403', async (method, _label, roles) => {
        arrange({ memberOf: [] });
        mockRoleByUserRepository.find.mockResolvedValue(roles);
        mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(3);

        const response = await decide(method, decisionDto(2));

        expectNoSwallowedError();
        expectRefused(response, HttpStatus.FORBIDDEN, MSG.FORBIDDEN);
        // the membership verdict comes from the repository contract, asked about the deciding
        // initiative (X, because is_map_to_toc=0) for THIS caller
        expect(
          mockRoleByUserRepository.hasActiveRoleOnInitiative,
        ).toHaveBeenCalledWith(caller.id, SHARED_INIT);
      });
    });

    // ------------------------------------------------------------------------------------------
    // CDA-R-3 — a request is decided once
    // ------------------------------------------------------------------------------------------
    describe('CDA-R-3 / CDA-AC-7 — re-deciding a decided request', () => {
      const DECIDED_X_DECISION = [2, 3].flatMap((rowStatus) =>
        ([2, 3] as const).map((decision) => [rowStatus, decision] as const),
      );

      it.each(
        METHODS.flatMap((method) =>
          DECIDED_X_DECISION.map(
            ([rowStatus, decision]) => [method, rowStatus, decision] as const,
          ),
        ),
      )(
        'CDA-AC-7 %s: an authorized member re-deciding a request already at status %i with %i — 409, nothing written',
        async (method, rowStatus, decision) => {
          arrange({ row: requestRow({ request_status_id: rowStatus }) });

          const response = await decide(method, decisionDto(decision));

          expectNoSwallowedError();
          expectRefused(response, HttpStatus.CONFLICT, MSG.ANSWERED);
        },
      );

      it.each(METHODS)(
        'CDA-AC-7 %s: a platform admin re-deciding a decided request is refused too — 409, nothing written',
        async (method) => {
          arrange({
            row: requestRow({ request_status_id: 2 }),
            admin: true,
            memberOf: [],
          });

          const response = await decide(method, decisionDto(3));

          expectNoSwallowedError();
          expectRefused(response, HttpStatus.CONFLICT, MSG.ANSWERED);
        },
      );
    });

    describe('CDA-R-3 / CDA-AC-8 — cancelled or draft request', () => {
      it.each(METHODS)(
        'CDA-AC-8 %s: a cancelled request (is_active=0, status 1) — 409, nothing written',
        async (method) => {
          arrange({
            row: requestRow({ is_active: false, request_status_id: 1 }),
          });

          const response = await decide(method, decisionDto(2));

          expectNoSwallowedError();
          expectRefused(response, HttpStatus.CONFLICT, MSG.ANSWERED);
        },
      );

      it.each(METHODS)(
        'CDA-AC-8 %s: a draft request (status 4, active) — 409, nothing written',
        async (method) => {
          arrange({
            row: requestRow({ request_status_id: 4, is_active: true }),
          });

          const response = await decide(method, decisionDto(2));

          expectNoSwallowedError();
          expectRefused(response, HttpStatus.CONFLICT, MSG.ANSWERED);
        },
      );
    });

    // ------------------------------------------------------------------------------------------
    // CDA-R-4 — only accept (2) or decline (3) is a decision
    // ------------------------------------------------------------------------------------------
    describe('CDA-R-4 / CDA-AC-9 — re-opening or garbage via the DTO', () => {
      // The caller IS authorized and the row IS pending, so the 400 can only come from the value.
      it.each(
        METHODS.flatMap((method) =>
          (
            [
              ['1 (pending, re-open)', 1],
              ['4 (draft)', 4],
              ['undefined (missing)', undefined],
              ['null (missing)', null],
            ] as const
          ).map(([label, value]) => [method, label, value] as const),
        ),
      )(
        'CDA-AC-9 %s: request_status_id = %s — 400, nothing written',
        async (method, _label, value) => {
          const response = await decide(method, decisionDto(value));

          expectNoSwallowedError();
          expectRefused(response, HttpStatus.BAD_REQUEST, MSG.INVALID_DECISION);
        },
      );
    });

    // ------------------------------------------------------------------------------------------
    // CDA-R-5 — the server decides from its own record
    // ------------------------------------------------------------------------------------------
    describe('CDA-R-5 / CDA-AC-10 — unknown request', () => {
      // No `expectNoSwallowedError` here: on today's code a null row is dereferenced inside the
      // service and the catch turns it into a 500 — that IS the behaviour under test.
      it.each(METHODS)(
        'CDA-AC-10 %s: an id that matches no row — 404 "The request was not found", nothing written',
        async (method) => {
          arrange({ row: null });

          const response = await decide(method, decisionDto(2));

          expectRefused(response, HttpStatus.NOT_FOUND, MSG.NOT_FOUND);
        },
      );

      // R-5 first bullet: unchanged behaviour (green today, must stay green).
      it.each(METHODS)(
        "CDA-R-5 %s: a missing share_result_request_id keeps today's invalid-request response (green today, must stay green)",
        async (method) => {
          const response = await decide(
            method,
            decisionDto(2, { withRequestId: false }),
          );

          expect(response.status).toBe(HttpStatus.BAD_REQUEST);
          expect(response.message).toBe(
            'No valid share_result_request_id found',
          );
          expect(
            mockShareResultRequestRepository.update,
          ).not.toHaveBeenCalled();
          expectNoApprovalSideEffects();
        },
      );
    });

    describe('CDA-R-5 / CDA-AC-11 — the stored result decides, not the body', () => {
      // R's own result (RESULT_ID) is inactive; the body carries OTHER_RESULT_ID, which is active.
      it.each(METHODS_X_DECISIONS)(
        'CDA-AC-11 %s: stored result inactive, body carries an active result id, decision %i — 400 "The result was not found", nothing written',
        async (method, decision) => {
          arrange({ activeResultIds: [OTHER_RESULT_ID] });

          const response = await decide(
            method,
            decisionDto(decision, { resultId: OTHER_RESULT_ID }),
          );

          expectNoSwallowedError();
          expectRefused(response, HttpStatus.BAD_REQUEST, MSG.RESULT_NOT_FOUND);
        },
      );
    });

    // ------------------------------------------------------------------------------------------
    // CDA-R-6 — concurrent decisions: the conditional write decides the winner
    // ------------------------------------------------------------------------------------------
    describe('CDA-R-6 / CDA-AC-12 — a lost race', () => {
      // The row looked pending when it was loaded, but by the time the status write ran another
      // decision had won: the conditional UPDATE matched 0 rows.
      it.each(METHODS_X_DECISIONS)(
        'CDA-AC-12 %s: the conditional status write affects 0 rows, decision %i — 409, no approval side effects, no notification',
        async (method, decision) => {
          mockShareResultRequestRepository.update.mockResolvedValue({
            affected: 0,
          });

          const response = await decide(method, decisionDto(decision));

          expectNoSwallowedError();
          expect(response.status).toBe(HttpStatus.CONFLICT);
          expect(response.message).toBe(MSG.ANSWERED);
          // the write WAS attempted (that is where the 409 comes from) — exactly once …
          expect(mockShareResultRequestRepository.update).toHaveBeenCalledTimes(
            1,
          );
          // … and the loser ran neither the approval nor the notification
          expectNoApprovalSideEffects();
        },
      );

      // requirements §8: "asserts that the status write is conditional on pending" — the write
      // targets the row only while it is still pending and active (CDA-DD-3).
      it.each(METHODS)(
        'CDA-AC-12 %s: the status write is conditional on a pending, active row',
        async (method) => {
          const response = await decide(method, decisionDto(2));

          expectNoSwallowedError();
          expect(response.status).toBe(HttpStatus.OK);
          expect(mockShareResultRequestRepository.update).toHaveBeenCalledTimes(
            1,
          );
          expect(
            mockShareResultRequestRepository.update.mock.calls[0][0],
          ).toEqual(
            expect.objectContaining({
              share_result_request_id: REQUEST_ID,
              request_status_id: 1,
              is_active: true,
            }),
          );
        },
      );
    });

    // ------------------------------------------------------------------------------------------
    // design.md §5 — check order: value → exists → authorize → pending → result
    // ------------------------------------------------------------------------------------------
    describe('design §5 — check order', () => {
      const ORDER_SCENARIOS = [
        {
          label:
            'authorize before pending: a non-member on a decided request gets 403, not 409',
          world: {
            row: requestRow({ request_status_id: 2 }),
            memberOf: [UNRELATED_INIT],
          },
          decision: 2,
          status: HttpStatus.FORBIDDEN,
          message: MSG.FORBIDDEN,
        },
        {
          label:
            'value before authorize: a non-member sending status 1 gets 400, not 403',
          world: { memberOf: [UNRELATED_INIT] },
          decision: 1,
          status: HttpStatus.BAD_REQUEST,
          message: MSG.INVALID_DECISION,
        },
        {
          label:
            'authorize before result: a non-member on a request whose stored result is inactive gets 403',
          world: {
            memberOf: [UNRELATED_INIT],
            activeResultIds: [OTHER_RESULT_ID],
          },
          decision: 2,
          status: HttpStatus.FORBIDDEN,
          message: MSG.FORBIDDEN,
          resultId: OTHER_RESULT_ID,
        },
        {
          label:
            'pending before result: a member on a decided request whose stored result is inactive gets 409',
          world: {
            row: requestRow({ request_status_id: 3 }),
            activeResultIds: [OTHER_RESULT_ID],
          },
          decision: 2,
          status: HttpStatus.CONFLICT,
          message: MSG.ANSWERED,
          resultId: OTHER_RESULT_ID,
        },
      ];

      it.each(
        METHODS.flatMap((method) =>
          ORDER_SCENARIOS.map((scenario) => ({ method, scenario })),
        ),
      )('$method: $scenario.label', async ({ method, scenario }) => {
        arrange(scenario.world);

        const response = await decide(
          method,
          decisionDto(scenario.decision, { resultId: scenario.resultId }),
        );

        expectNoSwallowedError();
        expectRefused(response, scenario.status, scenario.message);
      });
    });

    // ------------------------------------------------------------------------------------------
    // CDA-R-7 / CDA-AC-13 — V1 and V2 answer identically
    // ------------------------------------------------------------------------------------------
    describe('CDA-R-7 / CDA-AC-13 — V1 and V2 parity', () => {
      const PARITY_SCENARIOS: Array<[string, () => void, any, number, string]> =
        [
          [
            'AC-1 non-member',
            () => arrange({ memberOf: [UNRELATED_INIT] }),
            2,
            HttpStatus.FORBIDDEN,
            MSG.FORBIDDEN,
          ],
          [
            'AC-7 already decided',
            () => arrange({ row: requestRow({ request_status_id: 2 }) }),
            3,
            HttpStatus.CONFLICT,
            MSG.ANSWERED,
          ],
          [
            'AC-9 invalid value',
            () => arrange(),
            1,
            HttpStatus.BAD_REQUEST,
            MSG.INVALID_DECISION,
          ],
          [
            'AC-12 lost race',
            () => {
              arrange();
              mockShareResultRequestRepository.update.mockResolvedValue({
                affected: 0,
              });
            },
            2,
            HttpStatus.CONFLICT,
            MSG.ANSWERED,
          ],
        ];

      it.each(PARITY_SCENARIOS)(
        'CDA-AC-13 %s: V1 and V2 return the same response (same code, same message)',
        async (_label, setup, decision, status, message) => {
          setup();
          const v1 = await decide(
            'updateResultRequestByUser',
            decisionDto(decision),
          );
          const v2 = await decide(
            'updateResultRequestByUserV2',
            decisionDto(decision),
          );

          expect(v1).toMatchObject({ status, message });
          expect(v2).toEqual(v1);
        },
      );
    });
  });

  // @akili-spec notifications/notifications-excel-export (NEX-T-2) — NEX-R-2 at id level: the
  // visible-request-id set for the export is the inbox's own where-builders, ids only, unpaged.
  describe('NEX-T-2 — getExportRequestIds: visible ids, inbox parity', () => {
    const VERSION = 8;
    const SP12 = 12;

    const asArray = (v: any) =>
      v instanceof FindOperator ? (v.value as any[]) : [v];
    const entryMatches = (row: any, entry: any): boolean =>
      Object.entries(entry).every(([key, expected]) => {
        if (key === 'obj_result') {
          const want: any = expected;
          return (
            want.version_id === undefined ||
            row.obj_result?.version_id === want.version_id
          );
        }
        return asArray(expected).includes(row[key]);
      });
    const rowMatches = (row: any, where: any) =>
      (Array.isArray(where) ? where : [where]).some((e) =>
        entryMatches(row, e),
      );

    const makeRow = (id: number, extra: any = {}) => ({
      share_result_request_id: id,
      request_status_id: 1,
      is_active: true,
      is_map_to_toc: false,
      request_type: 'contribution',
      owner_initiative_id: 7,
      shared_inititiative_id: SP12,
      requested_by: 99,
      obj_result: { is_active: true, version_id: VERSION },
      ...extra,
    });

    // 1 received pending, 2 sent pending, 3 between two other programs (requested by me),
    // 4 other phase, 5 received resolved, 7 in BOTH tabs, 8 received via map-to-ToC.
    const rows = () => [
      makeRow(1),
      makeRow(2, {
        owner_initiative_id: SP12,
        shared_inititiative_id: 7,
        requested_by: user.id,
      }),
      makeRow(3, {
        owner_initiative_id: 5,
        shared_inititiative_id: 6,
        requested_by: user.id,
      }),
      makeRow(4, { obj_result: { is_active: true, version_id: 9 } }),
      makeRow(5, { request_status_id: 2 }),
      makeRow(7, {
        owner_initiative_id: SP12,
        shared_inititiative_id: SP12,
        requested_by: user.id,
      }),
      makeRow(8, {
        is_map_to_toc: true,
        owner_initiative_id: SP12,
        shared_inititiative_id: 7,
      }),
    ];

    /** Fake `find` that evaluates the where it is handed against `fixture`, ids only. */
    const installFakeFind = (fixture: any[]) => {
      mockShareResultRequestRepository.find.mockImplementation(
        async (arg: any) =>
          fixture
            .filter((r) => rowMatches(r, arg.where))
            .map((r) => ({
              share_result_request_id: r.share_result_request_id,
            })),
      );
    };

    const setup = (role: number, inits: any[], fixture = rows()) => {
      mockRoleByUserRepository.$_getMaxRoleByUser.mockResolvedValue(role);
      mockRoleByUserRepository.find.mockResolvedValue(inits);
      installFakeFind(fixture);
      const receivedSpy = jest.spyOn(
        service as any,
        'buildWhereReceivedConditions',
      );
      const sentSpy = jest.spyOn(service as any, 'buildWhereSentConditions');
      return { receivedSpy, sentSpy };
    };

    const whereList = (w: any) => (Array.isArray(w) ? w : [w]);
    const findCalls = () => mockShareResultRequestRepository.find.mock.calls;

    it('non-admin: the exact union of Received and Sent for the phase, received wins on overlap, nothing from other programs or phases', async () => {
      setup(2, [{ initiative_id: SP12 }]);

      const result = await service.getExportRequestIds(user, VERSION);

      expect(result).toBeInstanceOf(Map);
      expect(Object.fromEntries(result)).toEqual({
        1: 'received',
        2: 'sent',
        5: 'received',
        7: 'received',
        8: 'received',
      });
      expect(result.has(3)).toBe(false);
      expect(result.has(4)).toBe(false);
    });

    it('non-admin: each builder feeds one ids-only find with the exact builder objects [pendingOwner, pendingShared, ...done]', async () => {
      const { receivedSpy, sentSpy } = setup(2, [{ initiative_id: SP12 }]);

      await service.getExportRequestIds(user, VERSION);

      expect(findCalls()).toHaveLength(2);
      const rec = receivedSpy.mock.results[0].value;
      const sent = sentSpy.mock.results[0].value;
      const expectIdentity = (actual: any[], built: any) => {
        const expected = [
          built.pendingOwner,
          built.pendingShared,
          ...built.done,
        ];
        expect(actual).toHaveLength(expected.length);
        expected.forEach((entry, i) => expect(actual[i]).toBe(entry));
      };
      expectIdentity(whereList(findCalls()[0][0].where), rec);
      expectIdentity(whereList(findCalls()[1][0].where), sent);
    });

    it('non-admin: builders get the version filter, and the sent one also requested_by = me', async () => {
      const { receivedSpy, sentSpy } = setup(2, [{ initiative_id: SP12 }]);

      await service.getExportRequestIds(user, VERSION);

      expect(receivedSpy).toHaveBeenCalledWith([{ initiative_id: SP12 }], 2, {
        obj_result: { version_id: VERSION },
      });
      expect(sentSpy).toHaveBeenCalledWith([{ initiative_id: SP12 }], 2, {
        requested_by: user.id,
        obj_result: { version_id: VERSION },
      });
      // every where entry handed to `find` is scoped to the phase; sent ones also to me
      for (const [arg] of findCalls()) {
        for (const entry of whereList(arg.where)) {
          expect(entry.obj_result.version_id).toBe(VERSION);
        }
      }
      for (const entry of whereList(findCalls()[1][0].where)) {
        expect(entry.requested_by).toBe(user.id);
      }
    });

    it('is ids-only with no take and no cursor, so the history is not limited to a first page', async () => {
      setup(
        2,
        [{ initiative_id: SP12 }],
        Array.from({ length: 250 }, (_, i) => makeRow(1000 + i)),
      );

      const result = await service.getExportRequestIds(user, VERSION);

      expect(result.size).toBe(250);
      for (const [arg] of findCalls()) {
        expect(Object.keys(arg).sort()).toEqual(['select', 'where']);
        expect(arg.select).toEqual({ share_result_request_id: true });
        expect(arg).not.toHaveProperty('take');
        expect(arg).not.toHaveProperty('skip');
      }
    });

    it('admin: received builder only (sent builder never called), every id tagged all, one find with the deduped where-array', async () => {
      const { receivedSpy, sentSpy } = setup(1, []);

      const result = await service.getExportRequestIds(user, VERSION);

      expect(sentSpy).not.toHaveBeenCalled();
      expect(Object.fromEntries(result)).toEqual({
        1: 'all',
        2: 'all',
        3: 'all',
        5: 'all',
        7: 'all',
        8: 'all',
      });
      expect(result.has(4)).toBe(false);
      expect(findCalls()).toHaveLength(1);
      const rec = receivedSpy.mock.results[0].value;
      expect(rec.pendingOwner).toBe(rec.pendingShared);
      const expected = [rec.pendingOwner, ...rec.done];
      const actual = whereList(findCalls()[0][0].where);
      expect(actual).toHaveLength(expected.length);
      expected.forEach((entry, i) => expect(actual[i]).toBe(entry));
    });

    it('Center-only user (no initiative rows): empty map, no throw', async () => {
      setup(2, []);

      await expect(service.getExportRequestIds(user, VERSION)).resolves.toEqual(
        new Map(),
      );
    });

    it('empty phase: empty map for admin and for non-admin', async () => {
      setup(1, [], []);
      await expect(service.getExportRequestIds(user, VERSION)).resolves.toEqual(
        new Map(),
      );

      setup(2, [{ initiative_id: SP12 }], []);
      await expect(service.getExportRequestIds(user, VERSION)).resolves.toEqual(
        new Map(),
      );
    });

    it('normalizes bigint-string ids to numbers', async () => {
      setup(2, [{ initiative_id: SP12 }], [makeRow('15' as any)]);

      const result = await service.getExportRequestIds(user, VERSION);

      expect([...result.keys()]).toEqual([15]);
    });
  });
});
