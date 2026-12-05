import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, HttpStatus, Logger } from '@nestjs/common';
import { ReportingFullMetadataExportService } from './reporting-full-metadata-export.service';
import { ResultsService } from '../results.service';
import { EmailNotificationManagementService } from '../../../shared/microservices/email-notification-management/email-notification-management.service';
import { ReportingMetadataExportQueuePublisherService } from '../../../shared/microservices/reporting-metadata-export-queue/reporting-metadata-export-queue-publisher.service';
import { TemplateRepository } from '../../platform-report/repositories/template.repository';
import { TokenDto } from '../../../shared/globalInterfaces/token.dto';
import ExcelJS from 'exceljs';

jest.mock('aws-sdk', () => {
  const putObject = jest.fn().mockReturnValue({
    promise: jest.fn().mockResolvedValue({}),
  });
  const getSignedUrl = jest.fn(
    () => 'https://example-bucket.s3.amazonaws.com/signed',
  );
  const S3 = jest.fn().mockImplementation(() => ({
    putObject,
    getSignedUrl,
  }));
  return { S3 };
});

async function flushBackgroundJobs(): Promise<void> {
  await new Promise<void>((r) => setImmediate(r));
  await new Promise<void>((r) => setImmediate(r));
  await Promise.resolve();
}

async function waitForTerminalJob(
  getJob: () => ReturnType<ReportingFullMetadataExportService['getJob']> | null,
  timeoutMs = 10000,
): Promise<ReturnType<ReportingFullMetadataExportService['getJob']>> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const job = getJob();
    if (job?.status === 'completed' || job?.status === 'failed') {
      return job;
    }
    await new Promise<void>((r) => setImmediate(r));
    await Promise.resolve();
  }
  return getJob();
}

function okReport<T>(response: T) {
  return {
    status: HttpStatus.OK,
    message: 'Successful response',
    response,
  };
}

