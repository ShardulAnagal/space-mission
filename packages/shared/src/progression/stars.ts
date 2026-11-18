import type { LevelId, StarRating } from '../types.js';

/**
 * Star thresholds, in one place.
 * - 1 star: level completed.
 * - 2 stars: completed with at least `twoStarCoinPercent`% of the coins.
 * - 3 stars: completed with at least `threeStarCoinPercent`% of the coins AND time ≤ par AND at
 *   most `threeStarMaxCrashes` crashes (checkpoint respawns; self-reported, see
 *   docs/ARCHITECTURE.md). On combat levels (Andromeda, later) also at most `threeStarMaxHits`
 *   hits taken (also self-reported).
 * Training (demo) levels never award stars.
 */
export const STAR_RULES = {
  twoStarCoinPercent: 70,
  threeStarCoinPercent: 100,
  threeStarMaxCrashes: 0,
  threeStarMaxHits: 1,
} as const;

export type StarRules = { readonly [K in keyof typeof STAR_RULES]: number };

/** The outcome of one finished attempt, as reported by the game. */
export interface RunResult {
  levelId: LevelId;
  /** True if the ship reached the finish gate (false = crashed). */
  completed: boolean;
  /** Ids of the coins collected (the server checks them against the level data). */
  collectedCoinIds: readonly string[];
  /** Run time in milliseconds (timer starts at "GO"). */
  timeMs: number;
  /** Combat levels: ids of the enemies destroyed (see enemyIdsOf). */
  destroyedEnemyIds?: readonly string[];
  /** Combat levels: hits taken (shield or hull). Self-reported by the client. */
  hitsTaken?: number;
  /**
   * Crashes during the run (each one respawned the ship at a checkpoint). Self-reported by the
   * client; default 0, so results from older clients (before checkpoints) still count.
   */
  crashes?: number;
}

/**
 * Leaderboard score, defined once for client and server:
 *   score = coins × 100 + round(max(0, par − time) × 50) + enemy points
 * (par and time in seconds; enemy points per type in ENEMY_STATS, the boss's being the bonus).
 */
export const SCORE_RULES = {
  pointsPerCoin: 100,
  pointsPerSecondUnderPar: 50,
} as const;

export function calculateScore(
  coinsCollected: number,
  timeMs: number,
  parTimeSeconds: number,
  enemyPoints = 0,
): number {
  // Integer milliseconds avoid float drift (e.g. 40 − 39.99 = 0.00999…).
  const msUnderPar = Math.max(0, Math.round(parTimeSeconds * 1000) - Math.round(timeMs));
  return (
    coinsCollected * SCORE_RULES.pointsPerCoin +
    Math.round((msUnderPar * SCORE_RULES.pointsPerSecondUnderPar) / 1000) +
    enemyPoints
  );
}

export interface StarContext {
  isDemo: boolean;
  parTimeSeconds: number;
  /** Combat levels add the hits rule to 3 stars. */
  combat?: boolean;
}

/** True if `collected` out of `total` reaches `percent`%, using integer maths (no float edge cases). */
export function meetsCoinPercent(collected: number, total: number, percent: number): boolean {
  if (total <= 0) return true;
  return collected * 100 >= total * percent;
}

/** Stars earned by a run (0 = not completed, or a training level). */
export function calculateStars(
  run: {
    completed: boolean;
    coinsCollected: number;
    coinsTotal: number;
    timeMs: number;
    hitsTaken?: number;
    crashes?: number;
  },
  context: StarContext,
  rules: StarRules = STAR_RULES,
): StarRating {
  if (!run.completed || context.isDemo) return 0;
  const { coinsCollected, coinsTotal } = run;
  const withinPar = run.timeMs <= context.parTimeSeconds * 1000;
  const fewHits = !context.combat || (run.hitsTaken ?? 0) <= rules.threeStarMaxHits;
  const fewCrashes = (run.crashes ?? 0) <= rules.threeStarMaxCrashes;
  if (
    withinPar &&
    fewHits &&
    fewCrashes &&
    meetsCoinPercent(coinsCollected, coinsTotal, rules.threeStarCoinPercent)
  ) {
    return 3;
  }
  if (meetsCoinPercent(coinsCollected, coinsTotal, rules.twoStarCoinPercent)) return 2;
  return 1;
}

/** Fewest coins needed for two stars on a level with `total` coins. */
export function coinsForTwoStars(total: number, rules: StarRules = STAR_RULES): number {
  return Math.ceil((total * rules.twoStarCoinPercent) / 100);
}
