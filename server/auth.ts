import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const MAX_REVOKED_TOKENS = 10000;
const revokedTokens = new Map<string, number>();

export interface SessionPayload {
  userId?: number;
  email: string;
  name: string;
  role: 'client' | 'admin';
  tokenVersion?: number;
  jti?: string;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  session?: SessionPayload;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) {
    return false;
  }
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) {
    return false;
  }
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) {
      return false;
    }
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function signToken(payload: Omit<SessionPayload, 'exp' | 'jti'>, ttlHours = 48): string {
  const fullPayload: SessionPayload = {
    ...payload,
    jti: crypto.randomBytes(8).toString('hex'),
    exp: Date.now() + ttlHours * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function revokeToken(token: string): void {
  const payload = verifyTokenSignatureOnly(token);
  if (!payload?.jti) return;
  const now = Date.now();
  if (revokedTokens.size >= MAX_REVOKED_TOKENS) {
    for (const [k, exp] of revokedTokens.entries()) {
      if (exp <= now) revokedTokens.delete(k);
    }
    if (revokedTokens.size >= MAX_REVOKED_TOKENS) {
      const oldest = revokedTokens.keys().next().value;
      if (oldest !== undefined) revokedTokens.delete(oldest);
    }
  }
  revokedTokens.set(payload.jti, payload.exp);
}

function verifyTokenSignatureOnly(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [encoded, sig] = parts;
  if (!encoded || !sig) {
    return null;
  }
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  try {
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

const getUserTokenVersionStmt = db.prepare('SELECT token_version, role FROM users WHERE id = ?');
const getAdminTokenVersionStmt = db.prepare('SELECT token_version FROM admin_credentials WHERE id = 1');

export function verifyToken(token: string): SessionPayload | null {
  const parsed = verifyTokenSignatureOnly(token);
  if (!parsed) return null;

  if (parsed.jti) {
    const revokedExp = revokedTokens.get(parsed.jti);
    if (revokedExp !== undefined) {
      if (revokedExp > Date.now()) return null;
      revokedTokens.delete(parsed.jti);
    }
  }

  if (parsed.userId) {
    const row = getUserTokenVersionStmt.get(parsed.userId) as
      | { token_version: number; role: string }
      | undefined;
    if (!row || row.role !== parsed.role) {
      return null;
    }
    if (typeof parsed.tokenVersion === 'number' && row.token_version !== parsed.tokenVersion) {
      return null;
    }
  } else if (parsed.role === 'admin' && typeof parsed.tokenVersion === 'number' && !process.env.ADMIN_PASSCODE?.trim()) {
    const adminRow = getAdminTokenVersionStmt.get() as { token_version: number } | undefined;
    if (!adminRow || adminRow.token_version !== parsed.tokenVersion) {
      return null;
    }
  }

  return parsed;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  return header.slice(7).trim() || null;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.session = payload;
  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'admin') {
    res.status(403).json({ error: 'Admin privileges required.' });
    return;
  }
  req.session = payload;
  next();
}
