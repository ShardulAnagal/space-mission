/**
 * Deep Space Run results on this device: the same checks and best rules as the server
 * (shared validateEndlessRun / applyEndlessRun), used for guests and for signed-in runs queued
 * while offline.
 */
import {
  applyEndlessRun,
  endlessCoinsToBank,
  ENDLESS_REJECTION_MESSAGES,
  validateEndlessRun,
  type EndlessRejection,
  type EndlessRunSubmission,
  type EndlessStats,
} from '@space-mission/shared';
import { localDay, type GuestEndless } from './saveFormat';

/** A run the shared rules refuse (a bug or tampering; never expected in normal play). */
export class EndlessRejectedError extends Error {
  constructor(readonly code: EndlessRejection) {
    super(ENDLESS_REJECTION_MESSAGES[code]);
    this.name = 'EndlessRejectedError';
  }
}

export interface LocalEndlessResult {
  score: number;
  distanceM: number;
  furthestZone: number;
  coins: number;
  stats: EndlessStats;
  newBest: { score: boolean; distance: boolean; zone: boolean };
}

/** Checks a run and applies it to the bests. Throws EndlessRejectedError for impossible runs. */
export function applyEndlessLocally(
  stats: EndlessStats,
  run: EndlessRunSubmission,
): LocalEndlessResult {
  const check = validateEndlessRun(run);
  if (!check.ok) throw new EndlessRejectedError(check.code);
  const applied = applyEndlessRun(stats, {
    score: run.score,
    distanceM: check.distanceM,
    furthestZone: check.furthestZone,
  });
  return {
    score: run.score,
    distanceM: check.distanceM,
    furthestZone: check.furthestZone,
    coins: check.coins,
    stats: applied.stats,
    newBest: applied.newBest,
  };
}

/** A guest's endless block after banking `coins` on `now`'s local date (daily cap). */
export function bankGuestEndlessCoins(
  endless: GuestEndless,
  coins: number,
  now: Date,
): { endless: GuestEndless; banked: number } {
  const day = localDay(now);
  const bankedToday = endless.day === day ? endless.bankedToday : 0;
  const banked = endlessCoinsToBank(coins, bankedToday);
  return {
    endless: {
      ...endless,
      coinsBanked: endless.coinsBanked + banked,
      day,
      bankedToday: bankedToday + banked,
    },
    banked,
  };
}
