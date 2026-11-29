import crypto from 'node:crypto';
import zlib from 'node:zlib';
import type { NextFunction, Request, Response } from 'express';

interface CacheEntry {
  body: string;
  etag: string;
  contentType: string;
  expiresAt: number;
}

export class MemoryResponseCache {
  private readonly store = new Map<string, CacheEntry>();
  private readonly maxEntries: number;

  constructor(maxEntries = 200) {
    this.maxEntries = maxEntries;
  }

  get(key: string): CacheEntry | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry;
  }

  set(key: string, body: string, contentType: string, ttlMs: number): CacheEntry {
    if (this.store.size >= this.maxEntries) {
      const now = Date.now();
      for (const [k, v] of this.store.entries()) {
        if (v.expiresAt <= now) {
          this.store.delete(k);
        }
      }
      if (this.store.size >= this.maxEntries) {
        const oldest = this.store.keys().next().value;
        if (oldest !== undefined) this.store.delete(oldest);
      }
    }

    const digest = crypto.createHash('sha1').update(body).digest('base64url').slice(0, 16);
    const entry: CacheEntry = {
      body,
      etag: `W/"${digest}"`,
      contentType,
      expiresAt: Date.now() + ttlMs,
    };
    this.store.set(key, entry);
    return entry;
  }

  invalidatePrefix(prefix: string): number {
    let removed = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  clear(): void {
    this.store.clear();
  }

  size(): number {
    return this.store.size;
  }
}

export function respondWithCache(
  req: Request,
  res: Response,
  cache: MemoryResponseCache,
  cacheKey: string,
  contentType: string,
  ttlMs: number,
  computeBody: () => string
): void {
  let entry = cache.get(cacheKey);
  const cacheHit = Boolean(entry);
  if (!entry) {
    const body = computeBody();
    entry = cache.set(cacheKey, body, contentType, ttlMs);
  }

  res.setHeader('ETag', entry.etag);
  res.setHeader('Cache-Control', `public, max-age=${Math.max(1, Math.floor(ttlMs / 1000))}, stale-while-revalidate=30`);
  res.setHeader('X-Cache', cacheHit ? 'HIT' : 'MISS');

  const ifNoneMatch = req.headers['if-none-match'];
  if (ifNoneMatch && ifNoneMatch === entry.etag) {
    res.status(304).end();
    return;
  }

  res.setHeader('Content-Type', entry.contentType);
  res.send(entry.body);
}

const COMPRESSIBLE_CONTENT_TYPES = [
  'application/json',
  'text/html',
  'text/plain',
  'text/css',
  'application/javascript',
  'text/javascript',
  'application/xml',
  'text/xml',
  'image/svg+xml',
];

function isCompressible(contentType: string | number | string[] | undefined): boolean {
  if (!contentType) return false;
  const ct = String(contentType).toLowerCase();
  return COMPRESSIBLE_CONTENT_TYPES.some((prefix) => ct.includes(prefix));
}

export function compressionMiddleware(minBytes = 1024) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method === 'HEAD') {
      next();
      return;
    }

    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    const useBrotli = /\bbr\b/i.test(acceptEncoding);
    const useGzip = !useBrotli && /\bgzip\b/i.test(acceptEncoding);

    if (!useBrotli && !useGzip) {
      next();
      return;
    }

    const origSend = res.send.bind(res);
    const origEnd = res.end.bind(res);

    res.send = function compressedSend(body?: unknown): Response {
      if (res.headersSent || res.getHeader('Content-Encoding')) {
        return origSend(body as never);
      }

      let buf: Buffer;
      if (Buffer.isBuffer(body)) {
        buf = body;
      } else if (typeof body === 'string') {
        buf = Buffer.from(body, 'utf8');
      } else if (body && typeof body === 'object') {
        if (!res.getHeader('Content-Type')) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
        }
        buf = Buffer.from(JSON.stringify(body), 'utf8');
      } else {
        return origSend(body as never);
      }

      if (buf.length < minBytes || !isCompressible(res.getHeader('Content-Type'))) {
        return origSend(buf);
      }

      res.setHeader('Vary', 'Accept-Encoding');
      res.removeHeader('Content-Length');

      if (useBrotli) {
        res.setHeader('Content-Encoding', 'br');
        const compressed = zlib.brotliCompressSync(buf, {
          params: {
            [zlib.constants.BROTLI_PARAM_QUALITY]: 4,
          },
        });
        return origSend(compressed);
      }

      res.setHeader('Content-Encoding', 'gzip');
      const compressed = zlib.gzipSync(buf, { level: 6 });
      return origSend(compressed);
    } as Response['send'];

    // Preserve streaming endpoints cleanly without breaking end()
    res.end = origEnd;
    next();
  };
}
