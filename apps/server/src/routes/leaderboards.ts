import type { FastifyPluginAsync } from 'fastify';
import {
  getLevel,
  getPlanetById,
  type LeaderboardResponse,
  type LevelLeaderboardType,
} from '@space-mission/shared';
import type { AppDeps } from '../app.js';
import { HttpError } from '../errors.js';
import { globalLeaderboard, levelLeaderboard } from '../services/leaderboards.js';

const limit = { type: 'integer', minimum: 1, maximum: 50, default: 10 } as const;

export const leaderboardRoutes =
  ({ db }: AppDeps): FastifyPluginAsync =>
  async (app) => {
    app.get<{
      Params: { levelId: string };
      Querystring: { type: LevelLeaderboardType; limit: number };
      Reply: LeaderboardResponse;
    }>(
      '/levels/:levelId',
      {
        schema: {
          params: {
            type: 'object',
            required: ['levelId'],
            properties: { levelId: { type: 'string', maxLength: 64 } },
          },
          querystring: {
            type: 'object',
            additionalProperties: false,
            properties: {
              type: { type: 'string', enum: ['time', 'score'], default: 'time' },
              limit,
            },
          },
        },
      },
      async (request) => {
        const { levelId } = request.params;
        if (!getPlanetById(levelId)?.inMvp || !getLevel(levelId)) {
          throw new HttpError(404, 'UNKNOWN_LEVEL', 'No leaderboard for that level.');
        }
        return levelLeaderboard(
          db,
          levelId,
          request.query.type,
          request.query.limit,
          request.user?.id,
        );
      },
    );

    app.get<{ Querystring: { limit: number }; Reply: LeaderboardResponse }>(
      '/global',
      {
        schema: {
          querystring: { type: 'object', additionalProperties: false, properties: { limit } },
        },
      },
      async (request) => globalLeaderboard(db, request.query.limit, request.user?.id),
    );
  };
