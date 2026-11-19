import { describe, expect, it } from 'vitest';
import { withStarThresholds } from '../catalogue.js';
import { getPlanetById, getStarSystems, getSystemById } from '../catalogueQueries.js';
import { getLevel } from '../levels/registry.js';
import type { Planet, StarRating, StarSystem } from '../types.js';
import {
  allPlayablePlanets,
  applyRunResult,
  canPlay,
  completesMilkyWay,
  EMPTY_PROGRESS,
  galaxyStarsAvailable,
  milkyWayFinaleId,
  getLevelStatus,
  getSystemStatus,
  mergeLevelRecord,
  nextPlayableAfter,
  totalStars,
  coinsToBank,
  mergeGuestProgress,
  walletFromProgress,
  type LevelRecord,
  type ProgressState,
} from './progress.js';
import { ResultValidationError } from './validation.js';

const planet = (id: string): Planet => {
  const found = getPlanetById(id);
  if (!found) throw new Error(`no planet ${id}`);
  return found;
};
const system = (id: string): StarSystem => {
  const found = getSystemById(id);
  if (!found) throw new Error(`no system ${id}`);
  return found;
};

/** Completes a level with the given star rating (training levels always give 0). */
function complete(progress: ProgressState, id: string, stars: StarRating = 3) {
  const level = getLevel(id);
  if (!level) throw new Error(`no level ${id}`);
  const all = level.coins.map((c) => c.id);
  const par = level.parTimeSeconds * 1000;
  const run =
    stars === 3
      ? { collectedCoinIds: all, timeMs: par - 1000 }
      : stars === 2
        ? { collectedCoinIds: all, timeMs: par + 1000 }
        : { collectedCoinIds: [], timeMs: par + 5000 };
  return applyRunResult(progress, { levelId: id, completed: true, ...run });
}

function completeAll(ids: string[], stars: StarRating = 3): ProgressState {
  return ids.reduce((progress, id) => complete(progress, id, stars).progress, EMPTY_PROGRESS);
}

const SOLAR = [
  'sol-mercury-demo',
  'sol-venus-demo',
  'sol-earth',
  'sol-mars',
  'sol-jupiter',
  'sol-saturn',
  'sol-uranus',
  'sol-neptune',
];
const status = (progress: ProgressState, id: string) => getLevelStatus(progress, planet(id));

describe('training chain', () => {
  it('starts with only the Mercury demo unlocked', () => {
    const playable = allPlayablePlanets().filter(
      (p) => status(EMPTY_PROGRESS, p.id) === 'unlocked',
    );
    expect(playable.map((p) => p.id)).toEqual(['sol-mercury-demo']);
  });

  it('Mercury unlocks Venus, and Venus unlocks Earth, with no stars awarded', () => {
    const afterMercury = complete(EMPTY_PROGRESS, 'sol-mercury-demo');
    expect(afterMercury.stars).toBe(0);
    expect(afterMercury.unlockedLevelIds).toEqual(['sol-venus-demo']);
    expect(status(afterMercury.progress, 'sol-mercury-demo')).toBe('completed');
    expect(status(afterMercury.progress, 'sol-earth')).toBe('locked');

    const afterVenus = complete(afterMercury.progress, 'sol-venus-demo');
    expect(afterVenus.stars).toBe(0);
    expect(afterVenus.unlockedLevelIds).toEqual(['sol-earth']);
    expect(totalStars(afterVenus.progress)).toBe(0);
  });
});

