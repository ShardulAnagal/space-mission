/** Small helpers that keep the level data files short and readable. */
import type { AsteroidSpawn, CoinSpawn, PatrolPath, TutorialPrompt } from './levelTypes.js';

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

/** A tutorial prompt shown while the ship is between fromX and toX. */
export function prompt(id: string, fromX: number, toX: number, text: string): TutorialPrompt {
  return { id, fromX, toX, text };
}
