/**
 * Runs on the restructured Milky Way: no combat anywhere, checkpoint crashes counted for stars,
 * Andromeda drafts rejected. (The combat rules themselves are kept for Andromeda and unit-tested
 * in @space-mission/shared, against the drafts.)
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import {
  ANDROMEDA_DRAFTS,
  getLevel,
  getMvpPlanets,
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
  return {
    bestStars: 3,
    bestTimeMs: level.parTimeSeconds * 1000 - 1000,
    bestCoins: level.coins.length,
    bestScore: level.coins.length * 100,
    completions: 1,
  };
}

/** Every playable stage in play order (grows as levels are built). */
const ORDER = getMvpPlanets().map((p) => p.id);

/** Unlocks every MVP level up to (not including) `upTo` via a guest merge. */
async function unlockUpTo(c: Client, upTo: string) {
  const levels = Object.fromEntries(
    ORDER.slice(0, ORDER.indexOf(upTo)).map((id) => [id, perfect(id)]),
  );
  const response = await c.post('/api/progress/merge', {
    guestId: '6f1d2c3b-4a59-4e68-8f70-1a2b3c4d5e6f',
    levels,
  });
  expect(response.json<MergeResponse>().progress.unlocks.levels[upTo]).toBe('unlocked');
}

const hr = getLevel('hr8799-e');
if (!hr) throw new Error('missing HR 8799 e');
/** A perfect HR 8799 e run: every coin, 5 s under par. */
const hrRun = (changes: Record<string, unknown> = {}) => ({
  levelId: 'hr8799-e',
  timeMs: (hr.parTimeSeconds - 5) * 1000,
  collectedCoinIds: hr.coins.map((c) => c.id),
  ...changes,
});

beforeEach(async () => {
  await resetDb(db);
  client = new Client(app);
  await client.register('pilot');
});

describe('crashes', () => {
  beforeEach(() => unlockUpTo(client, 'hr8799-e'));

  it('gives 3 stars only with zero crashes, and stores the count', async () => {
    const clean = (await client.post('/api/runs', hrRun({ crashes: 0 }))).json<RunResponse>();
    expect(clean.result.stars).toBe(3);
    const crashed = await client.post('/api/runs', hrRun({ crashes: 2 }));
    expect(crashed.statusCode, crashed.body).toBe(200);
    expect(crashed.json<RunResponse>().result.stars).toBe(2);
    // No score penalty beyond the lost time.
    expect(crashed.json<RunResponse>().result.score).toBe(clean.result.score);
    const stored = await db.run.findMany({
      where: { levelId: 'hr8799-e' },
      orderBy: { createdAt: 'asc' },
    });
    expect(stored.map((r) => r.crashes)).toEqual([0, 2]);
  });

  it('keeps the best stars already earned (a later crashed run never lowers them)', async () => {
    await client.post('/api/runs', hrRun());
    const later = (await client.post('/api/runs', hrRun({ crashes: 3 }))).json<RunResponse>();
    expect(later.result.stars).toBe(2);
    expect(later.progress.levels['hr8799-e']?.bestStars).toBe(3);
  });

  it('rejects invalid crash counts', async () => {
    for (const crashes of [-1, 1.5, 'two', 5000]) {
      const response = await client.post('/api/runs', hrRun({ crashes }));
      expect(response.statusCode, String(crashes)).toBe(400);
    }
  });

  it('accepts older submissions without a crash count (queued offline before the update)', async () => {
    const response = await client.post('/api/runs', hrRun());
    expect(response.statusCode).toBe(200);
    expect(response.json<RunResponse>().result.stars).toBe(3);
    const stored = await db.run.findFirstOrThrow({ where: { levelId: 'hr8799-e' } });
    expect(stored.crashes).toBe(0);
  });
});

describe('no combat in the Milky Way', () => {
  beforeEach(() => unlockUpTo(client, 'kepler90-b'));

  it.each(['sol-earth', 'hr8799-e', '55cnc-e', 'trappist1-b', 'kepler90-b'])(
    'rejects enemies or hits on %s',
    async (levelId) => {
      const level = getLevel(levelId);
      if (!level) throw new Error(levelId);
      const base = { levelId, timeMs: level.parTimeSeconds * 1000, collectedCoinIds: [] };
      const hits = await client.post('/api/runs', { ...base, hitsTaken: 1 });
      expect(hits.json().error.code).toBe('INVALID_HITS');
      const enemies = await client.post('/api/runs', { ...base, destroyedEnemyIds: ['w1-1'] });
      expect(enemies.json().error.code).toBe('INVALID_ENEMY_ID');
      // The old combat fields are still accepted when empty (older clients sent them).
      const empty = await client.post('/api/runs', {
        ...base,
        destroyedEnemyIds: [],
        hitsTaken: 0,
      });
      expect(empty.statusCode, empty.body).toBe(200);
    },
  );

  it('accepts Kepler-90 b without any boss (the finale has none now)', async () => {
    const kepler = getLevel('kepler90-b');
    if (!kepler) throw new Error('missing Kepler-90 b');
    const response = await client.post('/api/runs', {
      levelId: 'kepler90-b',
      timeMs: kepler.minPlausibleTimeSeconds * 1000,
      collectedCoinIds: kepler.coins.map((c) => c.id),
    });
    expect(response.statusCode, response.body).toBe(200);
    const tooFast = await client.post('/api/runs', {
      levelId: 'kepler90-b',
      timeMs: kepler.minPlausibleTimeSeconds * 1000 - 1,
      collectedCoinIds: [],
    });
    expect(tooFast.json().error.code).toBe('TIME_TOO_FAST');
  });
});

