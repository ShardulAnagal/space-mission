import { describe, expect, it } from 'vitest';
import { validateLevel } from '@space-mission/shared';
import { TEST_LEVEL } from './testLevel';

describe('TEST_LEVEL', () => {
  it('passes the shared level validation', () => {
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
