import { Injectable, Logger } from '@nestjs/common';
import axios, { CancelTokenSource } from 'axios';
import { convert } from 'html-to-text';
import { Readable } from 'stream';
import {
  BlockedAddressError,
  buildGuardedAgents,
  checkRedirectHop,
  WebLinkCheck,
} from './web-link/web-link-guard';

/**
 * Web link fetcher and extractor (spec `bilateral/ai-web-link-sources`, AWL-T-3).
 * AWL-R-4 (bounded fetch), AWL-R-5 (snapshot), AWL-R-6 (refusal categories), AWL-R-12 (logs),
 * AWL-R-20 / AWL-DD-8 (PDF kept as bytes), AWL-DD-3 (`html-to-text`).
 *
 * Invariants:
 *  - I-4: no raw axios / DNS / stream error crosses this boundary. Every failure is mapped to a
 *    refusal category and `fetchAll` itself never rejects.
 *  - I-16: the response stream is destroyed on every exit path (`finally`), and on the
 *    non-2xx path the error's own `response.data` stream is destroyed too.
 *  - AWL-R-12: logs carry host, outcome, status and bytes only. `err.message` is never logged
 *    or echoed (resolver errors embed the host name, axios errors embed the URL).
 */

export type WebLinkFailureReason =
  | 'invalid_address'
  | 'blocked_address'
  | 'unreachable'
  | 'too_large'
  | 'unsupported_content'
  | 'not_enough_text';

export interface WebLinkRefusal {
  url: string;
  reason: WebLinkFailureReason;
}

/** `url` is the address the user submitted (never the final redirect target, AWL-R-5). */
export type WebLinkSnapshot =
  | { url: string; kind: 'text'; text: string; bytes: number }
  | { url: string; kind: 'pdf'; data: Buffer; bytes: number };

export type FetchAllResult =
  | { ok: true; snapshots: WebLinkSnapshot[] }
  | { ok: false; refusals: WebLinkRefusal[] };

export const WEB_LINK_LIMITS = {
  linkMs: 10_000,
  batchMs: 20_000,
  textMaxBytes: 5 * 1024 * 1024,
  pdfMaxBytes: 25 * 1024 * 1024,
  minTextChars: 200,
  maxRedirects: 3,
};

/** Seam to the T-2 guard. Production uses the real one; tests may swap it (loopback server). */
export interface WebLinkGuardPort {
  checkHop: (url: string) => WebLinkCheck;
  buildAgents: () => ReturnType<typeof buildGuardedAgents>;
}

const defaultGuard: WebLinkGuardPort = {
  checkHop: checkRedirectHop,
  buildAgents: () => buildGuardedAgents(),
};

const HOP_ERROR_CODE = 'ERR_WEB_LINK_HOP_REFUSED';

/** Thrown from `beforeRedirect`; carries only the refusal category, never the URL. */
class HopRefusedError extends Error {
  readonly code = HOP_ERROR_CODE;
  constructor(readonly reason: 'invalid_address' | 'blocked_address') {
    super('Redirect hop refused');
    this.name = 'HopRefusedError';
  }
}

/** Internal control-flow error; never escapes `fetchOne`. */
class LinkRefused extends Error {
  constructor(
    readonly reason: WebLinkFailureReason,
    readonly status?: number,
  ) {
    super(reason);
  }
}

interface LinkOutcome {
  snapshot?: WebLinkSnapshot;
  reason?: WebLinkFailureReason;
  status?: number;
  bytes: number;
}

const HTML_TYPES = new Set(['text/html', 'application/xhtml+xml']);

@Injectable()
export class BilateralAiWebLinkService {
  private readonly logger = new Logger(BilateralAiWebLinkService.name);

  /** Overridable by tests only. */
  protected limits = WEB_LINK_LIMITS;
  protected guard: WebLinkGuardPort = defaultGuard;

