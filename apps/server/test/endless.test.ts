import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import {
  coinsPlacedByZone,
  ENDLESS,
  ENDLESS_GENERATOR_VERSION,
  endlessScore,
  maxDistanceFor,
  scrollDistanceAt,
  type EndlessRunResponse,
  type EndlessRunSubmission,
  type MergeResponse,
  type ProgressResponse,
} from '@space-mission/shared';
import { clearTraining, Client, resetDb, runFor, testApp, testDb } from './helpers.js';

const db = testDb();
let app: FastifyInstance;
let reviewApp: FastifyInstance;
let client: Client;

beforeAll(async () => {
  app = await testApp({ progressionLocksEnabled: true });
  reviewApp = await testApp({ progressionLocksEnabled: false });
});
afterAll(async () => {
  await app.close();
  await reviewApp.close();
});

async function unlockEndless(c: Client): Promise<void> {
  await clearTraining(c);
  const earth = await c.post('/api/runs', runFor('sol-earth', 'all'));
  if (earth.statusCode !== 200) throw new Error(`earth run failed: ${earth.body}`);
}

beforeEach(async () => {
  await resetDb(db);
  client = new Client(app);
  await client.register('pilot');
});

const SEED = 424242;
const DURATION = 100_000;
const DISTANCE = Math.round(scrollDistanceAt(DURATION / 1000) + 300);
const ALL_COINS = coinsPlacedByZone(SEED, DISTANCE);

/** An honest run (score from the formula) with optional changes. */
function honest(over: Partial<EndlessRunSubmission> = {}): EndlessRunSubmission {
  const run = {
    seed: SEED,
    generatorVersion: ENDLESS_GENERATOR_VERSION,
    durationMs: DURATION,
    distancePx: DISTANCE,
    coinsByZone: ALL_COINS.map((c) => Math.floor(c / 2)),
    score: 0,
    ...over,
  };
  return { ...run, score: over.score ?? endlessScore(run.distancePx, run.coinsByZone) };
}
const total = (coins: number[]) => coins.reduce((a, b) => a + b, 0);

async function walletRows(reason: string) {
  return db.walletTransaction.findMany({ where: { reason: reason as never } });
}

describe('POST /api/endless/runs', () => {
  it('accepts an honest run: stores the bests and banks the coins', async () => {
    await unlockEndless(client);
    const before = (await client.get('/api/progress')).json<ProgressResponse>();
    expect(before.endless).toEqual({ bestScore: 0, bestDistanceM: 0, furthestZone: -1, runs: 0 });

    const run = honest();
    const response = await client.post('/api/endless/runs', run);
    expect(response.statusCode).toBe(200);
    const body = response.json<EndlessRunResponse>();
    expect(body.result).toMatchObject({
      score: run.score,
      distanceM: Math.floor(DISTANCE / 10),
      furthestZone: ALL_COINS.length - 1,
      coins: total(run.coinsByZone),
      coinsBanked: total(run.coinsByZone),
      newBest: { score: true, distance: true, zone: true },
    });
    expect(body.progress.endless).toEqual({
      bestScore: run.score,
      bestDistanceM: Math.floor(DISTANCE / 10),
      furthestZone: ALL_COINS.length - 1,
      runs: 1,
    });
    expect(body.progress.wallet).toBe(before.wallet + total(run.coinsByZone));
  });

  it('keeps the best and counts every run', async () => {
    await unlockEndless(client);
    await client.post('/api/endless/runs', honest());
    const shorter = honest({ distancePx: 2000, durationMs: 30_000, coinsByZone: [3] });
    const response = await client.post('/api/endless/runs', shorter);
    expect(response.statusCode).toBe(200);
    const body = response.json<EndlessRunResponse>();
    expect(body.result.newBest).toEqual({ score: false, distance: false, zone: false });
    expect(body.progress.endless.runs).toBe(2);
    expect(body.progress.endless.bestScore).toBe(honest().score);
  });

  it(`banks at most ${ENDLESS.dailyCoinCap} endless coins per UTC day`, async () => {
    await unlockEndless(client);
    const user = await db.user.findFirstOrThrow();
    const yesterday = new Date(Date.now() - 36 * 60 * 60 * 1000);
    await db.walletTransaction.createMany({
      data: [
        // Earlier today: all but 5 of today's allowance used.
        { userId: user.id, amount: ENDLESS.dailyCoinCap - 5, reason: 'ENDLESS_RUN' },
        // Yesterday doesn't count.
        { userId: user.id, amount: 150, reason: 'ENDLESS_RUN', createdAt: yesterday },
      ],
    });
    const response = await client.post('/api/endless/runs', honest());
    expect(response.json<EndlessRunResponse>().result.coinsBanked).toBe(5);
    const again = await client.post('/api/endless/runs', honest());
    expect(again.json<EndlessRunResponse>().result.coinsBanked).toBe(0);
    // The run itself still counts for the bests.
    expect(again.json<EndlessRunResponse>().progress.endless.runs).toBe(2);
  });

  const rejections: [string, () => EndlessRunSubmission][] = [
    ['ENDLESS_VERSION', () => honest({ generatorVersion: ENDLESS_GENERATOR_VERSION + 1 })],
    ['ENDLESS_DURATION', () => honest({ durationMs: 200 })],
    [
      'ENDLESS_DISTANCE',
      () => honest({ distancePx: Math.ceil(maxDistanceFor(DURATION)) + 10, coinsByZone: [] }),
    ],
    ['ENDLESS_ZONES', () => honest({ coinsByZone: [...ALL_COINS, 0] })],
    ['ENDLESS_COINS', () => honest({ coinsByZone: ALL_COINS.map((c) => c + 1) })],
    ['ENDLESS_SCORE', () => ({ ...honest(), score: honest().score + 10 })],
  ];

  it.each(rejections)('rejects %s and stores nothing', async (code, make) => {
    await unlockEndless(client);
    const walletBefore = (await client.get('/api/progress')).json<ProgressResponse>().wallet;
    const response = await client.post('/api/endless/runs', make());
    expect(response.statusCode).toBe(422);
    expect(response.json<{ error: { code: string } }>().error.code).toBe(code);
    expect(await db.endlessBest.count()).toBe(0);
    expect(await walletRows('ENDLESS_RUN')).toEqual([]);
    expect((await client.get('/api/progress')).json<ProgressResponse>().wallet).toBe(walletBefore);
  });

  it('rejects ENDLESS_LOCKED before Earth is completed, except in review mode', async () => {
    const response = await client.post('/api/endless/runs', honest());
    expect(response.statusCode).toBe(422);
    expect(response.json<{ error: { code: string } }>().error.code).toBe('ENDLESS_LOCKED');

    const reviewer = new Client(reviewApp);
    await reviewer.register('reviewer');
    expect((await reviewer.post('/api/endless/runs', honest())).statusCode).toBe(200);
  });

  it('needs a signed-in player and a well-formed body', async () => {
    const guest = new Client(app);
    expect((await guest.post('/api/endless/runs', honest())).statusCode).toBe(401);
    const { score: _score, ...noScore } = honest();
    expect((await client.post('/api/endless/runs', noScore)).statusCode).toBe(400);
    expect((await client.post('/api/endless/runs', { ...honest(), extra: 1 })).statusCode).toBe(
      400,
    );
    expect((await client.post('/api/endless/runs', { ...honest(), seed: -1 })).statusCode).toBe(
      400,
    );
  });

  it('shares the per-user run rate limit settings', async () => {
    const limited = await testApp({ rateLimits: { runs: { max: 2, windowMs: 60_000 } } as never });
    try {
      const c = new Client(limited);
      await c.register('limited');
      const codes: number[] = [];
      for (let i = 0; i < 3; i++)
        codes.push((await c.post('/api/endless/runs', honest())).statusCode);
      expect(codes[2]).toBe(429);
    } finally {
      await limited.close();
    }
  });

  it('is removed with the account', async () => {
    await unlockEndless(client);
    await client.post('/api/endless/runs', honest());
    expect(await db.endlessBest.count()).toBe(1);
    const deleted = await client.request('DELETE' as never, '/api/auth/account', {
      password: 'correct horse',
    });
    expect(deleted.statusCode).toBe(204);
    expect(await db.endlessBest.count()).toBe(0);
  });
});

