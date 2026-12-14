import crypto from 'node:crypto';

export type ServerUserRole = 'admin_utama' | 'guru' | 'siswa';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface AuthActor {
  id: number;
  username: string;
  displayName: string;
  email?: string | null;
  role: ServerUserRole;
  approvalStatus: ApprovalStatus;
}

interface TokenPayload {
  sub: number;
  username: string;
  displayName: string;
  email?: string | null;
  role: ServerUserRole;
  approvalStatus: ApprovalStatus;
  jti: string;
  exp: number;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const FALLBACK_SIGNING_SECRET = crypto.randomBytes(32);
const revokedTokenIds = new Set<string>();

function getSigningKey(): Buffer | string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : FALLBACK_SIGNING_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyEnvAdminPasscode(inputPasscode: string): boolean {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (!envPasscode || !inputPasscode) return false;
  const a = Buffer.from(inputPasscode, 'utf8');
  const b = Buffer.from(envPasscode, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isEnvAdminPasscodeConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
}

export function issueSessionToken(actor: AuthActor): string {
  const payload: TokenPayload = {
    sub: actor.id,
    username: actor.username,
    displayName: actor.displayName,
    email: actor.email ?? null,
    role: actor.role,
    approvalStatus: actor.approvalStatus,
    jti: crypto.randomUUID(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningKey())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): AuthActor | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const raw = Buffer.from(encoded, 'base64url').toString('utf8');
    const payload = JSON.parse(raw) as Partial<TokenPayload>;
    if (
      typeof payload.sub !== 'number' ||
      typeof payload.username !== 'string' ||
      typeof payload.displayName !== 'string' ||
      (payload.role !== 'admin_utama' && payload.role !== 'guru' && payload.role !== 'siswa') ||
      (payload.approvalStatus !== 'pending' &&
        payload.approvalStatus !== 'approved' &&
        payload.approvalStatus !== 'rejected') ||
      typeof payload.jti !== 'string' ||
      typeof payload.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > payload.exp || revokedTokenIds.has(payload.jti)) {
      return null;
    }
    return {
      id: payload.sub,
      username: payload.username,
      displayName: payload.displayName,
      email: typeof payload.email === 'string' ? payload.email : null,
      role: payload.role,
      approvalStatus: payload.approvalStatus,
    };
  } catch {
    return null;
  }
}

export function revokeSessionToken(token: string | undefined | null): void {
  if (!token || typeof token !== 'string') return;
  const parts = token.split('.');
  if (parts.length !== 2) return;
  try {
    const raw = Buffer.from(parts[0], 'base64url').toString('utf8');
    const payload = JSON.parse(raw) as Partial<TokenPayload>;
    if (typeof payload.jti === 'string') {
      revokedTokenIds.add(payload.jti);
    }
  } catch {
    // ignore malformed token
  }
}

export function hasGuruAccess(actor: AuthActor | null | undefined): actor is AuthActor {
  if (!actor) return false;
  if (actor.role === 'admin_utama') return true;
  return actor.role === 'guru' && actor.approvalStatus === 'approved';
}

export function hasAdminUtamaAccess(actor: AuthActor | null | undefined): actor is AuthActor {
  return Boolean(actor && actor.role === 'admin_utama' && actor.approvalStatus === 'approved');
}
