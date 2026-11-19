import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { getLevel, type LeaderboardResponse } from '@space-mission/shared';
import { clearTraining, Client, resetDb, runFor, testApp, testDb } from './helpers.js';

const db = testDb();
let app: FastifyInstance;

beforeAll(async () => {
  app = await testApp();
});
afterAll(async () => {
  await app.close();
});
beforeEach(() => resetDb(db));

const earth = getLevel('sol-earth');
if (!earth) throw new Error('no Earth');
const parMs = earth.parTimeSeconds * 1000;

async function player(name: string): Promise<Client> {
  const client = new Client(app);
  await client.register(name);
  await clearTraining(client);
  return client;
}

const board = async (client: Client, url: string) =>
  (await client.get(url)).json<LeaderboardResponse>();

describe('level leaderboards', () => {
  it('ranks fastest times, one entry per player, with ties sharing a rank', async () => {
    const a = await player('alpha');
    const b = await player('bravo');
    const c = await player('charlie');
    await a.post('/api/runs', runFor('sol-earth', 3, 15_000));
    await a.post('/api/runs', runFor('sol-earth', 3, 14_000)); // alpha's best counts once
    await b.post('/api/runs', runFor('sol-earth', 3, 16_000));
    await c.post('/api/runs', runFor('sol-earth', 3, 16_000));

    const body = await board(b, '/api/leaderboards/levels/sol-earth?type=time');
    expect(body.entries).toEqual([
      { rank: 1, username: 'alpha', value: 14_000 },
      { rank: 2, username: 'bravo', value: 16_000 }, // set first, so listed first
      { rank: 2, username: 'charlie', value: 16_000 },
    ]);
    expect(body.me).toEqual({ rank: 2, value: 16_000 });
  });

  it('ranks best scores, highest first', async () => {
    const a = await player('alpha');
    const b = await player('bravo');
    await a.post('/api/runs', runFor('sol-earth', 'all', parMs + 1000)); // 15 coins: 1500
    await b.post('/api/runs', runFor('sol-earth', 12, parMs - 10_000)); // 1200 + 500
    const body = await board(a, '/api/leaderboards/levels/sol-earth?type=score');
    expect(body.entries.map((e) => [e.username, e.value])).toEqual([
      ['bravo', 1700],
      ['alpha', 1500],
    ]);
    expect(body.me).toEqual({ rank: 2, value: 1500 });
  });

  it('respects the limit but still reports the player’s own rank', async () => {
    const players = [];
    for (const [i, name] of ['p_one', 'p_two', 'p_three'].entries()) {
      const p = await player(name);
      await p.post('/api/runs', runFor('sol-earth', 2, 15_000 + i * 1000));
      players.push(p);
    }
    const last = players[2];
    if (!last) throw new Error('missing player');
    const body = await board(last, '/api/leaderboards/levels/sol-earth?type=time&limit=2');
    expect(body.entries.map((e) => e.username)).toEqual(['p_one', 'p_two']);
    expect(body.me).toEqual({ rank: 3, value: 17_000 });
  });

  it('is public (read-only) for guests, with no own rank', async () => {
    const a = await player('alpha');
    await a.post('/api/runs', runFor('sol-earth', 2, 15_000));
    const body = await board(new Client(app), '/api/leaderboards/levels/sol-earth');
    expect(body.entries).toHaveLength(1);
    expect(body.me).toBeNull();
  });

  it('exposes only usernames, ranks and values', async () => {
    const a = await player('alpha');
    await a.post('/api/runs', runFor('sol-earth', 2, 15_000));
    const raw = (await a.get('/api/leaderboards/levels/sol-earth')).body;
    expect(Object.keys(JSON.parse(raw).entries[0])).toEqual(['rank', 'username', 'value']);
    const user = await db.user.findFirstOrThrow();
    expect(raw).not.toContain(user.id);
  });

  it('rejects unknown levels and bad queries', async () => {
    const guest = new Client(app);
    expect((await guest.get('/api/leaderboards/levels/kepler90-z')).statusCode).toBe(404);
    expect((await guest.get('/api/leaderboards/levels/sol-earth?type=speed')).statusCode).toBe(400);
    expect((await guest.get('/api/leaderboards/levels/sol-earth?limit=500')).statusCode).toBe(400);
  });
});

describe('global leaderboard', () => {
  it('ranks total stars, breaking ties with the lower sum of best times', async () => {
    const a = await player('alpha');
    const b = await player('bravo');
    const c = await player('charlie');
    const d = await player('delta');
    await a.post('/api/runs', runFor('sol-earth', 'all', parMs - 1000)); // 3 stars, fast
    await b.post('/api/runs', runFor('sol-earth', 'all', parMs - 3000)); // 3 stars, faster
    await c.post('/api/runs', runFor('sol-earth', 2, parMs + 1000)); // 1 star
    void d; // training only: 0 stars, not listed

    const body = await board(c, '/api/leaderboards/global');
    expect(body.entries).toEqual([
      { rank: 1, username: 'bravo', value: 3 },
      { rank: 2, username: 'alpha', value: 3 },
      { rank: 3, username: 'charlie', value: 1 },
    ]);
    expect(body.me).toEqual({ rank: 3, value: 1 });
    expect((await board(d, '/api/leaderboards/global')).me).toBeNull();
  });

  it('gives equal stars and equal times the same rank', async () => {
    const a = await player('alpha');
    const b = await player('bravo');
    await a.post('/api/runs', runFor('sol-earth', 'all', parMs - 1000));
    await b.post('/api/runs', runFor('sol-earth', 'all', parMs - 1000));
    const body = await board(a, '/api/leaderboards/global');
    expect(body.entries.map((e) => e.rank)).toEqual([1, 1]);
  });
});