describe('POST /api/progress/merge: Deep Space Run', () => {
  const GUEST = '1c6c3c1e-4b2a-4f6e-9a51-2f3d4c5b6a71';
  const stats = { bestScore: 1500, bestDistanceM: 1200, furthestZone: 1, runs: 4 };

  it('carries the guest best and at most the coin cap of endless coins, once', async () => {
    const body = { guestId: GUEST, levels: {}, endless: { stats, coins: 900 } };
    const first = await client.post('/api/progress/merge', body);
    expect(first.statusCode).toBe(200);
    const merged = first.json<MergeResponse>();
    expect(merged.merge.endlessMerged).toBe(true);
    expect(merged.merge.coinsBanked).toBe(ENDLESS.mergeCoinCap);
    expect(merged.progress.endless).toEqual(stats);
    expect(merged.progress.wallet).toBe(ENDLESS.mergeCoinCap);

    const again = (await client.post('/api/progress/merge', body)).json<MergeResponse>();
    expect(again.merge).toMatchObject({
      alreadyMerged: true,
      endlessMerged: false,
      coinsBanked: 0,
    });
    expect(again.progress.endless).toEqual(stats);
    expect(again.progress.wallet).toBe(ENDLESS.mergeCoinCap);
  });

  it('keeps the higher of each best and adds the runs', async () => {
    await unlockEndless(client);
    await client.post('/api/endless/runs', honest());
    const account = (await client.get('/api/progress')).json<ProgressResponse>().endless;
    const response = await client.post('/api/progress/merge', {
      guestId: GUEST,
      levels: {},
      endless: { stats: { ...stats, bestScore: account.bestScore + 1 }, coins: 0 },
    });
    expect(response.json<MergeResponse>().progress.endless).toEqual({
      bestScore: account.bestScore + 1,
      bestDistanceM: Math.max(account.bestDistanceM, stats.bestDistanceM),
      furthestZone: Math.max(account.furthestZone, stats.furthestZone),
      runs: account.runs + stats.runs,
    });
  });

  it('skips an impossible guest best (and its coins)', async () => {
    const response = await client.post('/api/progress/merge', {
      guestId: GUEST,
      levels: {},
      endless: { stats: { ...stats, bestScore: 50_000_000 }, coins: 100 },
    });
    expect(response.statusCode).toBe(200);
    const merged = response.json<MergeResponse>();
    expect(merged.merge.endlessMerged).toBe(false);
    expect(merged.progress.endless.runs).toBe(0);
    expect(merged.progress.wallet).toBe(0);
  });

  it('still accepts merges without endless data (older clients)', async () => {
    const response = await client.post('/api/progress/merge', { guestId: GUEST, levels: {} });
    expect(response.statusCode).toBe(200);
    expect(response.json<MergeResponse>().merge.endlessMerged).toBe(false);
  });
});