  async fetchAll(urls: string[]): Promise<FetchAllResult> {
    const input = Array.isArray(urls) ? urls : [];
    const total = input.length;

    // Phase 1: validation with no I/O (T-2). Duplicates compare on the normalized href.
    // The first request URL goes through the same per-hop check as redirects (literal IPs
    // skip `lookup`, so this is their only guard).
    const refusals: WebLinkRefusal[] = [];
    const seen = new Set<string>();
    const valid: Array<{ url: string; href: string; index: number }> = [];
    input.forEach((raw, index) => {
      const checked = this.safeCheckHop(raw);
      if (checked.ok === false) {
        refusals.push({ url: raw, reason: checked.reason });
        this.logLine(index, total, raw, checked.reason);
        return;
      }
      if (seen.has(checked.href)) {
        refusals.push({ url: raw, reason: 'invalid_address' });
        this.logLine(index, total, raw, 'invalid_address');
        return;
      }
      seen.add(checked.href);
      valid.push({ url: raw, href: checked.href, index });
    });
    if (refusals.length > 0) {
      return { ok: false, refusals };
    }

    // Phase 2: parallel fetch under one batch wall clock.
    const aborters = new Set<() => void>();
    const batchTimer = setTimeout(() => {
      for (const abort of Array.from(aborters)) abort();
    }, this.limits.batchMs);
    let outcomes: LinkOutcome[];
    try {
      outcomes = await Promise.all(
        valid.map((entry) => this.fetchOne(entry.href, aborters)),
      );
    } finally {
      clearTimeout(batchTimer);
    }

    const snapshots: WebLinkSnapshot[] = [];
    outcomes.forEach((outcome, i) => {
      const { url, index } = valid[i];
      this.logLine(index, total, url, outcome.reason ?? 'ok', outcome);
      if (outcome.snapshot) {
        snapshots.push({ ...outcome.snapshot, url });
      } else {
        refusals.push({ url, reason: outcome.reason });
      }
    });
    if (refusals.length > 0) return { ok: false, refusals };
    return { ok: true, snapshots };
  }

  private safeCheckHop(raw: string): WebLinkCheck {
    try {
      return this.guard.checkHop(raw);
    } catch {
      return { ok: false, reason: 'invalid_address' };
    }
  }

  private async fetchOne(
    href: string,
    aborters: Set<() => void>,
  ): Promise<LinkOutcome> {
    const source: CancelTokenSource = axios.CancelToken.source();
    let stream: Readable | undefined;
    let status: number | undefined;
    let bytes = 0;
    const abort = () => {
      source.cancel('web link wall clock');
      stream?.destroy();
    };
    aborters.add(abort);
    const linkTimer = setTimeout(abort, this.limits.linkMs);
    try {
      const agents = this.guard.buildAgents();
      let response;
      try {
        response = await axios.request<Readable>({
          url: href,
          method: 'GET',
          httpAgent: agents.httpAgent,
          httpsAgent: agents.httpsAgent,
          proxy: false,
          maxRedirects: this.limits.maxRedirects,
          beforeRedirect: (options: any) => {
            const hop = this.guard.checkHop(String(options?.href ?? ''));
            if (hop.ok === false) throw new HopRefusedError(hop.reason);
          },
          responseType: 'stream',
          validateStatus: (s) => s >= 200 && s < 300,
          cancelToken: source.token,
          withCredentials: false,
          headers: {
            'User-Agent': 'PRMS-AI-Screening/1.0',
            Accept: 'text/html, text/plain, application/pdf',
          },
        });
      } catch (err) {
        // Non-2xx: the error carries the unread response stream (I-16).
        const errStream = (err as any)?.response?.data;
        if (errStream && typeof errStream.destroy === 'function') {
          errStream.destroy();
        }
        status = (err as any)?.response?.status;
        throw new LinkRefused(this.mapError(err), status);
      }
      stream = response.data;
      status = response.status;

      const contentType = String(response.headers['content-type'] ?? '');
      const mime = contentType.split(';')[0].trim().toLowerCase();
      const isPdf = mime === 'application/pdf';
      const isHtml = HTML_TYPES.has(mime);
      const isText = mime === 'text/plain';
      if (!isPdf && !isHtml && !isText) {
        throw new LinkRefused('unsupported_content', status);
      }
      const cap = isPdf ? this.limits.pdfMaxBytes : this.limits.textMaxBytes;
      const declared = Number(response.headers['content-length']);
      if (Number.isFinite(declared) && declared > cap) {
        throw new LinkRefused('too_large', status);
      }

      const body = await this.readCapped(stream, cap, (n) => (bytes = n));
      bytes = body.length;

      if (isPdf) {
        return {
          snapshot: { url: href, kind: 'pdf', data: body, bytes },
          status,
          bytes,
        };
      }
      const raw = this.decode(body, contentType);
      const text = (isHtml ? this.htmlToText(raw) : raw).trim();
      if (text.length < this.limits.minTextChars) {
        throw new LinkRefused('not_enough_text', status);
      }
      return {
        snapshot: { url: href, kind: 'text', text, bytes },
        status,
        bytes,
      };
    } catch (err) {
      if (err instanceof LinkRefused) {
        return { reason: err.reason, status: err.status ?? status, bytes };
      }
      // Anything unexpected (stream error, extractor throw): still a category, never raw.
      return { reason: this.mapError(err), status, bytes };
    } finally {
      clearTimeout(linkTimer);
      aborters.delete(abort);
      if (stream && !stream.destroyed) stream.destroy();
    }
  }

