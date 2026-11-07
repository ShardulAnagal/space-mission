/**
 * Enemy movement and attack timing as pure functions of time since spawn, so behaviour is
 * deterministic and testable. Positions are world px.
 */
import type { Formation, Vec2 } from '@space-mission/shared';
import { COMBAT_TUNING } from '../combatTuning';

const T = COMBAT_TUNING;

/** Offsets of each member of a formation, relative to the wave's anchor. */
export function formationOffsets(formation: Formation, count: number, spacing: number): Vec2[] {
  return Array.from({ length: count }, (_, i) => {
    switch (formation) {
      case 'line': // side by side vertically, entering together
        return { x: 0, y: (i - (count - 1) / 2) * spacing };
      case 'column': // one behind the other
        return { x: i * spacing * 1.6, y: 0 };
      case 'v': {
        const side = i % 2 === 0 ? 1 : -1;
        const rank = Math.ceil(i / 2);
        return { x: rank * spacing, y: side * rank * spacing * 0.8 };
      }
      default:
        return { x: i * spacing * 2, y: 0 };
    }
  });
}

/** Scout: flies left; "sine" weaves up and down, "swoop" dives towards the middle and back. */
export function scoutPosition(start: Vec2, t: number, path: 'sine' | 'swoop'): Vec2 {
  const s = T.scout;
  const x = start.x - s.speed * t;
  if (path === 'swoop') {
    const k = Math.min(1, t / s.swoopSeconds);
    const dir = start.y < 415 ? 1 : -1;
    return { x, y: start.y + dir * s.swoopDepth * Math.sin(Math.PI * k) };
  }
  return { x, y: start.y + s.amplitude * Math.sin((2 * Math.PI * t) / s.periodSeconds) };
}

/** Swarm drone `index`: the group flies left together while each drone weaves a little behind the last. */
export function swarmPosition(anchor: Vec2, offset: Vec2, index: number, t: number): Vec2 {
  const s = T.swarm;
  return {
    x: anchor.x + offset.x - s.speed * t,
    y:
      anchor.y +
      offset.y +
      s.weaveAmplitude * Math.sin((2 * Math.PI * (t - index * 0.12)) / s.weavePeriodSeconds),
  };
}

export type ShooterState = 'enter' | 'hover' | 'charge' | 'leave';

/**
 * Shooter timeline: enter (slide on screen) → hover, and every `fireEverySeconds` a charge-up
 * (telegraph) that ends in a shot → after `shots` shots it leaves.
 * Returns the state and, on the frame a charge completes, `fire: true`.
 */
export function shooterState(
  t: number,
  prevT: number,
): { state: ShooterState; fire: boolean; charge: number } {
  const s = T.shooter;
  if (t < s.enterSeconds) return { state: 'enter', fire: false, charge: 0 };
  const since = t - s.enterSeconds;
  const shotIndex = Math.floor(since / s.fireEverySeconds);
  // Fire at the end of each cycle (crossing a cycle boundary between prevT and t); the last
  // shot happens on the same frame the shooter starts to leave.
  const prevSince = prevT - s.enterSeconds;
  const fire =
    prevSince >= 0 &&
    Math.floor(prevSince / s.fireEverySeconds) < shotIndex &&
    shotIndex <= s.shots;
  if (shotIndex >= s.shots) return { state: 'leave', fire, charge: 0 };
  const within = since - shotIndex * s.fireEverySeconds;
  const chargeStart = s.fireEverySeconds - s.chargeSeconds;
  if (within >= chargeStart) {
    return { state: 'charge', fire, charge: (within - chargeStart) / s.chargeSeconds };
  }
  return { state: 'hover', fire, charge: 0 };
}

/** Shooter position: slides from beyond the right edge to its hover spot (screen-relative). */
export function shooterPosition(
  spawnY: number,
  cameraRight: number,
  t: number,
  state: ShooterState,
): Vec2 {
  const s = T.shooter;
  const hoverX = cameraRight - s.hoverFromRightPx;
  const enterFrom = cameraRight + T.spawnMarginPx;
  const bob = s.bobAmplitude * Math.sin(t * 2.1);
  if (state === 'enter') {
    const k = t / s.enterSeconds;
    const eased = 1 - (1 - k) * (1 - k);
    return { x: enterFrom + (hoverX - enterFrom) * eased, y: spawnY + bob };
  }
  if (state === 'leave') {
    const since = t - s.enterSeconds - s.shots * s.fireEverySeconds;
    return { x: hoverX + since * 260, y: spawnY + bob - since * 140 };
  }
  return { x: hoverX, y: spawnY + bob };
}

/** Velocity of an aimed shot from `from` towards `to` at `speed`. */
export function aimAt(from: Vec2, to: Vec2, speed: number): Vec2 {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: (dx / length) * speed, y: (dy / length) * speed };
}

/** Kamikaze: holds position while locking on (warning marker), then dashes in a straight line. */
export function kamikazeState(t: number): 'lock' | 'dash' {
  return t < T.kamikaze.lockSeconds ? 'lock' : 'dash';
}
