/** Small helpers that keep the level data files short and readable. */
import type {
  AsteroidSpawn,
  BossSpawn,
  Checkpoint,
  EnemyWave,
  FlareZone,
  Formation,
  GeyserZone,
  PowerUpSpawn,
  PowerUpType,
  WaveEnemyType,
  CoinSpawn,
  DarkZone,
  DustZone,
  Gust,
  ObstacleKind,
  PatrolPath,
  TutorialAction,
  TutorialPrompt,
  WellMove,
  WellZone,
  WindZone,
} from './levelTypes.js';

type Point = readonly [x: number, y: number];

/** Coins from [x, y] pairs, with ids c01, c02, … in the given order. */
export function coins(points: readonly Point[]): CoinSpawn[] {
  return points.map(([x, y], i) => ({ id: `c${String(i + 1).padStart(2, '0')}`, x, y }));
}

/** A rock that stays in place (optionally spinning). */
export function rock(id: string, x: number, y: number, radius: number, spin = 0): AsteroidSpawn {
  return { id, x, y, radius, spinDegPerSec: spin };
}

/** A rock that follows a path at constant speed. Starts at the first point. */
export function patrol(
  id: string,
  radius: number,
  points: readonly Point[],
  speed: number,
  options: { spin?: number; mode?: PatrolPath['mode'] } = {},
): AsteroidSpawn {
  const [first] = points;
  const path: PatrolPath = {
    points: points.map(([x, y]) => ({ x, y })),
    speed,
    ...(options.mode ? { mode: options.mode } : {}),
  };
  return {
    id,
    x: first?.[0] ?? 0,
    y: first?.[1] ?? 0,
    radius,
    spinDegPerSec: options.spin ?? 0,
    patrol: path,
  };
}

/** A tutorial prompt shown while the ship is between fromX and toX (optionally until an action). */
export function prompt(
  id: string,
  fromX: number,
  toX: number,
  text: string,
  completeOn?: TutorialAction,
): TutorialPrompt {
  return completeOn ? { id, fromX, toX, text, completeOn } : { id, fromX, toX, text };
}

/**
 * A one-time hint shown while the ship is between fromX and toX, the first time only: once the
 * ship has passed toX it never shows again in that attempt (not even after a respawn).
 */
export function hint(id: string, fromX: number, toX: number, text: string): TutorialPrompt {
  return { id, fromX, toX, text, once: true };
}

/** Sets the visual kind of obstacles (satellites, ice, debris). */
export function asKind(kind: ObstacleKind, ...spawns: AsteroidSpawn[]): AsteroidSpawn[] {
  return spawns.map((spawn) => ({ ...spawn, kind }));
}

/** A wind zone between fromX and toX pushing with (fx, fy) px/s². */
export function wind(
  id: string,
  fromX: number,
  toX: number,
  fx: number,
  fy = 0,
  options: { top?: number; bottom?: number; gust?: Gust } = {},
): WindZone {
  return { type: 'wind', id, fromX, toX, force: { x: fx, y: fy }, ...options };
}

/** A dust storm between fromX and toX. */
export function dust(
  id: string,
  fromX: number,
  toX: number,
  density: number,
  options: { push?: { x: number; y: number }; gust?: Gust } = {},
): DustZone {
  return { type: 'dust', id, fromX, toX, density, ...options };
}

export function checkpoint(id: string, x: number, y: number): Checkpoint {
  return { id, x, y };
}

/** An enemy wave, spawned when the camera's right edge reaches triggerX. */
export function wave(
  id: string,
  triggerX: number,
  type: WaveEnemyType,
  count: number,
  y: number,
  options: { formation?: Formation; path?: 'sine' | 'swoop'; drop?: PowerUpType } = {},
): EnemyWave {
  return { id, triggerX, type, count, y, ...options };
}

export function powerUp(id: string, type: PowerUpType, x: number, y: number): PowerUpSpawn {
  return { id, type, x, y };
}

/** A lava geyser at x erupting `height` px high. */
export function geyser(
  id: string,
  x: number,
  height: number,
  options: { width?: number; period?: number; warn?: number; erupt?: number; offset?: number } = {},
): GeyserZone {
  return {
    type: 'geyser',
    id,
    x,
    height,
    width: options.width ?? 80,
    periodSeconds: options.period ?? 5,
    warnSeconds: options.warn ?? 1.4,
    eruptSeconds: options.erupt ?? 1.6,
    ...(options.offset ? { offsetSeconds: options.offset } : {}),
  };
}

/** A gravity well at (x, y) with the given ring radius and peak pull (px/s²). */
export function well(
  id: string,
  x: number,
  y: number,
  radius: number,
  strength: number,
  options: { gust?: Gust; move?: WellMove } = {},
): WellZone {
  return { type: 'well', id, x, y, radius, strength, ...options };
}

/** A dark zone (night side) between fromX and toX, `darkness` 0…0.9 beyond the ship's light. */
export function dark(id: string, fromX: number, toX: number, darkness: number): DarkZone {
  return { type: 'dark', id, fromX, toX, darkness };
}

/** A star-flare zone between fromX and toX. */
export function flare(
  id: string,
  fromX: number,
  toX: number,
  options: { period?: number; warn?: number; duration?: number; offset?: number } = {},
): FlareZone {
  return {
    type: 'flare',
    id,
    fromX,
    toX,
    periodSeconds: options.period ?? 9,
    warnSeconds: options.warn ?? 3,
    durationSeconds: options.duration ?? 1.2,
    ...(options.offset ? { offsetSeconds: options.offset } : {}),
  };
}

export function boss(id: string, x: number, y: number): BossSpawn {
  return { id, x, y };
}

/**
 * A slowly drifting obstacle: moves back and forth by (dx, dy) from its start at `speed` px/s.
 * Debris belts and ring bands are built from these.
 */
export function drift(
  id: string,
  x: number,
  y: number,
  radius: number,
  dx: number,
  dy: number,
  speed: number,
  spin = 0,
): AsteroidSpawn {
  return patrol(
    id,
    radius,
    [
      [x, y],
      [x + dx, y + dy],
    ],
    speed,
    { spin },
  );
}

/**
 * A stream of `count` drifting rocks evenly spaced from `from` to `to` (both included), each
 * drifting by (dx, dy). Neighbours drift in opposite directions so the stream looks alive while
 * the gaps between rocks stay roughly the same. Ids are `${prefix}1`, `${prefix}2`, …
 */
export function stream(
  prefix: string,
  from: Point,
  to: Point,
  count: number,
  options: { radius?: number; dx?: number; dy?: number; speed?: number } = {},
): AsteroidSpawn[] {
  const { radius = 30, dx = 50, dy = 0, speed = 35 } = options;
  return Array.from({ length: count }, (_, i) => {
    const t = count === 1 ? 0 : i / (count - 1);
    const x = Math.round(from[0] + (to[0] - from[0]) * t);
    const y = Math.round(from[1] + (to[1] - from[1]) * t);
    const sign = i % 2 === 0 ? 1 : -1;
    return drift(`${prefix}${i + 1}`, x, y, radius, dx * sign, dy * sign, speed, 25 * sign);
  });
}
