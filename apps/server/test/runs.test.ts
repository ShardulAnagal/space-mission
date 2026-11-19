import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { getLevel, type ProgressResponse, type RunResponse } from '@space-mission/shared';
import { clearTraining, Client, resetDb, runFor, testApp, testDb } from './helpers.js';

const db = testDb();
let app: FastifyInstance;
let client: Client;

beforeAll(async () => {
  app = await testApp();
});
afterAll(async () => {
  await app.close();
});
beforeEach(async () => {
  await resetDb(db);
  client = new Client(app);
  await client.register('pilot');
});

const earth = getLevel('sol-earth');
if (!earth) throw new Error('no Earth');
const parMs = earth.parTimeSeconds * 1000;

async function submit(body: unknown) {
  return client.post('/api/runs', body);
}

describe('GET /api/progress', () => {
  it('starts empty with computed unlocks and a zero wallet', async () => {
    const body = (await client.get('/api/progress')).json<ProgressResponse>();
    expect(body.levels).toEqual({});
    expect(body.totalStars).toBe(0);
    expect(body.wallet).toBe(0);
    expect(body.unlocks.levels['sol-mercury-demo']).toBe('unlocked');
    expect(body.unlocks.levels['sol-earth']).toBe('locked');
    expect(body.unlocks.levels['kepler90-h']).toBe('locked');
    expect(body.unlocks.systems.hr8799).toEqual({ unlocked: false, starsMissing: 7 });
  });
});

describe('POST /api/runs: validation', () => {
  beforeEach(() => clearTraining(client));

  const reject = async (body: unknown, status: number, code: string) => {
    const response = await submit(body);
    expect(response.statusCode, response.body).toBe(status);
    expect(response.json().error.code).toBe(code);
  };

  it('rejects unknown levels (the whole Milky Way is playable, so none is "coming soon")', async () => {
    await reject({ ...runFor('sol-earth', 3), levelId: 'pluto' }, 422, 'UNKNOWN_LEVEL');
    await reject({ ...runFor('sol-earth', 0), levelId: 'kepler90-z' }, 422, 'UNKNOWN_LEVEL');
  });

  it('rejects levels the player has not unlocked yet', async () => {
    await reject(runFor('sol-mars', 3), 422, 'LEVEL_LOCKED');
    await reject(runFor('hr8799-e', 3), 422, 'LEVEL_LOCKED');
  });

  it('rejects invalid, duplicate and excess coin ids', async () => {
    await reject(
      { ...runFor('sol-earth', 2), collectedCoinIds: ['c01', 'c99'] },
      422,
      'INVALID_COIN_ID',
    );
    await reject(
      { ...runFor('sol-earth', 2), collectedCoinIds: ['c01', 'c01'] },
      422,
      'DUPLICATE_COIN_ID',
    );
    const all = runFor('sol-earth', 'all');
    await reject(
      { ...all, collectedCoinIds: [...all.collectedCoinIds, 'c01'] },
      422,
      'TOO_MANY_COINS',
    );
  });

  it('rejects times faster than the level allows', async () => {
    const min = earth.minPlausibleTimeSeconds * 1000;
    await reject(runFor('sol-earth', 3, min - 1), 422, 'TIME_TOO_FAST');
    expect((await submit(runFor('sol-earth', 3, min))).statusCode).toBe(200);
  });

  it('rejects malformed bodies and client-supplied stars', async () => {
    await reject(
      { levelId: 'sol-earth', timeMs: 'fast', collectedCoinIds: [] },
      400,
      'VALIDATION_ERROR',
    );
    await reject({ levelId: 'sol-earth', timeMs: 30_000 }, 400, 'VALIDATION_ERROR');
    await reject({ ...runFor('sol-earth', 'all'), stars: 3 }, 400, 'VALIDATION_ERROR');
  });

  it('stores nothing for rejected runs', async () => {
    const before = await db.run.count();
    await submit(runFor('sol-earth', 3, 10));
    expect(await db.run.count()).toBe(before);
    expect(await db.levelProgress.count({ where: { levelId: 'sol-earth' } })).toBe(0);
  });

  it('requires a session', async () => {
    const guest = new Client(app);
    expect((await guest.post('/api/runs', runFor('sol-earth', 3))).statusCode).toBe(401);
  });
});

