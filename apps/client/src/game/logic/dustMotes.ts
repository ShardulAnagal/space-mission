import type { Vec2 } from '@space-mission/shared';

/** Slow ambient float of dust motes, px/s, always in the direction the storm pushes. */
const AMBIENT_DRIFT = 30;

/**
 * Velocity of a dust-storm mote (visual only). It shows the storm's real push (`push` from the
 * level data, scaled by the current gust factor), so the screen never shows a drift the physics
 * doesn't apply: a storm without `push` pushes nothing (see `windAt`) and its motes only float.
 * The ambient float follows the push's horizontal direction (leftwards when there is none).
 */
export function moteVelocity(push: Vec2 | undefined, gustFactor: number, speed: number): Vec2 {
  const p = push ?? { x: 0, y: 0 };
  const ambient = p.x > 0 ? AMBIENT_DRIFT : -AMBIENT_DRIFT;
  return {
    x: (p.x * 0.8 * gustFactor + ambient) * speed,
    y: p.y * 0.4 * gustFactor * speed,
  };
}
