import { describe, expect, it } from 'vitest';
import { moteVelocity } from './dustMotes';

describe('moteVelocity', () => {
  it('a storm without a push shows only a slow float, not a fake leftward push', () => {
    const v = moteVelocity(undefined, 1, 1);
    expect(Math.abs(v.x)).toBeLessThanOrEqual(30);
    expect(v.y).toBe(0);
  });

  it('a leftward push drifts the motes left, faster than the float', () => {
    const v = moteVelocity({ x: -180, y: 0 }, 1, 1);
    expect(v.x).toBeLessThan(-30);
  });

  it('a rightward push drifts the motes right (no hard-coded leftward bias against it)', () => {
    const v = moteVelocity({ x: 180, y: 0 }, 1, 1);
    expect(v.x).toBeGreaterThan(30);
    expect(moteVelocity({ x: 180, y: 0 }, 0, 1).x).toBeGreaterThan(0);
  });

  it('follows the vertical push and its sign', () => {
    expect(moteVelocity({ x: -100, y: 40 }, 1, 1).y).toBeGreaterThan(0);
    expect(moteVelocity({ x: -100, y: -40 }, 1, 1).y).toBeLessThan(0);
  });
});
