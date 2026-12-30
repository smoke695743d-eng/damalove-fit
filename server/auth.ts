import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';
import type { AccessTier, UserRole } from '../src/types/index.ts';

// Ephemeral fallback signing key in memory if SESSION_SECRET is not provided in environment
const SESSION_SECRET = process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
  ? process.env.SESSION_SECRET.trim()
  : crypto.randomBytes(32).toString('hex');

export const SESSION_COOKIE_NAME = 'damalove_session';

export interface AuthUser {
  id: number;
  login: string;
  email: string;
  fullName: string;
  role: UserRole;
  accessTier: AccessTier;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

interface TokenPayload {
  uid: number;
  role: UserRole;
  exp: number;
}

export function signSessionToken(userId: number, role: UserRole): string {
  const payload: TokenPayload = {
    uid: userId,
    role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 14, // 14 days
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed || typeof parsed.uid !== 'number' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

export function extractTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  return null;
}

export function resolveAuthUser(req: Request): AuthUser | null {
  const token = extractTokenFromRequest(req);
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const row = db.prepare(`
    SELECT id, login, email, full_name, role, access_tier, is_active
    FROM users
    WHERE id = ?
  `).get(payload.uid) as {
    id: number;
    login: string;
    email: string;
    full_name: string;
    role: UserRole;
    access_tier: AccessTier;
    is_active: number;
  } | undefined;

  if (!row || !row.is_active) return null;

  return {
    id: row.id,
    login: row.login,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    accessTier: row.access_tier,
    isActive: Boolean(row.is_active),
  };
}

export function attachOptionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  req.user = resolveAuthUser(req) || undefined;
  next();
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const user = resolveAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Требуется авторизация для доступа к этому разделу.' });
  }
  req.user = user;
  next();
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  const user = resolveAuthUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Требуется вход в аккаунт администратора.' });
  }
  if (user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Доступ разрешён только тренеру (ADMIN).' });
  }
  req.user = user;
  next();
}

export function setSessionCookie(req: Request, res: Response, token: string) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${60 * 60 * 24 * 14}`,
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

// Verify same-origin / explicit X-Requested-With header on cookie-authenticated mutations
export function verifyMutationOrigin(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }
  // If Authorization Bearer header is used explicitly, CSRF via ambient cookie does not apply
  if (req.headers.authorization?.startsWith('Bearer ')) {
    return next();
  }
  // Require custom header OR matching origin/host
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return next();
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        return next();
      }
    } catch {
      // fall through
    }
  }
  return res.status(403).json({ error: 'Запрос отклонён проверкой безопасности источника.' });
}

export function canUserAccessTier(user: AuthUser | undefined, requiredTier: AccessTier): boolean {
  if (requiredTier === 'FREE') return true;
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  if (requiredTier === 'CLIENT_ACTIVE') {
    return user.role === 'CLIENT' || user.accessTier === 'CLIENT_ACTIVE' || user.accessTier === 'VIP';
  }
  if (requiredTier === 'COURSE_PRO') {
    return user.role === 'CLIENT' || user.accessTier === 'COURSE_PRO' || user.accessTier === 'VIP';
  }
  if (requiredTier === 'VIP') {
    return user.accessTier === 'VIP';
  }
  return false;
}
