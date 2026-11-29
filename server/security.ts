import type { NextFunction, Request, Response } from 'express';

const SAFE_IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const SAFE_PACKAGE_EXTENSIONS = new Set(['.zip', '.jar', '.gz', '.tgz', '.json', '.txt', '.md']);

const SAFE_UPLOAD_MIME_PREFIXES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/zip',
  'application/x-zip-compressed',
  'application/java-archive',
  'application/x-java-archive',
  'application/gzip',
  'application/x-gzip',
  'application/json',
  'text/plain',
  'text/markdown',
  'application/octet-stream',
];

export function isAllowedUpload(filename: string, mimetype: string): boolean {
  const lower = filename.toLowerCase().trim();
  const lastDot = lower.lastIndexOf('.');
  if (lastDot <= 0) return false;
  const ext = lower.slice(lastDot);
  const isAllowedExt = SAFE_IMAGE_EXTENSIONS.has(ext) || SAFE_PACKAGE_EXTENSIONS.has(ext);
  if (!isAllowedExt) return false;

  const cleanMime = mimetype.split(';')[0].trim().toLowerCase();
  if (!cleanMime) return true;
  if (cleanMime.includes('html') || cleanMime.includes('svg') || cleanMime.includes('javascript') || cleanMime.includes('php')) {
    return false;
  }
  return SAFE_UPLOAD_MIME_PREFIXES.includes(cleanMime);
}

export function isImageExtension(filename: string): boolean {
  const lower = filename.toLowerCase().trim();
  const lastDot = lower.lastIndexOf('.');
  if (lastDot <= 0) return false;
  return SAFE_IMAGE_EXTENSIONS.has(lower.slice(lastDot));
}

export function isPrivateOrLocalHostname(hostname: string): boolean {
  const clean = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!clean || clean === 'localhost' || clean.endsWith('.localhost') || clean.endsWith('.local') || clean.endsWith('.internal')) {
    return true;
  }
  if (clean === '::1' || clean === '0:0:0:0:0:0:0:1' || clean === '0.0.0.0') {
    return true;
  }
  if (/^fc[0-9a-f]{2}:/i.test(clean) || /^fd[0-9a-f]{2}:/i.test(clean) || /^fe80:/i.test(clean)) {
    return true;
  }
  const ipv4Match = clean.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

export function isPublicExternalHttpsUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return false;
    if (!parsed.hostname || parsed.hostname.length < 4 || !parsed.hostname.includes('.')) return false;
    return !isPrivateOrLocalHostname(parsed.hostname);
  } catch {
    return false;
  }
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function applySecurityHeaders(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(self)');
  res.setHeader(
    'Content-Security-Policy',
    "object-src 'none'; base-uri 'self'; form-action 'self' https://www.sandbox.paypal.com https://*.paypal.com"
  );

  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol;
  if (proto === 'https' || req.secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

export function enforceSameOriginApi(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }

  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }

  const expectedHost = (
    (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() ||
    req.get('host') ||
    ''
  ).toLowerCase();

  try {
    const originHost = new URL(origin).host.toLowerCase();
    if (expectedHost && originHost !== expectedHost) {
      res.status(403).json({ error: 'Cross-origin state mutations are not permitted.' });
      return;
    }
  } catch {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  next();
}

interface RateBucket {
  count: number;
  resetAt: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  maxKeys?: number;
  message?: string;
  keyPrefix?: string;
}

export function createRateLimiter(options: RateLimiterOptions) {
  const maxKeys = options.maxKeys ?? 15000;
  const buckets = new Map<string, RateBucket>();

  function pruneIfNeeded(now: number) {
    if (buckets.size < maxKeys) return;
    for (const [k, b] of buckets.entries()) {
      if (b.resetAt <= now) {
        buckets.delete(k);
      }
      if (buckets.size < maxKeys * 0.75) break;
    }
    if (buckets.size >= maxKeys) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey !== undefined) {
        buckets.delete(oldestKey);
      }
    }
  }

  function check(key: string): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
    const now = Date.now();
    const scopedKey = `${options.keyPrefix ?? 'rl'}:${key}`;
    const existing = buckets.get(scopedKey);

    if (!existing || existing.resetAt <= now) {
      pruneIfNeeded(now);
      buckets.set(scopedKey, { count: 1, resetAt: now + options.windowMs });
      return {
        allowed: true,
        remaining: Math.max(0, options.maxRequests - 1),
        retryAfterSeconds: Math.ceil(options.windowMs / 1000),
      };
    }

    existing.count += 1;
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    if (existing.count > options.maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, options.maxRequests - existing.count),
      retryAfterSeconds,
    };
  }

  function middleware(req: Request, res: Response, next: NextFunction): void {
    const ip = getClientIp(req);
    const result = check(ip);
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(result.remaining));
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSeconds));
      res.status(429).json({
        error: options.message || 'Too many requests. Please wait a moment and try again.',
        retryAfterSeconds: result.retryAfterSeconds,
      });
      return;
    }
    next();
  }

  return { check, middleware };
}

interface LockoutRecord {
  failures: number;
  lockedUntil: number;
  lastAttemptAt: number;
}

export class LoginLockoutTracker {
  private readonly records = new Map<string, LockoutRecord>();
  private readonly maxFailures: number;
  private readonly lockoutMs: number;
  private readonly maxRecords: number;

  constructor(maxFailures = 8, lockoutMs = 5 * 60 * 1000, maxRecords = 10000) {
    this.maxFailures = maxFailures;
    this.lockoutMs = lockoutMs;
    this.maxRecords = maxRecords;
  }

  checkLocked(key: string): { locked: boolean; retryAfterSeconds: number } {
    const rec = this.records.get(key);
    if (!rec) return { locked: false, retryAfterSeconds: 0 };
    const now = Date.now();
    if (rec.lockedUntil > now) {
      return {
        locked: true,
        retryAfterSeconds: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000)),
      };
    }
    if (now - rec.lastAttemptAt > this.lockoutMs * 2) {
      this.records.delete(key);
    }
    return { locked: false, retryAfterSeconds: 0 };
  }

  recordFailure(key: string): void {
    const now = Date.now();
    if (this.records.size >= this.maxRecords) {
      for (const [k, v] of this.records.entries()) {
        if (now - v.lastAttemptAt > this.lockoutMs) {
          this.records.delete(k);
        }
        if (this.records.size < this.maxRecords * 0.75) break;
      }
      if (this.records.size >= this.maxRecords) {
        const oldest = this.records.keys().next().value;
        if (oldest !== undefined) this.records.delete(oldest);
      }
    }

    const existing = this.records.get(key);
    const failures = existing && now - existing.lastAttemptAt <= this.lockoutMs ? existing.failures + 1 : 1;
    const lockedUntil = failures >= this.maxFailures ? now + this.lockoutMs : 0;
    this.records.set(key, { failures, lockedUntil, lastAttemptAt: now });
  }

  clear(key: string): void {
    this.records.delete(key);
  }
}
