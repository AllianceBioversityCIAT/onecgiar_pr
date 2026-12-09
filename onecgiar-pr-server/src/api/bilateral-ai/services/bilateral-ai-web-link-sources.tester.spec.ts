import * as dns from 'dns';

// Core-module exports are non-configurable, so `jest.spyOn(dns, 'lookup')` cannot attach. The
// guard's real resolver calls `dns.lookup` through this module registry, so a call-through mock
// here counts every lookup the production guard would make (node's own http internals are not
// affected, which is irrelevant: the guarded agent always routes through the guard's resolver).
jest.mock('dns', () => {
  const actual = jest.requireActual('dns');
  return { ...actual, lookup: jest.fn(actual.lookup) };
});
import * as http from 'http';
import { AddressInfo, Server, Socket, createServer } from 'net';
import { Readable } from 'node:stream';
import axios from 'axios';
import { HttpException, Logger } from '@nestjs/common';
import { BilateralAiService } from './bilateral-ai.service';
import {
  BilateralAiWebLinkService,
  FetchAllResult,
  WebLinkGuardPort,
} from './bilateral-ai-web-link.service';
import { BilateralAiEvidenceTransferService } from './bilateral-ai-evidence-transfer.service';
import {
  buildGuardedAgents,
  checkRedirectHop,
  LookupResolver,
} from './web-link/web-link-guard';
import { DraftEvidenceSourceType } from '../entities/draft-evidence.entity';
import { HttpExceptionFilter } from '../../../shared/handlers/error.exception';

/**
 * AKILI Tester suite (backend unit) for spec `bilateral/ai-web-link-sources`.
 * Fills the clauses the author tests do not assert behaviourally. Expected values are inlined
 * from `requirements.md` §7 / §9 at commit bf8fdf3d5 (never read at runtime).
 *   - Editing status id = 1 (`ResultStatusData.Editing`, AWL-AC-7 "the result is in Editing").
 */

const EDITING_STATUS_ID = 1;
const user = {
  id: 42,
  email: 'test@cgiar.org',
  first_name: 'T',
  last_name: 'U',
};
const dto = { project_id: 1, center_id: 7, program_code: 'WLE' };

