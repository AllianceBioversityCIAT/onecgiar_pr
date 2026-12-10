import axios from 'axios';
import * as http from 'http';
import { AddressInfo, Socket } from 'net';
import { Logger } from '@nestjs/common';
import {
  BilateralAiWebLinkService,
  FetchAllResult,
  WebLinkGuardPort,
} from './bilateral-ai-web-link.service';
import {
  buildGuardedAgents,
  checkRedirectHop,
  LookupResolver,
} from './web-link/web-link-guard';

/**
 * AWL-T-3. Real HTTP server bound to loopback. The guard's public-address check is stubbed to
 * allow loopback ONLY here: hosts ending in `.test` are accepted by `checkHop` and resolve to
 * 127.0.0.1 through a counting lookup. Any other host (literal IPs, redirects to metadata
 * addresses) still goes through the REAL `checkRedirectHop`.
 */

const MB = 1024 * 1024;
const KNOWN_SENTENCE = 'Readable sentence about CGIAR research results. ';
const html = (repeat: number) =>
  `<html><head><style>.x{color:red}</style><script>var s='SCRIPTBODY'</script></head>` +
  `<body><nav>NAVTEXT</nav><p>${KNOWN_SENTENCE.repeat(repeat)}</p><footer>FOOTERTEXT</footer></body></html>`;