/** Levels added after the first 12 stages (the complete-Milky-Way work). */
const NEW_LEVELS = ORDER.filter(
  (id) =>
    !id.startsWith('sol-') && !['hr8799-e', '55cnc-e', 'trappist1-b', 'kepler90-b'].includes(id),
);

describe('the new Milky Way levels', () => {
  beforeEach(() => unlockUpTo(client, ORDER.at(-1)!));

  it.each(NEW_LEVELS)('accepts an honest run on %s and computes its stars', async (levelId) => {
    const level = getLevel(levelId);
    if (!level) throw new Error(levelId);
    const response = await client.post('/api/runs', {
      levelId,
      timeMs: level.parTimeSeconds * 1000 - 500,
      collectedCoinIds: level.coins.map((c) => c.id),
      crashes: 0,
    });
    expect(response.statusCode, response.body).toBe(200);
    expect(response.json<RunResponse>().result.stars).toBe(3);
  });

  it.each(NEW_LEVELS)('rejects impossible runs on %s', async (levelId) => {
    const level = getLevel(levelId);
    if (!level) throw new Error(levelId);
    const tooFast = await client.post('/api/runs', {
      levelId,
      timeMs: level.minPlausibleTimeSeconds * 1000 - 1,
      collectedCoinIds: [],
    });
    expect(tooFast.json().error.code).toBe('TIME_TOO_FAST');
    const badCoin = await client.post('/api/runs', {
      levelId,
      timeMs: level.parTimeSeconds * 1000,
      collectedCoinIds: ['c99'],
    });
    expect(badCoin.json().error.code).toBe('INVALID_COIN_ID');
    const hits = await client.post('/api/runs', {
      levelId,
      timeMs: level.parTimeSeconds * 1000,
      collectedCoinIds: [],
      hitsTaken: 1,
    });
    expect(hits.json().error.code).toBe('INVALID_HITS');
  });
});

describe('Andromeda drafts', () => {
  it.each(ANDROMEDA_DRAFTS.map((d) => d.id))('rejects runs on %s', async (levelId) => {
    const draft = ANDROMEDA_DRAFTS.find((d) => d.id === levelId);
    if (!draft) throw new Error(levelId);
    const response = await client.post('/api/runs', {
      levelId,
      timeMs: draft.level.parTimeSeconds * 1000,
      collectedCoinIds: draft.level.coins.map((c) => c.id),
    });
    expect(response.statusCode).toBe(422);
    expect(response.json().error.code).toBe('UNKNOWN_LEVEL');
    expect(await db.run.count()).toBe(0);
  });

  it('rejects draft records in a guest merge, keeping the rest', async () => {
    const response = await client.post('/api/progress/merge', {
      guestId: '0b6c3c1e-4b2a-4f6e-9a51-2f3d4c5b6a70',
      levels: {
        'sol-mercury-demo': perfect('sol-mercury-demo'),
        'draft-combat-hr8799-e': { ...perfect('sol-earth') },
      },
    });
    const body = response.json<MergeResponse>();
    expect(body.merge.rejected).toEqual([
      { levelId: 'draft-combat-hr8799-e', code: 'UNKNOWN_LEVEL' },
    ]);
    expect(Object.keys(body.progress.levels)).toEqual(['sol-mercury-demo']);
    expect(body.progress.wallet).toBe(getLevel('sol-mercury-demo')?.coins.length);
  });
});

describe('guest merge with old and new saves', () => {
  it('keeps old 3-star results as they are and merges new ones best-of', async () => {
    // A new client's account: a crashed Earth run (2 stars) saved through the API…
    await unlockUpTo(client, 'sol-earth');
    const earth = getLevel('sol-earth');
    if (!earth) throw new Error('missing Earth');
    const crashed = await client.post('/api/runs', {
      levelId: 'sol-earth',
      timeMs: earth.parTimeSeconds * 1000 - 2000,
      collectedCoinIds: earth.coins.map((c) => c.id),
      crashes: 1,
    });
    expect(crashed.json<RunResponse>().result.stars).toBe(2);
    // …then merging a guest save from before checkpoints existed (records carry no crash
    // counts): its 3-star result is kept as it was, never recomputed.
    const mergedIntoNew = await client.post('/api/progress/merge', {
      guestId: '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
      levels: { 'sol-earth': perfect('sol-earth') },
    });
    expect(mergedIntoNew.json<MergeResponse>().progress.levels['sol-earth']?.bestStars).toBe(3);
    // And an old save merges unchanged into a brand-new account.
    const old = new Client(app);
    await old.register('veteran');
    const response = await old.post('/api/progress/merge', {
      guestId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
      levels: {
        'sol-earth': perfect('sol-earth'),
        'sol-mars': { ...perfect('sol-mars'), bestStars: 2 },
      },
    });
    const body = response.json<MergeResponse>();
    expect(body.merge.rejected).toEqual([]);
    expect(body.progress.levels['sol-earth']?.bestStars).toBe(3);
    expect(body.progress.levels['sol-mars']?.bestStars).toBe(2);
  });
});
