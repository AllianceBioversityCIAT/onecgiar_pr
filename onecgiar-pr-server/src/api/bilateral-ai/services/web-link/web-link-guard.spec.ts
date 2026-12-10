import * as http from 'http';
import * as https from 'https';
import * as net from 'net';
import {
  buildGuardedAgents,
  checkRedirectHop,
  createGuardedLookup,
  guardedLookup,
  isPublicAddress,
  validateWebLink,
} from './web-link-guard';

/**
 * AWL-R-2 / AWL-R-3, AWL-AC-3 / AWL-AC-4, design §5 Guard, AWL-DD-2, P-19.
 * Expected values are literals taken from the requirements rows, never derived from the module.
 */

describe('validateWebLink (AWL-AC-4, no I/O)', () => {
  const overlong = `https://example.com/${'a'.repeat(2049 - 'https://example.com/'.length)}`;
  const atLimit = `https://example.com/${'a'.repeat(2048 - 'https://example.com/'.length)}`;

  it.each([
    ['ftp scheme', 'ftp://example.com/file'],
    ['file scheme', 'file:///etc/passwd'],
    ['javascript scheme', 'javascript:alert(1)'],
    ['user-info with password', 'https://user:pw@host.example/'],
    ['user-info without password', 'https://user@host.example/'],
    ['port 8080', 'https://host.example:8080/'],
    ['port 8443 on http', 'http://host.example:8443/'],
    ['2,049 characters', overlong],
    ['relative reference', '/just/a/path'],
    ['empty string', ''],
    ['not a URL', 'not a url'],
  ])('refuses %s as invalid_address', (_name, raw) => {
    expect(validateWebLink(raw)).toEqual({
      ok: false,
      reason: 'invalid_address',
    });
  });

  it('refuses a non-string input as invalid_address', () => {
    expect(validateWebLink(undefined as unknown as string)).toEqual({
      ok: false,
      reason: 'invalid_address',
    });
  });

  it('accepts exactly 2,048 characters', () => {
    expect(validateWebLink(atLimit)).toEqual({ ok: true, href: atLimit });
  });

  it.each([
    ['http://example.com/a', 'http://example.com/a'],
    ['https://example.com', 'https://example.com/'],
    ['https://example.com:443/x', 'https://example.com/x'],
    ['http://example.com:80/x', 'http://example.com/x'],
    ['https://example.com:80/x', 'https://example.com:80/x'],
    ['  https://Example.COM/Path?q=1  ', 'https://example.com/Path?q=1'],
  ])('accepts %s and returns the normalized href', (raw, href) => {
    expect(validateWebLink(raw)).toEqual({ ok: true, href });
  });

  it('normalizes a decimal IPv4 spelling so the literal check sees 127.0.0.1', () => {
    expect(validateWebLink('http://2130706433/')).toEqual({
      ok: true,
      href: 'http://127.0.0.1/',
    });
  });
});

describe('isPublicAddress (AWL-AC-3, AWL-R-3)', () => {
  it.each([
    ['127.0.0.1'],
    ['10.0.0.5'],
    ['172.16.0.1'],
    ['192.168.1.1'],
    ['169.254.169.254'],
    ['100.64.0.1'],
    ['0.0.0.0'],
    ['255.255.255.255'],
    ['224.0.0.1'],
    ['198.18.0.1'],
    ['198.19.255.255'],
    ['::1'],
    ['[::1]'],
    ['::'],
    ['fd00::1'],
    ['[fd00::1]'],
    ['fe80::1'],
    ['[fe80::1]'],
    ['::ffff:127.0.0.1'],
    ['[::ffff:127.0.0.1]'],
    ['[::ffff:7f00:1]'],
    ['[::ffff:10.0.0.1]'],
    ['::7f00:1'],
    ['[::7f00:1]'],
    ['::a00:1'],
    ['::808:808'],
    ['ff02::1'],
    ['not-an-ip'],
    [''],
  ])('treats %s as non-public', (ip) => {
    expect(isPublicAddress(ip)).toBe(false);
  });

  it.each([
    ['93.184.216.34'],
    ['8.8.8.8'],
    ['198.17.255.255'],
    ['198.20.0.1'],
    ['2606:2800:220:1:248:1893:25c8:1946'],
    ['[2606:2800:220:1:248:1893:25c8:1946]'],
    ['::ffff:93.184.216.34'],
  ])('treats %s as public', (ip) => {
    expect(isPublicAddress(ip)).toBe(true);
  });
});

