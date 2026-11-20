import { describe, expect, it } from 'vitest';
import { speckSpin, SWIRL_ARM_TURN, swirlArmPoint, swirlSpin } from './wellSwirl';

/** Radius (0…1 along the arm) where arm 0, rotated by `rotation`, crosses screen angle `phi`. */
function crossing(phi: number, rotation: number): number {
  // Arm 0 world angle at k is k·TURN + rotation; solve for k in [0, 1).
  let a = phi - rotation;
  a = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return a / SWIRL_ARM_TURN;
}

describe('well swirl', () => {
  it('the painted arms get wider as their angle grows (clockwise outwards on screen)', () => {
    const inner = swirlArmPoint(0, 0.1);
    const outer = swirlArmPoint(0, 0.2);
    expect(Math.hypot(outer.x, outer.y)).toBeGreaterThan(Math.hypot(inner.x, inner.y));
    expect(Math.atan2(outer.y, outer.x)).toBeGreaterThan(Math.atan2(inner.y, inner.x));
  });

  it('the spin makes the arms flow inwards, towards the centre the well pulls to', () => {
    const phi = 2; // a fixed screen direction
    const before = crossing(phi, 0);
    const after = crossing(phi, swirlSpin(100, 0.6, 1, 0.05));
    expect(before).toBeLessThan(1);
    expect(after).toBeLessThan(before);
  });

  it('the swirl and the specks turn the same way', () => {
    expect(Math.sign(swirlSpin(80, 0.6, 1, 1 / 60))).toBe(Math.sign(speckSpin(0.5, 1 / 60)));
  });
});
