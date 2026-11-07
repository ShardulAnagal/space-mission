import { createHash, randomBytes } from 'node:crypto';
import type { Db } from '../db.js';

export const SESSION_COOKIE = 'sm_session';

/** 32 random bytes, base64url: the only copy lives in the user's cookie. */
export function newSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export interface SessionUser {
  id: string;
  username: string;
  sessionId: string;
  /** Set when the session's expiry was pushed forward (the cookie should be re-sent). */
  renewedUntil?: Date;
}

export async function createSession(
  db: Db,
  userId: string,
  ttlMs: number,
  userAgent: string | undefined,
): Promise<{ token: string; expiresAt: Date }> {
  const token = newSessionToken();
  const expiresAt = new Date(Date.now() + ttlMs);
  await db.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      userAgent: userAgent?.slice(0, 256) ?? null,
    },
  });
  return { token, expiresAt };
}

/**
 * Resolves a cookie token to its user. Expired or revoked sessions resolve to null.
 * Sliding renewal: once less than half the lifetime remains, the expiry moves to now + TTL.
 */
export async function resolveSession(
  db: Db,
  token: string,
  ttlMs: number,
  now = new Date(),
): Promise<SessionUser | null> {
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, username: true } } },
  });
  if (!session || session.revokedAt || session.expiresAt <= now) return null;

  const user: SessionUser = {
    id: session.user.id,
    username: session.user.username,
    sessionId: session.id,
  };
  if (session.expiresAt.getTime() - now.getTime() < ttlMs / 2) {
    const expiresAt = new Date(now.getTime() + ttlMs);
    await db.session.update({ where: { id: session.id }, data: { expiresAt, lastSeenAt: now } });
    user.renewedUntil = expiresAt;
  }
  return user;
}

export async function revokeSession(db: Db, sessionId: string): Promise<void> {
  await db.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
}
