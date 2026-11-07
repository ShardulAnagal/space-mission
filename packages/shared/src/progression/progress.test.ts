import { describe, expect, it } from 'vitest';
import { getPlanetById, getSystemById } from '../catalogueQueries.js';
import { getLevel } from '../levels/registry.js';
import type { Planet, StarRating, StarSystem } from '../types.js';
import {
  allPlayablePlanets,
  applyRunResult,
  canPlay,
  EMPTY_PROGRESS,
  getLevelStatus,
  getSystemStatus,
  mergeLevelRecord,
  nextPlayableAfter,
  totalStars,
  type ProgressState,
} from './progress.js';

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
  const total = level.coins.length;
  const par = level.parTimeSeconds * 1000;
  const run =
    stars === 3
      ? { coinsCollected: total, timeMs: par - 1000 }
      : stars === 2
        ? { coinsCollected: total, timeMs: par + 1000 }
        : { coinsCollected: 0, timeMs: par + 5000 };
  return applyRunResult(progress, { levelId: id, completed: true, coinsTotal: total, ...run });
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
      coinsCollected: 5,
      coinsTotal: 13,
      timeMs: 4000,
    });
    expect(outcome.progress).toBe(progress);
    expect(outcome.stars).toBe(0);
    expect(outcome.unlockedLevelIds).toEqual([]);
  });
});

describe('coming soon planets', () => {
  it('are never playable, even with unlock-all', () => {
    expect(status(EMPTY_PROGRESS, 'hr8799-d')).toBe('coming-soon');
    expect(getLevelStatus(EMPTY_PROGRESS, planet('kepler90-h'), { unlockAll: true })).toBe(
      'coming-soon',
    );
    expect(canPlay(EMPTY_PROGRESS, 'hr8799-d', { unlockAll: true })).toBe(false);
  });

  it('cannot record results', () => {
    expect(() =>
      applyRunResult(EMPTY_PROGRESS, {
        levelId: 'hr8799-d',
        completed: true,
        coinsCollected: 1,
        coinsTotal: 1,
        timeMs: 1,
      }),
    ).toThrow('not a playable level');
  });
});

describe('star system unlocking', () => {
  it('keeps HR 8799 locked below 10 stars even with the Solar System finished', () => {
    const progress = completeAll(SOLAR, 1); // 6 levels × 1 star
    const hr = getSystemStatus(progress, system('hr8799'));
    expect(totalStars(progress)).toBe(6);
    expect(hr.unlocked).toBe(false);
    expect(hr.starsMissing).toBe(4);
    expect(hr.previousSystemIncomplete).toBeUndefined();
    expect(status(progress, 'hr8799-e')).toBe('locked');
  });

  it('unlocks HR 8799 on reaching exactly 10 stars and reports it', () => {
    let progress = completeAll(SOLAR, 1); // 6 stars
    progress = complete(progress, 'sol-earth', 3).progress; // 8
    const outcome = complete(progress, 'sol-mars', 3); // 10
    expect(totalStars(outcome.progress)).toBe(10);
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

    const allSolar = completeAll(SOLAR, 3); // 18 stars ≥ 13 for 55 Cancri, but HR 8799 e not done
    const cancri = getSystemStatus(allSolar, system('55cnc'));
    expect(cancri.starsMissing).toBe(0);
    expect(cancri.previousSystemIncomplete?.id).toBe('hr8799');
    expect(cancri.unlocked).toBe(false);

    const withHr = complete(allSolar, 'hr8799-e', 1);
    expect(withHr.unlockedSystemIds).toEqual(['55cnc']);
  });

  it('reports stars earned and available per system', () => {
    const progress = completeAll(['sol-mercury-demo', 'sol-venus-demo', 'sol-earth'], 2);
    const sol = getSystemStatus(progress, system('sol'));
    expect(sol.starsEarned).toBe(2);
    expect(sol.starsAvailable).toBe(18);
    expect(sol.levelsCompleted).toBe(3);
    expect(sol.levelsPlayable).toBe(8);
    expect(getSystemStatus(progress, system('kepler90')).starsAvailable).toBe(3);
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
        'sol-earth': { bestStars: 2, bestTimeMs: 1, bestCoins: 1, completions: 1 },
        'old-removed-level': { bestStars: 3, bestTimeMs: 1, bestCoins: 1, completions: 1 },
      },
    };
    expect(totalStars(progress)).toBe(2);
  });
});

describe('best results', () => {
  const first = { bestStars: 2 as StarRating, bestTimeMs: 40_000, bestCoins: 10, completions: 1 };

  it('a slower run with more coins still updates best coins', () => {
    const { record, newBest } = mergeLevelRecord(first, {
      stars: 2,
      timeMs: 55_000,
      coinsCollected: 12,
    });
    expect(record).toEqual({ bestStars: 2, bestTimeMs: 40_000, bestCoins: 12, completions: 2 });
    expect(newBest).toEqual({ stars: false, time: false, coins: true });
  });

  it('a faster run with fewer coins updates best time only', () => {
    const { record, newBest } = mergeLevelRecord(first, {
      stars: 1,
      timeMs: 30_000,
      coinsCollected: 3,
    });
    expect(record).toEqual({ bestStars: 2, bestTimeMs: 30_000, bestCoins: 10, completions: 2 });
    expect(newBest).toEqual({ stars: false, time: true, coins: false });
  });

  it('stars only go up', () => {
    expect(
      mergeLevelRecord(first, { stars: 3, timeMs: 39_000, coinsCollected: 13 }).record.bestStars,
    ).toBe(3);
    expect(
      mergeLevelRecord(first, { stars: 1, timeMs: 39_000, coinsCollected: 1 }).record.bestStars,
    ).toBe(2);
  });

  it('an equal result is not a new best', () => {
    const { newBest } = mergeLevelRecord(first, { stars: 2, timeMs: 40_000, coinsCollected: 10 });
    expect(newBest).toEqual({ stars: false, time: false, coins: false });
  });

  it('the first clear sets every best', () => {
    const outcome = complete(EMPTY_PROGRESS, 'sol-mercury-demo');
    expect(outcome.firstClear).toBe(true);
    expect(outcome.newBest).toEqual({ stars: true, time: true, coins: true });
    expect(complete(outcome.progress, 'sol-mercury-demo').firstClear).toBe(false);
  });

  it('clamps impossible coin counts to the level total', () => {
    const outcome = applyRunResult(EMPTY_PROGRESS, {
      levelId: 'sol-mercury-demo',
      completed: true,
      coinsCollected: 99,
      coinsTotal: 99,
      timeMs: 10_000,
    });
    expect(outcome.progress.levels['sol-mercury-demo']?.bestCoins).toBe(9);
  });
});

describe('nextPlayableAfter', () => {
  it('walks the MVP levels in order, across systems', () => {
    expect(nextPlayableAfter('sol-mercury-demo')?.id).toBe('sol-venus-demo');
    expect(nextPlayableAfter('sol-neptune')?.id).toBe('hr8799-e');
    expect(nextPlayableAfter('hr8799-e')?.id).toBe('55cnc-e');
    expect(nextPlayableAfter('kepler90-b')).toBeUndefined();
  });
});
