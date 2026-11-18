import { coinsForTwoStars, STAR_RULES } from '@space-mission/shared';
import { formatRunTime } from '../lib/format';

export interface HintRun {
  completed: boolean;
  coinsCollected: number;
  coinsTotal: number;
  timeMs: number;
  crashes: number;
  hitsTaken: number;
}

/**
 * What the player still needs for the next star, in words, or undefined (3 stars, training, or
 * not completed). Mirrors STAR_RULES: ★★ = enough coins; ★★★ = every coin, at or under par,
 * zero crashes (and, in combat drafts, at most one hit).
 */
export function starHint(
  run: HintRun,
  stars: number,
  context: { isTraining: boolean; parTimeSeconds: number; combat: boolean },
): string | undefined {
  if (!run.completed || context.isTraining || stars >= 3) return undefined;
  const twoStarCoins = coinsForTwoStars(run.coinsTotal);
  if (stars < 2 && run.coinsCollected < twoStarCoins)
    return `Collect ${twoStarCoins} coins for ★★.`;

  const parMs = context.parTimeSeconds * 1000;
  const missing: string[] = [];
  if (run.coinsCollected < run.coinsTotal) missing.push(`collect all ${run.coinsTotal} coins`);
  if (run.timeMs > parMs) missing.push(`beat par (${formatRunTime(parMs)})`);
  if (run.crashes > STAR_RULES.threeStarMaxCrashes) missing.push('finish without crashing');
  if (context.combat && run.hitsTaken > STAR_RULES.threeStarMaxHits) {
    missing.push('take at most 1 hit');
  }
  if (missing.length === 0) return undefined;
  const sentence =
    missing.length === 1
      ? missing[0]
      : `${missing.slice(0, -1).join(', ')} and ${missing[missing.length - 1]}`;
  const text = sentence ?? '';
  return `${text.charAt(0).toUpperCase()}${text.slice(1)} for ★★★.`;
}
