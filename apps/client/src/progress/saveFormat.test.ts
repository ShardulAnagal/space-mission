import { describe, expect, it } from 'vitest';
import {
  CURRENT_SAVE_VERSION,
  parseSave,
  sanitizeProgress,
  serializeSave,
  type ParseOptions,
} from './saveFormat';

const GUEST = '11111111-2222-4333-8444-555555555555';
const NEW_GUEST = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const options: ParseOptions = {
  now: () => new Date('2026-11-07T10:00:00Z'),
  newGuestId: () => NEW_GUEST,
};

const record = { bestStars: 2, bestTimeMs: 31_000, bestCoins: 11, bestScore: 1100, completions: 3 };
const validSave = {
  version: 2,
  guestId: GUEST,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-02T00:00:00.000Z',
  progress: { levels: { 'sol-earth': record } },
};

describe('parseSave', () => {
  it('creates a fresh save with a new guest id when nothing is stored', () => {
    const result = parseSave(null, options);
    expect(result.status).toBe('new');
    expect(result.save.guestId).toBe(NEW_GUEST);
    expect(result.save.version).toBe(CURRENT_SAVE_VERSION);
    expect(result.save.progress.levels).toEqual({});
    expect(parseSave('', options).status).toBe('new');
  });

  it('round-trips a valid save', () => {
    const result = parseSave(JSON.stringify(validSave), options);
    expect(result.status).toBe('loaded');
    expect(result.save).toEqual(validSave);
    expect(parseSave(serializeSave(result.save), options).save).toEqual(validSave);
  });

  it.each([
    ['not JSON', '{oops', 'save data is not valid JSON'],
    ['an array', '[1,2]', 'save data is not an object'],
    ['a string', '"hello"', 'save data is not an object'],
    ['missing version', JSON.stringify({ guestId: GUEST }), 'save data has no valid version'],
    ['bad version', JSON.stringify({ version: 'one' }), 'save data has no valid version'],
  ])('recovers from corrupted data (%s)', (_label, raw, problem) => {
    const result = parseSave(raw, options);
    expect(result.status).toBe('recovered');
    expect(result.problem).toBe(problem);
    expect(result.save.progress.levels).toEqual({});
    expect(result.save.guestId).toBe(NEW_GUEST);
  });

  it('refuses saves from a newer game version instead of misreading them', () => {
    const result = parseSave(JSON.stringify({ ...validSave, version: 99 }), options);
    expect(result.status).toBe('recovered');
    expect(result.problem).toContain('newer');
  });

  it('drops only the malformed level entries', () => {
    const raw = JSON.stringify({
      ...validSave,
      progress: {
        levels: {
          'sol-earth': record,
          'sol-mars': { bestStars: 7, bestTimeMs: 1, bestCoins: 1 },
          'sol-jupiter': { bestStars: 1, bestTimeMs: -5, bestCoins: 1 },
          'sol-saturn': 'garbage',
        },
      },
    });
    const result = parseSave(raw, options);
    expect(result.status).toBe('loaded');
    expect(Object.keys(result.save.progress.levels)).toEqual(['sol-earth']);
  });

  it('replaces a missing or malformed guest id', () => {
    const raw = JSON.stringify({ ...validSave, guestId: 'not-a-uuid' });
    expect(parseSave(raw, options).save.guestId).toBe(NEW_GUEST);
  });

  it('runs migrations in order up to the current version', () => {
    const migrations = {
      1: (old: Record<string, unknown>) => ({ ...old, version: 2, renamed: old.guestId }),
      2: (old: Record<string, unknown>) => ({ ...old, version: 3, guestId: old.renamed }),
    };
    const v1 = { ...validSave, version: 1 };
    const result = parseSave(JSON.stringify(v1), { ...options, migrations, currentVersion: 3 });
    expect(result.status).toBe('migrated');
    expect(result.save.version).toBe(3);
    expect(result.save.guestId).toBe(GUEST);
    expect(result.save.progress.levels['sol-earth']).toEqual(record);
  });

  it('recovers when a migration is missing or throws', () => {
    const missing = parseSave(JSON.stringify(validSave), { ...options, currentVersion: 3 });
    expect(missing.status).toBe('recovered');
    expect(missing.problem).toBe('no migration from save version 2');

    const throwing = parseSave(JSON.stringify(validSave), {
      ...options,
      currentVersion: 3,
      migrations: {
        2: () => {
          throw new Error('boom');
        },
      },
    });
    expect(throwing.status).toBe('recovered');
  });
});

describe('the real v1 → v2 migration', () => {
  it('adds bestScore from the best coins and best time', () => {
    const v1 = {
      version: 1,
      guestId: GUEST,
      createdAt: 'x',
      updatedAt: 'y',
      progress: {
        levels: {
          // Earth par is 23 s: 10 coins + 8 s under par = 1000 + 400.
          'sol-earth': { bestStars: 2, bestTimeMs: 15_000, bestCoins: 10, completions: 1 },
          'removed-level': { bestStars: 1, bestTimeMs: 1, bestCoins: 1, completions: 1 },
        },
      },
    };
    const result = parseSave(JSON.stringify(v1), options);
    expect(result.status).toBe('migrated');
    expect(result.save.version).toBe(2);
    expect(result.save.progress.levels['sol-earth']?.bestScore).toBe(1400);
    expect(result.save.progress.levels['removed-level']?.bestScore).toBe(0);
  });
});

describe('sanitizeProgress', () => {
  it('handles junk', () => {
    expect(sanitizeProgress(undefined)).toEqual({ levels: {} });
    expect(sanitizeProgress({ levels: [] })).toEqual({ levels: {} });
  });

  it('defaults a missing completion count to 1', () => {
    const progress = sanitizeProgress({
      levels: { x: { bestStars: 0, bestTimeMs: 5, bestCoins: 2 } },
    });
    expect(progress.levels.x?.completions).toBe(1);
  });
});
