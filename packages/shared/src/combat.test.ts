import { describe, expect, it } from 'vitest';
import { getPlanetById } from './catalogueQueries.js';
import {
  bossMinSeconds,
  COMBAT_REFERENCE,
  ENEMY_STATS,
  enemyIdsOf,
  enemyPoints,
  maxEnemyPoints,
} from './combat.js';
import { ANDROMEDA_DRAFTS, getDraftLevel } from './levels/drafts/andromeda/index.js';
import { getAllLevels } from './levels/registry.js';
import { fastestPossibleSeconds } from './levels/hazards.js';

// Combat lives on in the Andromeda drafts (the Milky Way has none).
const kepler = getDraftLevel('draft-combat-kepler90-b')?.level;
const hr = getDraftLevel('draft-combat-hr8799-e')?.level;
if (!kepler || !hr) throw new Error('missing drafts');

describe('enemy ids and points', () => {
  it('derives ids from waves (wave-1 … wave-n) plus the boss', () => {
    const ids = enemyIdsOf(hr);
    expect(ids.slice(0, 3)).toEqual(['w1-1', 'w1-2', 'w2-1']);
    expect(ids).toHaveLength(2 + 3 + 4 + 3);
    expect(enemyIdsOf(kepler).at(-1)).toBe('boss');
    expect(new Set(enemyIdsOf(kepler)).size).toBe(enemyIdsOf(kepler).length);
  });

  it('scores destroyed enemies by type, with the boss as a bonus', () => {
    expect(enemyPoints(hr, ['w1-1', 'w1-2'])).toBe(2 * ENEMY_STATS.scout.points);
    expect(enemyPoints(kepler, ['boss'])).toBe(ENEMY_STATS.boss.points);
    expect(enemyPoints(hr, ['nope'])).toBe(0);
    expect(maxEnemyPoints(hr)).toBe(12 * ENEMY_STATS.scout.points);
  });
});

describe('boss timing', () => {
  it('adds the shortest possible boss fight to the fastest time', () => {
    const fight =
      ENEMY_STATS.boss.hp / COMBAT_REFERENCE.maxPlayerDps +
      COMBAT_REFERENCE.bossPhaseTransitionSeconds;
    expect(bossMinSeconds(kepler)).toBe(fight);
    expect(bossMinSeconds(hr)).toBe(0);
    const withoutBoss = fastestPossibleSeconds({ ...kepler, boss: undefined } as never);
    expect(fastestPossibleSeconds(kepler)).toBeCloseTo(withoutBoss + fight, 6);
    expect(kepler.minPlausibleTimeSeconds).toBeGreaterThan(fight);
  });
});

describe('combat content', () => {
  it('never appears in a Milky Way level: no catalogue planet or level has combat', () => {
    for (const level of getAllLevels()) {
      expect(getPlanetById(level.id)?.combatEnabled, level.id).toBe(false);
      expect(level.enemyWaves ?? [], level.id).toEqual([]);
      expect(level.powerUps ?? [], level.id).toEqual([]);
      expect(level.boss, level.id).toBeUndefined();
    }
  });

  it('lives on in every Andromeda draft (enemies on all of them, the boss on the last)', () => {
    for (const draft of ANDROMEDA_DRAFTS) {
      expect(draft.combat).toBe(true);
      expect(enemyIdsOf(draft.level).length, draft.id).toBeGreaterThan(0);
    }
    expect(ANDROMEDA_DRAFTS.filter((d) => d.level.boss).map((d) => d.id)).toEqual([
      'draft-combat-kepler90-b',
    ]);
  });
});
