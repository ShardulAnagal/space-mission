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
import { getAllLevels, getLevel } from './levels/registry.js';
import { fastestPossibleSeconds } from './levels/hazards.js';

const kepler = getLevel('kepler90-b');
const hr = getLevel('hr8799-e');
if (!kepler || !hr) throw new Error('missing levels');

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
  it('only appears in combat levels, and every combat level has enemies', () => {
    for (const level of getAllLevels()) {
      const combat = getPlanetById(level.id)?.combatEnabled ?? false;
      const hasCombat =
        (level.enemyWaves?.length ?? 0) > 0 ||
        (level.powerUps?.length ?? 0) > 0 ||
        level.boss !== undefined ||
        (level.hazards ?? []).some((h) => h.type === 'geyser' || h.type === 'flare') ||
        level.asteroids.some((a) => a.kind === 'metal');
      expect(hasCombat, level.id).toBe(combat);
    }
  });

  it('puts the only boss at the end of Kepler-90 b', () => {
    expect(
      getAllLevels()
        .filter((l) => l.boss)
        .map((l) => l.id),
    ).toEqual(['kepler90-b']);
  });
});