describe('level-by-level unlocking', () => {
  it('completing a level unlocks only the next one', () => {
    const progress = completeAll(['sol-mercury-demo', 'sol-venus-demo', 'sol-earth'], 1);
    expect(status(progress, 'sol-mars')).toBe('unlocked');
    expect(status(progress, 'sol-jupiter')).toBe('locked');
    expect(canPlay(progress, 'sol-mars')).toBe(true);
    expect(canPlay(progress, 'sol-jupiter')).toBe(false);
  });

  it('replaying a completed level unlocks nothing new', () => {
    const progress = completeAll(['sol-mercury-demo']);
    expect(complete(progress, 'sol-mercury-demo').unlockedLevelIds).toEqual([]);
  });

  it('a crash changes nothing', () => {
    const progress = completeAll(['sol-mercury-demo', 'sol-venus-demo']);
    const outcome = applyRunResult(progress, {
      levelId: 'sol-earth',
      completed: false,
      collectedCoinIds: ['c01', 'c02'],
      timeMs: 4000,
    });
    expect(outcome.progress).toBe(progress);
    expect(outcome.stars).toBe(0);
    expect(outcome.unlockedLevelIds).toEqual([]);
  });
});

describe('coming soon planets', () => {
  // Every Milky Way planet is playable now, so this uses a planet marked as not yet built.
  const unbuilt = { ...planet('kepler90-h'), inMvp: false };

  it('are never playable, even with unlock-all', () => {
    expect(getLevelStatus(EMPTY_PROGRESS, unbuilt)).toBe('coming-soon');
    expect(getLevelStatus(EMPTY_PROGRESS, unbuilt, { unlockAll: true })).toBe('coming-soon');
  });

  it('cannot record results for ids outside the catalogue', () => {
    expect(() =>
      applyRunResult(EMPTY_PROGRESS, {
        levelId: 'kepler90-z',
        completed: true,
        collectedCoinIds: [],
        timeMs: 99_000,
      }),
    ).toThrow();
  });

  it('the Milky Way finale is playable once reached (and with unlock-all)', () => {
    expect(status(EMPTY_PROGRESS, 'kepler90-h')).toBe('locked');
    expect(canPlay(EMPTY_PROGRESS, 'kepler90-h', { unlockAll: true })).toBe(true);
  });
});

