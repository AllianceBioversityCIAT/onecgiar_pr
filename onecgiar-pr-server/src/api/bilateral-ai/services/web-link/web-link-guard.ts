import * as dns from 'dns';
import * as http from 'http';
import * as https from 'https';
import * as ipaddr from 'ipaddr.js';

/**
 * AWL-R-2 / AWL-R-3 (spec `bilateral/ai-web-link-sources`, design §5, AWL-DD-2).
 *
 * Pure module, no Nest dependencies. It never logs and never puts a hostname or URL in an error
 * message (AWL-R-12). Written for Node 14 and Node 20 (P-12): no `net.BlockList`, no global
 * `AbortController`.
 */

export const MAX_WEB_LINK_LENGTH = 2048;

export type WebLinkRefusalReason = 'invalid_address' | 'blocked_address';

export type WebLinkCheck =
  | { ok: true; href: string }
  | { ok: false; reason: WebLinkRefusalReason };

const refuse = (reason: WebLinkRefusalReason): WebLinkCheck => ({
  ok: false,
  reason,
});

/** The WHATWG `URL` host of an IPv6 literal keeps its brackets; `ipaddr.js` wants them gone. */
const stripBrackets = (host: string): string =>
  host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : host;

/**
 * Validation, no I/O (`AWL-R-2`): absolute `http`/`https`, no user-info, port none/80/443,
 * normalized `href` at most 2,048 characters. The WHATWG parser canonicalizes decimal, hex and
 * octal IPv4 spellings, so the literal check sees `127.0.0.1` for `http://2130706433/`.
 */
export function validateWebLink(raw: string): WebLinkCheck {
  if (typeof raw !== 'string') return refuse('invalid_address');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return refuse('invalid_address');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return refuse('invalid_address');
  }
  if (url.username !== '' || url.password !== '') {
    return refuse('invalid_address');
  }
  if (url.port !== '' && url.port !== '80' && url.port !== '443') {
    return refuse('invalid_address');
  }
  if (url.hostname === '') return refuse('invalid_address');
  if (url.href.length > MAX_WEB_LINK_LENGTH) return refuse('invalid_address');
  return { ok: true, href: url.href };
}

/** Extra blocks on top of `ipaddr.js` `unicast` (I-2): `198.18.0.0/15` and `::/96`. */
const EXTRA_BLOCKED_V4: Array<[ipaddr.IPv4, number]> = [
  [ipaddr.IPv4.parse('198.18.0.0'), 15],
];
const EXTRA_BLOCKED_V6: Array<[ipaddr.IPv6, number]> = [
  [ipaddr.IPv6.parse('::'), 96],
];

/**
 * Allowlist (`AWL-R-3`): public only when, after stripping IPv6 brackets and unwrapping
 * IPv4-mapped IPv6, `ipaddr.js` classifies the address as `unicast` and it is outside the extra
 * blocks. Anything unparseable is not public.
 */
export function isPublicAddress(ip: string): boolean {
  if (typeof ip !== 'string' || ip === '') return false;
  let addr: ipaddr.IPv4 | ipaddr.IPv6;
  try {
    addr = ipaddr.process(stripBrackets(ip));
  } catch {
    return false;
  }
  if (addr.range() !== 'unicast') return false;
  if (addr.kind() === 'ipv4') {
    return !EXTRA_BLOCKED_V4.some(([net, bits]) =>
      (addr as ipaddr.IPv4).match(net, bits),
    );
  }
  return !EXTRA_BLOCKED_V6.some(([net, bits]) =>
    (addr as ipaddr.IPv6).match(net, bits),
  );
}

/**
 * Per-hop check (I-1): re-applies the full `validateWebLink` rules (protocol, userinfo, port,
 * length) AND the literal-IP check. Node skips `lookup` for literal IPs, so this is the only
 * guard for them. Use it on the first request and in every `beforeRedirect`.
 */
export function checkRedirectHop(url: string): WebLinkCheck {
  const checked = validateWebLink(url);
  if (!checked.ok) return checked;
  const host = stripBrackets(new URL(checked.href).hostname);
  if (ipaddr.isValid(host) && !isPublicAddress(host)) {
    return refuse('blocked_address');
  }
  return checked;
}

/** Raised through the `lookup` callback. Carries no hostname, address or URL. */
export class BlockedAddressError extends Error {
  readonly reason: WebLinkRefusalReason = 'blocked_address';
  readonly code = 'ERR_BLOCKED_ADDRESS';
  constructor() {
    super('Address is not public');
    this.name = 'BlockedAddressError';
  }
}

export type LookupEntry = { address: string; family: number };
export type LookupResolver = (
  hostname: string,
  options: dns.LookupAllOptions,
  callback: (
    err: NodeJS.ErrnoException | null,
    addresses?: LookupEntry[],
  ) => void,
) => void;

const realResolver: LookupResolver = (hostname, options, callback) =>
  dns.lookup(hostname, options, callback as never);

/**
 * `lookup(hostname, options, cb)` for an agent (`AWL-DD-2`, P-19). It always resolves with
 * `{ all: true }`, refuses when ANY answer is non-public, and answers in the shape the caller
 * asked for: the full checked array when `options.all`, otherwise the first checked pair.
 */
export function createGuardedLookup(
  resolve: LookupResolver = realResolver,
): net_LookupFunction {
  return (hostname: string, options: any, callback: any): void => {
    if (typeof options === 'function') {
      callback = options;
      options = {};
    }
    const wantsAll = !!(options && options.all);
    const resolverOptions = { ...(options || {}), all: true };
    resolve(hostname, resolverOptions, (err, addresses) => {
      if (err) return callback(err);
      if (!addresses || addresses.length === 0) {
        return callback(
          Object.assign(new Error('No address resolved'), {
            code: 'ENOTFOUND',
          }),
        );
      }
      if (!addresses.every((entry) => isPublicAddress(entry.address))) {
        return callback(new BlockedAddressError());
      }
      if (wantsAll) return callback(null, addresses);
      return callback(null, addresses[0].address, addresses[0].family);
    });
  };
}

type net_LookupFunction = (
  hostname: string,
  options: any,
  callback: any,
) => void;

/** Default guarded lookup on the real resolver. */
export const guardedLookup = createGuardedLookup();

/** http/https agents whose connections can only go to an address that passed the check. */
export function buildGuardedAgents(resolve?: LookupResolver): {
  httpAgent: http.Agent;
  httpsAgent: https.Agent;
} {
  const lookup = (
    resolve ? createGuardedLookup(resolve) : guardedLookup
  ) as never;
  return {
    httpAgent: new http.Agent({ lookup }),
    httpsAgent: new https.Agent({ lookup }),
  };
}
