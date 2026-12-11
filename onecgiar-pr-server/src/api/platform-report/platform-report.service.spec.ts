import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import axios from 'axios';
import { EMPTY, NEVER, defer, map, mergeMap, throwError, timer } from 'rxjs';
import { PlatformReportService } from './platform-report.service';
import { PlatformReportRepository } from './repositories/platform-report.repository';
import { PlatformReportEnum } from './entities/platform-report.enum';
import { ResultRepository } from '../results/result.repository';
import { Version } from '../versioning/entities/version.entity';
import { HandlersError } from '../../shared/handlers/error.utils';

/**
 * PLAT-T-1 regression spec for the PDF flow of `getFullResultReportByResultCode`
 * (bugfix/platform-report-pdf-key-leak, PLAT-R-1..3, judgment I-1..I-7).
 * The key below is a fake literal; no real credential is read or printed here.
 */
const KEY = 'test-key-DO-NOT-LEAK-1234';
const PDF_URL = 'https://bucket.s3.amazonaws.com/f.pdf';
const TEXT_502 = 'The PDF could not be generated. Please try again later.';
const TEXT_504 = 'The PDF took too long to generate. Please try again later.';
const TEXT_500 = 'INTERNAL_SERVER_ERROR';
const FORBIDDEN_KEYS = ['headers', 'config', 'request'];

/** Credential-bearing error object, shaped like a transport (axios-style) failure. */
const credentialError = () => ({
  apiKey: KEY,
  config: { headers: { 'X-API-Key': KEY } },
  request: {},
  message: 'x',
});

/**
 * Walks `value` and throws when it finds the fake key in any string, Error
 * message/stack or key name, or a forbidden transport key (headers/config/request).
 */
function deepScan(
  value: unknown,
  path = '$',
  seen: WeakSet<object> = new WeakSet(),
): void {
  if (typeof value === 'string') {
    if (value.includes(KEY)) {
      throw new Error(`deepScan: key found at ${path}`);
    }
    return;
  }
  if (value === null || typeof value !== 'object') return;
  if (seen.has(value)) return;
  seen.add(value);
  if (value instanceof Error) {
    deepScan(value.message, `${path}.message`, seen);
    deepScan(value.stack, `${path}.stack`, seen);
  }
  for (const k of Object.getOwnPropertyNames(value)) {
    if (FORBIDDEN_KEYS.includes(k)) {
      throw new Error(`deepScan: forbidden key "${k}" at ${path}`);
    }
    deepScan(k, `${path}.<key>`, seen);
    deepScan((value as any)[k], `${path}.${k}`, seen);
  }
}

