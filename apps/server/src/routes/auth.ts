import type { FastifyPluginAsync } from 'fastify';
import {
  PASSWORD_RULES,
  USERNAME_RULES,
  usernameKey,
  validatePassword,
  validateUsername,
  type AuthResponse,
  type CredentialsRequest,
  type DeleteAccountRequest,
  type MeResponse,
} from '@space-mission/shared';
import type { AppDeps } from '../app.js';
import { hashPassword, verifyAgainstDummy, verifyPassword } from '../auth/password.js';
import { clearSessionCookie, currentUser, requireUser, setSessionCookie } from '../auth/plugin.js';
import { createSession, revokeSession } from '../auth/sessions.js';
import { HttpError } from '../errors.js';
import { Prisma } from '../generated/prisma/client.js';

const credentialsSchema = {
  type: 'object',
  required: ['username', 'password'],
  additionalProperties: false,
  properties: {
    // Loose bounds here; the exact rules (with friendly messages) are checked in the handler.
    username: { type: 'string', minLength: 1, maxLength: 64 },
    password: { type: 'string', minLength: 1, maxLength: PASSWORD_RULES.maxLength },
  },
} as const;

const INVALID_CREDENTIALS = new HttpError(
  401,
  'INVALID_CREDENTIALS',
  'Incorrect username or password.',
);

export const authRoutes =
  ({ db, config }: AppDeps): FastifyPluginAsync =>
  async (app) => {
    // Per-IP budget, counted separately for register and login.
    const authLimit = {
      rateLimit: { max: config.rateLimits.auth.max, timeWindow: config.rateLimits.auth.windowMs },
    };

    app.post<{ Body: CredentialsRequest; Reply: AuthResponse }>(
      '/register',
      { schema: { body: credentialsSchema }, config: authLimit },
      async (request, reply) => {
        const { username, password } = request.body;
        const usernameProblem = validateUsername(username);
        if (usernameProblem) throw new HttpError(400, 'INVALID_USERNAME', usernameProblem);
        const passwordProblem = validatePassword(password);
        if (passwordProblem) throw new HttpError(400, 'INVALID_PASSWORD', passwordProblem);

        const passwordHash = await hashPassword(password);
        let user;
        try {
          user = await db.user.create({
            data: { username, usernameKey: usernameKey(username), passwordHash },
          });
        } catch (error) {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            throw new HttpError(409, 'USERNAME_TAKEN', 'That username is already taken.');
          }
          throw error;
        }
        const session = await createSession(
          db,
          user.id,
          config.sessionTtlMs,
          request.headers['user-agent'],
        );
        setSessionCookie(reply, config, session.token, session.expiresAt);
        return reply.status(201).send({ user: { username: user.username } });
      },
    );

    app.post<{ Body: CredentialsRequest; Reply: AuthResponse }>(
      '/login',
      { schema: { body: credentialsSchema }, config: authLimit },
      async (request, reply) => {
        const { username, password } = request.body;
        const user =
          username.length <= USERNAME_RULES.maxLength
            ? await db.user.findUnique({ where: { usernameKey: usernameKey(username) } })
            : null;
        const ok = user
          ? await verifyPassword(user.passwordHash, password)
          : await verifyAgainstDummy(password);
        if (!user || !ok) throw INVALID_CREDENTIALS;

        const session = await createSession(
          db,
          user.id,
          config.sessionTtlMs,
          request.headers['user-agent'],
        );
        setSessionCookie(reply, config, session.token, session.expiresAt);
        return { user: { username: user.username } };
      },
    );

    // Idempotent: logging out without a session is fine.
    app.post('/logout', async (request, reply) => {
      if (request.user) await revokeSession(db, request.user.sessionId);
      clearSessionCookie(reply, config);
      return reply.status(204).send();
    });

    // Deletes the account and everything that belongs to it (sessions, progress, runs, coin
    // ledger, merged guest records: all cascade from users). Needs the current password.
    app.delete<{ Body: DeleteAccountRequest }>(
      '/account',
      {
        schema: {
          body: {
            type: 'object',
            required: ['password'],
            additionalProperties: false,
            properties: {
              password: { type: 'string', minLength: 1, maxLength: PASSWORD_RULES.maxLength },
            },
          },
        },
        preHandler: requireUser,
        config: authLimit,
      },
      async (request, reply) => {
        const sessionUser = currentUser(request);
        const user = await db.user.findUnique({ where: { id: sessionUser.id } });
        if (!user || !(await verifyPassword(user.passwordHash, request.body.password))) {
          throw new HttpError(401, 'INVALID_CREDENTIALS', 'Incorrect password.');
        }
        await db.user.delete({ where: { id: user.id } });
        request.log.info({ userId: user.id }, 'account deleted');
        clearSessionCookie(reply, config);
        return reply.status(204).send();
      },
    );

    app.get<{ Reply: MeResponse }>('/me', async (request) => ({
      user: request.user ? { username: request.user.username } : null,
    }));
  };
