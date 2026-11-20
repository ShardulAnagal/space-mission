import { describe, expect, it, vi } from 'vitest';
import {
  coinsPlacedByZone,
  ENDLESS,
  ENDLESS_GENERATOR_VERSION,
  endlessScore,
  scrollDistanceAt,
  type EndlessRunResponse,
  type EndlessRunSubmission,
  type ProgressResponse,
} from '@space-mission/shared';
import { createApiClient } from '../lib/api';
import { ApiProgressRepository } from './ApiProgressRepository';
import { bankGuestEndlessCoins, EndlessRejectedError } from './endlessLocal';
import {
  LocalStorageProgressRepository,
  MemoryStorage,
  SAVE_KEY,
} from './LocalStorageProgressRepository';
import { EMPTY_GUEST_ENDLESS, parseSave } from './saveFormat';

const GUEST = '11111111-2222-4333-8444-555555555555';
const NOW = new Date('2026-11-20T10:00:00');

function run(coinsFraction = 1, seed = 99): EndlessRunSubmission {
  const durationMs = 90_000;
  const distancePx = Math.round(scrollDistanceAt(durationMs / 1000) + 200);
  const coinsByZone = coinsPlacedByZone(seed, distancePx).map((c) => Math.floor(c * coinsFraction));
  return {
    seed,
    generatorVersion: ENDLESS_GENERATOR_VERSION,
    durationMs,
    distancePx,
    coinsByZone,
    score: endlessScore(distancePx, coinsByZone),
  };
}
const coinsOf = (r: EndlessRunSubmission) => r.coinsByZone.reduce((a, b) => a + b, 0);

const guestRepo = (storage = new MemoryStorage(), now = () => NOW) =>
  new LocalStorageProgressRepository({ storage, now, newGuestId: () => GUEST });

describe('guest Deep Space Run saves', () => {
  it('stores the bests and banks the coins into the wallet', async () => {
    const storage = new MemoryStorage();
    const repo = guestRepo(storage);
    const before = await repo.load();
    expect(before.endless).toEqual({ bestScore: 0, bestDistanceM: 0, furthestZone: -1, runs: 0 });

    const r = run();
    const { snapshot, outcome } = await repo.saveEndlessRun(r);
    expect(outcome).toMatchObject({
      score: r.score,
      coins: coinsOf(r),
      coinsBanked: coinsOf(r),
      queued: false,
      newBest: { score: true, distance: true, zone: true },
    });
    expect(snapshot.endless.runs).toBe(1);
    expect(snapshot.wallet).toBe(before.wallet + coinsOf(r));
    // A new session reads it back.
    expect((await guestRepo(storage).load()).endless).toEqual(snapshot.endless);
  });

  it('caps banked coins per local day and starts again the next day', async () => {
    const storage = new MemoryStorage();
    let now = NOW;
    const repo = guestRepo(storage, () => now);
    await repo.load();
    let banked = 0;
    for (let i = 0; i < 6; i++) banked += (await repo.saveEndlessRun(run())).outcome.coinsBanked;
    expect(banked).toBe(ENDLESS.dailyCoinCap);
    now = new Date('2026-11-21T09:00:00');
    expect((await repo.saveEndlessRun(run())).outcome.coinsBanked).toBe(coinsOf(run()));
  });

  it('refuses an impossible run and keeps the save unchanged', async () => {
    const storage = new MemoryStorage();
    const repo = guestRepo(storage);
    await repo.load();
    const saved = storage.getItem(SAVE_KEY);
    const cheat = { ...run(), score: run().score + 1 };
    await expect(repo.saveEndlessRun(cheat)).rejects.toBeInstanceOf(EndlessRejectedError);
    expect(storage.getItem(SAVE_KEY)).toBe(saved);
  });

  it('exports the endless best and coins for the account merge, even with no levels', async () => {
    const repo = guestRepo();
    await repo.load();
    expect(repo.guestExport()).toBeNull();
    const r = run();
    await repo.saveEndlessRun(r);
    const exported = repo.guestExport();
    expect(exported?.endless?.stats.runs).toBe(1);
    expect(exported?.endless?.coins).toBe(coinsOf(r));
  });

  it('reads old saves (no endless block) as never played, and drops a corrupt block', () => {
    const base = {
      version: 2,
      guestId: GUEST,
      createdAt: 'x',
      updatedAt: 'y',
      progress: { levels: {} },
    };
    const opts = { now: () => NOW, newGuestId: () => GUEST };
    expect(parseSave(JSON.stringify(base), opts).save.endless).toBeUndefined();
    const bad = { ...base, endless: { stats: { bestScore: -4 } } };
    expect(parseSave(JSON.stringify(bad), opts).save.endless).toBeUndefined();
    const good = { ...base, endless: { ...EMPTY_GUEST_ENDLESS, coinsBanked: 12 } };
    expect(parseSave(JSON.stringify(good), opts).save.endless?.coinsBanked).toBe(12);
  });

  it('banks against the right day', () => {
    const first = bankGuestEndlessCoins(EMPTY_GUEST_ENDLESS, 150, NOW);
    expect(first.banked).toBe(150);
    const second = bankGuestEndlessCoins(first.endless, 150, NOW);
    expect(second.banked).toBe(ENDLESS.dailyCoinCap - 150);
    const tomorrow = bankGuestEndlessCoins(second.endless, 150, new Date('2026-11-21T08:00:00'));
    expect(tomorrow.banked).toBe(150);
    expect(tomorrow.endless.coinsBanked).toBe(ENDLESS.dailyCoinCap + 150);
  });
});

