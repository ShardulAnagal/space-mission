import type { Planet } from '@space-mission/shared';

/** Formats a gravity multiplier for display, e.g. 2.53 -> "2.53 g". */
export function formatGravity(multiplier: number): string {
  return `${multiplier.toFixed(2)} g`;
}

/** Short tags shown next to a planet in lists. */
export function planetTags(planet: Planet): string[] {
  const tags: string[] = [];
  if (planet.isDemo) tags.push('Demo');
  if (planet.combatEnabled) tags.push('Combat');
  if (planet.inMvp) tags.push('MVP');
  return tags;
}

/** Formats a run time, e.g. 72_345 ms -> "1:12.3" (1 decimal) or "1:12.35" (2 decimals). */
export function formatRunTime(ms: number, decimals: 1 | 2 = 1): string {
  const safe = Math.max(0, ms);
  const factor = decimals === 1 ? 10 : 100;
  const totalUnits = Math.floor((safe / 1000) * factor);
  const minutes = Math.floor(totalUnits / (60 * factor));
  const seconds = (totalUnits - minutes * 60 * factor) / factor;
  return `${minutes}:${seconds.toFixed(decimals).padStart(decimals + 3, '0')}`;
}
