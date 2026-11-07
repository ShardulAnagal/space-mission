import { describe, expect, it } from 'vitest';
import { followCameraX, lookAheadTarget, type CameraFollowInput } from './camera';

const base: CameraFollowInput = {
  scrollX: 1000,
  targetX: 1800, // exactly the view centre (1000 + 1600 / 2)
  viewWidth: 1600,
  worldWidth: 7200,
  deadZoneWidth: 160,
  sharpness: 5,
  dt: 1 / 60,
};

describe('followCameraX', () => {
  it('does not move while the target stays inside the dead zone', () => {
    expect(followCameraX({ ...base, targetX: 1800 + 79 })).toBe(1000);
    expect(followCameraX({ ...base, targetX: 1800 - 79 })).toBe(1000);
  });

  it('moves towards a target outside the dead zone without overshooting', () => {
    const next = followCameraX({ ...base, targetX: 2300 });
    expect(next).toBeGreaterThan(1000);
    expect(next).toBeLessThan(1000 + (2300 - 1800 - 80));
  });

  it('converges so the target sits at the dead-zone edge', () => {
    let scrollX = base.scrollX;
    for (let i = 0; i < 600; i++) scrollX = followCameraX({ ...base, scrollX, targetX: 2300 });
    expect(scrollX).toBeCloseTo(2300 - 800 - 80, 3);
  });

  it('is clamped to the world bounds', () => {
    expect(followCameraX({ ...base, scrollX: 0, targetX: -500, dt: 10 })).toBe(0);
    expect(followCameraX({ ...base, scrollX: 5600, targetX: 9000, dt: 10 })).toBe(5600);
  });

  it('catches up the same amount at 60 fps and 144 fps (target fixed outside the zone)', () => {
    const run = (fps: number) => {
      let scrollX = base.scrollX;
      for (let i = 0; i < fps / 2; i++) {
        scrollX = followCameraX({ ...base, scrollX, targetX: 3000, dt: 1 / fps });
      }
      return scrollX;
    };
    expect(run(144)).toBeCloseTo(run(60), 6);
  });
});

describe('lookAheadTarget', () => {
  it('leads in the direction of travel and is capped', () => {
    expect(lookAheadTarget(1000, 400, 0.35, 240)).toBeCloseTo(1140, 9);
    expect(lookAheadTarget(1000, 2000, 0.35, 240)).toBe(1240);
    expect(lookAheadTarget(1000, -2000, 0.35, 240)).toBe(760);
  });
});
