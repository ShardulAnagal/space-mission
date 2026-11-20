/**
 * Server-side progress: loads a player's records, applies validated runs and guest merges in
 * transactions, keeps the coin ledger, and builds API responses. All game rules come from
 * @space-mission/shared, so the server can never disagree with the client about stars or unlocks.
 */
import {
  applyRunResult,
  canPlay,
  EMPTY_ENDLESS_STATS,
  ENDLESS,
  mergeEndlessStats,
  plausibleEndlessStats,
  type EndlessStats,
  getAllPlanets,
  getLevelStatus,
  getStarSystems,
  getSystemStatus,
  mergeGuestProgress,
  REJECTION_MESSAGES,
  totalStars,
  validateCompletedRun,
  type LevelRecord,
  type MergeRequest,
  type MergeResponse,
  type ProgressResponse,
  type ProgressState,
  type RunResponse,
  type RunSubmission,
  type StarRating,
  type UnlockOptions,
} from '@space-mission/shared';
import type { Db } from '../db.js';
import { HttpError } from '../errors.js';
import { Prisma } from '../generated/prisma/client.js';
import { loadEndless, saveEndless } from './endless.js';

type Tx = Prisma.TransactionClient;

/** Thrown for results that fail validation (HTTP 422 with the shared rejection code). */
export class RunRejected extends HttpError {
  constructor(code: string, message: string) {
    super(422, code, message);
  }
}

export async function loadProgress(tx: Tx | Db, userId: string): Promise<ProgressState> {
  const rows = await tx.levelProgress.findMany({ where: { userId } });
  const levels: Record<string, LevelRecord> = {};
  for (const row of rows) {
    levels[row.levelId] = {
      bestStars: row.bestStars as StarRating,
      bestTimeMs: row.bestTimeMs,
      bestCoins: row.bestCoins,
      bestScore: row.bestScore,
      completions: row.completions,
    };
  }
  return { levels };
}

/** Wallet balance = SUM of the user's ledger rows. */
export async function walletBalance(tx: Tx | Db, userId: string): Promise<number> {
  const result = await tx.walletTransaction.aggregate({
    where: { userId },
    _sum: { amount: true },
  });
  return result._sum.amount ?? 0;
}

/** Serialises all progress writes for one user (runs and merges) for the transaction. */
async function lockUser(tx: Tx, userId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
}

/**
 * `unlock` comes from the server's PROGRESSION_LOCKS_ENABLED setting (`unlockOptionsFor`). The
 * default `{}` is normal locked progression.
 */
export function toProgressResponse(
  progress: ProgressState,
  wallet: number,
  unlock: UnlockOptions = {},
  endless: EndlessStats = EMPTY_ENDLESS_STATS,
): ProgressResponse {
  const levels: ProgressResponse['unlocks']['levels'] = {};
  for (const planet of getAllPlanets())
    levels[planet.id] = getLevelStatus(progress, planet, unlock);
  const systems: ProgressResponse['unlocks']['systems'] = {};
  for (const system of getStarSystems()) {
    const status = getSystemStatus(progress, system, unlock);
    systems[system.id] = { unlocked: status.unlocked, starsMissing: status.starsMissing };
  }
  return {
    levels: { ...progress.levels },
    totalStars: totalStars(progress),
    wallet,
    endless: { ...endless },
    unlocks: { levels, systems },
  };
}

export async function getProgress(
  db: Db,
  userId: string,
  unlock: UnlockOptions = {},
): Promise<ProgressResponse> {
  const [progress, wallet, endless] = await Promise.all([
    loadProgress(db, userId),
    walletBalance(db, userId),
    loadEndless(db, userId),
  ]);
  return toProgressResponse(progress, wallet, unlock, endless);
}

/** Writes one level's merged record (bestTimeAt / bestScoreAt move only when that best improved). */
async function saveRecord(
  tx: Tx,
  userId: string,
  levelId: string,
  record: LevelRecord,
  improved: { time: boolean; score: boolean },
  now: Date,
): Promise<void> {
  await tx.levelProgress.upsert({
    where: { userId_levelId: { userId, levelId } },
    create: { userId, levelId, ...record, bestTimeAt: now, bestScoreAt: now },
    update: {
      ...record,
      ...(improved.time ? { bestTimeAt: now } : {}),
      ...(improved.score ? { bestScoreAt: now } : {}),
    },
  });
}

/**
 * Validates and records a completed run. Order of checks: shape (route schema) → level exists
 * and is playable → time and coin ids (shared `validateCompletedRun`) → unlocked for this player.
 * In review mode (`unlock.unlockAll`) only the unlock step is skipped; every other check runs.
 */
