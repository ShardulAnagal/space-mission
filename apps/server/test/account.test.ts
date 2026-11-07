import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { LeaderboardResponse } from '@space-mission/shared';
import { clearTraining, Client, ORIGIN, resetDb, runFor, testApp, testDb } from './helpers.js';

const db = testDb();
let app: FastifyInstance;

beforeAll(async () => {
  app = await testApp();
});
afterAll(async () => {
  await app.close();
});
beforeEach(() => resetDb(db));

const remove = (client: Client, password: string) =>
  client.app.inject({
    method: 'DELETE',
    url: '/api/auth/account',
    payload: { password },
    headers: { origin: ORIGIN, ...(client.cookie ? { cookie: client.cookie } : {}) },
  });

async function playerWithData(name: string): Promise<Client> {
  const client = new Client(app);
  await client.register(name, 'correct horse');
  await clearTraining(client);
  await client.post('/api/runs', runFor('sol-earth', 'all', 15_000));
  await client.post('/api/progress/merge', {
    guestId: '0b6c3c1e-4b2a-4f6e-9a51-2f3d4c5b6a70',
    levels: {},
  });
  return client;
}

describe('DELETE /api/auth/account', () => {
  it('rejects a wrong password and keeps everything', async () => {
    const client = await playerWithData('pilot');
    const response = await remove(client, 'wrong password');
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('INVALID_CREDENTIALS');
    expect(await db.user.count()).toBe(1);
    expect((await client.get('/api/auth/me')).json()).toEqual({ user: { username: 'pilot' } });
  });

  it('deletes the user and all their data, and logs them out', async () => {
    const client = await playerWithData('pilot');
    const other = await playerWithData('other_pilot'); // must survive
    expect(await db.run.count()).toBeGreaterThan(0);

    const response = await remove(client, 'correct horse');
    expect(response.statusCode).toBe(204);
    const cleared = response.cookies.find((c) => c.name === 'sm_session');
    expect(cleared?.value).toBe('');

    const userId = (await db.user.findMany()).map((u) => u.username);
    expect(userId).toEqual(['other_pilot']);
    const otherUser = await db.user.findFirstOrThrow();
    const notOther = { userId: { not: otherUser.id } };
    expect(await db.session.count({ where: notOther })).toBe(0);
    expect(await db.levelProgress.count({ where: notOther })).toBe(0);
    expect(await db.run.count({ where: notOther })).toBe(0);
    expect(await db.walletTransaction.count({ where: notOther })).toBe(0);
    expect(await db.mergedGuest.count({ where: notOther })).toBe(0);
    expect(await db.levelProgress.count()).toBeGreaterThan(0); // the other player's data stays
    expect((await client.get('/api/auth/me')).json()).toEqual({ user: null });
    void other;
  });

  it('removes the player from leaderboards', async () => {
    const client = await playerWithData('pilot');
    await playerWithData('other_pilot');
    await remove(client, 'correct horse');
    const guest = new Client(app);
    for (const url of [
      '/api/leaderboards/levels/sol-earth?type=time',
      '/api/leaderboards/global',
    ]) {
      const body = (await guest.get(url)).json<LeaderboardResponse>();
      expect(body.entries.map((e) => e.username)).toEqual(['other_pilot']);
    }
  });

  it('needs a session, the right origin and a password', async () => {
    const guest = new Client(app);
    expect((await remove(guest, 'x')).statusCode).toBe(401);
    const client = await playerWithData('pilot');
    const evil = await app.inject({
      method: 'DELETE',
      url: '/api/auth/account',
      payload: { password: 'correct horse' },
      headers: { origin: 'https://evil.example', cookie: client.cookie ?? '' },
    });
    expect(evil.statusCode).toBe(403);
    const noPassword = await app.inject({
      method: 'DELETE',
      url: '/api/auth/account',
      payload: {},
      headers: { origin: ORIGIN, cookie: client.cookie ?? '' },
    });
    expect(noPassword.statusCode).toBe(400);
    expect(await db.user.count()).toBe(1);
  });
});