describe('checkRedirectHop (I-1, AWL-AC-3, AWL-AC-4)', () => {
  it('passes a public https hop', () => {
    expect(checkRedirectHop('https://public.example/a/b?x=1')).toEqual({
      ok: true,
      href: 'https://public.example/a/b?x=1',
    });
  });

  it.each([
    ['http://127.0.0.1/'],
    ['http://10.0.0.5/'],
    ['http://172.16.0.1/'],
    ['http://192.168.1.1/'],
    ['http://169.254.169.254/latest/meta-data/'],
    ['http://100.64.0.1/'],
    ['http://198.18.0.1/'],
    ['http://0.0.0.0/'],
    ['http://[::1]/'],
    ['http://[fd00::1]/'],
    ['http://[fe80::1]/'],
    ['http://[::ffff:127.0.0.1]/'],
    ['http://[::ffff:10.0.0.1]/'],
    ['http://[::7f00:1]/'],
    ['http://2130706433/'],
    ['http://0x7f000001/'],
    ['http://0177.0.0.1/'],
    ['http://127.1/'],
  ])('refuses the internal literal %s as blocked_address', (hop) => {
    expect(checkRedirectHop(hop)).toEqual({
      ok: false,
      reason: 'blocked_address',
    });
  });

  it.each([
    ['redirect to a non-http scheme', 'ftp://public.example/'],
    ['redirect to file:', 'file:///etc/passwd'],
    ['redirect to another port', 'https://public.example:8080/'],
    ['redirect carrying user-info', 'https://user:pw@public.example/'],
    [
      'redirect to an over-long URL',
      `https://public.example/${'a'.repeat(2100)}`,
    ],
  ])('re-applies the address rules per hop: %s', (_name, hop) => {
    expect(checkRedirectHop(hop)).toEqual({
      ok: false,
      reason: 'invalid_address',
    });
  });
});

describe('createGuardedLookup (P-19, AWL-R-3)', () => {
  type Answer = { address: string; family: number };
  const resolverOf =
    (answers: string[] | Error) =>
    (
      _hostname: string,
      _options: unknown,
      cb: (err: Error | null, addresses?: Answer[]) => void,
    ) => {
      if (answers instanceof Error) return cb(answers);
      cb(
        null,
        answers.map((address) => ({
          address,
          family: address.includes(':') ? 6 : 4,
        })),
      );
    };

  it('single-pair form: returns the first checked pair when options.all is falsy', (done) => {
    const lookup = createGuardedLookup(
      resolverOf(['93.184.216.34', '8.8.8.8']) as never,
    );
    (lookup as any)('public.example', {}, (err, address, family) => {
      expect(err).toBeNull();
      expect(address).toBe('93.184.216.34');
      expect(family).toBe(4);
      done();
    });
  });

  it('array form: returns every checked entry when options.all is true', (done) => {
    const lookup = createGuardedLookup(
      resolverOf([
        '93.184.216.34',
        '2606:2800:220:1:248:1893:25c8:1946',
      ]) as never,
    );
    (lookup as any)('public.example', { all: true }, (err, addresses) => {
      expect(err).toBeNull();
      expect(addresses).toEqual([
        { address: '93.184.216.34', family: 4 },
        { address: '2606:2800:220:1:248:1893:25c8:1946', family: 6 },
      ]);
      done();
    });
  });

  it('forces the resolver to run with all:true whichever form the caller asked for', (done) => {
    const seen: unknown[] = [];
    const lookup = createGuardedLookup(((h, o, cb) => {
      seen.push(o);
      cb(null, [{ address: '93.184.216.34', family: 4 }]);
    }) as never);
    (lookup as any)('public.example', { family: 4 }, () => {
      expect((seen[0] as any).all).toBe(true);
      expect((seen[0] as any).family).toBe(4);
      done();
    });
  });

  it.each([
    ['mixed answer, public first', ['93.184.216.34', '10.0.0.5']],
    ['mixed answer, private first', ['10.0.0.5', '93.184.216.34']],
    ['only loopback', ['127.0.0.1']],
    ['carrier-grade NAT', ['100.64.0.1']],
    ['cloud metadata', ['169.254.169.254']],
    ['benchmarking range', ['198.18.0.1']],
    ['v4-compatible IPv6', ['::7f00:1']],
    ['IPv4-mapped IPv6 loopback', ['::ffff:127.0.0.1']],
  ])(
    'refuses %s in the single-pair form with blocked_address',
    (_n, answers) => {
      const lookup = createGuardedLookup(
        resolverOf(answers as string[]) as never,
      );
      const cb = jest.fn();
      (lookup as any)('rebind.example', {}, cb);
      expect(cb).toHaveBeenCalledTimes(1);
      const [err, address] = cb.mock.calls[0];
      expect(err).toBeInstanceOf(Error);
      expect(err.reason).toBe('blocked_address');
      expect(address).toBeUndefined();
    },
  );

  it('refuses a mixed answer in the array form too (the {all:true} case)', () => {
    const lookup = createGuardedLookup(
      resolverOf(['93.184.216.34', '10.0.0.5']) as never,
    );
    const cb = jest.fn();
    (lookup as any)('rebind.example', { all: true }, cb);
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb.mock.calls[0][0].reason).toBe('blocked_address');
    expect(cb.mock.calls[0][1]).toBeUndefined();
  });

  it('does not put the hostname in the blocked error message', () => {
    const lookup = createGuardedLookup(resolverOf(['10.0.0.5']) as never);
    const cb = jest.fn();
    (lookup as any)('secret-host.example', {}, cb);
    expect(String(cb.mock.calls[0][0].message)).not.toContain('secret-host');
  });

  it('passes a resolver failure through unchanged', () => {
    const failure = Object.assign(new Error('getaddrinfo ENOTFOUND'), {
      code: 'ENOTFOUND',
    });
    const lookup = createGuardedLookup(resolverOf(failure) as never);
    const cb = jest.fn();
    (lookup as any)('nope.example', {}, cb);
    expect(cb.mock.calls[0][0]).toBe(failure);
  });

  it('treats an empty answer as an error, never as a pass', () => {
    const lookup = createGuardedLookup(resolverOf([]) as never);
    const cb = jest.fn();
    (lookup as any)('empty.example', {}, cb);
    expect(cb.mock.calls[0][0]).toBeInstanceOf(Error);
  });

  it('exports a default guardedLookup built on the real resolver', () => {
    expect(typeof guardedLookup).toBe('function');
  });
});

