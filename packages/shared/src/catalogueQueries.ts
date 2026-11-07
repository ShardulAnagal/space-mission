/** Read-only helpers over the content catalogue. */
import { MILKY_WAY } from './catalogue.js';
import { MAX_STARS_PER_LEVEL, type LevelId, type Planet, type StarSystem } from './types.js';

/** All star systems in the Milky Way, in play order. */
export function getStarSystems(): readonly StarSystem[] {
  return MILKY_WAY.systems;
}

/** All planets (stages) across the Milky Way, in global play order. */
export function getAllPlanets(): Planet[] {
  return MILKY_WAY.systems.flatMap((system) => system.planets);
}

/** Stages included in the MVP, in global play order. */
export function getMvpPlanets(): Planet[] {
  return getAllPlanets().filter((planet) => planet.inMvp);
}

/** Looks up a planet by id. */
export function getPlanetById(id: LevelId): Planet | undefined {
  return getAllPlanets().find((planet) => planet.id === id);
}

/** Maximum stars obtainable from a set of planets (demos award none). */
export function maxStarsFor(planets: readonly Planet[]): number {
  return planets.filter((planet) => !planet.isDemo).length * MAX_STARS_PER_LEVEL;
}
