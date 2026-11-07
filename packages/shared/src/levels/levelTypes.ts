/**
 * Level format shared by the client (rendering and play) and the server (result validation).
 *
 * Coordinates are world pixels with y growing downwards. Every level is one screen tall
 * (LEVEL_HEIGHT) with the ground surface at LEVEL_GROUND_Y; the ceiling is y = 0. Levels scroll
 * horizontally from the start on the left to the finish gate on the right.
 */
import type { LevelId } from '../types.js';

export interface Vec2 {
  x: number;
  y: number;
}

/** A path an object follows at constant speed, bouncing back and forth (ping-pong) or looping. */
export interface PatrolPath {
  /** At least two waypoints, px. */
  points: readonly Vec2[];
  /** Constant speed along the path, px/s. */
  speed: number;
  /** "pingpong" (default) walks back along the path; "loop" jumps from the last point to the first. */
  mode?: 'pingpong' | 'loop';
}

export interface CoinSpawn {
  id: string;
  x: number;
  y: number;
}

/** How an obstacle is drawn. All kinds behave the same (circular hitbox). */
export type ObstacleKind = 'rock' | 'ice' | 'satellite' | 'debris';

/**
 * An asteroid (or other obstacle). Three behaviours, freely combined:
 * - static: no patrol, spin 0
 * - spin: `spinDegPerSec` ≠ 0 (visual only; the hitbox is a circle)
 * - patrol: follows `patrol` (x, y must equal the first waypoint)
 */
export interface AsteroidSpawn {
  id: string;
  /** Visual kind (default "rock"). */
  kind?: ObstacleKind;
  /** Position (for a patrol: its first waypoint). */
  x: number;
  y: number;
  /** Visual radius, px. The client's hitbox is a fraction of this (tuning.asteroidHitboxScale). */
  radius: number;
  /** Visual spin, degrees per second (0 = none, negative = anticlockwise). */
  spinDegPerSec: number;
  patrol?: PatrolPath;
}

/** Player actions a tutorial prompt can wait for. */
export type TutorialAction = 'thrust' | 'steer' | 'coin';

/**
 * On-screen tutorial text, shown while the ship's x is within [fromX, toX).
 * With `completeOn`, the prompt stays until the player performs that action, and later prompts
 * wait for it, so steps appear one at a time.
 */
export interface TutorialPrompt {
  id: string;
  text: string;
  fromX: number;
  toX: number;
  completeOn?: TutorialAction;
}

/** Smoothly varying strength: the factor swings between `minFactor` and 1 (sine wave). */
export interface Gust {
  periodSeconds: number;
  /** Lowest factor, −1…1 (negative = the force briefly reverses). */
  minFactor: number;
  /** Phase offset, 0…1 of a period. */
  phase?: number;
}

/** A region where wind pushes the ship. Full height unless `top`/`bottom` limit it. */
export interface WindZone {
  type: 'wind';
  id: string;
  fromX: number;
  toX: number;
  top?: number;
  bottom?: number;
  /** Acceleration on the ship, px/s² (x: + is right; y: + is down). */
  force: Vec2;
  gust?: Gust;
}

/** A dust storm: reduces visibility (0…1) and may push the ship in gusts. */
export interface DustZone {
  type: 'dust';
  id: string;
  fromX: number;
  toX: number;
  /** Peak overlay opacity, 0 (clear) to 1 (opaque). */
  density: number;
  push?: Vec2;
  gust?: Gust;
}

export type Hazard = WindZone | DustZone;

/** A respawn point used by training levels: after a crash the ship restarts here. */
export interface Checkpoint {
  id: string;
  x: number;
  y: number;
}

/** Finish gate: a full-height gate whose left edge is at x. */
export interface FinishGate {
  x: number;
  width: number;
}

export interface LevelDefinition {
  /** Matches the catalogue planet id, e.g. "sol-earth". */
  id: LevelId;
  /** Total world width, px (one screen is 1600 px). */
  width: number;
  /** Ship start position (centre), px. */
  start: Vec2;
  finish: FinishGate;
  coins: readonly CoinSpawn[];
  asteroids: readonly AsteroidSpawn[];
  /** Target time for the third star (with all coins), seconds. */
  parTimeSeconds: number;
  /**
   * Fastest time a real player could possibly finish in, seconds. Used by the server in Phase 3
   * to reject impossible results. Must not exceed the straight-line time at full speed.
   */
  minPlausibleTimeSeconds: number;
  /** Optional on-screen prompts (used by the training levels). */
  tutorialPrompts?: readonly TutorialPrompt[];
  /** Planet hazards (wind zones, dust storms). */
  hazards?: readonly Hazard[];
  /** Respawn points, left to right (training levels: a crash restarts from the last one passed). */
  checkpoints?: readonly Checkpoint[];
}

/** World height of every level, px (one screen). */
export const LEVEL_HEIGHT = 900;
/** y of the ground surface in every level, px. */
export const LEVEL_GROUND_Y = 830;
/** Default ship start: near the left edge, resting just above the ground. */
export const DEFAULT_LEVEL_START: Vec2 = { x: 200, y: 790 };
/** Coin visual radius, px (shared by the renderer and the validator). */
export const COIN_RADIUS = 16;
/**
 * Horizontal speed cap the levels are designed and validated against, px/s. The client's
 * `tuning.maxHorizontalSpeed` must not exceed it, or honest fast runs could look implausible.
 */
export const REFERENCE_MAX_HORIZONTAL_SPEED = 560;

/** Fairness limits for hazards: the ship must always be able to fight them. */
export const HAZARD_LIMITS = {
  /** Max sideways wind (the ship accelerates sideways at 1500 px/s²). */
  maxWindX: 900,
  /** Max vertical wind (thrust must still beat gravity + wind). */
  maxWindY: 350,
  /** Zones start at least this far right of the start, so they scroll into view before they bite. */
  minLeadInPx: 700,
  /** Zone strength ramps up over this distance at each edge (no sudden shoves). */
  edgeRampPx: 160,
  /** Shortest allowed gust period (slower changes are readable). */
  minGustPeriodSeconds: 2,
  maxDustDensity: 0.85,
  /**
   * Wind drift damping the levels are validated against (per second). Drift tops out at
   * push ÷ damping, so a tailwind can carry the ship past REFERENCE_MAX_HORIZONTAL_SPEED. The
   * client's `tuning.windDriftDamping` must not be lower, or honest runs could look implausible.
   */
  referenceDriftDamping: 2,
} as const;
