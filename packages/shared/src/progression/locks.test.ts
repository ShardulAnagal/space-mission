import { describe, expect, it } from 'vitest';
import { getAllPlanets, getStarSystems } from '../catalogueQueries.js';
import { parseProgressionLocks, unlockOptionsFor } from './locks.js';
import {
  allPlayablePlanets,
  canPlay,
  EMPTY_PROGRESS,
  getLevelStatus,
  getSystemStatus,
  isPlayable,
} from './progress.js';

describe('parseProgressionLocks', () => {
  it('defaults to locks ON when unset or empty', () => {
    expect(parseProgressionLocks(undefined)).toBe(true);
    expect(parseProgressionLocks('')).toBe(true);
    expect(parseProgressionLocks('  ')).toBe(true);
  });

  it('reads true and false spellings', () => {
    for (const v of ['true', 'TRUE', '1', 'yes', 'on']) expect(parseProgressionLocks(v)).toBe(true);
    for (const v of ['false', 'False', '0', 'no', 'off', ' false ']) {
      expect(parseProgressionLocks(v)).toBe(false);
    }
  });

  it('rejects anything unclear instead of guessing', () => {
    expect(() => parseProgressionLocks('maybe')).toThrow(/PROGRESSION_LOCKS_ENABLED/);
  });
});

describe('unlock rules with the review-mode bypass', () => {
  const off = unlockOptionsFor(false);
  const on = unlockOptionsFor(true);

  it('locks off: every MVP level and every system is open on a fresh save', () => {
    expect(allPlayablePlanets().length).toBeGreaterThanOrEqual(12);
    for (const p of allPlayablePlanets()) {
      expect(getLevelStatus(EMPTY_PROGRESS, p, off)).toBe('unlocked');
      expect(canPlay(EMPTY_PROGRESS, p.id, off)).toBe(true);
    }
    for (const s of getStarSystems())
      expect(getSystemStatus(EMPTY_PROGRESS, s, off).unlocked).toBe(true);
  });

  it('the whole Milky Way is playable: no planet is "coming soon" any more', () => {
    expect(getAllPlanets().filter((p) => !isPlayable(p))).toEqual([]);
    expect(allPlayablePlanets()).toHaveLength(32);
  });

  it('locks off: a planet without a level would still be "coming soon"', () => {
    const unbuilt = { ...getAllPlanets()[0]!, inMvp: false };
    expect(getLevelStatus(EMPTY_PROGRESS, unbuilt, off)).toBe('coming-soon');
  });

  it('locks on: identical to calling the rules with no options', () => {
    expect(on).toEqual({});
    for (const p of getAllPlanets()) {
      expect(getLevelStatus(EMPTY_PROGRESS, p, on)).toBe(getLevelStatus(EMPTY_PROGRESS, p));
    }
    expect(canPlay(EMPTY_PROGRESS, 'sol-mercury-demo', on)).toBe(true);
    expect(canPlay(EMPTY_PROGRESS, 'sol-venus-demo', on)).toBe(false);
    expect(canPlay(EMPTY_PROGRESS, 'kepler90-b', on)).toBe(false);
    expect(getSystemStatus(EMPTY_PROGRESS, getStarSystems()[1]!, on).unlocked).toBe(false);
  });
});