export async function submitRun(
  db: Db,
  userId: string,
  submission: RunSubmission,
  unlock: UnlockOptions = {},
): Promise<RunResponse> {
  const check = validateCompletedRun(submission);
  if (!check.ok) throw new RunRejected(check.code, REJECTION_MESSAGES[check.code]);

  return db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const progress = await loadProgress(tx, userId);
    if (!canPlay(progress, submission.levelId, unlock)) {
      throw new RunRejected('LEVEL_LOCKED', REJECTION_MESSAGES.LEVEL_LOCKED);
    }
    const outcome = applyRunResult(progress, { ...submission, completed: true });
    const record = outcome.progress.levels[submission.levelId];
    if (!record) throw new Error('applyRunResult produced no record');
    const now = new Date();

    await saveRecord(tx, userId, submission.levelId, record, outcome.newBest, now);
    const run = await tx.run.create({
      data: {
        userId,
        levelId: submission.levelId,
        timeMs: Math.round(submission.timeMs),
        coinsCollected: check.coinsCollected,
        coinIds: submission.collectedCoinIds,
        destroyedEnemyIds: submission.destroyedEnemyIds ?? [],
        hitsTaken: submission.hitsTaken ?? 0,
        crashes: submission.crashes ?? 0,
        stars: outcome.stars,
        score: outcome.score,
        coinsBanked: outcome.coinsBanked,
      },
    });
    if (outcome.coinsBanked > 0) {
      await tx.walletTransaction.create({
        data: {
          userId,
          amount: outcome.coinsBanked,
          reason: 'LEVEL_BEST',
          reference: submission.levelId,
          runId: run.id,
        },
      });
    }

    return {
      result: {
        stars: outcome.stars,
        score: outcome.score,
        coinsBanked: outcome.coinsBanked,
        firstClear: outcome.firstClear,
        newBest: outcome.newBest,
        unlockedLevelIds: outcome.unlockedLevelIds,
        unlockedSystemIds: outcome.unlockedSystemIds,
      },
      progress: toProgressResponse(
        outcome.progress,
        await walletBalance(tx, userId),
        unlock,
        await loadEndless(tx, userId),
      ),
    };
  });
}

/**
 * Merges a guest save into the account. Idempotent: a guest id is recorded on first merge, and
 * merging it again (into the same account) changes nothing. A guest id already merged into a
 * different account is refused.
 */
export async function mergeGuest(
  db: Db,
  userId: string,
  request: MergeRequest,
  unlock: UnlockOptions = {},
): Promise<MergeResponse> {
  try {
    return await db.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const existing = await tx.mergedGuest.findUnique({ where: { guestId: request.guestId } });
      if (existing) {
        if (existing.userId !== userId) {
          throw new HttpError(
            409,
            'GUEST_ALREADY_MERGED',
            'This guest save belongs to another account.',
          );
        }
        const [progress, wallet, endless] = await Promise.all([
          loadProgress(tx, userId),
          walletBalance(tx, userId),
          loadEndless(tx, userId),
        ]);
        return {
          progress: toProgressResponse(progress, wallet, unlock, endless),
          merge: {
            alreadyMerged: true,
            levelsMerged: 0,
            coinsBanked: 0,
            rejected: [],
            endlessMerged: false,
          },
        };
      }

      const account = await loadProgress(tx, userId);
      const merged = mergeGuestProgress(account, request.levels);
      const now = new Date();
      for (const change of merged.changes) {
        const before = account.levels[change.levelId];
        await saveRecord(
          tx,
          userId,
          change.levelId,
          change.record,
          {
            time: !before || change.record.bestTimeMs < before.bestTimeMs,
            score: !before || change.record.bestScore > before.bestScore,
          },
          now,
        );
        if (change.coinsBanked > 0) {
          await tx.walletTransaction.create({
            data: {
              userId,
              amount: change.coinsBanked,
              reason: 'GUEST_MERGE',
              reference: change.levelId,
            },
          });
        }
      }
      // Deep Space Run: bests field by field (if plausible at all) and capped endless coins.
      let endless = await loadEndless(tx, userId);
      let endlessMerged = false;
      let endlessCoins = 0;
      const guestEndless = request.endless;
      if (guestEndless && plausibleEndlessStats(guestEndless.stats)) {
        const before = endless;
        endless = mergeEndlessStats(before, guestEndless.stats);
        endlessMerged = guestEndless.stats.runs > 0;
        if (endlessMerged) {
          await saveEndless(tx, userId, endless, endless.bestScore > before.bestScore, now);
        }
        endlessCoins = Math.max(0, Math.min(ENDLESS.mergeCoinCap, Math.floor(guestEndless.coins)));
        if (endlessCoins > 0) {
          await tx.walletTransaction.create({
            data: { userId, amount: endlessCoins, reason: 'GUEST_MERGE', reference: 'endless' },
          });
        }
      }
      const coinsBanked = merged.coinsBanked + endlessCoins;
      await tx.mergedGuest.create({
        data: {
          guestId: request.guestId,
          userId,
          levelsCount: merged.changes.length,
          coinsBanked,
        },
      });
      return {
        progress: toProgressResponse(
          merged.progress,
          await walletBalance(tx, userId),
          unlock,
          endless,
        ),
        merge: {
          alreadyMerged: false,
          levelsMerged: merged.changes.length,
          coinsBanked,
          rejected: merged.rejected,
          endlessMerged,
        },
      };
    });
  } catch (error) {
    // Two accounts racing to merge the same guest id: the primary key decides.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new HttpError(
        409,
        'GUEST_ALREADY_MERGED',
        'This guest save belongs to another account.',
      );
    }
    throw error;
  }
}