/**
 * Disqualifier of AWL-T-2: Node must call the custom `lookup` for BOTH agents, otherwise the
 * connection would happen without the check. `localhost` resolves to a loopback address through
 * the real resolver, so a guarded agent must refuse it and the listening socket must see nothing.
 */
describe('buildGuardedAgents (AWL-DD-2, real Node agents)', () => {
  let server: net.Server;
  let port: number;
  let connections: number;

  beforeAll(async () => {
    server = net.createServer((socket) => {
      connections += 1;
      socket.destroy();
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', () => resolve()),
    );
    port = (server.address() as net.AddressInfo).port;
  });
  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });
  beforeEach(() => {
    connections = 0;
  });

  const request = (
    mod: typeof http | typeof https,
    url: string,
    agent: http.Agent,
  ) =>
    new Promise<{ error?: any }>((resolve) => {
      const req = mod.get(url, { agent, timeout: 3000 }, (res) => {
        res.resume();
        resolve({});
      });
      req.on('error', (error) => resolve({ error }));
      req.on('timeout', () => req.destroy(new Error('timeout')));
    });

  it('control: an unguarded agent does reach the local socket (the fixture can detect a connect)', async () => {
    await request(http, `http://127.0.0.1:${port}/`, new http.Agent());
    expect(connections).toBeGreaterThanOrEqual(1);
  });

  it('http agent: refuses a hostname that resolves to loopback, with no connection', async () => {
    const { httpAgent } = buildGuardedAgents();
    const result = await request(http, `http://localhost:${port}/`, httpAgent);
    expect(result.error).toBeDefined();
    expect(result.error.reason).toBe('blocked_address');
    expect(connections).toBe(0);
  });

  it('https agent: refuses a hostname that resolves to loopback, with no connection', async () => {
    const { httpsAgent } = buildGuardedAgents();
    const result = await request(
      https,
      `https://localhost:${port}/`,
      httpsAgent,
    );
    expect(result.error).toBeDefined();
    expect(result.error.reason).toBe('blocked_address');
    expect(connections).toBe(0);
  });

  it('uses an injected resolver (rebinding case: the checked answer is the only one connected)', async () => {
    const { httpAgent } = buildGuardedAgents(((h, o, cb) =>
      cb(null, [
        { address: '93.184.216.34', family: 4 },
        { address: '127.0.0.1', family: 4 },
      ])) as never);
    const result = await request(
      http,
      `http://rebind.example:${port}/`,
      httpAgent,
    );
    expect(result.error.reason).toBe('blocked_address');
    expect(connections).toBe(0);
  });
});