describe('ReportingFullMetadataExportService', () => {
  let service: ReportingFullMetadataExportService;
  let resultsService: jest.Mocked<
    Pick<
      ResultsService,
      'getResultDataForBasicReport' | 'getP25ExcelRowsByResultCodes'
    >
  >;
  let emailService: jest.Mocked<
    Pick<EmailNotificationManagementService, 'sendEmail'>
  >;
  let queuePublisher: jest.Mocked<
    Pick<
      ReportingMetadataExportQueuePublisherService,
      'isEnabled' | 'publishExportJob'
    >
  >;
  let templateRepository: jest.Mocked<Pick<TemplateRepository, 'findOne'>>;

  const user: TokenDto = {
    id: 42,
    email: 'user@test.org',
    first_name: 'Test',
    last_name: 'User',
  };

  const savedBucket = process.env.AWS_BUCKET_NAME_EXPORT;
  const savedMaxRows = process.env.RESULT_METADATA_EXPORT_MAX_ROWS;
  const savedP25Years = process.env.RESULT_FULL_METADATA_P25_PHASE_YEARS;
  const savedSender = process.env.EMAIL_SENDER;

  beforeEach(async () => {
    jest.clearAllMocks();

    process.env.AWS_BUCKET_NAME_EXPORT = 'test-bucket';
    delete process.env.RESULT_METADATA_EXPORT_MAX_ROWS;
    delete process.env.RESULT_FULL_METADATA_P25_PHASE_YEARS;
    delete process.env.EMAIL_SENDER;

    resultsService = {
      getResultDataForBasicReport: jest.fn(),
      getP25ExcelRowsByResultCodes: jest.fn(),
    };

    emailService = {
      sendEmail: jest.fn(),
    };

    queuePublisher = {
      isEnabled: jest.fn().mockReturnValue(false),
      publishExportJob: jest.fn(),
    };

    templateRepository = {
      findOne: jest.fn().mockResolvedValue(null),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportingFullMetadataExportService,
        { provide: ResultsService, useValue: resultsService },
        {
          provide: EmailNotificationManagementService,
          useValue: emailService,
        },
        {
          provide: ReportingMetadataExportQueuePublisherService,
          useValue: queuePublisher,
        },
        { provide: TemplateRepository, useValue: templateRepository },
      ],
    }).compile();

    service = module.get(ReportingFullMetadataExportService);

    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    if (savedBucket === undefined) delete process.env.AWS_BUCKET_NAME_EXPORT;
    else process.env.AWS_BUCKET_NAME_EXPORT = savedBucket;
    if (savedMaxRows === undefined)
      delete process.env.RESULT_METADATA_EXPORT_MAX_ROWS;
    else process.env.RESULT_METADATA_EXPORT_MAX_ROWS = savedMaxRows;
    if (savedP25Years === undefined)
      delete process.env.RESULT_FULL_METADATA_P25_PHASE_YEARS;
    else process.env.RESULT_FULL_METADATA_P25_PHASE_YEARS = savedP25Years;
    if (savedSender === undefined) delete process.env.EMAIL_SENDER;
    else process.env.EMAIL_SENDER = savedSender;
  });

  describe('getJob', () => {
    it('returns null when job belongs to another user', async () => {
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([
          {
            result_code: 1,
            version_id: 1,
            phase_year: 2024,
            result_type: 'X',
          },
        ]),
      );

      const { jobId } = service.enqueueExport({}, user);
      await flushBackgroundJobs();

      expect(service.getJob(jobId, 999)).toBeNull();
    });

    it('returns a copy of the job for the owner', () => {
      queuePublisher.isEnabled.mockReturnValue(true);
      queuePublisher.publishExportJob.mockImplementation(() => undefined);

      const { jobId } = service.enqueueExport({}, user);
      const job = service.getJob(jobId, user.id);

      expect(job).not.toBeNull();
      expect(job?.userId).toBe(user.id);
      expect(job?.status).toBe('queued');

      if (job) {
        job.status = 'completed';
      }
      const again = service.getJob(jobId, user.id);
      expect(again?.status).toBe('queued');
    });
  });

  describe('enqueueExport', () => {
    it('publishes to queue when publisher is enabled', () => {
      queuePublisher.isEnabled.mockReturnValue(true);

      const { jobId } = service.enqueueExport({ searchText: 'x' }, user);

      expect(queuePublisher.publishExportJob).toHaveBeenCalledWith({
        jobId,
        filters: { searchText: 'x' },
        user: {
          id: user.id,
          email: user.email,
          first_name: user.first_name,
          last_name: user.last_name,
        },
      });
    });

    // @akili-spec changes/complete-metadata-export/program-full-export (PFE-R-4 / PFE-S-4.2)
    describe('resultIds', () => {
      it.each([
        ['a non-integer', [1.5]],
        ['a string entry', ['x']],
        ['zero', [0]],
        ['a negative id', [-3]],
        [
          'more than 5,000 entries',
          Array.from({ length: 5001 }, (_, i) => i + 1),
        ],
      ])('throws BadRequestException up front for %s (queue on)', (_l, ids) => {
        queuePublisher.isEnabled.mockReturnValue(true);

        expect(() =>
          service.enqueueExport({ resultIds: ids as any }, user),
        ).toThrow(BadRequestException);

        expect(queuePublisher.publishExportJob).not.toHaveBeenCalled();
      });

      it('throws up front without scheduling inline work (queue off)', async () => {
        expect(() =>
          service.enqueueExport({ resultIds: [0] as any }, user),
        ).toThrow(BadRequestException);
        await flushBackgroundJobs();

        expect(
          resultsService.getResultDataForBasicReport,
        ).not.toHaveBeenCalled();
      });

      it('does not register a job when the request is invalid', () => {
        expect(() =>
          service.enqueueExport({ resultIds: ['x'] as any }, user),
        ).toThrow(BadRequestException);
        expect((service as any)._jobs.size).toBe(0);
      });

      it('carries a valid resultIds list in the RMQ job payload', () => {
        queuePublisher.isEnabled.mockReturnValue(true);

        const { jobId } = service.enqueueExport({ resultIds: [7, 9] }, user);

        expect(queuePublisher.publishExportJob).toHaveBeenCalledTimes(1);
        const payload = queuePublisher.publishExportJob.mock.calls[0][0];
        expect(payload.jobId).toBe(jobId);
        expect(payload.filters.resultIds).toEqual([7, 9]);
      });

      it('reaches getResultDataForBasicReport with the ids (inline path)', async () => {
        resultsService.getResultDataForBasicReport.mockResolvedValue(
          okReport([
            {
              result_code: 1,
              version_id: 1,
              phase_year: 2024,
              result_type: 'X',
            },
          ]),
        );

        service.enqueueExport({ resultIds: [7, 9] }, user);
        await flushBackgroundJobs();

        expect(
          resultsService.getResultDataForBasicReport,
        ).toHaveBeenCalledTimes(1);
        expect(
          resultsService.getResultDataForBasicReport.mock.calls[0][0].resultIds,
        ).toEqual([7, 9]);
      });

      it('lets an absent or empty resultIds through unchanged', () => {
        queuePublisher.isEnabled.mockReturnValue(true);

        service.enqueueExport({}, user);
        service.enqueueExport({ resultIds: [] }, user);

        expect(queuePublisher.publishExportJob).toHaveBeenCalledTimes(2);
      });
    });

    it('runs inline via setImmediate when queue disabled', async () => {
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([
          {
            result_code: 1,
            version_id: 1,
            phase_year: 2024,
            result_type: 'X',
          },
        ]),
      );

      service.enqueueExport({}, user);
      await flushBackgroundJobs();

      expect(resultsService.getResultDataForBasicReport).toHaveBeenCalled();
      expect(queuePublisher.publishExportJob).not.toHaveBeenCalled();
    });
  });

  describe('executeQueuedExportJob', () => {
    it('runs export for an existing job id (consumer path)', async () => {
      queuePublisher.isEnabled.mockReturnValue(true);
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([
          {
            result_code: 100,
            version_id: 1,
            phase_year: 2024,
            result_type: 'Legacy',
          },
        ]),
      );

      const { jobId } = service.enqueueExport({}, user);

      await service.executeQueuedExportJob({
        jobId,
        filters: {},
        user: {
          id: user.id,
          email: user.email,
          first_name: user.first_name,
          last_name: user.last_name,
        },
      });

      expect(resultsService.getResultDataForBasicReport).toHaveBeenCalledWith(
        {},
        expect.objectContaining({ id: user.id, email: user.email }),
      );
    });

    it('re-throws error when export fails', async () => {
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([]),
      );

      const { jobId } = service.enqueueExport({}, user);

      await expect(
        service.executeQueuedExportJob({
          jobId,
          filters: {},
          user: {
            id: user.id,
            email: user.email,
            first_name: user.first_name,
            last_name: user.last_name,
          },
        }),
      ).rejects.toThrow('No results match the current filters.');
    });

    it('processes job when consumer instance has no prior enqueue (multi-instance RMQ)', async () => {
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([
          {
            result_code: 100,
            version_id: 1,
            phase_year: 2024,
            result_type: 'Legacy',
          },
        ]),
      );

      const jobId = 'cross-instance-job-id';

      await service.executeQueuedExportJob({
        jobId,
        filters: {},
        user: {
          id: user.id,
          email: user.email,
          first_name: user.first_name,
          last_name: user.last_name,
        },
      });

      expect(resultsService.getResultDataForBasicReport).toHaveBeenCalled();
      const job = service.getJob(jobId, user.id);
      expect(job?.status).toBe('completed');
      expect(emailService.sendEmail).toHaveBeenCalled();
    });
  });

  describe('export pipeline (non-P25)', () => {
    it('marks job failed when no rows returned', async () => {
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([]),
      );

      const { jobId } = service.enqueueExport({}, user);
      await flushBackgroundJobs();

      const job = service.getJob(jobId, user.id);
      expect(job?.status).toBe('failed');
      expect(job?.errorMessage).toContain('No results match');
    });

    it('completes legacy export and sends email', async () => {
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([
          {
            result_code: 100,
            version_id: 1,
            phase_year: 2024,
            result_type: 'Innovation Use',
            title: 'T',
          },
        ]),
      );

      const { jobId } = service.enqueueExport({}, user);
      await flushBackgroundJobs();

      const job = await waitForTerminalJob(() =>
        service.getJob(jobId, user.id),
      );
      expect(job?.status).toBe('completed');
      expect(job?.rowCount).toBe(1);
      expect(job?.fileName).toMatch(/\.xlsx$/);
      expect(emailService.sendEmail).toHaveBeenCalled();
    });
  });

  describe('export pipeline (P25)', () => {
    beforeEach(() => {
      process.env.RESULT_FULL_METADATA_P25_PHASE_YEARS = '2025';
    });

    it('uses getP25ExcelRowsByResultCodes when phase_year is P25', async () => {
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([
          {
            results_id: 20,
            result_code: 200,
            version_id: 2,
            phase_year: 2025,
            result_type: 'X',
          },
        ]),
      );
      resultsService.getP25ExcelRowsByResultCodes.mockResolvedValue(
        okReport([
          {
            results_id: 20,
            result_code: 200,
            result_type: 'Policy change',
            phase_name: 'P',
            portfolio_acronym: 'PA',
            result_level: 'L',
            submission_status: 'S',
            title: 'Title',
            result_description: 'D',
            primary_submitter_acronym: 'PS',
          },
        ]),
      );

      const { jobId } = service.enqueueExport({}, user);
      await flushBackgroundJobs();

      expect(resultsService.getP25ExcelRowsByResultCodes).toHaveBeenCalledWith([
        200,
      ]);
      const job = await waitForTerminalJob(() =>
        service.getJob(jobId, user.id),
      );
      expect(job?.status).toBe('completed');
    });
  });

  // @akili-spec changes/complete-metadata-export/lead-center
  describe('Lead Center column (REL-R-2, REL-R-3)', () => {
    /** Captures every worksheet the job builds, returning header + data rows per sheet. */
    function captureSheets(): () => unknown[][][] {
      const sheets: ExcelJS.Worksheet[] = [];
      const original = ExcelJS.Workbook.prototype.addWorksheet;
      jest
        .spyOn(ExcelJS.Workbook.prototype, 'addWorksheet')
        .mockImplementation(function (this: ExcelJS.Workbook, ...args) {
          const sheet = original.apply(this, args as never);
          sheets.push(sheet);
          return sheet;
        });
      return () =>
        sheets.map((sheet) => {
          const rows: unknown[][] = [];
          sheet.eachRow((row) => rows.push((row.values as unknown[]).slice(1)));
          return rows;
        });
    }

    function p25ViewRow(resultsId: number) {
      return {
        results_id: resultsId,
        result_code: 9001,
        result_type: 'Policy change',
        result_type_id: 1,
        phase_name: 'P',
        portfolio_acronym: 'PA',
        result_level: 'L',
        submission_status: 'S',
        title: `Title ${resultsId}`,
        result_description: 'D',
        primary_submitter_acronym: 'PS',
      };
    }

    function basicRow(resultsId: number, lead: string | null) {
      return {
        results_id: resultsId,
        result_code: 9001,
        version_id: resultsId,
        phase_year: 2025,
        result_type: 'X',
        lead_center: lead,
      };
    }

    function leadValues(rows: unknown[][]): Record<string, unknown> {
      const header = rows[0];
      const leadIdx = header.indexOf('Lead Center');
      const titleIdx = header.indexOf('Title');
      return Object.fromEntries(
        rows.slice(1).map((r) => [r[titleIdx], r[leadIdx]]),
      );
    }

    beforeEach(() => {
      process.env.RESULT_FULL_METADATA_P25_PHASE_YEARS = '2025';
    });

    it('S-2.1: each P25 row gets the lead of its own results_id, even when result_code repeats', async () => {
      const read = captureSheets();
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([basicRow(1, 'CIP'), basicRow(2, 'IRRI')]),
      );
      resultsService.getP25ExcelRowsByResultCodes.mockResolvedValue(
        okReport([p25ViewRow(1), p25ViewRow(2)]),
      );

      const { jobId } = service.enqueueExport(
        { selectedColumns: ['lead_center'] } as never,
        user,
      );
      await flushBackgroundJobs();
      const job = await waitForTerminalJob(() =>
        service.getJob(jobId, user.id),
      );

      expect(job?.status).toBe('completed');
      const sheet = read().find((rows) => rows[0]?.includes('Lead Center'));
      expect(sheet).toBeDefined();
      expect(leadValues(sheet as unknown[][])).toEqual({
        'Title 1': 'CIP',
        'Title 2': 'IRRI',
      });
    });

    it('S-2.1 BUT: a view row whose results_id has no basic row is not written, so it never takes the lead of the same code', async () => {
      const read = captureSheets();
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([basicRow(1, 'CIP')]),
      );
      resultsService.getP25ExcelRowsByResultCodes.mockResolvedValue(
        okReport([p25ViewRow(1), p25ViewRow(2)]),
      );

      const { jobId } = service.enqueueExport(
        { selectedColumns: ['lead_center'] } as never,
        user,
      );
      await flushBackgroundJobs();
      await waitForTerminalJob(() => service.getJob(jobId, user.id));

      const sheet = read().find((rows) => rows[0]?.includes('Lead Center'));
      expect(sheet).toBeDefined();
      expect(leadValues(sheet as unknown[][])).toEqual({
        'Title 1': 'CIP',
      });
    });

    // @akili-spec changes/complete-metadata-export/program-full-export
    it('PFE-R-2 S-2.1: a view row of another version of a requested code (results_id not in the basic rows) is not written', async () => {
      const read = captureSheets();
      // Both view rows share result_code 9001 (as 347 -> 11009 / 11811 on dev);
      // only results_id 2 is among the requested (basic) rows.
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([basicRow(2, 'IRRI')]),
      );
      resultsService.getP25ExcelRowsByResultCodes.mockResolvedValue(
        okReport([p25ViewRow(1), p25ViewRow(2)]),
      );

      const { jobId } = service.enqueueExport(
        { selectedColumns: ['lead_center'] } as never,
        user,
      );
      await flushBackgroundJobs();
      const job = await waitForTerminalJob(() =>
        service.getJob(jobId, user.id),
      );

      expect(job?.status).toBe('completed');
      expect(job?.rowCount).toBe(1);
      const sheet = read().find((rows) => rows[0]?.includes('Title'));
      expect(sheet).toBeDefined();
      expect((sheet as unknown[][]).length).toBe(2); // header + the id-2 row
      expect(leadValues(sheet as unknown[][])).toEqual({ 'Title 2': 'IRRI' });
    });

    // @akili-spec changes/complete-metadata-export/program-full-export
    it('PFE-R-2 S-2.1: when no view row holds a requested version the job fails with the ACKed validation message, not the requeued one', async () => {
      // The view returns rows for the code, but only for versions 1 and 2;
      // the basic rows ask for version 3 (e.g. a carried-over result of a phase the view lacks).
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([basicRow(3, 'CIP')]),
      );
      resultsService.getP25ExcelRowsByResultCodes.mockResolvedValue(
        okReport([p25ViewRow(1), p25ViewRow(2)]),
      );

      const { jobId } = service.enqueueExport(
        { selectedColumns: ['lead_center'] } as never,
        user,
      );
      await flushBackgroundJobs();
      const job = await waitForTerminalJob(() =>
        service.getJob(jobId, user.id),
      );

      expect(job?.status).toBe('failed');
      expect(job?.errorMessage).toBe(
        'No rows were returned from the P25 Excel view for the selected filters.',
      );
    });

    it('S-2.2: without lead_center in selectedColumns there is no Lead Center header', async () => {
      const read = captureSheets();
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([basicRow(1, 'CIP')]),
      );
      resultsService.getP25ExcelRowsByResultCodes.mockResolvedValue(
        okReport([p25ViewRow(1)]),
      );

      const { jobId } = service.enqueueExport({}, user);
      await flushBackgroundJobs();
      const job = await waitForTerminalJob(() =>
        service.getJob(jobId, user.id),
      );

      expect(job?.status).toBe('completed');
      const headers = read().flatMap((rows) => rows[0] ?? []);
      expect(headers).not.toContain('Lead Center');
      expect(headers).toContain('Title');
    });

    it('S-3.1: legacy path exports lead_center as the Lead Center column with its value', async () => {
      const read = captureSheets();
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([
          {
            results_id: 5,
            result_code: 77,
            version_id: 1,
            phase_year: 2024,
            result_type: 'Innovation Use',
            title: 'Legacy T',
            lead_center: 'CIP',
          },
        ]),
      );

      const { jobId } = service.enqueueExport({}, user);
      await flushBackgroundJobs();
      const job = await waitForTerminalJob(() =>
        service.getJob(jobId, user.id),
      );

      expect(job?.status).toBe('completed');
      const sheet = read().find((rows) => rows[0]?.includes('Lead Center'));
      expect(sheet).toBeDefined();
      expect(leadValues(sheet as unknown[][])).toEqual({ 'Legacy T': 'CIP' });
    });
  });

  describe('limits and validation', () => {
    it('fails when row count exceeds RESULT_METADATA_EXPORT_MAX_ROWS', async () => {
      process.env.RESULT_METADATA_EXPORT_MAX_ROWS = '1';
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([
          { result_code: 1, version_id: 1, phase_year: 2024 },
          { result_code: 2, version_id: 1, phase_year: 2024 },
        ]),
      );

      const { jobId } = service.enqueueExport({}, user);
      await flushBackgroundJobs();

      expect(service.getJob(jobId, user.id)?.status).toBe('failed');
      expect(service.getJob(jobId, user.id)?.errorMessage).toContain(
        'Too many results',
      );
    });

    it('fails when mixing P25 and non-P25 phase years', async () => {
      process.env.RESULT_FULL_METADATA_P25_PHASE_YEARS = '2025';
      resultsService.getResultDataForBasicReport.mockResolvedValue(
        okReport([
          { result_code: 1, version_id: 1, phase_year: 2025 },
          { result_code: 2, version_id: 1, phase_year: 2024 },
        ]),
      );

      const { jobId } = service.enqueueExport({}, user);
      await flushBackgroundJobs();

      expect(service.getJob(jobId, user.id)?.errorMessage).toContain(
        'cannot mix P25',
      );
    });
  });
});
