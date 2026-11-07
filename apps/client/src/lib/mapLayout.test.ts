import { describe, expect, it } from 'vitest';
import { GALAXY_NODE_POSITIONS, smoothSegments, spiralArm, zigzagLayout } from './mapLayout';

describe('map layout', () => {
  it('has a position for each of the five systems, left to right', () => {
    expect(GALAXY_NODE_POSITIONS).toHaveLength(5);
    const xs = GALAXY_NODE_POSITIONS.map((p) => p.x);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
  });

  it('spreads planets evenly and alternates up and down', () => {
    const points = zigzagLayout(8);
    expect(points).toHaveLength(8);
    expect(points[0]?.x).toBe(8);
    expect(points[7]?.x).toBe(92);
    expect(points[0]?.y).not.toBe(points[1]?.y);
    expect(zigzagLayout(0)).toEqual([]);
    expect(zigzagLayout(1)).toEqual([{ x: 50, y: 50 }]);
  });

  it('draws one curve segment between each pair of points', () => {
    const segments = smoothSegments(zigzagLayout(4));
    expect(segments).toHaveLength(3);
    expect(segments[0]).toMatch(/^M 8 64 C .* 36 34$/);
  });

  it('builds spiral arms inside the board', () => {
    for (const p of spiralArm(0)) {
      expect(p.x).toBeGreaterThan(-20);
      expect(p.x).toBeLessThan(120);
    }
  });
});
