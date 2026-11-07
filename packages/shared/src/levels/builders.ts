/** Small helpers that keep the level data files short and readable. */
import type {
  AsteroidSpawn,
  Checkpoint,
  CoinSpawn,
  DustZone,
  Gust,
  ObstacleKind,
  PatrolPath,
  TutorialAction,
  TutorialPrompt,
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
