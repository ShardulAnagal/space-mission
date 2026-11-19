import { describe, expect, it } from 'vitest';
import { getPlanetById } from '../catalogueQueries.js';
import { enemyIdsOf } from '../combat.js';
import { ANDROMEDA_DRAFTS, getDraftLevel } from '../levels/drafts/andromeda/index.js';
import { getLevel } from '../levels/registry.js';
import { validateCompletedRun, validateGuestRecord, type LevelLookup } from './validation.js';

const earth = getLevel('sol-earth');
if (!earth) throw new Error('missing Earth');
const ids = earth.coins.map((c) => c.id);
// Earth has 15 coins: 11 is at least 70% (2 stars).
const ok = { levelId: 'sol-earth', timeMs: 25_000, collectedCoinIds: ids.slice(0, 11) };
const record = {
  bestStars: 1,
  bestTimeMs: 30_000,
  bestCoins: 3,
  bestScore: 300,
  completions: 1,
} as const;
const code = (run: Partial<typeof ok>) => {
  const result = validateCompletedRun({ ...ok, ...run });
  return result.ok ? 'OK' : result.code;
};

describe('validateCompletedRun', () => {
  it('accepts a sensible run and computes stars and score on its own', () => {
    const result = validateCompletedRun(ok);
    expect(result.ok && [result.coinsCollected, result.stars, result.score]).toEqual([11, 2, 1100]);
  });

  it('rejects unknown levels and accepts every Milky Way level, the finale included', () => {
    expect(code({ levelId: 'nope' })).toBe('UNKNOWN_LEVEL');
    expect(code({ levelId: 'kepler90-h', timeMs: 30_000 })).toBe('OK');
  });

  it('rejects times faster than the level allows, including exactly at the boundary', () => {
    const min = earth.minPlausibleTimeSeconds * 1000;
    expect(code({ timeMs: min - 1 })).toBe('TIME_TOO_FAST');
    expect(code({ timeMs: min })).toBe('OK');
    expect(code({ timeMs: Number.NaN })).toBe('INVALID_TIME');
    expect(code({ timeMs: -5 })).toBe('INVALID_TIME');
  });

  it('rejects Andromeda draft ids: they are not catalogue levels', () => {
    for (const draft of ANDROMEDA_DRAFTS) {
      expect(code({ levelId: draft.id, collectedCoinIds: [] })).toBe('UNKNOWN_LEVEL');
      expect(validateGuestRecord(draft.id, record).ok).toBe(false);
    }
  });

  it('accepts a crash count, uses it for stars, and rejects nonsense', () => {
    const all = { ...ok, timeMs: 20_000, collectedCoinIds: ids };
    const perfect = validateCompletedRun({ ...all, crashes: 0 });
    expect(perfect.ok && perfect.stars).toBe(3);
    const crashed = validateCompletedRun({ ...all, crashes: 1 });
    expect(crashed.ok && crashed.stars).toBe(2);
    // No extra score penalty: a crash only costs the time it took.
    expect(crashed.ok && perfect.ok && crashed.score).toBe(perfect.ok && perfect.score);
    // Older clients (and queued runs) send no crash count.
    const old = validateCompletedRun(all);
    expect(old.ok && old.stars).toBe(3);
    for (const crashes of [-1, 1.5, Number.NaN, 1_000_001]) {
      expect(code({ crashes } as never)).toBe('INVALID_CRASHES');
    }
  });

  it('rejects bad coin lists', () => {
    expect(code({ collectedCoinIds: ['c01', 'zzz'] })).toBe('INVALID_COIN_ID');
    expect(code({ collectedCoinIds: ['c01', 'c01'] })).toBe('DUPLICATE_COIN_ID');
    expect(code({ collectedCoinIds: [...ids, 'c01'] })).toBe('TOO_MANY_COINS');
  });
});

describe('validateGuestRecord', () => {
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

  it('keeps old and new saves mergeable: stars are capped, never recomputed upwards', () => {
    // A 3-star record from before checkpoints existed (no crash count anywhere) is still valid.
    const oldThree = {
      ...record,
      bestStars: 3 as const,
      bestCoins: ids.length,
      bestTimeMs: 20_000,
    };
    const result = validateGuestRecord('sol-earth', oldThree);
    expect(result.ok && result.record.bestStars).toBe(3);
  });
});

