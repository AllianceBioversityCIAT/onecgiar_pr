import {
  BadRequestException,
  ForbiddenException,
  ParseIntPipe,
} from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { ResultsController } from './results.controller';
import { ResultsService } from './results.service';
import { MdsExportService } from './mds-export/mds-export.service';
import { ReportingFullMetadataExportService } from './services/reporting-full-metadata-export.service';
import { QaReviewLockGuard } from '../../shared/guards/qa-review-lock.guard';

describe('ResultsController', () => {
  let controller: ResultsController;
  const mockMdsExportService = {
    exportRows: jest.fn().mockResolvedValue({ rows: [], excludedCount: 0 }),
  };
  const mockService = {
    createOwnerResult: jest.fn().mockResolvedValue({ status: 201 }),
    findResultById: jest
      .fn()
      .mockResolvedValue({ status: 200, response: { id: 1 } }),
    findAll: jest.fn().mockResolvedValue('OK'),
    findAllSimplified: jest
      .fn()
      .mockResolvedValue({ status: 200, response: [] }),
    findForElasticSearch: jest
      .fn()
      .mockResolvedValue({ status: 200, response: [] }),
    findAllByRole: jest.fn().mockResolvedValue({ status: 200, response: [] }),
    findAllResultsLegacyNew: jest
      .fn()
      .mockResolvedValue({ status: 200, response: [] }),
    getAllInstitutions: jest
      .fn()
      .mockResolvedValue({ status: 200, response: [] }),
    getAllInstitutionsType: jest
      .fn()
      .mockResolvedValue({ status: 200, response: [] }),
    getChildlessInstitutionTypes: jest
      .fn()
      .mockResolvedValue({ status: 200, response: [] }),
    mapResultLegacy: jest.fn().mockResolvedValue({ status: 200 }),
    createResultGeneralInformation: jest
      .fn()
      .mockResolvedValue({ status: 200 }),
    getGeneralInformation: jest
      .fn()
      .mockResolvedValue({ status: 200, response: {} }),
    deleteResult: jest.fn().mockResolvedValue({ status: 200 }),
    saveGeoScope: jest.fn().mockResolvedValue({ status: 200 }),
    assertGeographyCenterWrite: jest.fn().mockResolvedValue(undefined),
    getGeoScope: jest.fn().mockResolvedValue({ status: 200, response: {} }),
    transformResultCode: jest
      .fn()
      .mockResolvedValue({ statusCode: 200, response: {} }),
    getResultDataForBasicReport: jest
      .fn()
      .mockResolvedValue({ status: 200, response: [] }),
    versioningResultsById: jest.fn().mockResolvedValue(undefined),
    getCenters: jest.fn().mockResolvedValue({ statusCode: 200, response: [] }),
    getBilateralReviewHistory: jest
      .fn()
      .mockResolvedValue({ statusCode: 200, response: [] }),
    findAllByRoleFiltered: jest
      .fn()
      .mockResolvedValue({ status: 200, response: { items: [] } }),
    getScienceProgramProgress: jest
      .fn()
      .mockResolvedValue({ status: 200, response: {} }),
    getQaInnovationDevelopmentResults: jest
      .fn()
      .mockResolvedValue({ status: 200, response: [] }),
    getBilateralCenterResults: jest
      .fn()
      .mockResolvedValue({ status: 200, response: [] }),
  } as unknown as jest.Mocked<ResultsService>;

  const mockReportingFullMetadataExportService = {
    enqueueExport: jest.fn(),
    getJob: jest.fn(),
  };

  const user = { id: 1 } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ResultsController],
      providers: [
        { provide: ResultsService, useValue: mockService },
        { provide: MdsExportService, useValue: mockMdsExportService },
        {
          provide: ReportingFullMetadataExportService,
          useValue: mockReportingFullMetadataExportService,
        },
      ],
    })
      .overrideGuard(QaReviewLockGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ResultsController>(ResultsController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('create calls service with dto and user', async () => {
    const dto = { result_name: 'x' } as any;
    const res = await controller.create(dto, user);
    expect(mockService.createOwnerResult).toHaveBeenCalledWith(dto, user);
    expect(res).toEqual({ status: 201 });
  });

  it('findResultById delegates to service', async () => {
    const res = await controller.findResultById(2);
    expect(mockService.findResultById).toHaveBeenCalledWith(2);
    expect(res.status).toBe(200);
  });

  it('findAll concatenates result of service + name', async () => {
    const res = controller.findAll('name');
    expect(mockService.findAll).toHaveBeenCalled();
    // Controller returns Promise + string without awaiting; coerces to string
    expect(res).toBe('[object Promise]' + 'name');
  });

  it('findAllResults delegates to service.findAll', async () => {
    const res = await controller.findAllResults();
    expect(mockService.findAll).toHaveBeenCalled();
    expect(res).toBe('OK');
  });

  it('findAllResultsForElasticSearch delegates to service.findAllSimplified', async () => {
    const res = await controller.findAllResultsForElasticSearch();
    expect(mockService.findAllSimplified).toHaveBeenCalled();
    expect(res.status).toBe(200);
  });

  it('findAllResultsSimplified passes collection to service', async () => {
    const res = await controller.findAllResultsSimplified('collection');
    expect(mockService.findForElasticSearch).toHaveBeenCalledWith('collection');
    expect(res.status).toBe(200);
  });

  it('findInitiativesByUser returns echo string', () => {
    expect(controller.findInitiativesByUser(5)).toBe('aja 5');
  });

  it('findAllResultRoles passes userId and initiative', async () => {
    const res = await controller.findAllResultRoles(7, 'INIT');
    expect(mockService.findAllByRole).toHaveBeenCalledWith(7, 'INIT');
    expect(res.status).toBe(200);
  });

  it('findAllResultRolesFiltered delegates to service with query', async () => {
    const query = { page: '1', initiative: 'SP01' } as any;
    await controller.findAllResultRolesFiltered(8, query, user);
    expect(mockService.findAllByRoleFiltered).toHaveBeenCalledWith(
      8,
      query,
      user,
    );
  });

  it('depthSearch delegates to service', async () => {
    await controller.depthSearch('abc');
    expect(mockService.findAllResultsLegacyNew).toHaveBeenCalledWith('abc', {
      type: undefined,
      limit: undefined,
    });
  });

  // P2-3527 — the similar-results list of the result creator calls this route with the legacy
  // indicator type and its own page size.
  it('depthSearch forwards the legacy type and a numeric limit', async () => {
    await controller.depthSearch('abc', 'Innovation', '10');
    expect(mockService.findAllResultsLegacyNew).toHaveBeenCalledWith('abc', {
      type: 'Innovation',
      limit: 10,
    });
  });

  it('depthSearch drops a non-numeric limit', async () => {
    await controller.depthSearch('abc', undefined, 'many');
    expect(mockService.findAllResultsLegacyNew).toHaveBeenCalledWith('abc', {
      type: undefined,
      limit: undefined,
    });
  });

  it('checkTitleUniqueness delegates to service with optional excludeResultId', async () => {
    (mockService as any).checkTitleUniqueness = jest
      .fn()
      .mockResolvedValue({ status: 200, response: { isUnique: true } });
    await controller.checkTitleUniqueness('My Title', '42');
    expect((mockService as any).checkTitleUniqueness).toHaveBeenCalledWith(
      'My Title',
      42,
    );
  });

  it('checkTitleUniqueness omits exclude when not a finite number', async () => {
    (mockService as any).checkTitleUniqueness = jest
      .fn()
      .mockResolvedValue({ status: 200, response: { isUnique: true } });
    await controller.checkTitleUniqueness('My Title', 'abc');
    expect((mockService as any).checkTitleUniqueness).toHaveBeenCalledWith(
      'My Title',
      undefined,
    );
  });

  it('getInstitutions delegates to service', async () => {
    const res = await controller.getInstitutions();
    expect(mockService.getAllInstitutions).toHaveBeenCalled();
    expect(res.status).toBe(200);
  });

  it('getNewInstitutionsType delegates with false', async () => {
    await controller.getNewInstitutionsType();
    expect(mockService.getAllInstitutionsType).toHaveBeenCalledWith(false);
  });

  it('getChildlessInstitutionsType delegates', async () => {
    await controller.getChildlessInstitutionsType();
    expect(mockService.getChildlessInstitutionTypes).toHaveBeenCalled();
  });

  it('getLegacyInstitutionsType delegates with true', async () => {
    await controller.getLegacyInstitutionsType();
    expect(mockService.getAllInstitutionsType).toHaveBeenCalledWith(true);
  });

  it('getAllInstitutionsType delegates without args', async () => {
    await controller.getAllInstitutionsType();
    expect(mockService.getAllInstitutionsType).toHaveBeenCalled();
  });

  it('mapResultLegacy passes dto and user', async () => {
    const dto = { legacy_id: 1 } as any;
    await controller.mapResultLegacy(dto, user);
    expect(mockService.mapResultLegacy).toHaveBeenCalledWith(dto, user);
  });

  it('createGeneralInformation delegates with dto and user', async () => {
    const dto = { result_id: 2 } as any;
    await controller.createGeneralInformation(dto, user);
    expect(mockService.createResultGeneralInformation).toHaveBeenCalledWith(
      dto,
      user,
    );
  });

  it('getGeneralInformationByResult delegates', async () => {
    await controller.getGeneralInformationByResult(9);
    expect(mockService.getGeneralInformation).toHaveBeenCalledWith(9);
  });

  it('update calls deleteResult with id and user', async () => {
    await controller.update(10, user);
    expect(mockService.deleteResult).toHaveBeenCalledWith(10, user, undefined);
  });

  it('saveGeographic sets result_id, consults the Center-write guard first, then delegates', async () => {
    const dto = { countries: [] } as any;
    await controller.saveGeographic(dto, 11, user);
    expect(mockService.assertGeographyCenterWrite).toHaveBeenCalledWith(
      11,
      user,
    );
    expect(mockService.saveGeoScope).toHaveBeenCalledWith(
      { ...dto, result_id: 11 },
      user,
    );
  });

  // BIL-RTE-T-2 falsifier (b): a denial must stop the write and surface as the thrown exception.
  it('saveGeographic never calls saveGeoScope when the Center-write guard denies', async () => {
    mockService.assertGeographyCenterWrite.mockRejectedValueOnce(
      new ForbiddenException('Result 11 is under Science Program review.'),
    );
    const dto = { countries: [] } as any;

    await expect(controller.saveGeographic(dto, 11, user)).rejects.toThrow(
      ForbiddenException,
    );
    expect(mockService.saveGeoScope).not.toHaveBeenCalled();
  });

  it('getGeographic delegates', async () => {
    await controller.getGeographic(12);
    expect(mockService.getGeoScope).toHaveBeenCalledWith(12);
  });

  it('transformResultCode casts phase and delegates', async () => {
    await controller.transformResultCode(1001, '3');
    expect(mockService.transformResultCode).toHaveBeenCalledWith(1001, 3);
  });

  it('getResultDataForBasicReport delegates', async () => {
    const body = { initDate: '2020-01-01', endDate: '2020-12-31' };
    await controller.getResultDataForBasicReport(body, user);
    expect(mockService.getResultDataForBasicReport).toHaveBeenCalledWith(
      body,
      user,
    );
  });

  it('createVersion calls service and returns ok', async () => {
    const res = controller.createVersion(13, user);
    expect(mockService.versioningResultsById).toHaveBeenCalledWith(13, user);
    expect(res).toBe('ok');
  });

  it('getCentersByResultId delegates', async () => {
    await controller.getCentersByResultId(14);
    expect(mockService.getCenters).toHaveBeenCalledWith(14);
  });

  // P2-3157 AC4
  it('getBilateralReviewHistory delegates', async () => {
    await controller.getBilateralReviewHistory(77);
    expect(mockService.getBilateralReviewHistory).toHaveBeenCalledWith(77);
  });

  it('getScienceProgramProgress parses numeric version', async () => {
    await controller.getScienceProgramProgress(user, '34');
    expect(mockService.getScienceProgramProgress).toHaveBeenCalledWith(
      user,
      34,
    );
  });

  it('getScienceProgramProgress passes undefined when version is invalid', async () => {
    mockService.getScienceProgramProgress.mockClear();
    await controller.getScienceProgramProgress(user, 'invalid');
    expect(mockService.getScienceProgramProgress).toHaveBeenCalledWith(
      user,
      undefined,
    );
  });
  /**
   * P2-3420 / P2-3421 — the single catalogue route behind the "link to a QA'd Innovation
   * Development result" dropdown. Both W1/W2 creation surfaces consume THIS one.
   */
  it("exposes the QA'd Innovation Development catalogue without touching the legacy innov-use route", async () => {
    await controller.getQaInnovationDevelopmentResults();

    expect(mockService.getQaInnovationDevelopmentResults).toHaveBeenCalled();
  });

  // @akili-spec bilateral/replicated-innovations-2026-pa/center-overview-w3-scope CWS-R-1
  describe('getBilateralCenterResults scope (CWS-R-1)', () => {
    it('passes the bilateral scope flag only for the exact value "bilateral"', async () => {
      await controller.getBilateralCenterResults(
        'CIP',
        '8',
        undefined,
        'bilateral',
      );

      expect(mockService.getBilateralCenterResults).toHaveBeenCalledWith(
        'CIP',
        '8',
        false,
        true,
      );
    });

    it('treats an unknown scope value as no scope', async () => {
      await controller.getBilateralCenterResults('CIP', '8', undefined, 'foo');
      await controller.getBilateralCenterResults(
        'CIP',
        '8',
        undefined,
        'Bilateral',
      );

      expect(mockService.getBilateralCenterResults).toHaveBeenNthCalledWith(
        1,
        'CIP',
        '8',
        false,
        false,
      );
      expect(mockService.getBilateralCenterResults).toHaveBeenNthCalledWith(
        2,
        'CIP',
        '8',
        false,
        false,
      );
    });

    it('keeps includeProjectTagging and the scope independent, and both off by default', async () => {
      await controller.getBilateralCenterResults('CIP', '8', 'true');
      await controller.getBilateralCenterResults('CIP', '8');

      expect(mockService.getBilateralCenterResults).toHaveBeenNthCalledWith(
        1,
        'CIP',
        '8',
        true,
        false,
      );
      expect(mockService.getBilateralCenterResults).toHaveBeenNthCalledWith(
        2,
        'CIP',
        '8',
        false,
        false,
      );
    });
  });
});

