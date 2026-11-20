import type { FastifyPluginAsync } from 'fastify';
import { unlockOptionsFor } from '@space-mission/shared';
import type {
  EndlessRunResponse,
  EndlessRunSubmission,
  MergeRequest,
  MergeResponse,
  ProgressResponse,
  RunResponse,
  RunSubmission,
} from '@space-mission/shared';
import type { AppDeps } from '../app.js';
import { currentUser, requireUser } from '../auth/plugin.js';
import { submitEndlessRun } from '../services/endless.js';
import { getProgress, mergeGuest, RunRejected, submitRun } from '../services/progress.js';

const levelId = { type: 'string', minLength: 1, maxLength: 64, pattern: '^[a-z0-9-]+$' } as const;

const runSchema = {
  type: 'object',
  required: ['levelId', 'timeMs', 'collectedCoinIds'],
  additionalProperties: false,
  properties: {
    levelId,
    timeMs: { type: 'number', minimum: 0 },
    collectedCoinIds: {
      type: 'array',
      maxItems: 200,
      items: { type: 'string', minLength: 1, maxLength: 32 },
    },
    // Optional so runs queued offline by older clients still sync (defaults: [] and 0).
    // Combat fields: kept for Andromeda; every Milky Way level requires them empty/0.
    destroyedEnemyIds: {
      type: 'array',
      maxItems: 200,
      items: { type: 'string', minLength: 1, maxLength: 32 },
    },
    hitsTaken: { type: 'integer', minimum: 0, maximum: 1000 },
    // Optional (default 0) for the same reason; the shared rules also cap it (MAX_CRASHES).
    crashes: { type: 'integer', minimum: 0, maximum: 1000 },
  },
} as const;

const recordSchema = {
  type: 'object',
  required: ['bestStars', 'bestTimeMs', 'bestCoins', 'bestScore', 'completions'],
  additionalProperties: false,
  properties: {
    bestStars: { type: 'integer', minimum: 0, maximum: 3 },
    bestTimeMs: { type: 'number', minimum: 0 },
    bestCoins: { type: 'integer', minimum: 0 },
    bestScore: { type: 'integer', minimum: 0 },
    completions: { type: 'integer', minimum: 1, maximum: 1_000_000 },
  },
} as const;

const endlessStatsSchema = {
  type: 'object',
  required: ['bestScore', 'bestDistanceM', 'furthestZone', 'runs'],
  additionalProperties: false,
  properties: {
    bestScore: { type: 'integer', minimum: 0, maximum: 100_000_000 },
    bestDistanceM: { type: 'integer', minimum: 0, maximum: 100_000_000 },
    furthestZone: { type: 'integer', minimum: -1, maximum: 10_000 },
    runs: { type: 'integer', minimum: 0, maximum: 1_000_000 },
  },
} as const;

const mergeSchema = {
  type: 'object',
  required: ['guestId', 'levels'],
  additionalProperties: false,
  properties: {
    guestId: { type: 'string', format: 'uuid' },
    levels: {
      type: 'object',
      maxProperties: 100,
      propertyNames: levelId,
      additionalProperties: recordSchema,
    },
    // Optional so older clients' merges still work.
    endless: {
      type: 'object',
      required: ['stats', 'coins'],
      additionalProperties: false,
      properties: {
        stats: endlessStatsSchema,
        coins: { type: 'integer', minimum: 0, maximum: 1_000_000 },
      },
    },
  },
} as const;

/** Deep Space Run submission (see docs/DEEP-SPACE-RUN.md for what the server checks). */
const endlessRunSchema = {
  type: 'object',
  required: ['seed', 'generatorVersion', 'durationMs', 'distancePx', 'coinsByZone', 'score'],
  additionalProperties: false,
  properties: {
    seed: { type: 'integer', minimum: 0, maximum: 4294967295 },
    generatorVersion: { type: 'integer', minimum: 1, maximum: 1000 },
    durationMs: { type: 'number', minimum: 0 },
    distancePx: { type: 'number', minimum: 0 },
    coinsByZone: {
      type: 'array',
      maxItems: 500,
      items: { type: 'integer', minimum: 0, maximum: 100_000 },
    },
    score: { type: 'integer', minimum: 0 },
  },
} as const;

export const progressRoutes =
  ({ db, config }: AppDeps): FastifyPluginAsync =>
  async (app) => {
    // Review mode: PROGRESSION_LOCKS_ENABLED=false skips only the "level is unlocked" check.
    const unlock = unlockOptionsFor(config.progressionLocksEnabled);
    const perUser = (limit: { max: number; windowMs: number }) => ({
      rateLimit: {
        max: limit.max,
        timeWindow: limit.windowMs,
        // Runs after the session is resolved, so the budget is per user, not per IP.
        hook: 'preHandler' as const,
        keyGenerator: (request: { user: { id: string } | null; ip: string }) =>
          request.user?.id ?? request.ip,
      },
    });

    app.get<{ Reply: ProgressResponse }>('/progress', { preHandler: requireUser }, (request) =>
      getProgress(db, currentUser(request).id, unlock),
    );

    app.post<{ Body: RunSubmission; Reply: RunResponse }>(
      '/runs',
      {
        schema: { body: runSchema },
        preHandler: requireUser,
        config: perUser(config.rateLimits.runs),
      },
      async (request) => {
        const user = currentUser(request);
        try {
          return await submitRun(db, user.id, request.body, unlock);
        } catch (error) {
          if (error instanceof RunRejected) {
            // Logged for anti-cheat review; never stored as a result.
            request.log.warn(
              { userId: user.id, levelId: request.body.levelId, code: error.code },
              'run rejected',
            );
          }
          throw error;
        }
      },
    );

    // Deep Space Run: same per-user budget as level runs (its own counter).
    app.post<{ Body: EndlessRunSubmission; Reply: EndlessRunResponse }>(
      '/endless/runs',
      {
        schema: { body: endlessRunSchema },
        preHandler: requireUser,
        config: perUser(config.rateLimits.runs),
      },
      async (request) => {
        const user = currentUser(request);
        try {
          return await submitEndlessRun(db, user.id, request.body, unlock);
        } catch (error) {
          if (error instanceof RunRejected) {
            request.log.warn(
              { userId: user.id, seed: request.body.seed, code: error.code },
              'endless run rejected',
            );
          }
          throw error;
        }
      },
    );

    app.post<{ Body: MergeRequest; Reply: MergeResponse }>(
      '/progress/merge',
      {
        schema: { body: mergeSchema },
        preHandler: requireUser,
        config: perUser(config.rateLimits.merge),
      },
      async (request) => {
        const user = currentUser(request);
        const response = await mergeGuest(db, user.id, request.body, unlock);
        if (response.merge.rejected.length > 0) {
          request.log.warn(
            { userId: user.id, guestId: request.body.guestId, rejected: response.merge.rejected },
            'guest records rejected',
          );
        }
        return response;
      },
    );
  };