  /** Streaming byte counter: rejects `too_large` and destroys the stream past the cap. */
  private readCapped(
    stream: Readable,
    cap: number,
    onCount: (n: number) => void,
  ): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      let total = 0;
      let settled = false;
      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        fn();
      };
      stream.on('data', (chunk: Buffer | string) => {
        if (settled) return;
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        if (total + buf.length > cap) {
          finish(() => {
            stream.destroy();
            reject(new LinkRefused('too_large'));
          });
          return;
        }
        total += buf.length;
        onCount(total);
        chunks.push(buf);
      });
      stream.on('end', () =>
        finish(() => resolve(Buffer.concat(chunks, total))),
      );
      stream.on('error', (err) =>
        finish(() => reject(new LinkRefused(this.mapError(err)))),
      );
      // destroy() without an error (timer abort) only emits `close`.
      stream.on('close', () =>
        finish(() => reject(new LinkRefused('unreachable'))),
      );
    });
  }

  /** `code` / `cause` based mapping (never `reason`, never `message`). */
  private mapError(err: unknown): WebLinkFailureReason {
    let current: any = err;
    for (let depth = 0; current && depth < 5; depth++) {
      if (current instanceof LinkRefused) return current.reason;
      if (current instanceof HopRefusedError) return current.reason;
      if (
        current instanceof BlockedAddressError ||
        current?.code === 'ERR_BLOCKED_ADDRESS'
      ) {
        return 'blocked_address';
      }
      if (current?.code === HOP_ERROR_CODE) return current.reason;
      current = current.cause;
    }
    return 'unreachable';
  }

  private decode(body: Buffer, contentType: string): string {
    const match = /charset\s*=\s*"?([^";\s]+)/i.exec(contentType);
    const charset = match ? match[1].toLowerCase() : 'utf-8';
    try {
      return new TextDecoder(charset).decode(body);
    } catch {
      return new TextDecoder('utf-8').decode(body);
    }
  }

  private htmlToText(html: string): string {
    return convert(html, {
      wordwrap: false,
      selectors: [
        { selector: 'a', options: { ignoreHref: true } },
        { selector: 'img', format: 'skip' },
        { selector: 'script', format: 'skip' },
        { selector: 'style', format: 'skip' },
        { selector: 'noscript', format: 'skip' },
        { selector: 'nav', format: 'skip' },
        { selector: 'header', format: 'skip' },
        { selector: 'footer', format: 'skip' },
      ],
    });
  }

  /** AWL-R-12: host, outcome, status, bytes. Never href, path, query, body or err.message. */
  private logLine(
    index: number,
    total: number,
    raw: string,
    outcome: string,
    detail?: { status?: number; bytes?: number },
  ): void {
    let host = '-';
    try {
      host = new URL(raw).hostname || '-';
    } catch {
      host = '-';
    }
    const line = `web link ${index + 1}/${total} host=${host} outcome=${outcome} status=${detail?.status ?? '-'} bytes=${detail?.bytes ?? 0}`;
    if (outcome === 'ok') this.logger.log(line);
    else this.logger.warn(line);
  }
}