describe('BilateralAiWebLinkService (AWL-T-3)', () => {
  let server: http.Server;
  let port: number;
  const sockets = new Set<Socket>();
  const closedPaths = new Set<string>();
  let lookupCalls: string[] = [];

  const testGuard = (): WebLinkGuardPort => ({
    checkHop: (url) => {
      const parsed = new URL(url);
      if (parsed.hostname.endsWith('.test')) {
        return { ok: true, href: parsed.href };
      }
      return checkRedirectHop(url);
    },
    buildAgents: () => {
      const lookup = ((host: string, options: any, cb: any) => {
        lookupCalls.push(host);
        if (typeof options === 'function') {
          cb = options;
          options = {};
        }
        if (options && options.all) {
          return cb(null, [{ address: '127.0.0.1', family: 4 }]);
        }
        return cb(null, '127.0.0.1', 4);
      }) as never;
      return {
        httpAgent: new http.Agent({ lookup }),
        httpsAgent: undefined as never,
      };
    },
  });

  const makeService = (
    guard: WebLinkGuardPort = testGuard(),
    limits?: Record<string, number>,
  ) => {
    const service = new BilateralAiWebLinkService();
    Object.assign(service, { guard });
    if (limits) {
      Object.assign(service, {
        limits: { ...(service as any).limits, ...limits },
      });
    }
    return service;
  };

  const url = (path: string) => `http://weblink.test:${port}${path}`;

  const waitClosed = async (path: string, ms = 2000) => {
    const start = Date.now();
    while (!closedPaths.has(path) && Date.now() - start < ms) {
      await new Promise((r) => setTimeout(r, 25));
    }
    return closedPaths.has(path);
  };

  const refusalOf = (result: FetchAllResult) => {
    if (result.ok === true) throw new Error('expected a refusal');
    return result.refusals;
  };

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      const path = new URL(req.url, 'http://x').pathname;
      req.socket.once('close', () => closedPaths.add(path));
      switch (path) {
        case '/ok-html':
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          return res.end(html(10));
        case '/short-html':
          res.writeHead(200, { 'Content-Type': 'text/html' });
          return res.end(
            `<html><body><nav>NAVTEXT</nav><p>${'x'.repeat(150)}</p></body></html>`,
          );
        case '/text':
          res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
          return res.end(KNOWN_SENTENCE.repeat(6));
        case '/png':
          res.writeHead(200, { 'Content-Type': 'image/png' });
          return res.end(Buffer.alloc(1024, 1));
        case '/png-hold':
          res.writeHead(200, { 'Content-Type': 'image/png' });
          return void res.write(Buffer.alloc(1024, 1));
        case '/pdf6': {
          const body = Buffer.alloc(6 * MB, 0x25);
          res.writeHead(200, {
            'Content-Type': 'application/pdf',
            'Content-Length': body.length,
          });
          return res.end(body);
        }
        case '/pdf-declared-26':
          res.writeHead(200, {
            'Content-Type': 'application/pdf',
            'Content-Length': 26 * MB,
          });
          return void res.write(Buffer.alloc(1024));
        case '/html-declared-6':
          res.writeHead(200, {
            'Content-Type': 'text/html',
            'Content-Length': 6 * MB,
          });
          return void res.write(Buffer.alloc(1024, 0x61));
        case '/html6-chunked': {
          // No Content-Length: the streaming counter is the only defence.
          res.writeHead(200, { 'Content-Type': 'text/html' });
          let sent = 0;
          const timer = setInterval(() => {
            if (res.destroyed || sent >= 8) {
              clearInterval(timer);
              return;
            }
            res.write(Buffer.alloc(MB, 0x61));
            sent++;
          }, 5);
          res.on('close', () => clearInterval(timer));
          return;
        }
        case '/drip': {
          res.writeHead(200, { 'Content-Type': 'text/html' });
          let sent = 0;
          const timer = setInterval(() => {
            if (res.destroyed) return clearInterval(timer);
            if (sent >= 7) {
              clearInterval(timer);
              return void res.end();
            }
            res.write('x');
            sent++;
          }, 2000);
          res.on('close', () => clearInterval(timer));
          return;
        }
        case '/404':
          res.writeHead(404, { 'Content-Type': 'text/html' });
          return void res.write('not found');
        case '/redir':
          res.writeHead(302, { Location: `/ok-html` });
          return res.end();
        case '/redir-internal':
          res.writeHead(302, { Location: 'http://169.254.169.254/latest' });
          return res.end();
        case '/loop':
          res.writeHead(302, { Location: '/loop' });
          return res.end();
        default:
          res.writeHead(500);
          return res.end();
      }
    });
    server.on('connection', (s) => {
      sockets.add(s);
      s.on('close', () => sockets.delete(s));
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', () => resolve()),
    );
    port = (server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    sockets.forEach((s) => s.destroy());
    await new Promise((resolve) => server.close(() => resolve(null)));
  });

  beforeEach(() => {
    lookupCalls = [];
    closedPaths.clear();
  });

  afterEach(() => jest.restoreAllMocks());

  describe('extraction (AWL-R-5, AWL-R-6)', () => {
    it('extracts readable text from HTML and drops script, style, nav and footer', async () => {
      const result = await makeService().fetchAll([url('/ok-html')]);
      expect(result.ok).toBe(true);
      if (result.ok === false) return;
      const [snap] = result.snapshots;
      expect(snap.kind).toBe('text');
      expect(snap.url).toBe(url('/ok-html'));
      const text = (snap as { text: string }).text;
      expect(text).toContain('Readable sentence about CGIAR research results.');
      expect(text).not.toMatch(/SCRIPTBODY|NAVTEXT|FOOTERTEXT|color:red|<p>/);
    });

    it('decodes text/plain as-is', async () => {
      const result = await makeService().fetchAll([url('/text')]);
      expect(result.ok).toBe(true);
      if (result.ok === false) return;
      expect((result.snapshots[0] as { text: string }).text).toBe(
        KNOWN_SENTENCE.repeat(6).trim(),
      );
    });

    it('refuses an HTML page that yields 150 characters as not_enough_text', async () => {
      const result = await makeService().fetchAll([url('/short-html')]);
      expect(refusalOf(result)).toEqual([
        { url: url('/short-html'), reason: 'not_enough_text' },
      ]);
    });

    it('refuses image/png as unsupported_content', async () => {
      const result = await makeService().fetchAll([url('/png')]);
      expect(refusalOf(result)).toEqual([
        { url: url('/png'), reason: 'unsupported_content' },
      ]);
    });

    it('keeps a 6 MB PDF as bytes (25 MB cap for application/pdf, AWL-DD-8)', async () => {
      const result = await makeService().fetchAll([url('/pdf6')]);
      expect(result.ok).toBe(true);
      if (result.ok === false) return;
      const snap = result.snapshots[0];
      expect(snap.kind).toBe('pdf');
      expect((snap as { data: Buffer }).data.length).toBe(6 * MB);
    });
  });

  describe('size cap (AWL-R-4)', () => {
    it('refuses a 6 MB text/html body with no Content-Length as too_large', async () => {
      const result = await makeService().fetchAll([url('/html6-chunked')]);
      expect(refusalOf(result)).toEqual([
        { url: url('/html6-chunked'), reason: 'too_large' },
      ]);
      expect(await waitClosed('/html6-chunked')).toBe(true);
    });

    it('refuses a declared Content-Length above the cap before reading', async () => {
      const html6 = await makeService().fetchAll([url('/html-declared-6')]);
      expect(refusalOf(html6)[0].reason).toBe('too_large');
      expect(await waitClosed('/html-declared-6')).toBe(true);
      const pdf26 = await makeService().fetchAll([url('/pdf-declared-26')]);
      expect(refusalOf(pdf26)[0].reason).toBe('too_large');
      expect(await waitClosed('/pdf-declared-26')).toBe(true);
    });
  });

  describe('wall clocks (AWL-R-4)', () => {
    it('refuses a slow-drip body (1 byte / 2 s) as unreachable within 10.5 s', async () => {
      const start = Date.now();
      const result = await makeService().fetchAll([url('/drip')]);
      const elapsed = Date.now() - start;
      expect(elapsed).toBeLessThanOrEqual(10_500);
      expect(refusalOf(result)).toEqual([
        { url: url('/drip'), reason: 'unreachable' },
      ]);
      expect(await waitClosed('/drip')).toBe(true);
    }, 30_000);

    it('the batch clock cancels links still running as unreachable', async () => {
      const start = Date.now();
      const result = await makeService(testGuard(), {
        linkMs: 5_000,
        batchMs: 300,
      }).fetchAll([url('/drip'), url('/ok-html')]);
      const elapsed = Date.now() - start;
      const refusals = refusalOf(result);
      expect(refusals).toContainEqual({
        url: url('/drip'),
        reason: 'unreachable',
      });
      expect(elapsed).toBeLessThan(2_000);
    }, 15_000);
  });

  describe('no proxy (P-15)', () => {
    it('still reaches the target through the guarded agent when HTTP_PROXY is set', async () => {
      const saved = {
        HTTP_PROXY: process.env.HTTP_PROXY,
        http_proxy: process.env.http_proxy,
      };
      process.env.HTTP_PROXY = 'http://127.0.0.1:9';
      process.env.http_proxy = 'http://127.0.0.1:9';
      try {
        const result = await makeService().fetchAll([url('/ok-html')]);
        expect(result.ok).toBe(true);
        expect(lookupCalls).toContain('weblink.test');
      } finally {
        for (const [k, v] of Object.entries(saved)) {
          if (v === undefined) delete process.env[k];
          else process.env[k] = v;
        }
      }
    });
  });

  describe('guard integration (AWL-AC-3 fetcher half)', () => {
    it('refuses a literal loopback IP as the FIRST request with no connection', async () => {
      const spy = jest.spyOn(axios, 'request');
      const real = makeService({
        checkHop: checkRedirectHop,
        buildAgents: () => buildGuardedAgents(),
      });
      const result = await real.fetchAll(['http://127.0.0.1/']);
      expect(refusalOf(result)).toEqual([
        { url: 'http://127.0.0.1/', reason: 'blocked_address' },
      ]);
      expect(spy).not.toHaveBeenCalled();
    });

    it('maps a resolver answer in a private range to blocked_address', async () => {
      const privateResolver: LookupResolver = (_h, _o, cb) =>
        cb(null, [{ address: '10.0.0.5', family: 4 }]);
      const real = makeService({
        checkHop: checkRedirectHop,
        buildAgents: () => buildGuardedAgents(privateResolver),
      });
      const result = await real.fetchAll(['http://internal.example.com/']);
      expect(refusalOf(result)).toEqual([
        { url: 'http://internal.example.com/', reason: 'blocked_address' },
      ]);
    });

    it('refuses a redirect to an internal literal address as blocked_address', async () => {
      const result = await makeService().fetchAll([url('/redir-internal')]);
      expect(refusalOf(result)).toEqual([
        { url: url('/redir-internal'), reason: 'blocked_address' },
      ]);
    });

    it('follows a safe redirect and reports the SUBMITTED address, not the target', async () => {
      const result = await makeService().fetchAll([url('/redir')]);
      expect(result.ok).toBe(true);
      if (result.ok === false) return;
      expect(result.snapshots[0].url).toBe(url('/redir'));
    });

    it('refuses a redirect loop (more than 3 hops) as unreachable', async () => {
      const result = await makeService().fetchAll([url('/loop')]);
      expect(refusalOf(result)[0].reason).toBe('unreachable');
    });
  });

  describe('error mapping (I-4) and stream cleanup (I-16)', () => {
    it('maps a DNS ENOTFOUND to unreachable and never throws a raw error', async () => {
      const enotfound: LookupResolver = (host, _o, cb) =>
        cb(
          Object.assign(new Error(`getaddrinfo ENOTFOUND ${host}`), {
            code: 'ENOTFOUND',
          }) as NodeJS.ErrnoException,
        );
      const service = makeService({
        checkHop: checkRedirectHop,
        buildAgents: () => buildGuardedAgents(enotfound),
      });
      let result: FetchAllResult;
      await expect(
        (async () => {
          result = await service.fetchAll(['http://nope.example.com/x']);
        })(),
      ).resolves.toBeUndefined();
      const refusals = refusalOf(result);
      expect(refusals).toEqual([
        { url: 'http://nope.example.com/x', reason: 'unreachable' },
      ]);
      expect(Object.keys(refusals[0]).sort()).toEqual(['reason', 'url']);
      expect(refusals[0]).not.toBeInstanceOf(Error);
      expect(JSON.stringify(refusals)).not.toMatch(/ENOTFOUND|getaddrinfo/);
    });

    it('maps a closed port (ECONNREFUSED) to unreachable', async () => {
      const result = await makeService().fetchAll([`http://weblink.test:1/`]);
      expect(refusalOf(result)[0].reason).toBe('unreachable');
    });

    it('destroys the stream on a non-2xx status', async () => {
      const result = await makeService().fetchAll([url('/404')]);
      expect(refusalOf(result)[0].reason).toBe('unreachable');
      expect(await waitClosed('/404')).toBe(true);
    });

    it('destroys the stream on unsupported content with an unfinished body', async () => {
      const result = await makeService().fetchAll([url('/png-hold')]);
      expect(refusalOf(result)[0].reason).toBe('unsupported_content');
      expect(await waitClosed('/png-hold')).toBe(true);
    });
  });

  describe('validation phase', () => {
    it('refuses an invalid address and a duplicate on the normalized href without any request', async () => {
      const spy = jest.spyOn(axios, 'request');
      const result = await makeService().fetchAll([
        url('/ok-html'),
        `HTTP://WEBLINK.test:${port}/ok-html`,
        'ftp://example.com/file',
      ]);
      expect(refusalOf(result)).toEqual([
        {
          url: `HTTP://WEBLINK.test:${port}/ok-html`,
          reason: 'invalid_address',
        },
        { url: 'ftp://example.com/file', reason: 'invalid_address' },
      ]);
      expect(spy).not.toHaveBeenCalled();
    });

    it('fetches several links in parallel and returns every snapshot', async () => {
      const result = await makeService().fetchAll([
        url('/ok-html'),
        url('/text'),
        url('/pdf6'),
      ]);
      expect(result.ok).toBe(true);
      if (result.ok === false) return;
      expect(result.snapshots.map((s) => s.kind)).toEqual([
        'text',
        'text',
        'pdf',
      ]);
    });

    it('returns every refusal when any link fails (no partial snapshots)', async () => {
      const result = await makeService().fetchAll([
        url('/ok-html'),
        url('/png'),
      ]);
      expect(refusalOf(result)).toEqual([
        { url: url('/png'), reason: 'unsupported_content' },
      ]);
    });
  });

  describe('logging (AWL-R-12, AWL-AC-10)', () => {
    it('logs host, outcome, status and bytes only, never query, path or body', async () => {
      const captured: string[] = [];
      for (const m of ['log', 'warn', 'error', 'debug', 'verbose'] as const) {
        jest
          .spyOn(Logger.prototype, m)
          .mockImplementation((...args: unknown[]) => {
            captured.push(args.map(String).join(' '));
          });
      }
      const service = makeService();
      await service.fetchAll([url('/ok-html?token=abc')]);
      await service.fetchAll([url('/404?token=abc')]);
      await service.fetchAll([url('/png?token=abc')]);
      const all = captured.join('\n');
      expect(captured.length).toBeGreaterThanOrEqual(3);
      expect(all).toContain('host=weblink.test');
      expect(all).toMatch(/outcome=ok status=200 bytes=\d+/);
      expect(all).not.toContain('token=abc');
      expect(all).not.toContain('/ok-html');
      expect(all).not.toContain('/404');
      expect(all).not.toContain('/png');
      expect(all).not.toContain('CGIAR research');
      expect(all).not.toContain('SCRIPTBODY');
      expect(all).not.toMatch(/ENOTFOUND|getaddrinfo|ECONN/);
    });
  });
});
