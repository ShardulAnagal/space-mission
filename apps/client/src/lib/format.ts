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

/**
 * Distance from Earth for the galaxy map cards, e.g. 0 -> "Home", 2770 -> "≈ 2,770 ly". Short
 * ("ly" = light-years) so it fits on one line on every card; the card's tooltip spells it out.
 */
export function formatDistance(lightYears: number): string {
  if (lightYears <= 0) return 'Home';
  return `≈ ${Math.round(lightYears).toLocaleString('en-US')} ly`;
}

/** One-line feel description for a gravity multiplier, shown on the level intro. */
export function describeGravity(multiplier: number): string {
  if (multiplier < 0.6) return 'Very light: you float, and coming back down takes a while.';
  if (multiplier < 0.95) return 'A little lighter than Earth.';
  if (multiplier <= 1.05) return 'Earth-like.';
  if (multiplier < 1.5) return 'Heavier than Earth.';
  if (multiplier < 2) return 'Heavy: climbing takes real effort.';
  return 'Very heavy: climbing is slow and falls are fast. Stay low.';
}

/** Whole number with thin-space thousands separators: 12 345. */
export function grouped(n: number): string {
  return Math.round(n).toLocaleString('en-GB').replace(/,/g, '\u2009');
}