describe('signed-in Deep Space Run saves', () => {
  const stats = { bestScore: 5, bestDistanceM: 5, furthestZone: 0, runs: 1 };
  const progress = (): ProgressResponse => ({
    levels: {},
    totalStars: 0,
    wallet: 40,
    endless: stats,
    unlocks: { levels: {}, systems: {} },
  });
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  function setup(online: { value: boolean }) {
    const fetchMock = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      if (!online.value) return Promise.reject(new TypeError('Failed to fetch'));
      if (String(url) === '/api/progress') return Promise.resolve(json(200, progress()));
      if (String(url) === '/api/endless/runs' && init?.method === 'POST') {
        const body: EndlessRunResponse = {
          result: {
            score: 1,
            distanceM: 2,
            furthestZone: 1,
            coins: 3,
            coinsBanked: 3,
            newBest: { score: true, distance: true, zone: true },
          },
          progress: { ...progress(), endless: { ...stats, runs: 2 }, wallet: 43 },
        };
        return Promise.resolve(json(200, body));
      }
      return Promise.resolve(json(404, { error: { code: 'NOT_FOUND', message: 'x' } }));
    });
    const api = createApiClient('/api', fetchMock as unknown as typeof fetch);
    return { repo: new ApiProgressRepository(api, 'Pilot', new MemoryStorage()), fetchMock };
  }
  const endlessPosts = (fetchMock: ReturnType<typeof vi.fn>) =>
    fetchMock.mock.calls.filter(([url]) => String(url) === '/api/endless/runs').length;

  it('sends the run and uses the server result', async () => {
    const online = { value: true };
    const { repo } = setup(online);
    await repo.load();
    const { snapshot, outcome } = await repo.saveEndlessRun(run());
    expect(outcome.coinsBanked).toBe(3);
    expect(outcome.stats.runs).toBe(2);
    expect(snapshot.wallet).toBe(43);
    expect(snapshot.endless.runs).toBe(2);
  });

  it('queues the run while offline and sends it on the next load', async () => {
    const online = { value: true };
    const { repo, fetchMock } = setup(online);
    await repo.load();
    online.value = false;
    const { snapshot, outcome } = await repo.saveEndlessRun(run());
    expect(outcome).toMatchObject({ queued: true, coinsBanked: 0 });
    expect(snapshot.pendingRuns).toBe(1);
    expect(snapshot.endless.runs).toBe(2); // optimistic, from the local rules
    expect(endlessPosts(fetchMock)).toBe(1);
    online.value = true;
    const after = await repo.load();
    expect(endlessPosts(fetchMock)).toBe(2);
    expect(after.pendingRuns).toBe(0);
  });
});