describe('PlatformReportService (PDF flow)', () => {
  let service: PlatformReportService;
  let client: { send: jest.Mock; emit: jest.Mock; connect: jest.Mock };
  let platformReportRepo: {
    findOne: jest.Mock;
    getDataFromProcedure: jest.Mock;
    getContributorsRawRows: jest.Mock;
  };
  let resultRepo: { find: jest.Mock; findOne: jest.Mock };
  let versionRepo: { findOne: jest.Mock };

  let errorSpy: jest.SpyInstance;
  let warnSpy: jest.SpyInstance;
  let logSpy: jest.SpyInstance;
  let verboseSpy: jest.SpyInstance;
  let debugSpy: jest.SpyInstance;
  let fatalSpy: jest.SpyInstance;
  let consoleLogSpy: jest.SpyInstance;
  let consoleErrorSpy: jest.SpyInstance;
  let axiosPostSpy: jest.SpyInstance;

  const savedEnv: Record<string, string | undefined> = {};
  const ENV = {
    MICROSERVICE_API_KEY: KEY,
    AWS_BUCKET_NAME: 'test-bucket',
    MS_FM_URL: 'http://fm.invalid/',
    FRONT_END_PDF_ENDPOINT: 'http://front.invalid/',
  };

  beforeAll(() => {
    for (const [k, v] of Object.entries(ENV)) {
      savedEnv[k] = process.env[k];
      process.env[k] = v;
    }
  });

  afterAll(() => {
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  /** Deferred (asynchronous) reply, never a synchronous `of()`. */
  const replyWith = (value: unknown) =>
    client.send.mockReturnValue(timer(1).pipe(map(() => value)));
  const rejectWith = (err: unknown) =>
    client.send.mockReturnValue(
      timer(1).pipe(mergeMap(() => throwError(() => err))),
    );

  const setPortfolio = (acronym: string) =>
    versionRepo.findOne.mockResolvedValue({ obj_portfolio: { acronym } });

  const run = (
    report: PlatformReportEnum = PlatformReportEnum.FULL_RESULT_REPORT,
  ) =>
    service.getFullResultReportByResultCode('123', '2', report) as Promise<any>;

  const asText = (a: unknown) => {
    if (typeof a === 'string') return a;
    try {
      return JSON.stringify(a);
    } catch {
      return '[unserializable]';
    }
  };
  const errorCalls = () => [
    ...errorSpy.mock.calls,
    ...consoleErrorSpy.mock.calls,
  ];
  const errorLines = () =>
    errorCalls().map((args) => args.map(asText).join(' '));
  /**
   * Walks the RAW arguments (not a JSON.stringify of them, which would hide a
   * real CR/LF as the two characters backslash+n) and throws on any string,
   * key name or Error message/stack that contains CR or LF.
   */
  const assertNoCrLf = (
    value: unknown,
    path = 'arg',
    seen: WeakSet<object> = new WeakSet(),
  ): void => {
    if (typeof value === 'string') {
      if (/[\r\n]/.test(value)) {
        throw new Error(`raw CR/LF found at ${path}`);
      }
      return;
    }
    if (value === null || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    if (value instanceof Error) {
      assertNoCrLf(value.message, `${path}.message`, seen);
      assertNoCrLf(value.stack, `${path}.stack`, seen);
    }
    for (const k of Object.getOwnPropertyNames(value)) {
      assertNoCrLf(k, `${path}.<key>`, seen);
      assertNoCrLf((value as any)[k], `${path}.${k}`, seen);
    }
  };
  const scanEverything = (result: unknown) => {
    for (const spy of [
      errorSpy,
      warnSpy,
      logSpy,
      verboseSpy,
      debugSpy,
      fatalSpy,
      consoleLogSpy,
      consoleErrorSpy,
    ]) {
      for (const args of spy.mock.calls) deepScan(args, 'spyArgs');
    }
    deepScan(result, 'result');
  };

  beforeEach(async () => {
    client = {
      send: jest.fn(),
      emit: jest.fn(() => defer(() => timer(1))),
      connect: jest.fn(() => Promise.resolve()),
    };
    platformReportRepo = {
      findOne: jest.fn().mockResolvedValue({
        id: 1,
        function_data_name: 'fn_report',
        template_object: { template: '<html></html>' },
      }),
      getDataFromProcedure: jest.fn().mockResolvedValue([
        {
          result: {
            generation_date_footer: 'today',
            generation_date_filename: '20261211',
            portfolio_acronym: 'PORT',
            result_name: 'A result',
          },
        },
      ]),
      getContributorsRawRows: jest.fn().mockResolvedValue([]),
    };
    resultRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest
        .fn()
        .mockResolvedValue({ source: 'Result', result_type_id: 1 }),
    };
    versionRepo = { findOne: jest.fn() };
    setPortfolio('P22'); // legacy by default

    errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    verboseSpy = jest.spyOn(Logger.prototype, 'verbose').mockImplementation();
    debugSpy = jest.spyOn(Logger.prototype, 'debug').mockImplementation();
    fatalSpy = jest.spyOn(Logger.prototype, 'fatal').mockImplementation();
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
    // No real network: the (old) File Management confirmation call always fails.
    axiosPostSpy = jest
      .spyOn(axios, 'post')
      .mockRejectedValue(new Error('network disabled in test'));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformReportService,
        HandlersError,
        { provide: PlatformReportRepository, useValue: platformReportRepo },
        { provide: ResultRepository, useValue: resultRepo },
        { provide: getRepositoryToken(Version), useValue: versionRepo },
        { provide: 'REPORT_SERVICE', useValue: client },
      ],
    }).compile();
    service = module.get(PlatformReportService);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe('deepScan harness (must be able to fail)', () => {
    it('flags the key in a nested string, a key name and an Error message', () => {
      expect(() => deepScan({ a: [{ b: `x ${KEY} y` }] })).toThrow(/key found/);
      expect(() => deepScan({ [KEY]: 1 })).toThrow(/key found/);
      expect(() => deepScan(new Error(`boom ${KEY}`))).toThrow(/key found/);
    });
    it('flags headers / config / request keys and passes clean values', () => {
      for (const k of FORBIDDEN_KEYS) {
        expect(() => deepScan({ deep: { [k]: 1 } })).toThrow(/forbidden key/);
      }
      expect(() =>
        deepScan({ status: 502, message: 'ok', response: { error: true } }),
      ).not.toThrow();
    });
  });

  describe('assertNoCrLf harness (must be able to fail)', () => {
    it('flags a raw newline that JSON.stringify would hide', () => {
      const logged = { message: 'a\nb' };
      expect(asText(logged)).not.toMatch(/[\r\n]/); // the old check was blind
      expect(() => assertNoCrLf(logged)).toThrow(/CR\/LF/);
      expect(() => assertNoCrLf(['x', { y: 'p\rq' }])).toThrow(/CR\/LF/);
      expect(() => assertNoCrLf(['one line', { m: 'ok' }])).not.toThrow();
    });
  });

  describe('legacy flow', () => {
    it.each([
      ['FULL_RESULT_REPORT', PlatformReportEnum.FULL_RESULT_REPORT],
      ['FULL_IPSR_REPORT', PlatformReportEnum.FULL_IPSR_REPORT],
    ])('L1 success via request/reply (%s)', async (_n, report) => {
      replyWith(PDF_URL);
      const result = await run(report);

      expect(client.send).toHaveBeenCalledTimes(1);
      const [pattern, payload] = client.send.mock.calls[0];
      expect(pattern).toBe('pdf.generate');
      expect(Object.keys(payload).sort()).toEqual([
        'apiKey',
        'bucketName',
        'data',
        'fileName',
        'options',
        'templateData',
      ]);
      expect(client.emit).not.toHaveBeenCalled();
      expect(axiosPostSpy).not.toHaveBeenCalled();
      expect(result).toEqual({
        pdf: PDF_URL,
        fileName: expect.stringMatching(/^PRMS-Result-123_PORT_20261211\.pdf$/),
      });
    });

    it('L2 no reply within the bound gives 504', async () => {
      jest.useFakeTimers();
      client.send.mockReturnValue(NEVER);
      const promise = run();
      await jest.advanceTimersByTimeAsync(0); // let the flow reach send()
      expect(client.send).toHaveBeenCalledTimes(1);
      await jest.advanceTimersByTimeAsync(55_000 + 1_000);
      const result = await promise;

      expect(result).toBeDefined();
      expect(result).toMatchObject({
        status: 504,
        message: TEXT_504,
        response: { error: true },
      });
    });

    it('L3 RPC rejection gives 502 with the fixed text', async () => {
      rejectWith({ status: 'error', message: 'Internal server error' });
      const result = await run();

      expect(result).toBeDefined();
      expect(result).toMatchObject({ status: 502, message: TEXT_502 });
    });

    it('L4 credential-bearing rejection: 502, scan clean, one error line', async () => {
      rejectWith(credentialError());
      axiosPostSpy.mockRejectedValue(credentialError());
      const result = await run();

      scanEverything(result);
      expect(result).toMatchObject({ status: 502, message: TEXT_502 });
      expect(errorCalls()).toHaveLength(1);
    });

    it('L4b key and newline inside message/code are redacted and collapsed', async () => {
      const bad = {
        status: 'error',
        message: `bad ${KEY}\nsecond line`,
        code: KEY,
      };
      rejectWith(bad);
      axiosPostSpy.mockRejectedValue(bad);
      const result = await run();

      expect(result).toMatchObject({ status: 502 });
      const lines = errorLines();
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain('***');
      expect(lines[0]).not.toContain(KEY);
      expect(lines[0]).not.toMatch(/[\r\n]/);
      // Raw arguments of the error call(s): no CR/LF in any string.
      expect(() => errorCalls().forEach((a) => assertNoCrLf(a))).not.toThrow();
      scanEverything(result);
    });

    it.each([[''], [null], [42], [{}], ['http://x']])(
      'L5 invalid reply %j gives 502',
      async (reply) => {
        replyWith(reply);
        const result = await run();

        expect(result).toBeDefined();
        expect(result).toMatchObject({ status: 502 });
      },
    );

    it('L6 send completing empty (EmptyError) gives 502', async () => {
      client.send.mockReturnValue(EMPTY);
      const result = await run();

      expect(result).toBeDefined();
      expect(result).toMatchObject({ status: 502 });
    });
  });

  describe('P25 flow', () => {
    beforeEach(() => setPortfolio('P25'));

    it('P1 credential-bearing rejection: 502, scan clean, one error line', async () => {
      rejectWith(credentialError());
      const result = await run();

      scanEverything(result);
      expect(result).toMatchObject({ status: 502, message: TEXT_502 });
      expect(errorCalls()).toHaveLength(1);
    });

    it('P2 success is unchanged and logs neither the reply nor the URL', async () => {
      const reply = { data: { url: PDF_URL } };
      replyWith(reply);
      const result = await run();

      expect(result).toEqual({
        pdf: PDF_URL,
        fileName: expect.stringMatching(/^PRMS-Result-123_PORT_20261211\.pdf$/),
      });
      expect(consoleLogSpy).not.toHaveBeenCalled();
      // No verbose call is required; if one is made it must not carry the URL/reply.
      for (const args of verboseSpy.mock.calls) {
        for (const a of args) {
          expect(typeof a).toBe('string');
          expect(a).not.toContain(PDF_URL);
        }
      }
    });

    it('P3 reply without data.url: 500, remote description neither returned nor logged raw', async () => {
      const description = `remote ${KEY} text`;
      replyWith({ description });
      const result = await run();

      expect(result).toMatchObject({ status: 500 });
      expect(typeof result.message).toBe('string');
      expect(result.message).not.toBe(description);
      // The remote description must reach neither client-visible field,
      // raw or redacted.
      for (const field of [result.message, asText(result.response)]) {
        expect(field).not.toContain('remote');
        expect(field).not.toContain('***');
      }
      scanEverything(result);
      const lines = errorLines();
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain('***');
    });
  });

  describe('other failures', () => {
    it('O1 procedure internal_error gives 500 with its message and one error line', async () => {
      platformReportRepo.getDataFromProcedure.mockResolvedValue([
        { result: { internal_error: 'boom' } },
      ]);
      const result = await run();

      expect(result).toMatchObject({ status: 500, message: 'boom' });
      expect(errorCalls()).toHaveLength(1);
    });

    it('O2 repository error gives 500 with the fixed text and one error line', async () => {
      platformReportRepo.findOne.mockRejectedValue(new Error('db down'));
      const result = await run();

      expect(result).toMatchObject({ status: 500, message: TEXT_500 });
      expect(errorCalls()).toHaveLength(1);
    });

    it('O3 internal throw with status outside 400-599 gives 500', async () => {
      resultRepo.findOne.mockRejectedValue({ status: 200, message: 'x' });
      const result = await run();

      expect(result).toMatchObject({ status: 500, message: TEXT_500 });
    });
  });
});
