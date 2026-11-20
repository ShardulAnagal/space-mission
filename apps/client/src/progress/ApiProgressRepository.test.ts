import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EMPTY_ENDLESS_STATS,
  getLevel,
  type ProgressResponse,
  type RunResponse,
  type RunSubmission,
} from '@space-mission/shared';
import { ApiError, createApiClient } from '../lib/api';
import { ApiProgressRepository } from './ApiProgressRepository';
import { MemoryStorage } from './LocalStorageProgressRepository';

const mercuryIds = getLevel('sol-mercury-demo')?.coins.map((c) => c.id) ?? [];
const run = (timeMs = 9000) => ({
  levelId: 'sol-mercury-demo',
  completed: true,
  collectedCoinIds: mercuryIds,
  timeMs,
});

function progress(levels: ProgressResponse['levels'] = {}, wallet = 0): ProgressResponse {
  return {
    levels,
    totalStars: 0,
    wallet,
    endless: EMPTY_ENDLESS_STATS,
    unlocks: { levels: {}, systems: {} },
  };
}
const mercuryRecord = {
  bestStars: 0,
  bestTimeMs: 9000,
  bestCoins: 9,
  bestScore: 900,
  completions: 1,
} as const;
const runResponse = (): RunResponse => ({
  result: {
    stars: 0,
    score: 900,
    coinsBanked: 9,
    firstClear: true,
    newBest: { stars: true, time: true, coins: true, score: true },
    unlockedLevelIds: ['sol-venus-demo'],
    unlockedSystemIds: [],
  },
  progress: progress({ 'sol-mercury-demo': mercuryRecord }, 9),
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const offline = () => Promise.reject(new TypeError('Failed to fetch'));

type Handler = (url: string, init: RequestInit) => Promise<Response>;

function setup(handler: Handler, storage = new MemoryStorage()) {
  const fetchMock = vi.fn((url: string | URL | Request, init?: RequestInit) =>
    handler(String(url), init ?? {}),
  );
  const api = createApiClient('/api', fetchMock as unknown as typeof fetch);
  return { repo: new ApiProgressRepository(api, 'Pilot', storage), fetchMock, storage };
}

const sentRuns = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls
    .filter(([url]) => String(url) === '/api/runs')
    .map(([, init]) => JSON.parse(String((init as RequestInit).body)) as RunSubmission);

describe('ApiProgressRepository', () => {
  let online: boolean;
  beforeEach(() => {
    online = true;
  });
  const server: Handler = (url, init) => {
    if (!online) return offline();
    if (url === '/api/progress') return Promise.resolve(json(200, progress()));
    if (url === '/api/runs' && init.method === 'POST')
      return Promise.resolve(json(200, runResponse()));
    return Promise.resolve(json(404, { error: { code: 'NOT_FOUND', message: 'Not found.' } }));
  };

  it('loads progress and the wallet from the server', async () => {
    const { repo } = setup((url) =>
      Promise.resolve(
        json(
          200,
          url === '/api/progress' ? progress({ 'sol-mercury-demo': mercuryRecord }, 9) : {},
        ),
      ),
    );
    const snapshot = await repo.load();
    expect(snapshot.guestId).toBeNull();
    expect(snapshot.wallet).toBe(9);
    expect(snapshot.offline).toBe(false);
    expect(snapshot.progress.levels['sol-mercury-demo']?.bestCoins).toBe(9);
  });

  it('submits level, time, coin ids, enemies, hits and crashes (no stars), and uses the server’s result', async () => {
    const { repo, fetchMock } = setup(server);
    await repo.load();
    const { outcome, snapshot } = await repo.saveResult(run());
    expect(sentRuns(fetchMock)).toEqual([
      {
        levelId: 'sol-mercury-demo',
        timeMs: 9000,
        collectedCoinIds: mercuryIds,
        destroyedEnemyIds: [],
        hitsTaken: 0,
        crashes: 0,
      },
    ]);
    expect(outcome.coinsBanked).toBe(9);
    expect(outcome.unlockedLevelIds).toEqual(['sol-venus-demo']);
    expect(snapshot.wallet).toBe(9);
    expect(snapshot.pendingRuns).toBe(0);
  });

  it('does not contact the server for crashes', async () => {
    const { repo, fetchMock } = setup(server);
    await repo.load();
    await repo.saveResult({ ...run(), completed: false });
    expect(sentRuns(fetchMock)).toEqual([]);
  });

  it('queues runs while offline, shows an optimistic result, and retries on the next load', async () => {
    const storage = new MemoryStorage();
    const first = setup(server, storage);
    await first.repo.load();
    online = false;
    const { outcome, snapshot } = await first.repo.saveResult(run());
    expect(outcome.coinsBanked).toBe(9); // computed locally with the shared rules
    expect(snapshot.pendingRuns).toBe(1);
    expect(snapshot.offline).toBe(true);

    // Next launch (new repository instance, same storage), back online: the queue is flushed.
    online = true;
    const second = setup(server, storage);
    const reloaded = await second.repo.load();
    expect(sentRuns(second.fetchMock)).toHaveLength(1);
    expect(reloaded.pendingRuns).toBe(0);
    expect(reloaded.offline).toBe(false);
  });

  it('retries the queue after the next successful request', async () => {
    const { repo, fetchMock } = setup(server);
    await repo.load();
    online = false;
    await repo.saveResult(run(9000));
    online = true;
    await repo.saveResult(run(9500));
    await vi.waitFor(() => expect(sentRuns(fetchMock)).toHaveLength(3));
    expect(sentRuns(fetchMock).map((r) => r.timeMs)).toEqual([9000, 9500, 9000]);
  });

  it('treats server errors as retryable but never retries validation rejections', async () => {
    let status = 503;
    const { repo, fetchMock } = setup((url) => {
      if (url === '/api/progress') return Promise.resolve(json(200, progress()));
      return Promise.resolve(
        json(status, { error: { code: status === 503 ? 'DOWN' : 'TIME_TOO_FAST', message: 'x' } }),
      );
    });
    await repo.load();
    expect((await repo.saveResult(run())).snapshot.pendingRuns).toBe(1);

    status = 422;
    await expect(repo.saveResult(run(9100))).rejects.toBeInstanceOf(ApiError);
    // The queued run is dropped when the server rejects it on retry.
    await repo.load();
    expect((await repo.load()).pendingRuns).toBe(0);
    expect(sentRuns(fetchMock).length).toBeGreaterThanOrEqual(3);
  });

  it('opens with cached progress when offline at launch', async () => {
    const storage = new MemoryStorage();
    const first = setup(
      (url) =>
        Promise.resolve(
          json(
            200,
            url === '/api/progress' ? progress({ 'sol-mercury-demo': mercuryRecord }, 9) : {},
          ),
        ),
      storage,
    );
    await first.repo.load();
    const second = setup(offline, storage);
    const snapshot = await second.repo.load();
    expect(snapshot.offline).toBe(true);
    expect(snapshot.wallet).toBe(9);
  });

  it('fails to load offline with no cache', async () => {
    await expect(setup(offline).repo.load()).rejects.toThrow('Could not reach the server');
  });

  it('rejects impossible runs locally even while offline', async () => {
    const { repo } = setup(server);
    await repo.load();
    online = false;
    await expect(repo.saveResult(run(100))).rejects.toThrow('faster than humanly possible');
    expect((await repo.load().catch(() => null))?.pendingRuns ?? 0).toBe(0);
  });
});
