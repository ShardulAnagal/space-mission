import type { Vec2 } from '@space-mission/shared';

export interface MagnetTuning {
  /** Coins whose centre is within this distance of the ship's centre drift towards it, px. */
  coinMagnetRadius: number;
  /** Drift speed at the edge of the radius, px/s; it doubles as the coin gets close. */
  coinMagnetSpeed: number;
}

/**
 * A small coin magnet: a coin within the radius drifts towards the ship, a little faster as it
 * gets closer, so near-misses still count. Returns the coin's new position (unchanged outside
 * the radius). Never overshoots the ship. Pure and frame-rate independent enough for 30–144 Hz.
 */
export function magnetStep(coin: Vec2, ship: Vec2, dt: number, tuning: MagnetTuning): Vec2 {
  const dx = ship.x - coin.x;
  const dy = ship.y - coin.y;
  const distance = Math.hypot(dx, dy);
  if (distance === 0 || distance > tuning.coinMagnetRadius || tuning.coinMagnetRadius <= 0) {
    return coin;
  }
  const closeness = 1 - distance / tuning.coinMagnetRadius; // 0 at the edge, 1 at the ship
  const step = Math.min(distance, tuning.coinMagnetSpeed * (1 + closeness) * dt);
  return { x: coin.x + (dx / distance) * step, y: coin.y + (dy / distance) * step };
}
