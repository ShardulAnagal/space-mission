import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { installSessionHook } from './auth/plugin.js';
import type { ServerConfig } from './config.js';
import type { Db } from './db.js';
import { installErrorHandler } from './errors.js';
import { authRoutes } from './routes/auth.js';
import { configRoutes } from './routes/config.js';
import { healthRoutes } from './routes/health.js';
import { leaderboardRoutes } from './routes/leaderboards.js';
import { progressRoutes } from './routes/progress.js';
import { installOriginCheck } from './security.js';

export interface AppDeps {
  config: ServerConfig;
  db: Db;
}

/** Builds the Fastify app without starting it, so tests can use `app.inject()`. */
export async function buildApp(
  deps: AppDeps,
  options: FastifyServerOptions = {},
): Promise<FastifyInstance> {
  const { config, db } = deps;
  const app = Fastify({
    ...options,
    trustProxy: config.trustProxy,
    bodyLimit: 64 * 1024,
    // Reject unknown body properties instead of silently dropping them.
    ajv: { customOptions: { removeAdditional: false } },
  });
  installErrorHandler(app);

  await app.register(helmet, {
    // A JSON API: nothing should ever render or frame its responses.
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  });
  await app.register(cors, {
    origin: config.clientOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'DELETE'],
  });
  await app.register(cookie);
  await app.register(rateLimit, {
    global: false,
    errorResponseBuilder: () => ({ statusCode: 429, message: 'Too many requests.' }),
  });
  installOriginCheck(app, config.clientOrigins);
  installSessionHook(app, db, config);

  await app.register(healthRoutes, { prefix: '/api' });
  await app.register(configRoutes(deps), { prefix: '/api' });
  await app.register(authRoutes(deps), { prefix: '/api/auth' });
  await app.register(progressRoutes(deps), { prefix: '/api' });
  await app.register(leaderboardRoutes(deps), { prefix: '/api/leaderboards' });

  return app;
}
