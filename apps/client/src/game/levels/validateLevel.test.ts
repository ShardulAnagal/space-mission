import { describe, expect, it } from 'vitest';
import type { PrototypeLevel } from './levelTypes';
import { TEST_LEVEL } from './testLevel';
import { validateLevel } from './validateLevel';

describe('TEST_LEVEL', () => {
  it('is valid', () => {
    expect(validateLevel(TEST_LEVEL)).toEqual([]);
  });

  it('matches the Phase 1 brief: 4–5 screens wide, ~15 coins, ~8 asteroids with a mix of behaviours', () => {
    expect(TEST_LEVEL.width / 1600).toBeGreaterThanOrEqual(4);
    expect(TEST_LEVEL.width / 1600).toBeLessThanOrEqual(5);
    expect(TEST_LEVEL.coins).toHaveLength(15);
    expect(TEST_LEVEL.asteroids).toHaveLength(8);
    expect(TEST_LEVEL.asteroids.some((a) => !a.patrol)).toBe(true);
    expect(TEST_LEVEL.asteroids.some((a) => a.patrol)).toBe(true);
    expect(TEST_LEVEL.asteroids.some((a) => a.spinDegPerSec !== 0)).toBe(true);
  });
});

describe('validateLevel', () => {
  const broken = (changes: Partial<PrototypeLevel>): string[] =>
    validateLevel({ ...TEST_LEVEL, ...changes });

  it('rejects duplicate ids', () => {
    const coins = [...TEST_LEVEL.coins, { id: 'c01', x: 600, y: 300 }];
    expect(broken({ coins })).toContain('duplicate id "c01"');
  });

  it('rejects coins outside the level or beyond the finish', () => {
    expect(broken({ coins: [{ id: 'x', x: 500, y: 900 }] })).toContain(
      'coin x is outside the level',
    );
    expect(broken({ coins: [{ id: 'x', x: 7000, y: 400 }] })).toContain(
      'coin x is beyond the finish gate',
    );
  });

  it('rejects coins inside static asteroids', () => {
    const coins = [{ id: 'x', x: 1750, y: 220 }];
    expect(broken({ coins })).toContain('coin x overlaps static asteroid a1');
  });

  it('rejects bad patrols', () => {
    const asteroids = [
      {
        id: 'bad',
        x: 3000,
        y: 400,
        radius: 40,
        spinDegPerSec: 0,
        patrol: { points: [{ x: 3000, y: 400 }], speed: 0 },
      },
    ];
    const errors = broken({ asteroids });
    expect(errors).toContain('asteroid bad patrol needs at least 2 points');
    expect(errors).toContain('asteroid bad patrol speed must be positive');
  });

  it('rejects a finish gate that is misplaced', () => {
    expect(broken({ finish: { x: 2000, width: 60 } })).toContain(
      'finish gate should be near the right end of the level',
    );
    expect(broken({ finish: { x: 7180, width: 60 } })).toContain(
      'finish gate extends past the level',
    );
  });

  it('rejects asteroids next to the start and levels narrower than a screen', () => {
    const asteroids = [{ id: 'near', x: 260, y: 700, radius: 40, spinDegPerSec: 0 }];
    expect(broken({ asteroids })).toContain('asteroid near is too close to the start');
    expect(broken({ width: 1200 })).toContain('width 1200 is less than 1600');
  });
});