describe('star system unlocking', () => {
  it('computes each threshold as floor(1.25 × playable star levels before the system)', () => {
    let before = 0;
    for (const sys of getStarSystems()) {
      expect(sys.starsRequiredToUnlock, sys.id).toBe(Math.floor(1.25 * before));
      before += sys.planets.filter((p) => p.inMvp && !p.isDemo).length;
    }
    expect(system('hr8799').starsRequiredToUnlock).toBe(7);
  });

  it('is 0 / 7 / 12 / 18 / 27 now that every Milky Way level exists', () => {
    expect(getStarSystems().map((s) => s.starsRequiredToUnlock)).toEqual([0, 7, 12, 18, 27]);
  });

  it('gives 7 / 12 / 18 / 27 once every Milky Way level is playable', () => {
    const all = withStarThresholds(
      getStarSystems().map((s) => ({
        ...s,
        planets: s.planets.map((p) => ({ ...p, inMvp: true })),
      })),
    );
    expect(all.map((s) => s.starsRequiredToUnlock)).toEqual([0, 7, 12, 18, 27]);
  });

  it('keeps HR 8799 locked below 7 stars even with the Solar System finished', () => {
    const progress = completeAll(SOLAR, 1); // 6 levels × 1 star
    const hr = getSystemStatus(progress, system('hr8799'));
    expect(totalStars(progress)).toBe(6);
    expect(hr.unlocked).toBe(false);
    expect(hr.starsMissing).toBe(1);
    expect(hr.previousSystemIncomplete).toBeUndefined();
    expect(status(progress, 'hr8799-e')).toBe('locked');
  });

  it('unlocks HR 8799 on reaching exactly 7 stars: a casual player needs just one ★★', () => {
    const progress = completeAll(SOLAR, 1); // 6 stars
    const outcome = complete(progress, 'sol-earth', 2); // 7
    expect(totalStars(outcome.progress)).toBe(7);
    expect(outcome.unlockedSystemIds).toEqual(['hr8799']);
    expect(outcome.unlockedLevelIds).toEqual(['hr8799-e']);
    expect(status(outcome.progress, 'hr8799-e')).toBe('unlocked');
  });

  it('needs the previous system completed, not just enough stars', () => {
    const fiveLevels = completeAll(SOLAR.slice(0, 7), 3); // 15 stars, Neptune not done
    const hr = getSystemStatus(fiveLevels, system('hr8799'));
    expect(totalStars(fiveLevels)).toBe(15);
    expect(hr.starsMissing).toBe(0);
    expect(hr.previousSystemIncomplete?.id).toBe('sol');
    expect(hr.unlocked).toBe(false);

    const allSolar = completeAll(SOLAR, 3); // 18 stars ≥ 12 for 55 Cancri, but HR 8799 not done
    const cancri = getSystemStatus(allSolar, system('55cnc'));
    expect(cancri.starsMissing).toBe(0);
    expect(cancri.previousSystemIncomplete?.id).toBe('hr8799');
    expect(cancri.unlocked).toBe(false);

    const hrIds = system('hr8799')
      .planets.filter((p) => p.inMvp)
      .map((p) => p.id);
    const allButLast = hrIds.slice(0, -1).reduce((p, id) => complete(p, id, 1).progress, allSolar);
    const withHr = complete(allButLast, hrIds.at(-1)!, 1);
    expect(withHr.unlockedSystemIds).toEqual(['55cnc']);
  });

  it('reports stars earned and available per system', () => {
    const progress = completeAll(['sol-mercury-demo', 'sol-venus-demo', 'sol-earth'], 2);
    const sol = getSystemStatus(progress, system('sol'));
    expect(sol.starsEarned).toBe(2);
    expect(sol.starsAvailable).toBe(18);
    expect(sol.levelsCompleted).toBe(3);
    expect(sol.levelsPlayable).toBe(8);
    expect(getSystemStatus(progress, system('kepler90')).starsAvailable).toBe(24);
  });

  it('unlock-all opens every system and MVP level', () => {
    for (const p of allPlayablePlanets()) {
      expect(getLevelStatus(EMPTY_PROGRESS, p, { unlockAll: true })).toBe('unlocked');
    }
    expect(getSystemStatus(EMPTY_PROGRESS, system('kepler90'), { unlockAll: true }).unlocked).toBe(
      true,
    );
  });
});

describe('totals', () => {
  it('ignores ids that are not in the catalogue', () => {
    const progress: ProgressState = {
      levels: {
        'sol-earth': { bestStars: 2, bestTimeMs: 1, bestCoins: 1, bestScore: 1, completions: 1 },
        'old-removed-level': {
          bestStars: 3,
          bestTimeMs: 1,
          bestCoins: 1,
          bestScore: 1,
          completions: 1,
        },
      },
    };
    expect(totalStars(progress)).toBe(2);
  });
});

