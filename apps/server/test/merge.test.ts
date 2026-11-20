import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { LevelRecord, MergeResponse } from '@space-mission/shared';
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

const GUEST = '0b6c3c1e-4b2a-4f6e-9a51-2f3d4c5b6a70';
const rec = (overrides: Partial<LevelRecord> = {}): LevelRecord => ({
  bestStars: 0,
  bestTimeMs: 9_000,
  bestCoins: 9,
  bestScore: 900,
  completions: 1,
  ...overrides,
});
const guestLevels = {
  'sol-mercury-demo': rec(),
  'sol-venus-demo': rec({ bestTimeMs: 12_000, bestCoins: 8, bestScore: 1000, completions: 3 }),
  // Earth: 11 of 15 coins (≥ 70%), slower than par → at most 2 stars.
  'sol-earth': rec({ bestStars: 2, bestTimeMs: 25_000, bestCoins: 11, bestScore: 1100 }),
};
const merge = (body: unknown) => client.post('/api/progress/merge', body);

describe('POST /api/progress/merge', () => {
  it('merges guest progress into an empty account and banks its coins', async () => {
    const response = await merge({ guestId: GUEST, levels: guestLevels });
    expect(response.statusCode, response.body).toBe(200);
    const body = response.json<MergeResponse>();
    expect(body.merge).toEqual({
      alreadyMerged: false,
      levelsMerged: 3,
      coinsBanked: 28,
      rejected: [],
      endlessMerged: false,
    });
    expect(body.progress.wallet).toBe(28);
    expect(body.progress.totalStars).toBe(2);
    expect(body.progress.unlocks.levels['sol-mars']).toBe('unlocked');
    const ledger = await db.walletTransaction.findMany();
    expect(ledger.every((row) => row.reason === 'GUEST_MERGE')).toBe(true);
  });

  it('is idempotent: the same guest data twice changes nothing', async () => {
    await merge({ guestId: GUEST, levels: guestLevels });
    const snapshot = await db.levelProgress.findMany({ orderBy: { levelId: 'asc' } });
    const again = (await merge({ guestId: GUEST, levels: guestLevels })).json<MergeResponse>();
    expect(again.merge).toEqual({
      alreadyMerged: true,
      levelsMerged: 0,
      coinsBanked: 0,
      rejected: [],
      endlessMerged: false,
    });
    expect(again.progress.wallet).toBe(28);
    expect(await db.levelProgress.findMany({ orderBy: { levelId: 'asc' } })).toEqual(snapshot);
    expect(await db.walletTransaction.count()).toBe(3);
    expect(await db.mergedGuest.count()).toBe(1);
  });

  it('merges best-of with existing account progress without double counting coins', async () => {
    await clearTraining(client); // account: all 9 Mercury and 10 Venus coins banked
    await client.post('/api/runs', runFor('sol-earth', 4));
    const body = (await merge({ guestId: GUEST, levels: guestLevels })).json<MergeResponse>();
    // Mercury and Venus: no coin improvement. Earth: 11 - 4 = 7.
    expect(body.merge.coinsBanked).toBe(7);
    expect(body.progress.wallet).toBe(9 + 10 + 11);
    expect(body.progress.levels['sol-venus-demo']).toMatchObject({ bestCoins: 10, completions: 4 });
    expect(body.progress.levels['sol-earth']).toMatchObject({ bestCoins: 11, bestStars: 2 });
  });

  it('re-validates guest records: impossible ones are rejected, the rest merge', async () => {
    const body = (
      await merge({
        guestId: GUEST,
        levels: {
          'sol-mercury-demo': rec(),
          'sol-earth': rec({ bestTimeMs: 50, bestCoins: 5, bestScore: 500 }),
          'sol-mars': rec({ bestCoins: 500, bestTimeMs: 40_000 }),
          pluto: rec(),
        },
      })
    ).json<MergeResponse>();
    expect(body.merge.levelsMerged).toBe(1);
    expect(body.merge.rejected).toEqual([
      { levelId: 'sol-earth', code: 'TIME_TOO_FAST' },
      { levelId: 'sol-mars', code: 'TOO_MANY_COINS' },
      { levelId: 'pluto', code: 'UNKNOWN_LEVEL' },
    ]);
    expect(Object.keys(body.progress.levels)).toEqual(['sol-mercury-demo']);
  });

  it('caps inflated stars and scores', async () => {
    const body = (
      await merge({
        guestId: GUEST,
        levels: {
          'sol-earth': rec({ bestStars: 3, bestTimeMs: 25_000, bestCoins: 11, bestScore: 99_999 }),
        },
      })
    ).json<MergeResponse>();
    expect(body.progress.levels['sol-earth']).toMatchObject({ bestStars: 2, bestScore: 1100 });
  });

  it('does not check unlock order (guest unlocks used the same rules)', async () => {
    const body = (
      await merge({
        guestId: GUEST,
        levels: { 'sol-jupiter': rec({ bestTimeMs: 20_000, bestCoins: 3, bestScore: 300 }) },
      })
    ).json<MergeResponse>();
    expect(body.merge.levelsMerged).toBe(1);
  });

  it('refuses a guest id already merged into another account', async () => {
    await merge({ guestId: GUEST, levels: guestLevels });
    const other = new Client(app);
    await other.register('other_pilot');
    const response = await other.post('/api/progress/merge', {
      guestId: GUEST,
      levels: guestLevels,
    });
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('GUEST_ALREADY_MERGED');
  });

  it('validates the body', async () => {
    expect((await merge({ guestId: 'not-a-uuid', levels: {} })).statusCode).toBe(400);
    expect(
      (await merge({ guestId: GUEST, levels: { 'sol-earth': { bestStars: 9 } } })).statusCode,
    ).toBe(400);
    expect((await merge({ guestId: GUEST, levels: { 'Bad Id!': rec() } })).statusCode).toBe(400);
  });

  it('needs a session', async () => {
    const guest = new Client(app);
    expect(
      (await guest.post('/api/progress/merge', { guestId: GUEST, levels: {} })).statusCode,
    ).toBe(401);
  });
});
