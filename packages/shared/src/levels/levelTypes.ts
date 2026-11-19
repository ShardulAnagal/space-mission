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

/**
 * How an obstacle is drawn. All kinds share the circular hitbox. In combat levels rock, ice and
 * debris can be shot apart; "metal" is indestructible (and looks clearly different).
 */
export type ObstacleKind = 'rock' | 'ice' | 'satellite' | 'debris' | 'metal';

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

/** Player actions a tutorial prompt can wait for (the last four only happen in combat levels). */
export type TutorialAction =
  'thrust' | 'steer' | 'coin' | 'fire' | 'destroy' | 'overheat' | 'split';

export const TUTORIAL_ACTIONS: readonly TutorialAction[] = [
  'thrust',
  'steer',
  'coin',
  'fire',
  'destroy',
  'overheat',
  'split',
];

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
  /**
   * A one-time hint (no action needed): shown while the ship is in range, then never again in
   * this attempt once the ship has passed `toX`, even after a respawn behind it.
   */
  once?: boolean;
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

/**
 * A lava geyser (combat levels): a warning bubble at the ground for `warnSeconds`, then a
 * column erupts up to `height` px above the ground for `eruptSeconds`. Repeats every period.
 */
export interface GeyserZone {
  type: 'geyser';
  id: string;
  x: number;
  width: number;
  /** Eruption height above the ground, px. */
  height: number;
  periodSeconds: number;
  warnSeconds: number;
  eruptSeconds: number;
  /** Shifts this geyser's cycle (so neighbours don't erupt together). */
  offsetSeconds?: number;
}

/**
 * Star flares (combat levels): a warning (tint, HUD countdown) for `warnSeconds`, then the flare
 * hits for `durationSeconds`. Inside [fromX, toX) it damages the ship unless the ship is in a
 * rock's shadow (light comes straight down) or its shield takes the hit.
 */
export interface FlareZone {
  type: 'flare';
  id: string;
  fromX: number;
  toX: number;
  periodSeconds: number;
  warnSeconds: number;
  durationSeconds: number;
  offsetSeconds?: number;
}

/**
 * A gravity well (55 Cancri): a circular zone, drawn with a ring at its edge and a swirl inside,
 * that pulls the ship towards its centre. The pull is strongest a little way in and fades to
 * zero at the ring and at the very centre, so it bends the ship's path without ever holding it.
 * Like wind, the pull acts on the ship's drift velocity, which settles at pull ÷ damping, always
 * weaker than the ship's own top speed.
 */
export interface WellZone {
  type: 'well';
  id: string;
  /** Centre, px. */
  x: number;
  y: number;
  /** Radius of the ring, px: no pull outside it. */
  radius: number;
  /** Peak pull, px/s² (at most HAZARD_LIMITS.maxWellPull). */
  strength: number;
  /** Optional pulsing (the strength swings between minFactor and 1 as a sine wave). */
  gust?: Gust;
  /** Optional slow movement: the centre glides to (x + dx, y + dy) and back, smoothly. */
  move?: WellMove;
}

/** A well's back-and-forth glide: out to (dx, dy) and back once per period (eased, no jerks). */
export interface WellMove {
  dx: number;
  dy: number;
  periodSeconds: number;
}

/**
 * A dark zone (TRAPPIST-1's night sides, reused in Kepler-90): the sky between fromX and toX
 * goes dark around the ship, with a soft light around it. Inside, every obstacle and coin also
 * gets a faint outline that fades in from DARKNESS_LIMITS.outlineRangePx away, so nothing is
 * hidden until it is too late to react. Visibility only: no push, no damage.
 */
export interface DarkZone {
  type: 'dark';
  id: string;
  fromX: number;
  toX: number;
  /** Peak darkness outside the ship's light, 0 (none) to HAZARD_LIMITS.maxDarkness. */
  darkness: number;
}

export type Hazard = WindZone | DustZone | GeyserZone | FlareZone | WellZone | DarkZone;

/** Enemy types that come in waves (the boss is placed separately). */
export type WaveEnemyType = 'scout' | 'shooter' | 'kamikaze' | 'swarm';
export type Formation = 'single' | 'line' | 'column' | 'v';
export type PowerUpType = 'repair' | 'shield' | 'rapid';

/**
 * A wave of enemies, spawned just off the right edge of the screen when the camera's right edge
 * reaches `triggerX`. Enemy ids are `${id}-1` … `${id}-${count}` (see enemyIdsOf).
 */
export interface EnemyWave {
  id: string;
  triggerX: number;
  type: WaveEnemyType;
  count: number;
  /** Centre height of the wave, px. */
  y: number;
  formation?: Formation;
  /** Scouts only: wavy flight or a dive towards the middle of the screen. */
  path?: 'sine' | 'swoop';
  /** Dropped where the wave's last enemy is destroyed. */
  drop?: PowerUpType;
}

export interface PowerUpSpawn {
  id: string;
  type: PowerUpType;
  x: number;
  y: number;
}

/** The mini-boss guarding a locked warp gate. Its health comes from ENEMY_STATS.boss. */
export interface BossSpawn {
  id: string;
  /** Where the boss hovers (it must be in the last screen before the gate). */
  x: number;
  y: number;
}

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
  /** Combat levels only. */
  enemyWaves?: readonly EnemyWave[];
  powerUps?: readonly PowerUpSpawn[];
  /** A boss locks the warp gate until it is destroyed. */
  boss?: BossSpawn;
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
  /** Geysers must bubble for at least this long before erupting. */
  minWarningSeconds: 1,
  /** Flares must be announced at least this long before they hit. */
  minFlareWarningSeconds: 2,
  /** In a flare zone, shadows (static obstacles) are at most this far apart. */
  maxShadowGapPx: 1000,
  /**
   * Strongest gravity-well pull, px/s². Its drift settles at 650 ÷ 2 = 325 px/s, well under the
   * ship's 560 px/s, so the ship can always fly out.
   */
  maxWellPull: 650,
  minWellRadius: 120,
  maxWellRadius: 420,
  /** A moving well glides at most this fast (peak speed of its centre), px/s. */
  maxWellMoveSpeed: 90,
  /** A moving well takes at least this long to go out and back, s. */
  minWellMovePeriodSeconds: 6,
  /** Darkest a dark zone may get beyond the ship's light (never fully black). */
  maxDarkness: 0.9,
} as const;

/**
 * How darkness is drawn (shared so tests and validation use the same numbers): the ship's light
 * is fully clear out to `lightRadiusPx` and fades out by about `lightFadePx`; obstacle and coin
 * outlines fade in from `outlineRangePx` (at full speed, 560 px/s, that is 1.6 s to react).
 */
export const DARKNESS_LIMITS = {
  lightRadiusPx: 360,
  lightFadePx: 760,
  outlineRangePx: 900,
} as const;

/** Limits for enemy waves, power-ups and the boss. */
export const COMBAT_LIMITS = {
  maxWaveSize: 12,
  /** The camera's right edge starts at x = 1600; triggers further right give a moment to settle. */
  minTriggerX: 2000,
  /** Enemies stay at least this far from the ceiling and the ground. */
  minEnemyY: 80,
  /** The boss hovers within this distance before the gate; no asteroids may enter it. */
  bossArenaPx: 900,
} as const;

export const POWER_UP_TYPES: readonly PowerUpType[] = ['repair', 'shield', 'rapid'];
