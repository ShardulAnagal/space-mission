/**
 * Core content types for Space Mission.
 *
 * Content hierarchy: Universe > Galaxy > Star System > Planet (each planet is one level).
 * These types are the single source of truth for both the client and the server.
 */

/** Stable, URL-safe identifier, e.g. "sol-earth" or "trappist1-b". Never reuse or rename once shipped. */
export type GalaxyId = string;
export type StarSystemId = string;
export type LevelId = string;

/** Colour palette placeholder for a star system or planet. Hex strings, e.g. "#1b2a4a". */
export interface Palette {
  /** Deep space / sky background colour. */
  background: string;
  /** Dominant scenery colour: the horizon glow and map orb. */
  primary: string;
  /** Ground colour (the client darkens it for the ground fill and uses it as-is for the surface line). */
  secondary: string;
  /** Highlights: coins, UI accents, the finish gate. */
  accent: string;
}

/**
 * Where a planet's gravity multiplier comes from.
 * - measured: real surface gravity relative to Earth (Solar System bodies).
 * - estimated: derived from published mass/radius estimates (rounded).
 * - gameplay: no reliable surface value exists (e.g. gas giants with unknown radius); chosen for feel.
 */
export type GravitySource = 'measured' | 'estimated' | 'gameplay';

/** Enemy archetypes, introduced progressively across star systems. */
export type EnemyType = 'scout' | 'shooter' | 'kamikaze' | 'swarm' | 'boss';

/** A planet. Each planet is exactly one playable stage (a demo/tutorial or a scored level). */
export interface Planet {
  id: LevelId;
  /** Display name, e.g. "Earth" or "55 Cancri e (Janssen)". */
  name: string;
  /** Short name for compact UI, e.g. "e". Defaults to `name` for Solar System planets. */
  shortName: string;
  systemId: StarSystemId;
  /** 1-based play order within the star system (demos first). */
  order: number;
  /**
   * Surface gravity relative to Earth (Earth = 1.0). The physics layer may apply a global
   * scale for playability, but relative values must be preserved.
   */
  gravityMultiplier: number;
  gravitySource: GravitySource;
  /**
   * Whether shooting/enemies are active in this stage. Always false in the Milky Way (a
   * non-combat galaxy); combat is kept for the future Andromeda galaxy (see levels/drafts).
   */
  combatEnabled: boolean;
  /** Tutorial stage: no stars awarded, does not count towards the level total. */
  isDemo: boolean;
  /** Part of the MVP release (see docs/ROADMAP.md). */
  inMvp: boolean;
  /** Signature hazard for this planet (design note, not yet implemented). */
  hazard: string;
  /** Short real-astronomy fact card shown when the planet unlocks (to be fact-checked in Phase 4). */
  fact: string;
  /** Optional planet-specific palette override; otherwise the system palette is used. */
  palette?: Palette;
}

/** A star system: an ordered group of planets with a shared theme. */
export interface StarSystem {
  id: StarSystemId;
  name: string;
  galaxyId: GalaxyId;
  /** 1-based play order within the galaxy. */
  order: number;
  /** One-line theme description for the galaxy map. */
  description: string;
  /** Approximate distance from Earth in light-years (0 for the Solar System). */
  distanceLightYears: number;
  /** Total stars (from all previous systems) required to enter. 0 = unlocked from the start. */
  starsRequiredToUnlock: number;
  /** Whether combat is part of this system's levels (false for every Milky Way system). */
  combatEnabled: boolean;
  /** Enemy types that appear in this system (empty in the Milky Way). */
  enemyTypes: readonly EnemyType[];
  palette: Palette;
  /** Planets in play order (demos first, then levels from the star outwards). */
  planets: readonly Planet[];
}

/** A galaxy. Only the Milky Way is in scope; others are future expansion. */
export interface Galaxy {
  id: GalaxyId;
  name: string;
  order: number;
  /** False for galaxies listed only as future expansion. */
  inScope: boolean;
  systems: readonly StarSystem[];
}

/** Stars a player can earn on a scored level. 0 means not completed. */
export type StarRating = 0 | 1 | 2 | 3;

/** Maximum stars on a single scored (non-demo) level. */
export const MAX_STARS_PER_LEVEL = 3;
