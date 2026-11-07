import { getStarSystems, type Planet } from '@space-mission/shared';

/** Solar System stages in play order (Mercury demo … Neptune): the dev planet selector's 1–8 keys. */
export const SOLAR_PLANETS: readonly Planet[] = getStarSystems()[0]?.planets ?? [];

export const DEFAULT_PLANET_ID = 'sol-earth';

export function getSolarPlanet(id: string): Planet {
  const planet = SOLAR_PLANETS.find((p) => p.id === id) ?? SOLAR_PLANETS[2];
  if (!planet) throw new Error('Solar System catalogue is empty');
  return planet;
}

/** Placeholder planet colours (ground and backdrop) until real art direction in Phase 4. */
const PLANET_COLOURS: Record<string, { ground: number; surface: number; backdrop: number }> = {
  'sol-mercury-demo': { ground: 0x5b5653, surface: 0x8a837e, backdrop: 0x9c948f },
  'sol-venus-demo': { ground: 0x8a6a35, surface: 0xc9a25a, backdrop: 0xe6c37a },
  'sol-earth': { ground: 0x2f5d3a, surface: 0x4f9a5c, backdrop: 0x3a7bd5 },
  'sol-mars': { ground: 0x7a3420, surface: 0xb5532f, backdrop: 0xc1440e },
  'sol-jupiter': { ground: 0x7a5a3c, surface: 0xb08a5e, backdrop: 0xd8b48a },
  'sol-saturn': { ground: 0x8a7240, surface: 0xc9ac6a, backdrop: 0xe3cf8f },
  'sol-uranus': { ground: 0x3d7a80, surface: 0x6fc0c6, backdrop: 0x9be3e8 },
  'sol-neptune': { ground: 0x253f8a, surface: 0x3d62c4, backdrop: 0x4b70dd },
};

export function planetColours(id: string) {
  return PLANET_COLOURS[id] ?? { ground: 0x444444, surface: 0x777777, backdrop: 0x888888 };
}

/** Display label, e.g. "Jupiter · 2.53 g". */
export function planetLabel(planet: Planet): string {
  return `${planet.name} · ${planet.gravityMultiplier.toFixed(2)} g`;
}
