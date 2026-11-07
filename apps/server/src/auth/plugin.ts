import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { ServerConfig } from '../config.js';
import type { Db } from '../db.js';
import { HttpError } from '../errors.js';
import { resolveSession, SESSION_COOKIE, type SessionUser } from './sessions.js';

declare module 'fastify' {
  interface FastifyRequest {
    /** The signed-in user, resolved from the session cookie on every request (null = guest). */
    user: SessionUser | null;
  }
}

export function setSessionCookie(
  reply: FastifyReply,
  config: ServerConfig,
  token: string,
  expiresAt: Date,
): void {
  reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    path: '/',
    expires: expiresAt,
  });
}

export function clearSessionCookie(reply: FastifyReply, config: ServerConfig): void {
  reply.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    path: '/',
  });
}

/** Resolves `request.user` from the cookie; drops dead cookies; re-sends renewed ones. */
export function installSessionHook(app: FastifyInstance, db: Db, config: ServerConfig): void {
  app.decorateRequest('user', null);
  app.addHook('onRequest', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE];
    if (!token) return;
    const user = await resolveSession(db, token, config.sessionTtlMs);
    if (!user) {
      clearSessionCookie(reply, config);
      return;
    }
    request.user = user;
    if (user.renewedUntil) setSessionCookie(reply, config, token, user.renewedUntil);
  });
}

/** preHandler for routes that need a signed-in user. */
export async function requireUser(request: FastifyRequest): Promise<void> {
  if (!request.user) throw new HttpError(401, 'UNAUTHENTICATED', 'Please log in.');
}

/** The signed-in user (only call after `requireUser`). */
export function currentUser(request: FastifyRequest): SessionUser {
  if (!request.user) throw new HttpError(401, 'UNAUTHENTICATED', 'Please log in.');
  return request.user;
}
