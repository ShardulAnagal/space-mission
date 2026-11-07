/**
 * Leaderboard queries. Per-level boards read each player's best (level_progress), so a player
 * appears once. Ties share a rank (RANK()); within a tie, whoever set the value first is listed
 * first. Only usernames leave the server.
 */
import {
  allPlayablePlanets,
  type LeaderboardEntry,
  type LeaderboardResponse,
  type LevelLeaderboardType,
} from '@space-mission/shared';
import type { Db } from '../db.js';
import { Prisma } from '../generated/prisma/client.js';

interface RankedRow {
  username: string;
  value: bigint | number;
  rank: bigint | number;
}

const toEntry = (row: RankedRow): LeaderboardEntry => ({
  rank: Number(row.rank),
  username: row.username,
  value: Number(row.value),
});

/** Columns are chosen from a fixed whitelist, never from user input. */
const LEVEL_COLUMNS: Record<
  LevelLeaderboardType,
  { value: Prisma.Sql; at: Prisma.Sql; order: Prisma.Sql }
> = {
  time: {
    value: Prisma.raw('lp.best_time_ms'),
    at: Prisma.raw('lp.best_time_at'),
    order: Prisma.raw('ASC'),
  },
  score: {
    value: Prisma.raw('lp.best_score'),
    at: Prisma.raw('lp.best_score_at'),
    order: Prisma.raw('DESC'),
  },
};

export async function levelLeaderboard(
  db: Db,
  levelId: string,
  type: LevelLeaderboardType,
  limit: number,
  userId: string | undefined,
): Promise<LeaderboardResponse> {
  const c = LEVEL_COLUMNS[type];
  const ranked = Prisma.sql`
    SELECT lp.user_id, u.username, ${c.value} AS value, ${c.at} AS at,
           RANK() OVER (ORDER BY ${c.value} ${c.order}) AS rank
    FROM level_progress lp
    JOIN users u ON u.id = lp.user_id
    WHERE lp.level_id = ${levelId}`;
  const top = await db.$queryRaw<RankedRow[]>`
    WITH ranked AS (${ranked})
    SELECT username, value, rank FROM ranked ORDER BY rank, at, username LIMIT ${limit}`;
  const me = userId
    ? await db.$queryRaw<RankedRow[]>`
        WITH ranked AS (${ranked})
        SELECT username, value, rank FROM ranked WHERE user_id = ${userId}::uuid`
    : [];
  const mine = me[0];
  return {
    entries: top.map(toEntry),
    me: mine ? { rank: Number(mine.rank), value: Number(mine.value) } : null,
  };
}

/**
 * Global board: total stars (catalogue levels only), ties broken by the lower sum of best times
 * on scored levels. Players with no stars yet are not listed.
 */
export async function globalLeaderboard(
  db: Db,
  limit: number,
  userId: string | undefined,
): Promise<LeaderboardResponse> {
  const playable = allPlayablePlanets();
  const levelIds = playable.map((p) => p.id);
  const scoredIds = playable.filter((p) => !p.isDemo).map((p) => p.id);
  const ranked = Prisma.sql`
    SELECT t.user_id, u.username, t.stars AS value, t.total_time,
           RANK() OVER (ORDER BY t.stars DESC, t.total_time ASC) AS rank
    FROM (
      SELECT lp.user_id,
             SUM(lp.best_stars) AS stars,
             COALESCE(SUM(lp.best_time_ms) FILTER (WHERE lp.level_id = ANY(${scoredIds}::text[])), 0) AS total_time
      FROM level_progress lp
      WHERE lp.level_id = ANY(${levelIds}::text[])
      GROUP BY lp.user_id
    ) t
    JOIN users u ON u.id = t.user_id
    WHERE t.stars > 0`;
  const top = await db.$queryRaw<RankedRow[]>`
    WITH ranked AS (${ranked})
    SELECT username, value, rank FROM ranked ORDER BY rank, username LIMIT ${limit}`;
  const me = userId
    ? await db.$queryRaw<RankedRow[]>`
        WITH ranked AS (${ranked})
        SELECT username, value, rank FROM ranked WHERE user_id = ${userId}::uuid`
    : [];
  const mine = me[0];
  return {
    entries: top.map(toEntry),
    me: mine ? { rank: Number(mine.rank), value: Number(mine.value) } : null,
  };
}
