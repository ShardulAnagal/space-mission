/** Layout maths for the galaxy and system maps. Positions are percentages of the map board. */

export interface MapPoint {
  /** 0–100, percent of the board's width. */
  x: number;
  /** 0–100, percent of the board's height. */
  y: number;
}

/** Galaxy map: five systems winding left to right across the Milky Way. */
export const GALAXY_NODE_POSITIONS: readonly MapPoint[] = [
  { x: 11, y: 70 },
  { x: 30, y: 34 },
  { x: 50, y: 66 },
  { x: 70, y: 32 },
  { x: 89, y: 62 },
];

/** System map: `count` planets zig-zagging left to right between x = from% and to%. */
export function zigzagLayout(count: number, from = 8, to = 92): MapPoint[] {
  if (count <= 0) return [];
  if (count === 1) return [{ x: 50, y: 50 }];
  return Array.from({ length: count }, (_, i) => ({
    x: from + ((to - from) * i) / (count - 1),
    y: i % 2 === 0 ? 64 : 34,
  }));
}

const f = (n: number) => Number(n.toFixed(2));

/**
 * One smooth SVG cubic segment per consecutive pair of points (Catmull-Rom → Bézier), so each
 * segment can be styled separately (e.g. dashed when it leads to a locked node).
 */
export function smoothSegments(points: readonly MapPoint[], tension = 0.5): string[] {
  const segments: string[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    if (!p0 || !p1 || !p2 || !p3) continue;
    const k = tension / 3;
    const c1 = { x: p1.x + (p2.x - p0.x) * k, y: p1.y + (p2.y - p0.y) * k };
    const c2 = { x: p2.x - (p3.x - p1.x) * k, y: p2.y - (p3.y - p1.y) * k };
    segments.push(
      `M ${f(p1.x)} ${f(p1.y)} C ${f(c1.x)} ${f(c1.y)}, ${f(c2.x)} ${f(c2.y)}, ${f(p2.x)} ${f(p2.y)}`,
    );
  }
  return segments;
}

/** Points along one arm of a logarithmic spiral, for the galaxy backdrop (board units 0–100). */
export function spiralArm(armAngle: number, turns = 1.6, steps = 80): MapPoint[] {
  const points: MapPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * turns * Math.PI * 2;
    const r = 3 * Math.exp(0.28 * t);
    points.push({ x: 50 + r * Math.cos(t + armAngle), y: 50 + r * Math.sin(t + armAngle) * 0.5 });
  }
  return points;
}
