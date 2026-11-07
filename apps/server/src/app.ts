import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { healthRoutes } from './routes/health.js';

/** Builds the Fastify app without starting it, so tests can use `app.inject()`. */
export async function buildApp(options: FastifyServerOptions = {}): Promise<FastifyInstance> {
  const app = Fastify(options);

  await app.register(healthRoutes, { prefix: '/api' });

  return app;
}
