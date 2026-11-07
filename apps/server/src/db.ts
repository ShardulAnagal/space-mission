import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';

export type Db = PrismaClient;

/** Splits `?schema=` out of a connection string (pg itself doesn't understand it). */
export function parseDatabaseUrl(databaseUrl: string): {
  connectionString: string;
  schema: string;
} {
  const url = new URL(databaseUrl);
  const schema = url.searchParams.get('schema') ?? 'public';
  url.searchParams.delete('schema');
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(schema)) throw new Error(`Invalid schema name: ${schema}`);
  return { connectionString: url.toString(), schema };
}

/**
 * Prisma client on the pg driver adapter. The schema is applied both to generated queries and
 * to the connection's search_path, so raw SQL (leaderboards) hits the same schema. That is what
 * keeps the API tests inside their own throwaway schema.
 */
export function createDb(databaseUrl: string): Db {
  const { connectionString, schema } = parseDatabaseUrl(databaseUrl);
  const adapter = new PrismaPg(
    { connectionString, options: `-c search_path="${schema}"` },
    { schema },
  );
  return new PrismaClient({ adapter });
}
