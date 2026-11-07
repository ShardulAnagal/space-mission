/**
 * Review mode (PROGRESSION_LOCKS_ENABLED=false): only the "level is unlocked" check is skipped.
 * Every other validation rule must reject bad runs in both modes.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import {
  enemyIdsOf,
  getLevel,
  type MergeResponse,
  type ProgressResponse,
  type RunResponse,
  type RunSubmission,
  type ServerConfigResponse,
} from '@space-mission/shared';
import { Client, resetDb, runFor, testApp, testDb } from './helpers.js';

const db = testDb();
let locked: FastifyInstance;
let open: FastifyInstance;

beforeAll(async () => {
  locked = await testApp({ progressionLocksEnabled: true });
  open = await testApp({ progressionLocksEnabled: false });
});
afterAll(async () => {
  await locked.close();
  await open.close();
});
beforeEach(() => resetDb(db));

async function pilot(app: FastifyInstance): Promise<Client> {
  const client = new Client(app);
  const response = await client.register('pilot');
  expect(response.statusCode, response.body).toBe(201);
  return client;
}

/** A valid completed run, including the combat fields for combat levels. */
function validRun(levelId: string): RunSubmission {
  const level = getLevel(levelId);
  if (!level) throw new Error(levelId);
  return { ...runFor(levelId, 'all'), destroyedEnemyIds: enemyIdsOf(level), hitsTaken: 0 };
}

const modes = [
  { name: 'locks on', app: () => locked },
  { name: 'locks off', app: () => open },
] as const;

describe('GET /api/config', () => {
  it('reports the server setting', async () => {
    const on = await new Client(locked).get('/api/config');
    expect(on.json<ServerConfigResponse>()).toEqual({ progressionLocksEnabled: true });
    const off = await new Client(open).get('/api/config');
    expect(off.json<ServerConfigResponse>()).toEqual({ progressionLocksEnabled: false });
  });
});

describe('normally-locked levels', () => {
  const lockedLevels = ['sol-mars', 'hr8799-e', '55cnc-e', 'trappist1-b', 'kepler90-b'];

  it('locks off: accepted on a fresh account, with stars, score and coins recorded', async () => {
    const client = await pilot(open);
    for (const id of lockedLevels) {
      const response = await client.post('/api/runs', validRun(id));
      expect(response.statusCode, `${id}: ${response.body}`).toBe(200);
      const body = response.json<RunResponse>();
      expect(body.result.stars).toBeGreaterThan(0);
      expect(body.progress.levels[id]?.completions).toBe(1);
    }
    const progress = (await client.get('/api/progress')).json<ProgressResponse>();
    expect(progress.wallet).toBeGreaterThan(0);
    expect(Object.keys(progress.levels).sort()).toEqual([...lockedLevels].sort());
  });

  it('locks off: progress reports every MVP level open, coming-soon planets closed', async () => {
    const client = await pilot(open);
    const body = (await client.get('/api/progress')).json<ProgressResponse>();
    expect(body.unlocks.levels['kepler90-b']).toBe('unlocked');
    expect(body.unlocks.levels['sol-venus-demo']).toBe('unlocked');
    expect(body.unlocks.levels['hr8799-d']).toBe('coming-soon');
    expect(body.unlocks.systems.kepler90?.unlocked).toBe(true);
  });

  it('locks on: rejected as before', async () => {
    const client = await pilot(locked);
    for (const id of lockedLevels) {
      const response = await client.post('/api/runs', validRun(id));
      expect(response.statusCode, id).toBe(422);
      expect(response.json().error.code).toBe('LEVEL_LOCKED');
    }
    const body = (await client.get('/api/progress')).json<ProgressResponse>();
    expect(body.unlocks.levels['sol-venus-demo']).toBe('locked');
    expect(body.unlocks.systems.kepler90?.unlocked).toBe(false);
  });
});

describe.each(modes)('other validation rules ($name)', ({ app }) => {
  const kepler = getLevel('kepler90-b');
  if (!kepler) throw new Error('no Kepler-90 b');
  const keplerIds = enemyIdsOf(kepler);

  const cases: [string, RunSubmission, string][] = [
    ['unknown level', { ...validRun('sol-earth'), levelId: 'pluto' }, 'UNKNOWN_LEVEL'],
    [
      'coming-soon planet',
      { ...runFor('sol-earth', 0), levelId: 'hr8799-d' },
      'LEVEL_NOT_PLAYABLE',
    ],
    [
      'invalid coin id',
      { ...validRun('sol-mars'), collectedCoinIds: ['c01', 'c99'] },
      'INVALID_COIN_ID',
    ],
    [
      'duplicate coin id',
      { ...validRun('sol-mars'), collectedCoinIds: ['c01', 'c01'] },
      'DUPLICATE_COIN_ID',
    ],
    ['too fast', { ...validRun('sol-mars'), timeMs: 1000 }, 'TIME_TOO_FAST'],
    ['boss too fast', { ...validRun('kepler90-b'), timeMs: 15_000 }, 'TIME_TOO_FAST'],
    [
      'invalid enemy id',
      { ...validRun('hr8799-e'), destroyedEnemyIds: ['ghost-1'] },
      'INVALID_ENEMY_ID',
    ],
    [
      'boss not destroyed',
      {
        ...validRun('kepler90-b'),
        destroyedEnemyIds: keplerIds.filter((id) => id !== kepler.boss?.id),
      },
      'BOSS_NOT_DEFEATED',
    ],
    ['hits on a non-combat level', { ...validRun('sol-mars'), hitsTaken: 2 }, 'INVALID_HITS'],
    [
      'enemies on a non-combat level',
      { ...validRun('sol-mars'), destroyedEnemyIds: ['w1-1'] },
      'INVALID_ENEMY_ID',
    ],
  ];

  it.each(cases)('rejects: %s', async (_name, run, code) => {
    const client = await pilot(app());
    const response = await client.post('/api/runs', run);
    expect(response.statusCode, response.body).toBe(422);
    expect(response.json().error.code).toBe(code);
  });
});

describe.each(modes)('guest merge ($name)', ({ app }) => {
  it('merges valid records and rejects impossible ones', async () => {
    const client = await pilot(app());
    const response = await client.post('/api/progress/merge', {
      guestId: '2a7d9c1e-5b3f-4e60-8a12-3c4d5e6f7a8b',
      levels: {
        'sol-mercury-demo': {
          bestStars: 0,
          bestTimeMs: 9_000,
          bestCoins: 9,
          bestScore: 900,
          completions: 1,
        },
        // Faster than the level allows: rejected in both modes.
        'sol-earth': {
          bestStars: 3,
          bestTimeMs: 500,
          bestCoins: 15,
          bestScore: 1500,
          completions: 1,
        },
      },
    });
    expect(response.statusCode, response.body).toBe(200);
    const body = response.json<MergeResponse>();
    expect(body.merge.levelsMerged).toBe(1);
    expect(body.merge.rejected.map((r) => r.levelId)).toEqual(['sol-earth']);
    expect(body.progress.levels['sol-mercury-demo']).toBeDefined();
  });
});
