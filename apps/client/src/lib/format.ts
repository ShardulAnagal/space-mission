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
