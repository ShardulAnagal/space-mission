import { describe, expect, it } from 'vitest';
import { enemyIdsOf } from '../combat.js';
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

describe('validateCompletedRun: combat', () => {
  const hrLevel = getLevel('hr8799-e');
  const keplerLevel = getLevel('kepler90-b');
  if (!hrLevel || !keplerLevel) throw new Error('missing levels');
  const hrRun = {
    levelId: 'hr8799-e',
    timeMs: 30_000,
    collectedCoinIds: hrLevel.coins.map((c) => c.id),
    destroyedEnemyIds: ['w1-1', 'w2-3'],
    hitsTaken: 1,
  };
  const combatCode = (changes: Partial<typeof hrRun>) => {
    const result = validateCompletedRun({ ...hrRun, ...changes });
    return result.ok ? 'OK' : result.code;
  };

  it('accepts valid enemy ids and adds their points', () => {
    const result = validateCompletedRun(hrRun);
    // 30 s against a 36 s par: 6 s × 50 time bonus.
    expect(result.ok && result.score).toBe(16 * 100 + 6 * 50 + 2 * 100);
    expect(result.ok && result.stars).toBe(3);
  });

  it('rejects unknown, duplicate and too many enemy ids', () => {
    expect(combatCode({ destroyedEnemyIds: ['w9-1'] })).toBe('INVALID_ENEMY_ID');
    expect(combatCode({ destroyedEnemyIds: ['w1-1', 'w1-1'] })).toBe('DUPLICATE_ENEMY_ID');
    expect(combatCode({ destroyedEnemyIds: Array.from({ length: 20 }, (_, i) => `x${i}`) })).toBe(
      'TOO_MANY_ENEMIES',
    );
  });

  it('rejects bad hit counts', () => {
    expect(combatCode({ hitsTaken: -1 })).toBe('INVALID_HITS');
    expect(combatCode({ hitsTaken: 1.5 })).toBe('INVALID_HITS');
    expect(combatCode({ hitsTaken: 10_000 })).toBe('INVALID_HITS');
  });

  it('needs at most 1 hit for 3 stars on combat levels', () => {
    const two = validateCompletedRun({ ...hrRun, hitsTaken: 2 });
    expect(two.ok && two.stars).toBe(2);
  });

  it('requires the boss on Kepler-90 b, and the recalculated minimum time', () => {
    const all = enemyIdsOf(keplerLevel);
    const base = {
      levelId: 'kepler90-b',
      timeMs: 60_000,
      collectedCoinIds: [],
      destroyedEnemyIds: all.filter((id) => id !== 'boss'),
      hitsTaken: 0,
    };
    expect(validateCompletedRun(base)).toEqual({ ok: false, code: 'BOSS_NOT_DEFEATED' });
    expect(validateCompletedRun({ ...base, destroyedEnemyIds: all }).ok).toBe(true);
    const tooFast = {
      ...base,
      destroyedEnemyIds: all,
      timeMs: keplerLevel.minPlausibleTimeSeconds * 1000 - 1,
    };
    expect(validateCompletedRun(tooFast)).toEqual({ ok: false, code: 'TIME_TOO_FAST' });
  });

  it('allows no enemies or hits on non-combat levels', () => {
    const solar = { levelId: 'sol-earth', timeMs: 25_000, collectedCoinIds: [] };
    expect(validateCompletedRun({ ...solar, destroyedEnemyIds: ['w1-1'] })).toEqual({
      ok: false,
      code: 'INVALID_ENEMY_ID',
    });
    expect(validateCompletedRun({ ...solar, hitsTaken: 1 })).toEqual({
      ok: false,
      code: 'INVALID_HITS',
    });
    expect(validateCompletedRun(solar).ok).toBe(true);
  });

  it('caps guest scores at the coins, time and every enemy', () => {
    const record = {
      bestStars: 3,
      bestTimeMs: 30_000,
      bestCoins: 16,
      bestScore: 999_999,
      completions: 1,
    } as const;
    const result = validateGuestRecord('hr8799-e', record);
    expect(result.ok && result.record.bestScore).toBe(16 * 100 + 6 * 50 + 12 * 100);
    const tooFast = validateGuestRecord('kepler90-b', { ...record, bestTimeMs: 10_000 });
    expect(tooFast).toEqual({ ok: false, code: 'TIME_TOO_FAST' });
  });
});