describe('best results', () => {
  const first = {
    bestStars: 2 as StarRating,
    bestTimeMs: 40_000,
    bestCoins: 10,
    bestScore: 1000,
    completions: 1,
  };

  it('a slower run with more coins still updates best coins', () => {
    const { record, newBest } = mergeLevelRecord(first, {
      stars: 2,
      timeMs: 55_000,
      coinsCollected: 12,
      score: 1200,
    });
    expect(record).toEqual({
      bestStars: 2,
      bestTimeMs: 40_000,
      bestCoins: 12,
      bestScore: 1200,
      completions: 2,
    });
    expect(newBest).toEqual({ stars: false, time: false, coins: true, score: true });
  });

  it('a faster run with fewer coins updates best time only', () => {
    const { record, newBest } = mergeLevelRecord(first, {
      stars: 1,
      timeMs: 30_000,
      coinsCollected: 3,
      score: 300,
    });
    expect(record).toEqual({
      bestStars: 2,
      bestTimeMs: 30_000,
      bestCoins: 10,
      bestScore: 1000,
      completions: 2,
    });
    expect(newBest).toEqual({ stars: false, time: true, coins: false, score: false });
  });

  it('stars only go up', () => {
    expect(
      mergeLevelRecord(first, { stars: 3, timeMs: 39_000, coinsCollected: 13, score: 1300 }).record
        .bestStars,
    ).toBe(3);
    expect(
      mergeLevelRecord(first, { stars: 1, timeMs: 39_000, coinsCollected: 1, score: 100 }).record
        .bestStars,
    ).toBe(2);
  });

  it('an equal result is not a new best', () => {
    const { newBest } = mergeLevelRecord(first, {
      stars: 2,
      timeMs: 40_000,
      coinsCollected: 10,
      score: 1000,
    });
    expect(newBest).toEqual({ stars: false, time: false, coins: false, score: false });
  });

  it('the first clear sets every best', () => {
    const outcome = complete(EMPTY_PROGRESS, 'sol-mercury-demo');
    expect(outcome.firstClear).toBe(true);
    expect(outcome.newBest).toEqual({ stars: true, time: true, coins: true, score: true });
    expect(complete(outcome.progress, 'sol-mercury-demo').firstClear).toBe(false);
  });

  it('rejects impossible runs instead of storing them', () => {
    expect(() =>
      applyRunResult(EMPTY_PROGRESS, {
        levelId: 'sol-mercury-demo',
        completed: true,
        collectedCoinIds: ['c01', 'c01'],
        timeMs: 10_000,
      }),
    ).toThrow(ResultValidationError);
  });
});

describe('wallet', () => {
  const allCoins = (id: string) => getLevel(id)?.coins.map((c) => c.id) ?? [];
  const run = (ids: string[], timeMs = 60_000) => ({
    levelId: 'sol-earth',
    completed: true,
    collectedCoinIds: ids,
    timeMs,
  });
  const base = completeAll(['sol-mercury-demo', 'sol-venus-demo']);

  it('banks only the improvement in best coins', () => {
    const first = applyRunResult(base, run(allCoins('sol-earth').slice(0, 5)));
    expect(first.coinsBanked).toBe(5);
    const better = applyRunResult(first.progress, run(allCoins('sol-earth').slice(0, 8)));
    expect(better.coinsBanked).toBe(3);
  });

  it('banks nothing for replays that do not beat the best coin count (no farming)', () => {
    const first = applyRunResult(base, run(allCoins('sol-earth').slice(0, 8)));
    const replay = applyRunResult(first.progress, run(allCoins('sol-earth').slice(0, 8), 30_000));
    const worse = applyRunResult(replay.progress, run(allCoins('sol-earth').slice(0, 2)));
    expect(replay.coinsBanked).toBe(0);
    expect(worse.coinsBanked).toBe(0);
  });

  it('equals the sum of best coin counts', () => {
    const p = applyRunResult(base, run(allCoins('sol-earth').slice(0, 8))).progress;
    expect(walletFromProgress(p)).toBe(8 + 9 + 10); // Earth + Mercury + Venus
    expect(coinsToBank(5, 3)).toBe(0);
  });
});

