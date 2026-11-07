import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { HealthResponse } from '@space-mission/shared';
import { testApp } from '../test/helpers.js';
import { loadConfig } from './config.js';
import { parseDatabaseUrl } from './db.js';

describe('GET /api/health', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await testApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns status ok and a current ISO timestamp', async () => {
    const before = Date.now();
    const response = await app.inject({ method: 'GET', url: '/api/health' });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);

    const body = response.json<HealthResponse>();
    expect(body.status).toBe('ok');
    expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
    expect(Date.parse(body.timestamp)).toBeGreaterThanOrEqual(before - 1000);
    expect(body.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/does-not-exist' });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: { code: 'NOT_FOUND', message: 'Not found.' } });
  });

  it('sends security headers', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/health' });
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toContain("default-src 'none'");
    expect(response.headers['x-frame-options']).toBeDefined();
  });

  it('allows CORS only for the client origin', async () => {
    const allowed = await app.inject({
      method: 'OPTIONS',
      url: '/api/auth/login',
      headers: { origin: 'http://localhost:5173', 'access-control-request-method': 'POST' },
    });
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');
    const denied = await app.inject({
      method: 'OPTIONS',
      url: '/api/auth/login',
      headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' },
    });
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('loadConfig', () => {
  it('uses local defaults', () => {
    const config = loadConfig({});
    expect(config.host).toBe('127.0.0.1');
    expect(config.port).toBe(3000);
    expect(config.clientOrigins).toEqual(['http://localhost:5173']);
    expect(config.cookieSecure).toBe(false);
    expect(config.sessionTtlMs).toBe(30 * 24 * 60 * 60 * 1000);
  });

  it('turns on secure cookies in production and requires a database URL', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(/DATABASE_URL/);
    expect(
      loadConfig({ NODE_ENV: 'production', DATABASE_URL: 'postgres://x/y' }).cookieSecure,
    ).toBe(true);
  });

  it('rejects invalid numbers', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(/Invalid PORT/);
    expect(() => loadConfig({ SESSION_TTL_DAYS: '0' })).toThrow(/SESSION_TTL_DAYS/);
  });
});

describe('parseDatabaseUrl', () => {
  it('splits out the schema', () => {
    expect(parseDatabaseUrl('postgresql://u:p@h:5433/db?schema=test_1')).toEqual({
      connectionString: 'postgresql://u:p@h:5433/db',
      schema: 'test_1',
    });
    expect(parseDatabaseUrl('postgresql://u:p@h/db').schema).toBe('public');
    expect(() => parseDatabaseUrl('postgresql://h/db?schema=x;drop')).toThrow();
  });
});
