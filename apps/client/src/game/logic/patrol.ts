import type { Vec2 } from './flightModel';

/** A path an object follows at constant speed, bouncing back and forth (ping-pong) or looping. */
export interface PatrolPath {
  /** At least two waypoints, px. */
  points: readonly Vec2[];
  /** Constant speed along the path, px/s. */
  speed: number;
  /** "pingpong" (default) walks back along the path; "loop" jumps from the last point to the first. */
  mode?: 'pingpong' | 'loop';
}

interface Segment {
  from: Vec2;
  to: Vec2;
  length: number;
}

function segmentsOf(points: readonly Vec2[], closed: boolean): Segment[] {
  const segments: Segment[] = [];
  points.forEach((from, i) => {
    const to = i + 1 < points.length ? points[i + 1] : closed ? points[0] : undefined;
    if (to) segments.push({ from, to, length: Math.hypot(to.x - from.x, to.y - from.y) });
  });
  return segments;
}

/** Position along a patrol path after `seconds` (pure; same result for any frame rate). */
export function patrolPosition(path: PatrolPath, seconds: number): Vec2 {
  const { points, speed } = path;
  const first = points[0];
  if (!first) return { x: 0, y: 0 };
  if (points.length === 1 || speed <= 0) return { ...first };

  const loop = path.mode === 'loop';
  const segments = segmentsOf(points, loop);
  const length = segments.reduce((sum, segment) => sum + segment.length, 0);
  if (length === 0) return { ...first };

  const travelled = Math.max(0, seconds) * speed;
  let distance: number;
  if (loop) {
    distance = travelled % length;
  } else {
    const cycle = travelled % (2 * length);
    distance = cycle <= length ? cycle : 2 * length - cycle;
  }

  for (const [i, { from, to, length: segmentLength }] of segments.entries()) {
    if (distance <= segmentLength || i === segments.length - 1) {
      const t = segmentLength === 0 ? 0 : Math.min(1, distance / segmentLength);
      return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    }
    distance -= segmentLength;
  }
  return { ...first };
}
