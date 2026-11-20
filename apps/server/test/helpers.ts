import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { inject } from 'vitest';
import { getLevel, type RunSubmission } from '@space-mission/shared';
import { buildApp } from '../src/app.js';
import { loadConfig, type ServerConfig } from '../src/config.js';
import { createDb, type Db } from '../src/db.js';

export const ORIGIN = 'http://localhost:5173';

let sharedDb: Db | undefined;
/** One Prisma client per test file, pointed at the throwaway test schema. */
export function testDb(): Db {
  sharedDb ??= createDb(inject('testDatabaseUrl'));
  return sharedDb;
}

export async function resetDb(db: Db): Promise<void> {
  await db.$executeRawUnsafe(
    'TRUNCATE users, sessions, level_progress, runs, wallet_transactions, merged_guests, user_upgrades, endless_bests CASCADE',
  );
}

export function testConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  const base = loadConfig({ DATABASE_URL: inject('testDatabaseUrl'), CLIENT_ORIGIN: ORIGIN });
  return {
    ...base,
    ...overrides,
    rateLimits: {
      ...base.rateLimits,
      auth: { max: 1000, windowMs: 60_000 },
      runs: { max: 1000, windowMs: 60_000 },
      ...overrides.rateLimits,
    },
  };
}

export function testApp(overrides: Partial<ServerConfig> = {}): Promise<FastifyInstance> {
  return buildApp({ config: testConfig(overrides), db: testDb() });
}

/** A tiny cookie-keeping client around app.inject(). */
export class Client {
  cookie: string | undefined;
  constructor(readonly app: FastifyInstance) {}

  async request(
    method: 'GET' | 'POST',
    url: string,
    body?: unknown,
    headers: Record<string, string> = { origin: ORIGIN },
  ): Promise<LightMyRequestResponse> {
    const response = await this.app.inject({
      method,
      url,
      ...(body === undefined ? {} : { payload: body as object }),
      headers: { ...headers, ...(this.cookie ? { cookie: this.cookie } : {}) },
    });
    const setCookie = response.cookies.find((c) => c.name === 'sm_session');
    if (setCookie) {
      const expired =
        setCookie.value === '' || (setCookie.expires && setCookie.expires <= new Date());
      this.cookie = expired ? undefined : `sm_session=${setCookie.value}`;
    }
    return response;
  }

  get(url: string) {
    return this.request('GET', url);
  }

  post(url: string, body?: unknown) {
    return this.request('POST', url, body);
  }

  async register(username: string, password = 'correct horse') {
    return this.post('/api/auth/register', { username, password });
  }
}

/** A run that finishes `levelId` with the first `coins` coins in `timeMs`. */
export function runFor(levelId: string, coins: number | 'all', timeMs?: number): RunSubmission {
  const level = getLevel(levelId);
  if (!level) throw new Error(`no level ${levelId}`);
  const ids = level.coins.map((c) => c.id);
  return {
    levelId,
    timeMs: timeMs ?? level.parTimeSeconds * 1000 + 5000,
    collectedCoinIds: coins === 'all' ? ids : ids.slice(0, coins),
  };
}

/** Completes the training levels so Earth is unlocked. */
export async function clearTraining(client: Client): Promise<void> {
  for (const id of ['sol-mercury-demo', 'sol-venus-demo']) {
    const response = await client.post('/api/runs', runFor(id, 'all'));
    if (response.statusCode !== 200) throw new Error(`training run failed: ${response.body}`);
  }
}
