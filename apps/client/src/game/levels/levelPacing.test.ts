import { describe, expect, it } from 'vitest';
import {
  getAllLevels,
  getPlanetById,
  HAZARD_LIMITS,
  REFERENCE_MAX_HORIZONTAL_SPEED,
} from '@space-mission/shared';
import { estimateAllCoinsSeconds } from '../logic/routeEstimate';
import { DEFAULT_TUNING } from '../tuning';

/** Par must leave at least this much slack over the asteroid-free estimate. */
const MIN_PAR_SLACK = 1.25;

describe('level pacing', () => {
  it('never lets the ship outrun the speed the levels are validated against', () => {
    expect(DEFAULT_TUNING.maxHorizontalSpeed).toBeLessThanOrEqual(REFERENCE_MAX_HORIZONTAL_SPEED);
    // Lower damping would let tailwinds carry the ship faster than validation allows for.
    expect(DEFAULT_TUNING.windDriftDamping).toBeGreaterThanOrEqual(
      HAZARD_LIMITS.referenceDriftDamping,
    );
  });

  it.each(getAllLevels().map((level) => [level.id, level] as const))(
    '%s has a par time that an all-coins run can beat',
    (id, level) => {
      const gravity = getPlanetById(id)?.gravityMultiplier ?? 1;
      const estimate = estimateAllCoinsSeconds(level, gravity, DEFAULT_TUNING);
      expect(Number.isFinite(estimate)).toBe(true);
      expect(level.parTimeSeconds).toBeGreaterThanOrEqual(estimate * MIN_PAR_SLACK);
    },
  );
});
