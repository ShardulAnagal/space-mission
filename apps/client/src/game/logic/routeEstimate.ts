import type { LevelDefinition } from '@space-mission/shared';
import { stepFlight, type FlightParams } from './flightModel';

const SIM_DT = 1 / 240;
const SIM_LIMIT_SECONDS = 30;

/** Seconds to climb `height` px from rest with full thrust (Infinity if it can't). */
export function climbSeconds(height: number, gravityMultiplier: number, params: FlightParams) {
  return simulateVertical(height, true, gravityMultiplier, params);
}

/** Seconds to drop `height` px from rest with no thrust. */
export function fallSeconds(height: number, gravityMultiplier: number, params: FlightParams) {
  return simulateVertical(height, false, gravityMultiplier, params);
}

function simulateVertical(
  height: number,
  thrust: boolean,
  gravityMultiplier: number,
  params: FlightParams,
): number {
  if (height <= 0) return 0;
  let velocity = { x: 0, y: 0 };
  let travelled = 0;
  for (let t = 0; t < SIM_LIMIT_SECONDS; t += SIM_DT) {
    const step = stepFlight(velocity, { thrust, horizontal: 0 }, gravityMultiplier, SIM_DT, params);
    velocity = step.velocity;
    travelled += thrust ? -step.displacement.y : step.displacement.y;
    if (travelled >= height) return t + SIM_DT;
  }
  return Infinity;
}

/**
 * Rough time for a clean run that collects every coin: start → coins in x order → finish gate,
 * each leg taking the longer of its horizontal time (at max speed) and its vertical time (climb
 * or fall from rest). Ignores asteroids, so real runs take longer. Used to sanity-check par times.
 */
export function estimateAllCoinsSeconds(
  level: LevelDefinition,
  gravityMultiplier: number,
  params: FlightParams,
): number {
  const waypoints = [...level.coins].sort((a, b) => a.x - b.x);
  const last = waypoints.at(-1) ?? level.start;
  const route = [level.start, ...waypoints, { x: level.finish.x, y: last.y }];
  let total = 0;
  for (let i = 1; i < route.length; i++) {
    const from = route[i - 1];
    const to = route[i];
    if (!from || !to) continue;
    const horizontal = Math.abs(to.x - from.x) / params.maxHorizontalSpeed;
    const dy = to.y - from.y;
    const vertical =
      dy < 0
        ? climbSeconds(-dy, gravityMultiplier, params)
        : fallSeconds(dy, gravityMultiplier, params);
    total += Math.max(horizontal, vertical);
  }
  return total;
}
