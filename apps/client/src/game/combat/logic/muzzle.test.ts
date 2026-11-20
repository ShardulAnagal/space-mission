import { describe, expect, it } from 'vitest';
import { isAhead, muzzleShot, noseDirection, type ShipPose } from './muzzle';

const NOSE = { x: 34, y: 0 };
const SPEED = 1000;
const deg = (d: number) => (d * Math.PI) / 180;

function pose(over: Partial<ShipPose>): ShipPose {
  return { x: 500, y: 400, rotation: 0, facing: 1, velocity: { x: 0, y: 0 }, ...over };
}

describe('muzzleShot', () => {
  it('ship facing right: spawns at the right-hand nose and flies right', () => {
    const shot = muzzleShot(pose({}), NOSE, SPEED);
    expect(shot.position.x).toBeCloseTo(534);
    expect(shot.position.y).toBeCloseTo(400);
    expect(shot.velocity.x).toBeCloseTo(SPEED);
    expect(shot.velocity.y).toBeCloseTo(0);
    expect(shot.rotation).toBeCloseTo(0);
  });

  it('ship facing left (mirrored): spawns at the left-hand nose and flies left', () => {
    const shot = muzzleShot(pose({ facing: -1 }), NOSE, SPEED);
    expect(shot.position.x).toBeCloseTo(466);
    expect(shot.position.y).toBeCloseTo(400);
    expect(shot.velocity.x).toBeCloseTo(-SPEED);
    expect(shot.velocity.y).toBeCloseTo(0);
    expect(Math.abs(shot.rotation)).toBeCloseTo(Math.PI);
  });

  it('nose at 45° (facing right, tilted 45° clockwise): flies down-right along the nose', () => {
    const shot = muzzleShot(pose({ rotation: deg(45) }), NOSE, SPEED);
    const s = Math.SQRT1_2;
    expect(shot.position.x).toBeCloseTo(500 + 34 * s);
    expect(shot.position.y).toBeCloseTo(400 + 34 * s);
    expect(shot.velocity.x).toBeCloseTo(SPEED * s);
    expect(shot.velocity.y).toBeCloseTo(SPEED * s);
    expect(shot.rotation).toBeCloseTo(deg(45));
  });

  it('nose at 135° (facing left, tilted 45° counter-clockwise): flies down-left', () => {
    // A mirrored ship tilted by -45° points its nose at 135° in screen coordinates (y down).
    const shot = muzzleShot(pose({ facing: -1, rotation: deg(-45) }), NOSE, SPEED);
    const s = Math.SQRT1_2;
    expect(shot.position.x).toBeCloseTo(500 - 34 * s);
    expect(shot.position.y).toBeCloseTo(400 + 34 * s);
    expect(shot.velocity.x).toBeCloseTo(-SPEED * s);
    expect(shot.velocity.y).toBeCloseTo(SPEED * s);
    expect(shot.rotation).toBeCloseTo(deg(135));
  });

  it('a muzzle offset below the centre line follows the tilt and the mirror', () => {
    const shot = muzzleShot(pose({ facing: -1, rotation: 0 }), { x: 34, y: 2 }, SPEED);
    expect(shot.position).toEqual({ x: 466, y: 402 });
  });

  it('inherits the ship velocity, so it always pulls away from the ship along the nose', () => {
    for (const facing of [1, -1] as const) {
      for (const vx of [-560, 0, 560]) {
        const velocity = { x: vx, y: -120 };
        const shot = muzzleShot(pose({ facing, velocity, rotation: deg(10) }), NOSE, SPEED);
        const relative = { x: shot.velocity.x - vx, y: shot.velocity.y + 120 };
        expect(Math.hypot(relative.x, relative.y)).toBeCloseTo(SPEED);
        const dir = noseDirection({ facing, rotation: deg(10) });
        expect(relative.x * dir.x + relative.y * dir.y).toBeCloseTo(SPEED);
      }
    }
  });

  it('flying left at full speed, a left-facing shot is faster than the ship', () => {
    const shot = muzzleShot(pose({ facing: -1, velocity: { x: -560, y: 0 } }), NOSE, SPEED);
    expect(shot.velocity.x).toBeLessThan(-560);
  });
});

describe('isAhead (auto-fire)', () => {
  it('follows the facing', () => {
    expect(isAhead({ x: 100, facing: 1 }, 200)).toBe(true);
    expect(isAhead({ x: 100, facing: 1 }, 50)).toBe(false);
    expect(isAhead({ x: 100, facing: -1 }, 50)).toBe(true);
    expect(isAhead({ x: 100, facing: -1 }, 200)).toBe(false);
  });
});