/**
 * P2-3498 — `GET results/get/:id` declared `@Param('id') id: number` with no pipe, so the path
 * segment reached `result.repository.ts` `getResultById` as whatever string the URL carried. The
 * repository now binds it; this is the other half — the value is a number before it ever gets
 * there, and a non-numeric id is refused at the door with a 400 instead of travelling on.
 *
 * Only this route is piped: it is the one the ticket proved. The controller had zero
 * `ParseIntPipe` uses, and adding them everywhere would be the sweep the ticket rules out.
 */
describe('ResultsController — the id path parameter is parsed (P2-3498)', () => {
  /** Nest keeps per-handler parameter decorators (and their pipes) in this metadata key. */
  const pipesFor = (handler: string) => {
    const args =
      Reflect.getMetadata(ROUTE_ARGS_METADATA, ResultsController, handler) ??
      {};
    return Object.values(args).flatMap((arg: any) => arg?.pipes ?? []);
  };

  it('wires ParseIntPipe onto the id of GET results/get/:id', () => {
    expect(pipesFor('findResultById')).toContain(ParseIntPipe);
  });

  it('refuses a path segment that is not a number, instead of passing it down', async () => {
    const pipe = new ParseIntPipe();
    const meta = { type: 'param' as const, data: 'id' };

    // This is the string that used to be concatenated into the SQL.
    await expect(
      pipe.transform('1 OR 1=1 UNION SELECT 1 -- ', meta),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(pipe.transform('abc', meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('still lets a real numeric id through, as a number', async () => {
    const pipe = new ParseIntPipe();

    await expect(
      pipe.transform('1234', { type: 'param', data: 'id' }),
    ).resolves.toBe(1234);
  });
});