describe('mergeGuestProgress', () => {
  // Earth has 15 coins, so 11 is the fewest for 2 stars.
  const rec = (overrides: Partial<LevelRecord> = {}): LevelRecord => ({
    bestStars: 2,
    bestTimeMs: 25_000,
    bestCoins: 11,
    bestScore: 1100,
    completions: 2,
    ...overrides,
  });

  it('merges best-of per field, adds completions and banks only improvements', () => {
    const account: ProgressState = {
      levels: {
        'sol-earth': rec({ bestStars: 1, bestTimeMs: 22_000, bestCoins: 6, bestScore: 600 }),
      },
    };
    const result = mergeGuestProgress(account, { 'sol-earth': rec() });
    expect(result.progress.levels['sol-earth']).toEqual({
      bestStars: 2,
      bestTimeMs: 22_000,
      bestCoins: 11,
      bestScore: 1100,
      completions: 4,
    });
    expect(result.coinsBanked).toBe(5);
  });

  it('merging the same data again banks nothing more', () => {
    const once = mergeGuestProgress(EMPTY_PROGRESS, { 'sol-earth': rec() });
    const twice = mergeGuestProgress(once.progress, { 'sol-earth': rec() });
    expect(once.coinsBanked).toBe(11);
    expect(twice.coinsBanked).toBe(0);
    expect(twice.progress.levels['sol-earth']?.bestCoins).toBe(11);
  });

  it('rejects impossible records and keeps the rest', () => {
    const result = mergeGuestProgress(EMPTY_PROGRESS, {
      'sol-earth': rec(),
      'sol-mars': rec({ bestTimeMs: 100 }),
      'sol-jupiter': rec({ bestCoins: 999 }),
      'kepler90-h': rec(),
      nonsense: rec(),
    });
    // Kepler-90 h is a real level now, so its (plausible) record is kept.
    expect(Object.keys(result.progress.levels)).toEqual(['sol-earth', 'kepler90-h']);
    expect(result.rejected).toEqual([
      { levelId: 'sol-mars', code: 'TIME_TOO_FAST' },
      { levelId: 'sol-jupiter', code: 'TOO_MANY_COINS' },
      { levelId: 'nonsense', code: 'UNKNOWN_LEVEL' },
    ]);
  });

  it('caps claimed stars and score at what the bests allow', () => {
    // 3 stars needs all 15 coins within par; 11 coins can give at most 2.
    const result = mergeGuestProgress(EMPTY_PROGRESS, {
      'sol-earth': rec({ bestStars: 3, bestScore: 999_999 }),
    });
    const merged = result.progress.levels['sol-earth'];
    expect(merged?.bestStars).toBe(2);
    expect(merged?.bestScore).toBe(11 * 100); // 25 s is over the 23 s par: no time bonus
  });
});

describe('nextPlayableAfter', () => {
  it('walks the MVP levels in order, across systems', () => {
    expect(nextPlayableAfter('sol-mercury-demo')?.id).toBe('sol-venus-demo');
    expect(nextPlayableAfter('sol-neptune')?.id).toBe('hr8799-e');
    expect(nextPlayableAfter('hr8799-e')?.id).toBe('hr8799-d');
    expect(nextPlayableAfter('hr8799-b')?.id).toBe('55cnc-e');
    expect(nextPlayableAfter('trappist1-h')?.id).toBe('kepler90-b');
    expect(nextPlayableAfter('kepler90-b')?.id).toBe('kepler90-c');
    expect(nextPlayableAfter('kepler90-c')?.id).toBe('kepler90-i');
    expect(nextPlayableAfter('kepler90-g')?.id).toBe('kepler90-h');
    expect(nextPlayableAfter('kepler90-h')).toBeUndefined();
  });
});

describe('Milky Way complete', () => {
  it('names Kepler-90 h as the finale and counts every star in the galaxy', () => {
    expect(milkyWayFinaleId()).toBe('kepler90-h');
    expect(galaxyStarsAvailable()).toBe(30 * 3);
  });

  it('is the first clear of the finale only: once per save', () => {
    const allButFinale = allPlayablePlanets()
      .map((p) => p.id)
      .filter((id) => id !== 'kepler90-h');
    const before = completeAll(allButFinale, 1);
    const first = complete(before, 'kepler90-h', 1);
    expect(first.firstClear).toBe(true);
    expect(completesMilkyWay('kepler90-h', first)).toBe(true);
    // Replaying the finale (even for more stars) never celebrates again: the save remembers.
    const again = complete(first.progress, 'kepler90-h', 3);
    expect(completesMilkyWay('kepler90-h', again)).toBe(false);
    // Other levels, unsaved runs and crashes never count.
    expect(completesMilkyWay('kepler90-g', complete(EMPTY_PROGRESS, 'kepler90-g', 1))).toBe(false);
    expect(completesMilkyWay('kepler90-h', null)).toBe(false);
  });
});
