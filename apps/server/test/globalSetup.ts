/**
 * Vitest global setup for the API tests: creates a fresh, uniquely named PostgreSQL schema,
 * applies the migrations to it, and drops it afterwards. The dev data (schema "public") is never
 * touched. Needs the database container: `npm run db:up`.
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { config as loadEnv } from 'dotenv';
import pg from 'pg';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    testDatabaseUrl: string;
  }
}

// Local development only (the docker-compose.yml defaults): never use these credentials for a
// real database. Production requires its own DATABASE_URL.
const DEFAULT_URL = 'postgresql://space:space@localhost:5433/space_mission';

export default async function setup(project: TestProject) {
  loadEnv({ quiet: true });
  const base = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? DEFAULT_URL);
  base.searchParams.delete('schema');
  const schema = `test_${Date.now()}_${randomBytes(3).toString('hex')}`;

  const client = new pg.Client({ connectionString: base.toString() });
  try {
    await client.connect();
  } catch (error) {
    throw new Error(`API tests need PostgreSQL at ${base.host} (run "npm run db:up").`, {
      cause: error,
    });
  }
  await client.query(`CREATE SCHEMA "${schema}"`);

  const url = new URL(base);
  url.searchParams.set('schema', schema);
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: url.toString() },
    stdio: 'pipe',
  });
  project.provide('testDatabaseUrl', url.toString());

  return async () => {
    await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await client.end();
  };
}
