import type { FastifyPluginAsync } from 'fastify';
import type { ServerConfigResponse } from '@space-mission/shared';
import type { AppDeps } from '../app.js';

/** Public settings the client must agree with. No secrets here: anyone can read this. */
export const configRoutes =
  ({ config }: AppDeps): FastifyPluginAsync =>
  async (app) => {
    app.get<{ Reply: ServerConfigResponse }>(
      '/config',
      {
        schema: {
          response: {
            200: {
              type: 'object',
              required: ['progressionLocksEnabled'],
              properties: { progressionLocksEnabled: { type: 'boolean' } },
            },
          },
        },
      },
      async () => ({ progressionLocksEnabled: config.progressionLocksEnabled }),
    );
  };
