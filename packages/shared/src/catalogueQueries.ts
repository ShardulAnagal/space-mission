/** Read-only helpers over the content catalogue. */
import { MILKY_WAY } from './catalogue.js';
import {
  MAX_STARS_PER_LEVEL,
  type LevelId,
  type Palette,
  type Planet,
  type StarSystem,
  type StarSystemId,
} from './types.js';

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

/** Looks up a star system by id. */
export function getSystemById(id: StarSystemId): StarSystem | undefined {
  return MILKY_WAY.systems.find((system) => system.id === id);
}

/** The system a planet belongs to. */
export function getSystemForPlanet(planet: Planet): StarSystem | undefined {
  return getSystemById(planet.systemId);
}

const FALLBACK_PALETTE: Palette = {
  background: '#05060f',
  primary: '#3a7bd5',
  secondary: '#777777',
  accent: '#ffd23f',
};

/** The palette a planet is drawn with: its own override, or its system's. */
export function getPlanetPalette(planet: Planet): Palette {
  return planet.palette ?? getSystemForPlanet(planet)?.palette ?? FALLBACK_PALETTE;
}
