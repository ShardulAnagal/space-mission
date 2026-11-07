import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { hashToken } from '../src/auth/sessions.js';
import { Client, ORIGIN, resetDb, testApp, testDb } from './helpers.js';

const db = testDb();
let app: FastifyInstance;

beforeAll(async () => {
  app = await testApp();
});
afterAll(async () => {
  await app.close();
});
beforeEach(() => resetDb(db));

describe('register', () => {
  it('creates an account, signs in, and stores only an Argon2id hash', async () => {
    const client = new Client(app);
    const response = await client.register('Star_Pilot', 'correct horse');
    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ user: { username: 'Star_Pilot' } });

    const cookie = response.cookies.find((c) => c.name === 'sm_session');
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe('Lax');
    expect(cookie?.secure).toBeFalsy();

    const user = await db.user.findFirstOrThrow();
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    expect(user.passwordHash).not.toContain('correct horse');
    // The cookie token is never stored, only its hash.
    const session = await db.session.findFirstOrThrow();
    expect(session.tokenHash).toBe(hashToken(cookie?.value ?? ''));

    expect((await client.get('/api/auth/me')).json()).toEqual({ user: { username: 'Star_Pilot' } });
  });

  it('rejects duplicate usernames, case-insensitively', async () => {
    await new Client(app).register('Star_Pilot');
    const again = await new Client(app).register('star_pilot');
    expect(again.statusCode).toBe(409);
    expect(again.json().error.code).toBe('USERNAME_TAKEN');
  });

  it.each([
    ['ab', 'INVALID_USERNAME'],
    ['has space', 'INVALID_USERNAME'],
    ['admin', 'INVALID_USERNAME'],
    ['a'.repeat(21), 'INVALID_USERNAME'],
  ])('rejects the username %j', async (username, code) => {
    const response = await new Client(app).register(username);
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe(code);
  });

  it('rejects short passwords', async () => {
    const response = await new Client(app).register('pilot', 'short');
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('INVALID_PASSWORD');
  });

  it('validates the body shape (missing and unknown fields)', async () => {
    const client = new Client(app);
    expect((await client.post('/api/auth/register', { username: 'pilot' })).statusCode).toBe(400);
    const extra = await client.post('/api/auth/register', {
      username: 'pilot',
      password: 'correct horse',
      isAdmin: true,
    });
    expect(extra.statusCode).toBe(400);
    expect(extra.json().error.code).toBe('VALIDATION_ERROR');
  });
});

describe('login and logout', () => {
  beforeEach(async () => {
    await new Client(app).register('Star_Pilot', 'correct horse');
  });

  it('logs in with any casing of the username', async () => {
    const client = new Client(app);
    const response = await client.post('/api/auth/login', {
      username: 'STAR_PILOT',
      password: 'correct horse',
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ user: { username: 'Star_Pilot' } });
  });

  it('gives the same generic error for a wrong password and an unknown user', async () => {
    const wrong = await new Client(app).post('/api/auth/login', {
      username: 'Star_Pilot',
      password: 'wrong password',
    });
    const unknown = await new Client(app).post('/api/auth/login', {
      username: 'nobody_here',
      password: 'correct horse',
    });
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(wrong.json()).toEqual(unknown.json());
    expect(wrong.json().error.message).toBe('Incorrect username or password.');
  });

  it('logout revokes the session server-side', async () => {
    const client = new Client(app);
    await client.post('/api/auth/login', { username: 'Star_Pilot', password: 'correct horse' });
    const stolenCookie = client.cookie;
    expect((await client.post('/api/auth/logout')).statusCode).toBe(204);
    expect((await client.get('/api/auth/me')).json()).toEqual({ user: null });
    // Replaying the old cookie no longer works.
    const replay = new Client(app);
    replay.cookie = stolenCookie;
    expect((await replay.get('/api/auth/me')).json()).toEqual({ user: null });
    const session = await db.session.findFirstOrThrow({ where: { revokedAt: { not: null } } });
    expect(session.revokedAt).toBeInstanceOf(Date);
  });

  it('me is null for guests and protected routes need a session', async () => {
    const guest = new Client(app);
    expect((await guest.get('/api/auth/me')).json()).toEqual({ user: null });
    const progress = await guest.get('/api/progress');
    expect(progress.statusCode).toBe(401);
    expect(progress.json().error.code).toBe('UNAUTHENTICATED');
  });
});

describe('sessions', () => {
  it('expire, and the dead cookie is cleared', async () => {
    const client = new Client(app);
    await client.register('pilot');
    await db.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    const response = await client.get('/api/auth/me');
    expect(response.json()).toEqual({ user: null });
    expect(client.cookie).toBeUndefined();
  });

  it('slide: an active session close to expiry is extended', async () => {
    const client = new Client(app);
    await client.register('pilot');
    const soon = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await db.session.updateMany({ data: { expiresAt: soon } });
    const response = await client.get('/api/auth/me');
    expect(response.json()).toEqual({ user: { username: 'pilot' } });
    const session = await db.session.findFirstOrThrow();
    expect(session.expiresAt.getTime()).toBeGreaterThan(Date.now() + 29 * 24 * 60 * 60 * 1000);
    expect(response.cookies.some((c) => c.name === 'sm_session')).toBe(true);
  });

  it('a fresh session is not rewritten on every request', async () => {
    const client = new Client(app);
    await client.register('pilot');
    const before = (await db.session.findFirstOrThrow()).expiresAt;
    const response = await client.get('/api/auth/me');
    expect((await db.session.findFirstOrThrow()).expiresAt).toEqual(before);
    expect(response.cookies.some((c) => c.name === 'sm_session')).toBe(false);
  });
});

describe('CSRF origin check', () => {
  it('rejects state-changing requests from other origins or with no origin', async () => {
    const body = { username: 'pilot', password: 'correct horse' };
    const evil = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: body,
      headers: { origin: 'https://evil.example' },
    });
    expect(evil.statusCode).toBe(403);
    expect(evil.json().error.code).toBe('BAD_ORIGIN');
    const none = await app.inject({ method: 'POST', url: '/api/auth/register', payload: body });
    expect(none.statusCode).toBe(403);
    expect(await db.user.count()).toBe(0);
  });

  it('accepts a matching Referer when Origin is missing', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username: 'pilot', password: 'correct horse' },
      headers: { referer: `${ORIGIN}/register` },
    });
    expect(response.statusCode).toBe(201);
  });

  it('does not apply to reads', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/auth/me' });
    expect(response.statusCode).toBe(200);
  });
});

describe('rate limiting', () => {
  it('limits login and register attempts per IP', async () => {
    const limited = await testApp({ rateLimits: { auth: { max: 3, windowMs: 60_000 } } as never });
    try {
      const client = new Client(limited);
      const attempt = () =>
        client.post('/api/auth/login', { username: 'nobody', password: 'wrong password' });
      for (let i = 0; i < 3; i++) expect((await attempt()).statusCode).toBe(401);
      const blocked = await attempt();
      expect(blocked.statusCode).toBe(429);
      expect(blocked.json().error.code).toBe('RATE_LIMITED');

      for (let i = 0; i < 3; i++) await client.register(`pilot_${i}`);
      expect((await client.register('pilot_x')).statusCode).toBe(429);
    } finally {
      await limited.close();
    }
  });
});
