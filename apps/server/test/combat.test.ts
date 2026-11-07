import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import {
  enemyIdsOf,
  ENEMY_STATS,
  getLevel,
  type LevelRecord,
  type MergeResponse,
  type RunResponse,
} from '@space-mission/shared';
import { Client, resetDb, testApp, testDb } from './helpers.js';

const db = testDb();
let app: FastifyInstance;
let client: Client;

beforeAll(async () => {
  app = await testApp();
});
afterAll(async () => {
  await app.close();
});

/** A 3-star record for a level (all coins, a little under par). */
function perfect(levelId: string): LevelRecord {
  const level = getLevel(levelId);
  if (!level) throw new Error(levelId);
  const time = level.parTimeSeconds * 1000 - 1000;
  return {
    bestStars: 3,
    bestTimeMs: time,
    bestCoins: level.coins.length,
    bestScore: level.coins.length * 100,
    completions: 1,
  };
}

/** Unlocks every MVP level up to (not including) `upTo` via a guest merge. */
async function unlockUpTo(c: Client, upTo: string) {
  const order = [
    'sol-mercury-demo',
    'sol-venus-demo',
    'sol-earth',
    'sol-mars',
    'sol-jupiter',
    'sol-saturn',
    'sol-uranus',
    'sol-neptune',
    'hr8799-e',
    '55cnc-e',
    'trappist1-b',
    'kepler90-b',
  ];
  const levels = Object.fromEntries(
    order.slice(0, order.indexOf(upTo)).map((id) => [id, perfect(id)]),
  );
  const response = await c.post('/api/progress/merge', {
    guestId: '6f1d2c3b-4a59-4e68-8f70-1a2b3c4d5e6f',
    levels,
  });
  expect(response.json<MergeResponse>().progress.unlocks.levels[upTo]).toBe('unlocked');
}

const hr = getLevel('hr8799-e');
const kepler = getLevel('kepler90-b');
if (!hr || !kepler) throw new Error('missing levels');
const hrRun = (changes: Record<string, unknown> = {}) => ({
  levelId: 'hr8799-e',
  timeMs: (hr.parTimeSeconds - 5) * 1000,
  collectedCoinIds: hr.coins.map((c) => c.id),
  destroyedEnemyIds: ['w1-1', 'w1-2', 'w3-4'],
  hitsTaken: 1,
  ...changes,
});

beforeEach(async () => {
  await resetDb(db);
  client = new Client(app);
  await client.register('pilot');
});

describe('combat runs', () => {
  beforeEach(() => unlockUpTo(client, 'hr8799-e'));

  it('scores destroyed enemies, applies the hits rule, and stores both', async () => {
    const response = await client.post('/api/runs', hrRun());
    expect(response.statusCode, response.body).toBe(200);
    const { result } = response.json<RunResponse>();
    expect(result.stars).toBe(3);
    expect(result.score).toBe(hr.coins.length * 100 + 5 * 50 + 3 * ENEMY_STATS.scout.points);
    const stored = await db.run.findFirstOrThrow({ where: { levelId: 'hr8799-e' } });
    expect(stored.destroyedEnemyIds).toEqual(['w1-1', 'w1-2', 'w3-4']);
    expect(stored.hitsTaken).toBe(1);
  });

  it('gives 2 stars instead of 3 with more than one hit', async () => {
    const { result } = (
      await client.post('/api/runs', hrRun({ hitsTaken: 2 }))
    ).json<RunResponse>();
    expect(result.stars).toBe(2);
  });

  it.each([
    [{ destroyedEnemyIds: ['zz-1'] }, 'INVALID_ENEMY_ID'],
    [{ destroyedEnemyIds: ['w1-1', 'w1-1'] }, 'DUPLICATE_ENEMY_ID'],
    [{ destroyedEnemyIds: Array.from({ length: 30 }, (_, i) => `x-${i}`) }, 'TOO_MANY_ENEMIES'],
  ])('rejects bad enemy lists (%j)', async (changes, code) => {
    const response = await client.post('/api/runs', hrRun(changes));
    expect(response.statusCode).toBe(422);
    expect(response.json().error.code).toBe(code);
  });

  it('rejects impossible hit counts at the schema or the rules', async () => {
    expect((await client.post('/api/runs', hrRun({ hitsTaken: -1 }))).statusCode).toBe(400);
    expect((await client.post('/api/runs', hrRun({ hitsTaken: 1.5 }))).statusCode).toBe(400);
    expect((await client.post('/api/runs', hrRun({ hitsTaken: 500 }))).json().error.code).toBe(
      'INVALID_HITS',
    );
  });

  it('accepts older submissions without the new fields (queued offline before the update)', async () => {
    const { levelId, timeMs, collectedCoinIds } = hrRun();
    const response = await client.post('/api/runs', { levelId, timeMs, collectedCoinIds });
    expect(response.statusCode).toBe(200);
  });

  it('rejects enemies or hits on Solar System levels', async () => {
    const response = await client.post('/api/runs', {
      levelId: 'sol-earth',
      timeMs: 25_000,
      collectedCoinIds: [],
      hitsTaken: 1,
    });
    expect(response.json().error.code).toBe('INVALID_HITS');
  });
});

describe('the boss', () => {
  beforeEach(() => unlockUpTo(client, 'kepler90-b'));
  const all = enemyIdsOf(kepler);
  const keplerRun = (changes: Record<string, unknown> = {}) => ({
    levelId: 'kepler90-b',
    timeMs: 60_000,
    collectedCoinIds: [],
    destroyedEnemyIds: all,
    hitsTaken: 0,
    ...changes,
  });

  it('must be destroyed for a Kepler-90 b run to count', async () => {
    const without = await client.post(
      '/api/runs',
      keplerRun({ destroyedEnemyIds: all.filter((id) => id !== 'boss') }),
    );
    expect(without.json().error.code).toBe('BOSS_NOT_DEFEATED');
    const withBoss = await client.post('/api/runs', keplerRun());
    expect(withBoss.statusCode).toBe(200);
    expect(withBoss.json<RunResponse>().result.score).toBeGreaterThanOrEqual(
      ENEMY_STATS.boss.points,
    );
  });

  it('enforces the minimum time including the boss fight', async () => {
    const tooFast = await client.post(
      '/api/runs',
      keplerRun({ timeMs: kepler.minPlausibleTimeSeconds * 1000 - 1 }),
    );
    expect(tooFast.json().error.code).toBe('TIME_TOO_FAST');
  });
});

describe('guest merge of combat records', () => {
  it('caps scores at every enemy and rejects impossibly fast boss levels', async () => {
    const response = await client.post('/api/progress/merge', {
      guestId: '0b6c3c1e-4b2a-4f6e-9a51-2f3d4c5b6a70',
      levels: {
        'hr8799-e': { ...perfect('hr8799-e'), bestScore: 999_999 },
        'kepler90-b': { ...perfect('kepler90-b'), bestTimeMs: 15_000 },
      },
    });
    const body = response.json<MergeResponse>();
    expect(body.merge.rejected).toEqual([{ levelId: 'kepler90-b', code: 'TIME_TOO_FAST' }]);
    const max =
      hr.coins.length * 100 +
      Math.round(((hr.parTimeSeconds * 1000 - (hr.parTimeSeconds * 1000 - 1000)) * 50) / 1000) +
      enemyIdsOf(hr).length * ENEMY_STATS.scout.points;
    expect(body.progress.levels['hr8799-e']?.bestScore).toBe(max);
  });
});
