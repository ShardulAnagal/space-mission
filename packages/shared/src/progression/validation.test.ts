import { describe, expect, it } from 'vitest';
import { getLevel } from '../levels/registry.js';
import { validateCompletedRun, validateGuestRecord } from './validation.js';

const earth = getLevel('sol-earth');
if (!earth) throw new Error('missing Earth');
const ids = earth.coins.map((c) => c.id);
// Earth has 15 coins: 11 is at least 70% (2 stars).
const ok = { levelId: 'sol-earth', timeMs: 25_000, collectedCoinIds: ids.slice(0, 11) };
const code = (run: Partial<typeof ok>) => {
  const result = validateCompletedRun({ ...ok, ...run });
  return result.ok ? 'OK' : result.code;
};

describe('validateCompletedRun', () => {
  it('accepts a sensible run and computes stars and score on its own', () => {
    const result = validateCompletedRun(ok);
    expect(result.ok && [result.coinsCollected, result.stars, result.score]).toEqual([11, 2, 1100]);
  });

  it('rejects unknown and coming-soon levels', () => {
    expect(code({ levelId: 'nope' })).toBe('UNKNOWN_LEVEL');
    expect(code({ levelId: 'hr8799-d' })).toBe('LEVEL_NOT_PLAYABLE');
  });

  it('rejects times faster than the level allows, including exactly at the boundary', () => {
    const min = earth.minPlausibleTimeSeconds * 1000;
    expect(code({ timeMs: min - 1 })).toBe('TIME_TOO_FAST');
    expect(code({ timeMs: min })).toBe('OK');
    expect(code({ timeMs: Number.NaN })).toBe('INVALID_TIME');
    expect(code({ timeMs: -5 })).toBe('INVALID_TIME');
  });

  it('rejects bad coin lists', () => {
    expect(code({ collectedCoinIds: ['c01', 'zzz'] })).toBe('INVALID_COIN_ID');
    expect(code({ collectedCoinIds: ['c01', 'c01'] })).toBe('DUPLICATE_COIN_ID');
    expect(code({ collectedCoinIds: [...ids, 'c01'] })).toBe('TOO_MANY_COINS');
  });
});

describe('validateGuestRecord', () => {
  const record = {
    bestStars: 1,
    bestTimeMs: 30_000,
    bestCoins: 3,
    bestScore: 300,
    completions: 1,
  } as const;
  it('accepts a valid record', () => {
    expect(validateGuestRecord('sol-earth', record).ok).toBe(true);
  });

  it('rejects malformed records', () => {
    expect(validateGuestRecord('sol-earth', { ...record, completions: 0 })).toEqual({
      ok: false,
      code: 'INVALID_RECORD',
    });
    expect(validateGuestRecord('sol-earth', { ...record, bestCoins: 1.5 })).toEqual({
      ok: false,
      code: 'INVALID_RECORD',
    });
  });
});
