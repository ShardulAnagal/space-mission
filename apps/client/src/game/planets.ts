import { getStarSystems, type Planet } from '@space-mission/shared';

/** Solar System stages in play order (Mercury demo … Neptune): the dev gravity selector's 1–8 keys. */
export const SOLAR_PLANETS: readonly Planet[] = getStarSystems()[0]?.planets ?? [];

/** Gravity used by the dev-only test level unless overridden. */
export const TEST_LEVEL_PLANET_ID = 'sol-earth';

/** Display label, e.g. "Jupiter · 2.53 g". */
export function planetLabel(planet: Planet): string {
  return `${planet.name} · ${planet.gravityMultiplier.toFixed(2)} g`;
}
