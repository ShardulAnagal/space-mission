/**
 * Deep Space Run on the server: validates a run against the course regenerated from its seed
 * (shared `validateEndlessRun`), keeps each player's bests and banks the run's coins in the coin
 * ledger, capped per UTC day. See docs/DEEP-SPACE-RUN.md.
 */
import {
  applyEndlessRun,
  EMPTY_ENDLESS_STATS,
  isEndlessUnlocked,
  endlessCoinsToBank,
  ENDLESS_REJECTION_MESSAGES,
  validateEndlessRun,
  type EndlessRunResponse,
  type EndlessRunSubmission,
  type EndlessStats,
  type UnlockOptions,
} from '@space-mission/shared';
import type { Db } from '../db.js';
import type { Prisma } from '../generated/prisma/client.js';
import { getProgress, loadProgress, RunRejected } from './progress.js';

type Tx = Prisma.TransactionClient;

export async function loadEndless(tx: Tx | Db, userId: string): Promise<EndlessStats> {
  const row = await tx.endlessBest.findUnique({ where: { userId } });
  if (!row) return { ...EMPTY_ENDLESS_STATS };
  return {
    bestScore: row.bestScore,
    bestDistanceM: row.bestDistanceM,
    furthestZone: row.furthestZone,
    runs: row.runs,
  };
}

/** Writes a player's bests; `scoreImproved` moves the score's timestamp. */
export async function saveEndless(
  tx: Tx,
  userId: string,
  stats: EndlessStats,
  scoreImproved: boolean,
  now: Date,
): Promise<void> {
  await tx.endlessBest.upsert({
    where: { userId },
    create: { userId, ...stats, bestScoreAt: now },
    update: { ...stats, ...(scoreImproved ? { bestScoreAt: now } : {}) },
  });
}

/** Start of the current UTC day. */
export function utcDayStart(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/** Endless coins banked today (UTC) by this player. */
async function bankedToday(tx: Tx, userId: string, now: Date): Promise<number> {
  const result = await tx.walletTransaction.aggregate({
    where: { userId, reason: 'ENDLESS_RUN', createdAt: { gte: utcDayStart(now) } },
    _sum: { amount: true },
  });
  return result._sum.amount ?? 0;
}

/** Validates and records a Deep Space Run. Rejected runs change nothing (HTTP 422). */
export async function submitEndlessRun(
  db: Db,
  userId: string,
  submission: EndlessRunSubmission,
  unlock: UnlockOptions = {},
  now: () => Date = () => new Date(),
): Promise<EndlessRunResponse> {
  const check = validateEndlessRun(submission);
  if (!check.ok) throw new RunRejected(check.code, ENDLESS_REJECTION_MESSAGES[check.code]);

  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
    if (!isEndlessUnlocked(await loadProgress(tx, userId), unlock)) {
      throw new RunRejected('ENDLESS_LOCKED', ENDLESS_REJECTION_MESSAGES.ENDLESS_LOCKED);
    }
    const time = now();
    const before = await loadEndless(tx, userId);
    const { stats, newBest } = applyEndlessRun(before, {
      score: submission.score,
      distanceM: check.distanceM,
      furthestZone: check.furthestZone,
    });
    await saveEndless(tx, userId, stats, newBest.score, time);
    const coinsBanked = endlessCoinsToBank(check.coins, await bankedToday(tx, userId, time));
    if (coinsBanked > 0) {
      await tx.walletTransaction.create({
        data: { userId, amount: coinsBanked, reason: 'ENDLESS_RUN', reference: 'endless' },
      });
    }
    return {
      score: submission.score,
      distanceM: check.distanceM,
      furthestZone: check.furthestZone,
      coins: check.coins,
      coinsBanked,
      newBest,
    };
  });
  return { result, progress: await getProgress(db, userId, unlock) };
}
