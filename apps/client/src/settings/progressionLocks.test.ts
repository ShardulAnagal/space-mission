import { describe, expect, it } from 'vitest';
import {
  allPlayablePlanets,
  EMPTY_PROGRESS,
  getAllPlanets,
  getLevelStatus,
  getStarSystems,
  getSystemStatus,
  isPlayable,
} from '@space-mission/shared';
import { nextLevelFor } from '../screens/levelInfo';
import {
  clientLocksSetting,
  effectiveUnlockOptions,
  mismatchMessage,
  resolveLocks,
} from './progressionLocks';

describe('client lock setting', () => {
  it('defaults to locks ON and falls back to ON for unclear values', () => {
    expect(clientLocksSetting(undefined)).toBe(true);
    expect(clientLocksSetting('nope')).toBe(true);
    expect(clientLocksSetting('false')).toBe(false);
  });

  it('the server value wins and a disagreement is reported', () => {
    expect(resolveLocks(false, undefined)).toEqual({ locksEnabled: false, mismatch: undefined });
    expect(resolveLocks(true, true)).toEqual({ locksEnabled: true, mismatch: undefined });
    const differ = resolveLocks(false, true);
    expect(differ.locksEnabled).toBe(true);
    expect(differ.mismatch).toEqual({ client: false, server: true });
    expect(mismatchMessage(differ.mismatch!)).toMatch(/server PROGRESSION_LOCKS_ENABLED=true/);
  });
});

describe('maps with locks off (what the galaxy and system maps render)', () => {
  const options = effectiveUnlockOptions(resolveLocks(false, undefined), false);

  it('galaxy map: every star system is open on a fresh save', () => {
    for (const system of getStarSystems()) {
      expect(getSystemStatus(EMPTY_PROGRESS, system, options).unlocked, system.id).toBe(true);
    }
  });

  it('system maps: every MVP level is open, planets without a level stay "coming soon"', () => {
    for (const planet of getAllPlanets()) {
      expect(getLevelStatus(EMPTY_PROGRESS, planet, options), planet.id).toBe(
        isPlayable(planet) ? 'unlocked' : 'coming-soon',
      );
    }
  });

  it('"Next level" is always playable when a next level exists', () => {
    for (const planet of allPlayablePlanets()) {
      const next = nextLevelFor(EMPTY_PROGRESS, planet.id, options);
      if (next) expect(next.playable, planet.id).toBe(true);
    }
  });
});

describe('maps with locks on', () => {
  it('unchanged: only the first training level is open on a fresh save', () => {
    const options = effectiveUnlockOptions(resolveLocks(true, undefined), false);
    expect(options).toEqual({});
    const open = allPlayablePlanets().filter(
      (p) => getLevelStatus(EMPTY_PROGRESS, p, options) === 'unlocked',
    );
    expect(open.map((p) => p.id)).toEqual(['sol-mercury-demo']);
    expect(getSystemStatus(EMPTY_PROGRESS, getStarSystems()[1]!, options).unlocked).toBe(false);
  });
});