/**
 * Combat rules are kept for Andromeda. No catalogue level has combat any more, so these tests
 * validate the Andromeda drafts through a lookup that treats them as combat levels.
 */
const draftLookup: LevelLookup = (levelId) => {
  const draft = getDraftLevel(levelId);
  const base = draft && getPlanetById(draft.basePlanetId);
  if (!draft || !base) return { planet: getPlanetById(levelId), level: getLevel(levelId) };
  return { planet: { ...base, id: draft.id, combatEnabled: true }, level: draft.level };
};

describe('validateCompletedRun: combat (Andromeda drafts)', () => {
  const hrLevel = getDraftLevel('draft-combat-hr8799-e')?.level;
  const keplerLevel = getDraftLevel('draft-combat-kepler90-b')?.level;
  if (!hrLevel || !keplerLevel) throw new Error('missing drafts');
  const hrRun = {
    levelId: 'draft-combat-hr8799-e',
    timeMs: 30_000,
    collectedCoinIds: hrLevel.coins.map((c) => c.id),
    destroyedEnemyIds: ['w1-1', 'w2-3'],
    hitsTaken: 1,
  };
  const combatCode = (changes: Partial<typeof hrRun>) => {
    const result = validateCompletedRun({ ...hrRun, ...changes }, draftLookup);
    return result.ok ? 'OK' : result.code;
  };

  it('accepts valid enemy ids and adds their points', () => {
    const result = validateCompletedRun(hrRun, draftLookup);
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
    const two = validateCompletedRun({ ...hrRun, hitsTaken: 2 }, draftLookup);
    expect(two.ok && two.stars).toBe(2);
  });

  it('requires the boss, and the recalculated minimum time', () => {
    const all = enemyIdsOf(keplerLevel);
    const base = {
      levelId: 'draft-combat-kepler90-b',
      timeMs: 60_000,
      collectedCoinIds: [],
      destroyedEnemyIds: all.filter((id) => id !== 'boss'),
      hitsTaken: 0,
    };
    expect(validateCompletedRun(base, draftLookup)).toEqual({
      ok: false,
      code: 'BOSS_NOT_DEFEATED',
    });
    expect(validateCompletedRun({ ...base, destroyedEnemyIds: all }, draftLookup).ok).toBe(true);
    const tooFast = {
      ...base,
      destroyedEnemyIds: all,
      timeMs: keplerLevel.minPlausibleTimeSeconds * 1000 - 1,
    };
    expect(validateCompletedRun(tooFast, draftLookup)).toEqual({
      ok: false,
      code: 'TIME_TOO_FAST',
    });
  });

  it('allows no enemies or hits on non-combat levels (every Milky Way level)', () => {
    for (const levelId of ['sol-earth', 'hr8799-e', 'kepler90-b']) {
      const level = getLevel(levelId);
      if (!level) throw new Error(levelId);
      const run = { levelId, timeMs: level.parTimeSeconds * 1000, collectedCoinIds: [] };
      expect(validateCompletedRun({ ...run, destroyedEnemyIds: ['w1-1'] })).toEqual({
        ok: false,
        code: 'INVALID_ENEMY_ID',
      });
      expect(validateCompletedRun({ ...run, hitsTaken: 1 })).toEqual({
        ok: false,
        code: 'INVALID_HITS',
      });
      expect(validateCompletedRun(run).ok).toBe(true);
    }
  });

  it('caps guest scores at the coins, time and every enemy', () => {
    const record = {
      bestStars: 3,
      bestTimeMs: 30_000,
      bestCoins: 16,
      bestScore: 999_999,
      completions: 1,
    } as const;
    const result = validateGuestRecord('draft-combat-hr8799-e', record, draftLookup);
    expect(result.ok && result.record.bestScore).toBe(16 * 100 + 6 * 50 + 12 * 100);
    const tooFast = validateGuestRecord(
      'draft-combat-kepler90-b',
      { ...record, bestTimeMs: 10_000 },
      draftLookup,
    );
    expect(tooFast).toEqual({ ok: false, code: 'TIME_TOO_FAST' });
  });
});