describe('POST /api/runs: results', () => {
  beforeEach(() => clearTraining(client));

  it('computes stars and score on the server and stores the run', async () => {
    const response = await submit(runFor('sol-earth', 'all', parMs - 4000));
    expect(response.statusCode).toBe(200);
    const { result, progress } = response.json<RunResponse>();
    expect(result.stars).toBe(3);
    expect(result.score).toBe(earth.coins.length * 100 + 4 * 50);
    expect(result.firstClear).toBe(true);
    expect(result.unlockedLevelIds).toEqual(['sol-mars']);
    expect(progress.unlocks.levels['sol-mars']).toBe('unlocked');
    expect(progress.totalStars).toBe(3);

    const run = await db.run.findFirstOrThrow({ where: { levelId: 'sol-earth' } });
    expect(run).toMatchObject({
      stars: 3,
      coinsCollected: earth.coins.length,
      timeMs: parMs - 4000,
    });
  });

  it('keeps best stars, best time and best coins separately', async () => {
    await submit(runFor('sol-earth', 'all', parMs + 10_000)); // 2 stars, slow
    const faster = (await submit(runFor('sol-earth', 2, parMs - 5000))).json<RunResponse>();
    expect(faster.result.stars).toBe(1);
    expect(faster.result.newBest).toEqual({ stars: false, time: true, coins: false, score: false });
    expect(faster.progress.levels['sol-earth']).toMatchObject({
      bestStars: 2,
      bestTimeMs: parMs - 5000,
      bestCoins: earth.coins.length,
      completions: 2,
    });
  });
});

describe('wallet', () => {
  beforeEach(() => clearTraining(client));
  const ledger = () => db.walletTransaction.findMany({ orderBy: { createdAt: 'asc' } });

  it('banks only improvements to a level’s best coin count', async () => {
    const first = (await submit(runFor('sol-earth', 5))).json<RunResponse>();
    expect(first.result.coinsBanked).toBe(5);
    const better = (await submit(runFor('sol-earth', 9))).json<RunResponse>();
    expect(better.result.coinsBanked).toBe(4);
    const mercury = getLevel('sol-mercury-demo')?.coins.length ?? 0;
    const venus = getLevel('sol-venus-demo')?.coins.length ?? 0;
    expect(better.progress.wallet).toBe(mercury + venus + 9);
  });

  it('cannot be farmed by replaying a level', async () => {
    await submit(runFor('sol-earth', 'all'));
    const before = (await client.get('/api/progress')).json<ProgressResponse>().wallet;
    for (let i = 0; i < 3; i++) {
      const replay = (
        await submit(runFor('sol-earth', 'all', parMs - 1000 * i))
      ).json<RunResponse>();
      expect(replay.result.coinsBanked).toBe(0);
    }
    expect((await client.get('/api/progress')).json<ProgressResponse>().wallet).toBe(before);
  });

  it('writes one ledger row per banking, and the balance equals the ledger', async () => {
    await submit(runFor('sol-earth', 5));
    await submit(runFor('sol-earth', 5)); // nothing new
    await submit(runFor('sol-earth', 7));
    const rows = await ledger();
    expect(rows.map((r) => [r.reason, r.reference, r.amount])).toEqual([
      ['LEVEL_BEST', 'sol-mercury-demo', 9],
      ['LEVEL_BEST', 'sol-venus-demo', 10],
      ['LEVEL_BEST', 'sol-earth', 5],
      ['LEVEL_BEST', 'sol-earth', 2],
    ]);
    const sum = rows.reduce((total, r) => total + r.amount, 0);
    expect((await client.get('/api/progress')).json<ProgressResponse>().wallet).toBe(sum);
    expect(rows.every((r) => r.runId)).toBe(true);
  });
});

describe('run rate limiting', () => {
  it('limits submissions per user', async () => {
    const limited = await testApp({ rateLimits: { runs: { max: 2, windowMs: 60_000 } } as never });
    try {
      const a = new Client(limited);
      await a.register('pilot_a');
      const b = new Client(limited);
      await b.register('pilot_b');
      const run = runFor('sol-mercury-demo', 'all');
      expect((await a.post('/api/runs', run)).statusCode).toBe(200);
      expect((await a.post('/api/runs', run)).statusCode).toBe(200);
      const blocked = await a.post('/api/runs', run);
      expect(blocked.statusCode).toBe(429);
      // Another player (same IP) has their own budget.
      expect((await b.post('/api/runs', run)).statusCode).toBe(200);
    } finally {
      await limited.close();
    }
  });
});
