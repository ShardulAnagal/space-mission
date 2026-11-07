import type { Vec2 } from '../logic/flightModel';
import type { PatrolPath } from '../logic/patrol';

/**
 * Prototype level format (Phase 1). Deliberately minimal; the real, shared level format arrives
 * in Phase 2. All positions are in world pixels; y grows downwards; the level is one screen tall.
 */
export interface PrototypeLevel {
  id: string;
  name: string;
  /** Total world width, px (the screen is 1600 px wide). */
  width: number;
  /** World height, px (900 = one screen). */
  height: number;
  /** y of the ground surface. The ship can rest here; the ceiling is y = 0. */
  groundY: number;
  /** Ship start position (centre), px. */
  start: Vec2;
  coins: readonly CoinSpawn[];
  asteroids: readonly AsteroidSpawn[];
  /** Finish gate: a full-height gate whose left edge is at x. */
  finish: { x: number; width: number };
}

export interface CoinSpawn {
  id: string;
  x: number;
  y: number;
}

export interface AsteroidSpawn {
  id: string;
  /** Start position (ignored when a patrol is given; the first waypoint is used). */
  x: number;
  y: number;
  /** Visual radius, px. The hitbox is smaller (see tuning.asteroidHitboxScale). */
  radius: number;
  /** Visual spin, degrees per second (0 = none, negative = anticlockwise). */
  spinDegPerSec: number;
  /** Optional movement path. */
  patrol?: PatrolPath;
}

/** Coin visual radius, px (shared by the renderer and the level validator). */
export const COIN_RADIUS = 16;
