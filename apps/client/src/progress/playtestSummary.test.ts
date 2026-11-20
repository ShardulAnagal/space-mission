import { describe, expect, it } from 'vitest';
import { GAME_BRAND } from '@space-mission/shared';
import { MemoryStorage } from './LocalStorageProgressRepository';
import { clearPlayStats, readPlayStats, recordAttempt, recordCrash } from './playStats';
import { playtestSummary } from './playtestSummary';

const date = new Date(2026, 10, 20, 10, 0, 0); // 20 November 2026, local time

describe('play stats', () => {
  it('counts attempts and crashes per level, locally', () => {
    const storage = new MemoryStorage();
    recordAttempt(storage, 'sol-earth');
    recordAttempt(storage, 'sol-earth');
    recordCrash(storage, 'sol-earth');
    expect(readPlayStats(storage)).toEqual({ 'sol-earth': { attempts: 2, crashes: 1 } });
    clearPlayStats(storage);
    expect(readPlayStats(storage)).toEqual({});
  });

  it('survives missing or corrupt storage', () => {
    expect(readPlayStats(null)).toEqual({});
    const storage = new MemoryStorage();
    storage.setItem('space-mission:play-stats', '{not json');
    expect(readPlayStats(storage)).toEqual({});
    recordAttempt(null, 'sol-earth');
  });
});

describe('playtestSummary', () => {
  it('says when nothing has been played', () => {
    expect(playtestSummary({ levels: {} }, {}, date)).toBe(
      `${GAME_BRAND.name} playtest results (2026-11-20)\nNo levels played yet.`,
    );
  });

  it('lists every level played with stars, coins, time, attempts and crashes', () => {
    const text = playtestSummary(
      {
        levels: {
          'sol-mercury-demo': {
            bestStars: 0,
            bestTimeMs: 12_340,
            bestCoins: 9,
            bestScore: 900,
            completions: 1,
          },
          'sol-earth': {
            bestStars: 2,
            bestTimeMs: 31_200,
            bestCoins: 13,
            bestScore: 1300,
            completions: 2,
          },
        },
      },
      {
        'sol-mercury-demo': { attempts: 1, crashes: 0 },
        'sol-earth': { attempts: 3, crashes: 2 },
        'sol-mars': { attempts: 2, crashes: 5 },
      },
      date,
    );
    expect(text.split('\n')).toEqual([
      `${GAME_BRAND.name} playtest results (2026-11-20)`,
      'Furthest level reached: Mars · furthest completed: Earth',
      'Total stars: 2',
      '- Mercury (training): completed · coins 9/9 · best time 0:12.34 · attempts 1 · crashes 0',
      '- Earth: ★★☆ · coins 13/15 · best time 0:31.20 · attempts 3 · crashes 2',
      '- Mars: not finished · attempts 2 · crashes 5',
      'Totals: 6 attempts, 7 crashes',
    ]);
  });

  it('adds the Deep Space Run best once it has been played', () => {
    const endless = { bestScore: 4321, bestDistanceM: 3456, furthestZone: 4, runs: 7 };
    const text = playtestSummary({ levels: {} }, {}, date, endless);
    expect(text).toContain(
      'Deep Space Run: best score 4321 · best distance 3456 m · furthest: Jupiter · runs 7',
    );
    expect(playtestSummary({ levels: {} }, {}, date, { ...endless, runs: 0 })).not.toContain(
      'Deep Space Run',
    );
  });
});