/** Minimal BilateralAiService harness: every collaborator mocked unless passed in. */
const buildService = (
  opts: {
    webLinkService?: any;
    evidenceTransferService?: any;
    draftEvidenceRepository?: any;
  } = {},
) => {
  const jobQueryBuilder = {
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue([]),
    getCount: jest.fn().mockResolvedValue(0),
  };
  const jobRepository = {
    create: jest.fn((x) => x),
    save: jest.fn(async (x) => ({ ...x, job_id: 'job-1' })),
    createQueryBuilder: jest.fn(() => jobQueryBuilder),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const draftRepository = {
    findOne: jest.fn().mockResolvedValue({
      id: 5,
      is_discarded: false,
      result_id: 100,
      job: { program_code: null, user_id: 42, center_id: 7 },
      extracted_mds: null,
    }),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const draftEvidenceRepository = opts.draftEvidenceRepository ?? {
    find: jest.fn().mockResolvedValue([]),
    update: jest.fn(),
  };
  const resultRepository = {
    findOneOrFail: jest
      .fn()
      .mockResolvedValue({ id: 100, result_code: 9046, version_id: 36 }),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const queue = {
    isEnabled: jest.fn().mockReturnValue(true),
    publish: jest.fn(),
  };
  const storage = {
    validateSources: jest.fn(),
    uploadFiles: jest.fn().mockResolvedValue([]),
    uploadSnapshots: jest.fn().mockResolvedValue([]),
    getBucketName: jest.fn().mockReturnValue('bucket'),
  };
  const bilateralService = {
    populateResultFromExtractedMds: jest.fn().mockResolvedValue(undefined),
    populateTypeSpecificFromExtractedMds: jest
      .fn()
      .mockResolvedValue(undefined),
    populateInitiativeAndTocFromProgramCode: jest
      .fn()
      .mockResolvedValue(undefined),
  };
  const roleByUserRepository = {
    validationCenterPermissions: jest.fn().mockResolvedValue(1),
    isUserAdmin: jest.fn().mockResolvedValue(false),
  };
  const clarisaInstitutionsRepository = {
    findOne: jest.fn().mockResolvedValue({ id: 7, acronym: 'AfricaRice' }),
  };
  const webLinkService = opts.webLinkService ?? { fetchAll: jest.fn() };
  const evidenceTransferService = opts.evidenceTransferService ?? {
    transferForDraft: jest.fn().mockResolvedValue([]),
  };

  const service = new BilateralAiService(
    jobRepository as any,
    draftRepository as any,
    draftEvidenceRepository as any,
    resultRepository as any,
    {} as any,
    {} as any,
    {} as any,
    queue as any,
    storage as any,
    {} as any,
    bilateralService as any,
    {} as any,
    roleByUserRepository as any,
    { findOne: jest.fn().mockResolvedValue({ code: 'TEST_CENTER' }) } as any,
    clarisaInstitutionsRepository as any,
    {} as any,
    {} as any,
    {} as any,
    evidenceTransferService as any,
    { wake: jest.fn() } as any,
    webLinkService as any,
  );
  return {
    service,
    jobRepository,
    jobQueryBuilder,
    draftRepository,
    resultRepository,
    queue,
    storage,
    webLinkService,
  };
};

const captureLogs = () => {
  const lines: string[] = [];
  for (const m of ['log', 'warn', 'error', 'debug', 'verbose'] as const) {
    jest.spyOn(Logger.prototype, m).mockImplementation((...args: unknown[]) => {
      lines.push(args.map(String).join(' '));
    });
  }
  return lines;
};

const thrownBy = async (fn: () => Promise<unknown>): Promise<any> => {
  try {
    await fn();
  } catch (e) {
    return e;
  }
  throw new Error('expected a throw');
};

afterEach(() => jest.restoreAllMocks());

// ---------------------------------------------------------------------------------------------
// AWL-AC-5 "BUT it must NOT create the job, nor leave objects in storage" — every category.
// ---------------------------------------------------------------------------------------------
describe('AWL-AC-5 / AWL-R-6: a refused link leaves no job and no stored object (every category)', () => {
  it.each([
    'invalid_address',
    'blocked_address',
    'unreachable',
    'too_large',
    'unsupported_content',
    'not_enough_text',
  ])(
    'AWL-AC-5 reason %s → 400 with PDF guidance, no upload, no snapshot, no save, no publish',
    async (reason) => {
      const h = buildService();
      h.webLinkService.fetchAll.mockResolvedValue({
        ok: false,
        refusals: [{ url: 'https://example.org/a', reason }],
      });

      const err = await thrownBy(() =>
        h.service.createJob(
          { ...dto, web_links: ['https://example.org/a'] } as any,
          [{ originalname: 'doc.pdf' }],
          [],
          user as any,
        ),
      );

      expect(err).toBeInstanceOf(HttpException);
      expect(err.getStatus()).toBe(400);
      expect(err.getResponse().links).toEqual([
        { url: 'https://example.org/a', reason },
      ]);
      expect(err.getResponse().message).toMatch(/PDF/);
      expect(h.storage.uploadFiles).not.toHaveBeenCalled();
      expect(h.storage.uploadSnapshots).not.toHaveBeenCalled();
      expect(h.jobRepository.save).not.toHaveBeenCalled();
      expect(h.queue.publish).not.toHaveBeenCalled();
    },
  );
});

// ---------------------------------------------------------------------------------------------
// AWL-AC-4 "AND IT MUST make no DNS lookup and no fetch" — real fetcher + real guard in createJob.
// ---------------------------------------------------------------------------------------------
describe('AWL-AC-4: malformed addresses are refused before any DNS lookup or fetch (real fetcher)', () => {
  const invalid = [
    'ftp://example.org/file',
    'file:///etc/passwd',
    'javascript:alert(1)',
    'https://user:pw@example.org/',
    'https://example.org:8080/',
    `https://example.org/${'a'.repeat(2049 - 'https://example.org/'.length)}`,
  ];

  it('AWL-AC-4 the 2,049-character fixture is exactly 2,049 characters', () => {
    expect(invalid[5]).toHaveLength(2049);
  });

  it.each(invalid.map((u) => [u.slice(0, 40), u]))(
    'AWL-AC-4 %s next to a valid link → 400 invalid_address, 0 dns.lookup, 0 axios.request, nothing stored',
    async (_label, bad) => {
      const lookup = dns.lookup as unknown as jest.Mock;
      lookup.mockClear();
      const request = jest.spyOn(axios, 'request');
      captureLogs();
      const h = buildService({
        webLinkService: new BilateralAiWebLinkService(),
      });

      const err = await thrownBy(() =>
        h.service.createJob(
          { ...dto, web_links: ['https://www.ifpri.org/blog/x', bad] } as any,
          [],
          [],
          user as any,
        ),
      );

      expect(err.getStatus()).toBe(400);
      expect(err.getResponse().links).toEqual([
        { url: bad, reason: 'invalid_address' },
      ]);
      expect(lookup).not.toHaveBeenCalled();
      expect(request).not.toHaveBeenCalled();
      expect(h.storage.uploadFiles).not.toHaveBeenCalled();
      expect(h.jobRepository.save).not.toHaveBeenCalled();
    },
  );

  it('AWL-AC-4 control: a valid-only batch through the real guard DOES reach dns.lookup (the 0 counts above are meaningful)', async () => {
    const lookup = dns.lookup as unknown as jest.Mock;
    lookup.mockClear();
    lookup.mockImplementationOnce((_h: string, _o: any, cb: any) =>
      cb(Object.assign(new Error('stub'), { code: 'ENOTFOUND' })),
    );
    captureLogs();

    const result = await new BilateralAiWebLinkService().fetchAll([
      'https://unresolvable.example.invalid/x',
    ]);

    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup.mock.calls[0][0]).toBe('unresolvable.example.invalid');
    expect(result.ok).toBe(false);
  });

  it('AWL-AC-4 the same URL twice → 400 invalid_address for the duplicate, 0 dns.lookup, 0 axios.request', async () => {
    const lookup = dns.lookup as unknown as jest.Mock;
    lookup.mockClear();
    const request = jest.spyOn(axios, 'request');
    captureLogs();
    const h = buildService({ webLinkService: new BilateralAiWebLinkService() });

    const err = await thrownBy(() =>
      h.service.createJob(
        {
          ...dto,
          web_links: ['https://example.org/a', 'https://example.org/a'],
        } as any,
        [],
        [],
        user as any,
      ),
    );

    expect(err.getResponse().links).toEqual([
      { url: 'https://example.org/a', reason: 'invalid_address' },
    ]);
    expect(lookup).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------------------------
// AWL-AC-3 "BUT it must NOT open a TCP connection to that address" — fetchAll level.
// ---------------------------------------------------------------------------------------------
describe('AWL-AC-3: internal addresses are refused with 0 TCP connections (fetchAll, real guard)', () => {
  let server: Server;
  let port: number;
  let connections = 0;

  beforeAll(async () => {
    server = createServer((s: Socket) => {
      connections++;
      s.destroy();
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    port = (server.address() as AddressInfo).port;
  });
  afterAll(async () => {
    await new Promise((r) => server.close(() => r(null)));
  });
  beforeEach(() => {
    connections = 0;
  });

  const realGuardWith = (resolver?: LookupResolver): WebLinkGuardPort => ({
    checkHop: checkRedirectHop,
    buildAgents: () => buildGuardedAgents(resolver),
  });
  // The loopback listener cannot sit on port 80, and AWL-R-2 refuses other ports. This hop check
  // runs the REAL `checkRedirectHop` on the address with the listener port removed, then keeps
  // the port so the request reaches the listener. Only the port rule is relaxed; the connect-time
  // guard under test (the agent's lookup) is untouched.
  const portTolerantHop = (u: string) => {
    const parsed = new URL(u);
    if (parsed.port !== String(port)) return checkRedirectHop(u);
    parsed.port = '';
    const checked = checkRedirectHop(parsed.href);
    return checked.ok === true ? { ok: true as const, href: u } : checked;
  };
  const serviceWith = (guard: WebLinkGuardPort) => {
    const s = new BilateralAiWebLinkService();
    Object.assign(s, { guard });
    return s;
  };
  const refusals = (r: FetchAllResult) => {
    if (r.ok === true) throw new Error('expected a refusal');
    return r.refusals;
  };

  it.each([
    'http://127.0.0.1/',
    'http://10.0.0.5/',
    'http://172.16.0.1/',
    'http://192.168.1.1/',
    'http://169.254.169.254/latest',
    'http://100.64.0.1/',
    'http://0.0.0.0/',
    'http://[::1]/',
    'http://[fd00::1]/',
    'http://[fe80::1]/',
    'http://[::ffff:127.0.0.1]/',
    'http://2130706433/',
    'http://0x7f000001/',
  ])(
    'AWL-AC-3 literal %s → blocked_address, no resolver call, no axios request',
    async (literal) => {
      captureLogs();
      const resolver = jest.fn();
      const request = jest.spyOn(axios, 'request');

      const result = await serviceWith(realGuardWith(resolver as any)).fetchAll(
        [literal],
      );

      expect(refusals(result)).toEqual([
        { url: literal, reason: 'blocked_address' },
      ]);
      expect(resolver).not.toHaveBeenCalled();
      expect(request).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['loopback answer', [{ address: '127.0.0.1', family: 4 }]],
    [
      'mixed public + loopback answer',
      [
        { address: '93.184.216.34', family: 4 },
        { address: '127.0.0.1', family: 4 },
      ],
    ],
    [
      'IPv4-mapped loopback answer',
      [{ address: '::ffff:127.0.0.1', family: 6 }],
    ],
  ])(
    'AWL-AC-3 host resolving to a %s → blocked_address and 0 connections to the loopback listener',
    async (_label, answer) => {
      captureLogs();
      const resolver: LookupResolver = (_h, _o, cb) => cb(null, answer as any);

      const result = await serviceWith({
        checkHop: portTolerantHop,
        buildAgents: () => buildGuardedAgents(resolver),
      }).fetchAll([`http://internal.example.com:${port}/`]);

      expect(refusals(result)).toEqual([
        {
          url: `http://internal.example.com:${port}/`,
          reason: 'blocked_address',
        },
      ]);
      expect(connections).toBe(0);
    },
  );

  it('AWL-AC-3 control: the same request through an UNGUARDED agent does connect (the 0 above is meaningful)', async () => {
    captureLogs();
    const lookup = ((_h: string, o: any, cb: any) => {
      if (typeof o === 'function') cb = o;
      if (o && o.all) return cb(null, [{ address: '127.0.0.1', family: 4 }]);
      return cb(null, '127.0.0.1', 4);
    }) as never;
    const unguarded: WebLinkGuardPort = {
      checkHop: portTolerantHop,
      buildAgents: () => ({
        httpAgent: new http.Agent({ lookup }),
        httpsAgent: undefined as never,
      }),
    };

    await serviceWith(unguarded).fetchAll([
      `http://internal.example.com:${port}/`,
    ]);

    expect(connections).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------------------------
// I-16 on the batch-timeout path: the 20 s batch clock closes the still-open stream.
// ---------------------------------------------------------------------------------------------
describe('AWL-R-4 / I-16: the batch wall clock closes the still-running stream', () => {
  let server: http.Server;
  let port: number;
  const closed = new Set<string>();
  const sockets = new Set<Socket>();

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      const path = new URL(req.url, 'http://x').pathname;
      req.socket.once('close', () => closed.add(path));
      if (path === '/drip') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        const t = setInterval(() => {
          if (res.destroyed) return clearInterval(t);
          res.write('x');
        }, 1000);
        res.on('close', () => clearInterval(t));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('Readable sentence about CGIAR research results. '.repeat(6));
    });
    server.on('connection', (s) => {
      sockets.add(s);
      s.on('close', () => sockets.delete(s));
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    port = (server.address() as AddressInfo).port;
  });
  afterAll(async () => {
    sockets.forEach((s) => s.destroy());
    await new Promise((r) => server.close(() => r(null)));
  });

  it('AWL-R-4 batch clock fires → /drip refused unreachable AND its server socket is closed (I-16)', async () => {
    captureLogs();
    const lookup = ((_h: string, o: any, cb: any) => {
      if (typeof o === 'function') cb = o;
      if (o && o.all) return cb(null, [{ address: '127.0.0.1', family: 4 }]);
      return cb(null, '127.0.0.1', 4);
    }) as never;
    const service = new BilateralAiWebLinkService();
    Object.assign(service, {
      guard: {
        checkHop: (u: string) => ({ ok: true, href: new URL(u).href }),
        buildAgents: () => ({
          httpAgent: new http.Agent({ lookup }),
          httpsAgent: undefined,
        }),
      },
      limits: { ...(service as any).limits, linkMs: 8_000, batchMs: 300 },
    });

    const start = Date.now();
    const result = await service.fetchAll([
      `http://weblink.test:${port}/drip`,
      `http://weblink.test:${port}/text`,
    ]);

    expect(Date.now() - start).toBeLessThan(2_000);
    expect(result.ok).toBe(false);
    if (result.ok === true) return;
    expect(result.refusals).toContainEqual({
      url: `http://weblink.test:${port}/drip`,
      reason: 'unreachable',
    });
    const deadline = Date.now() + 2_000;
    while (!closed.has('/drip') && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 25));
    }
    expect(closed.has('/drip')).toBe(true);
  }, 15_000);
});

// ---------------------------------------------------------------------------------------------
// AWL-AC-10 on createJob's refusal paths, with the real fetcher and the real exception filter.
// ---------------------------------------------------------------------------------------------
describe('AWL-AC-10 / AWL-R-12: createJob refusal paths log no query, path or credentials', () => {
  it.each([
    [
      'invalid_address (port)',
      'https://example.org:8080/secret/path?token=abc',
    ],
    [
      'invalid_address (userinfo)',
      'https://user:pw@example.org/secret/path?token=abc',
    ],
    ['blocked_address (literal)', 'http://10.0.0.5/secret/path?token=abc'],
  ])(
    'AWL-AC-10 %s: fetcher logs + filter log carry the host only',
    async (_label, link) => {
      const lines = captureLogs();
      const h = buildService({
        webLinkService: new BilateralAiWebLinkService(),
      });

      const err = await thrownBy(() =>
        h.service.createJob(
          { ...dto, web_links: [link] } as any,
          [],
          [],
          user as any,
        ),
      );
      const json = jest.fn();
      new HttpExceptionFilter().catch(err, {
        switchToHttp: () => ({
          getResponse: () => ({ status: jest.fn(() => ({ json })) }),
          getRequest: () => ({
            method: 'POST',
            url: '/api/bilateral/center/ai/jobs',
            headers: {},
            socket: { remoteAddress: '1.1.1.1' },
          }),
        }),
      } as any);

      const all = lines.join('\n');
      expect(lines.length).toBeGreaterThan(0);
      expect(all).toMatch(/host=(example\.org|10\.0\.0\.5)/);
      expect(all).not.toContain('token=abc');
      expect(all).not.toContain('/secret/path');
      expect(all).not.toContain('pw@');
      expect(String(err.message)).not.toContain('token=abc');
      // The body (not a log) is where the link is named, per AWL-R-6.
      expect(json.mock.calls[0][0].response.links[0].url).toBe(link);
    },
  );
});

// ---------------------------------------------------------------------------------------------
// AWL-AC-6 / AWL-AC-7 through promoteDraft with the REAL BilateralAiEvidenceTransferService.
// ---------------------------------------------------------------------------------------------
describe('AWL-AC-6 / AWL-AC-7: promotion through the real evidence transfer service', () => {
  const LINK = 'https://example.org/reports/2026?token=abc';
  const docRow = () => ({
    id: 1,
    draft_id: 5,
    source_type: DraftEvidenceSourceType.DOCUMENT,
    object_key: 'prms/bilateral-ai/job-1/uuid-report.pdf',
    file_name: 'report.pdf',
    source_url: null,
    is_formal_evidence: true,
    file_management_reference: null,
    is_active: true,
  });
  const linkRow = (id: number, snapshotKey: string, url = LINK) => ({
    id,
    draft_id: 5,
    source_type: DraftEvidenceSourceType.WEB_LINK,
    object_key: snapshotKey,
    file_name: null,
    source_url: url,
    is_formal_evidence: true,
    file_management_reference: null,
    is_active: true,
  });

  const wire = (rows: any[], evidenceSave?: jest.Mock) => {
    const draftEvidenceRepository = {
      find: jest.fn(async () => rows.map((r) => ({ ...r }))),
      update: jest.fn(async (id: number, patch: any) => {
        Object.assign(
          rows.find((r) => r.id === id),
          patch,
        );
        return { affected: 1 };
      }),
    };
    const fileStorage = {
      getObjectStream: jest.fn(async () => ({
        stream: new Readable({
          read() {
            this.push(null);
          },
        }),
        size: 10,
      })),
    };
    const sharePointService = {
      uploadFromStream: jest
        .fn()
        .mockResolvedValue({ id: 'sp-1', name: 'x.pdf' }),
      generateFilePath: jest.fn().mockResolvedValue({ filePath: '/p' }),
    };
    let nextId = 900;
    const evidencesRepository = {
      save: evidenceSave ?? jest.fn(async (e: any) => ({ ...e, id: nextId++ })),
      update: jest.fn(),
    };
    const evidencesService = {
      saveSPData: jest.fn().mockResolvedValue(undefined),
    };
    const transfer = new BilateralAiEvidenceTransferService(
      draftEvidenceRepository as any,
      fileStorage as any,
      sharePointService as any,
      evidencesRepository as any,
      evidencesService as any,
    );
    const h = buildService({
      evidenceTransferService: transfer,
      draftEvidenceRepository,
    });
    return {
      h,
      fileStorage,
      sharePointService,
      evidencesRepository,
      evidencesService,
    };
  };

  it('AWL-AC-6 1 PDF + text and PDF snapshots: ADE/SharePoint runs for the PDF only, links become plain link evidence', async () => {
    captureLogs();
    const rows = [
      docRow(),
      linkRow(7, 'prms/bilateral-ai/job-1/uuid-weblink-1.txt'),
      linkRow(
        8,
        'prms/bilateral-ai/job-1/uuid-weblink-2.pdf',
        'https://other.example.net/a.pdf',
      ),
    ];
    const w = wire(rows);

    const res = await w.h.service.promoteDraft(5, 42);

    expect(res.status).toBe(200);
    expect(w.fileStorage.getObjectStream).toHaveBeenCalledTimes(1);
    expect(w.fileStorage.getObjectStream).toHaveBeenCalledWith(
      'prms/bilateral-ai/job-1/uuid-report.pdf',
    );
    expect(w.sharePointService.uploadFromStream).toHaveBeenCalledTimes(1);
    expect(w.evidencesService.saveSPData).toHaveBeenCalledTimes(1);
    const saved = w.evidencesRepository.save.mock.calls.map((c: any[]) => c[0]);
    expect(saved.filter((e: any) => e.is_sharepoint === 1)).toHaveLength(1);
    expect(
      saved.filter((e: any) => e.is_sharepoint === 0).map((e: any) => e.link),
    ).toEqual([LINK, 'https://other.example.net/a.pdf']);
    expect(JSON.stringify(saved)).not.toContain('weblink');
  });

  it('AWL-AC-6 a second promotion / redelivery adds no second link evidence (stored checkpoint)', async () => {
    captureLogs();
    const rows = [linkRow(7, 'prms/bilateral-ai/job-1/uuid-weblink-1.txt')];
    const w = wire(rows);

    await w.h.service.promoteDraft(5, 42);
    await w.h.service.promoteDraft(5, 42);

    expect(w.evidencesRepository.save).toHaveBeenCalledTimes(1);
    expect(rows[0].file_management_reference).toBe('evidence:900');
  });

  it.each([
    [
      'a plain driver error',
      'ER_LOCK_DEADLOCK: Deadlock found when trying to get lock',
    ],
    [
      'a driver error quoting the offending value',
      "Incorrect string value: '\\xF0\\x9F\\x98\\x80/reports/2026?token=abc' for column 'link' at row 1",
    ],
  ])(
    'AWL-AC-7 link evidence insert throws (%s) → success, result in Editing (status_id 1), log names the host only',
    async (_label, driverMessage) => {
      const lines = captureLogs();
      const rows = [linkRow(7, 'prms/bilateral-ai/job-1/uuid-weblink-1.txt')];
      const w = wire(
        rows,
        jest.fn().mockRejectedValue(new Error(driverMessage)),
      );

      const res = await w.h.service.promoteDraft(5, 42);

      expect(res).toEqual({
        response: { resultId: 100, resultCode: 9046, versionId: 36 },
        message: 'Draft promoted to bilateral result',
        status: 200,
      });
      expect(w.h.resultRepository.update).toHaveBeenCalledWith(100, {
        status_id: EDITING_STATUS_ID,
      });
      expect(w.h.draftRepository.update).toHaveBeenCalledWith(5, {
        is_discarded: true,
      });
      const failure = lines.filter((l) =>
        l.includes('AI link evidence failed'),
      );
      expect(failure).toHaveLength(1);
      expect(failure[0]).toContain('host=example.org');
      const all = lines.join('\n');
      expect(all).not.toContain('token=abc');
      expect(all).not.toContain('/reports/2026');
      expect(all).not.toMatch(/https?:\/\//);
    },
  );
});

// ---------------------------------------------------------------------------------------------
// mixClass (expectations): links are documents; link + audio is audio.
// ---------------------------------------------------------------------------------------------
describe('mixClass: a links-only job is DOCUMENTS, link + audio is AUDIO (AWL-R-11 consumer sweep)', () => {
  const row = (audio: string[]) => ({
    job_id: 'j',
    audio_keys: audio,
    document_keys: [],
    web_links: [{ url: 'https://a.org', key: 'k', kind: 'text' }],
    started_date: new Date('2026-12-01T00:00:00Z'),
    completed_date: new Date('2026-12-01T00:10:00Z'),
  });

  it('a links-only job (no documents, no audio) counts in the documents mix, not audio', async () => {
    const h = buildService();
    h.jobQueryBuilder.getMany.mockResolvedValue([row([])]);
    expect(
      (await h.service.getExpectations('documents')).response.sampleSize,
    ).toBe(1);
    expect((await h.service.getExpectations('audio')).response.sampleSize).toBe(
      0,
    );
  });

  it('a link + audio job counts in the audio mix, not documents', async () => {
    const h = buildService();
    h.jobQueryBuilder.getMany.mockResolvedValue([row(['a1'])]);
    expect((await h.service.getExpectations('audio')).response.sampleSize).toBe(
      1,
    );
    expect(
      (await h.service.getExpectations('documents')).response.sampleSize,
    ).toBe(0);
  });
});
