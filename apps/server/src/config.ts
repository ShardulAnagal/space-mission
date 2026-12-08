/** Server configuration read from environment variables, with safe local defaults. */
import { parseProgressionLocks, PROGRESSION_LOCKS_ENV } from '@space-mission/shared';

export interface RateLimitConfig {
  max: number;
  /** Window length in milliseconds. */
  windowMs: number;
}

export interface ServerConfig {
  host: string;
  port: number;
  production: boolean;
  /** PostgreSQL connection string. A `?schema=` parameter selects the schema. */
  databaseUrl: string;
  /** Browser origins allowed to call the API (CORS) and to make state-changing requests. */
  clientOrigins: string[];
  /** Adds `Secure` to the session cookie (always on in production). */
  cookieSecure: boolean;
  /** Sliding session lifetime: a session expires after this long without use. */
  sessionTtlMs: number;
  /**
   * PROGRESSION_LOCKS_ENABLED. False = review mode: runs on any MVP level are accepted. Missing
   * means true, so a deployment can't ship unlocked by accident.
   */
  progressionLocksEnabled: boolean;
  /** Fastify `trustProxy`, needed for correct client IPs behind a reverse proxy. */
  trustProxy: boolean;
  rateLimits: {
    /** Per IP, for each of register and login. */
    auth: RateLimitConfig;
    /** Per user, for run submissions. */
    runs: RateLimitConfig;
    /** Per user, for guest merges. */
    merge: RateLimitConfig;
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;
// Local development only: never use these credentials for a real database. Production requires
// its own DATABASE_URL (loadConfig throws without one).
const DEFAULT_DATABASE_URL = 'postgresql://space:space@localhost:5433/space_mission?schema=public';

function int(env: NodeJS.ProcessEnv, key: string, fallback: number, min = 1): number {
  const raw = env[key];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min) throw new Error(`Invalid ${key}: ${raw}`);
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const port = int(env, 'PORT', 3000);
  if (port > 65535) throw new Error(`Invalid PORT: ${port}`);
  const production = env.NODE_ENV === 'production';
  if (production && !env.DATABASE_URL) throw new Error('DATABASE_URL is required in production');
  const clientOrigins = (env.CLIENT_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
  return {
    host: env.HOST ?? '127.0.0.1',
    port,
    production,
    databaseUrl: env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
    clientOrigins,
    cookieSecure: production || env.COOKIE_SECURE === 'true',
    sessionTtlMs: int(env, 'SESSION_TTL_DAYS', 30) * DAY_MS,
    progressionLocksEnabled: parseProgressionLocks(env[PROGRESSION_LOCKS_ENV]),
    trustProxy: env.TRUST_PROXY === 'true',
    rateLimits: {
      auth: { max: int(env, 'AUTH_RATE_LIMIT_MAX', 10), windowMs: 60_000 },
      runs: { max: int(env, 'RUN_RATE_LIMIT_MAX', 30), windowMs: 60_000 },
      merge: { max: 10, windowMs: 60_000 },
    },
  };
}
