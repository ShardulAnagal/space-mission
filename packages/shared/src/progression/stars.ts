import type { LevelId, StarRating } from '../types.js';

/**
 * Star thresholds, in one place.
 * - 1 star: level completed.
 * - 2 stars: completed with at least `twoStarCoinPercent`% of the coins.
 * - 3 stars: completed with at least `threeStarCoinPercent`% of the coins AND time ≤ par.
 * Training (demo) levels never award stars.
 */
export const STAR_RULES = {
  twoStarCoinPercent: 70,
  threeStarCoinPercent: 100,
} as const;

export type StarRules = { readonly [K in keyof typeof STAR_RULES]: number };

/** The outcome of one finished attempt, as reported by the game. */
export interface RunResult {
  levelId: LevelId;
  /** True if the ship reached the finish gate (false = crashed). */
  completed: boolean;
  coinsCollected: number;
  coinsTotal: number;
  /** Run time in milliseconds (timer starts at "GO"). */
  timeMs: number;
}

export interface StarContext {
  isDemo: boolean;
  parTimeSeconds: number;
}

/** True if `collected` out of `total` reaches `percent`%, using integer maths (no float edge cases). */
export function meetsCoinPercent(collected: number, total: number, percent: number): boolean {
  if (total <= 0) return true;
  return collected * 100 >= total * percent;
}

/** Stars earned by a run (0 = not completed, or a training level). */
export function calculateStars(
  run: Pick<RunResult, 'completed' | 'coinsCollected' | 'coinsTotal' | 'timeMs'>,
  context: StarContext,
  rules: StarRules = STAR_RULES,
): StarRating {
  if (!run.completed || context.isDemo) return 0;
  const { coinsCollected, coinsTotal } = run;
  const withinPar = run.timeMs <= context.parTimeSeconds * 1000;
  if (withinPar && meetsCoinPercent(coinsCollected, coinsTotal, rules.threeStarCoinPercent)) {
    return 3;
  }
  if (meetsCoinPercent(coinsCollected, coinsTotal, rules.twoStarCoinPercent)) return 2;
  return 1;
}

/** Fewest coins needed for two stars on a level with `total` coins. */
export function coinsForTwoStars(total: number, rules: StarRules = STAR_RULES): number {
  return Math.ceil((total * rules.twoStarCoinPercent) / 100);
}
