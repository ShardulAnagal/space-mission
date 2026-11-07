/**
 * Combat data shared by the client (gameplay) and the server (validation, score): enemy health
 * and points, enemy ids, and the reference numbers used to compute minimum plausible times.
 */
import type { EnemyType } from './types.js';
import type { LevelDefinition, WaveEnemyType } from './levels/levelTypes.js';

/** Health (hits from one normal shot each) and points per enemy type. */
export const ENEMY_STATS: Readonly<Record<EnemyType, { hp: number; points: number }>> = {
  scout: { hp: 2, points: 100 },
  shooter: { hp: 4, points: 250 },
  kamikaze: { hp: 1, points: 150 },
  swarm: { hp: 1, points: 50 },
  /** The boss's points are the boss bonus. */
  boss: { hp: 60, points: 3000 },
};

/**
 * Reference numbers for validation (the client's combat tuning must not exceed them):
 * - maxPlayerDps: best possible damage per second (rapid fire: 10 shots/s × 1 damage).
 * - bossPhaseTransitionSeconds: the boss can't be damaged while it changes phase.
 * - maxHitsTaken: anything above this is treated as bogus input.
 */
export const COMBAT_REFERENCE = {
  maxPlayerDps: 10,
  bossPhaseTransitionSeconds: 1.5,
  maxHitsTaken: 200,
} as const;

/** Every enemy id in a level, in order: wave enemies, then the boss. */
export function enemyIdsOf(level: LevelDefinition): string[] {
  const ids: string[] = [];
  for (const wave of level.enemyWaves ?? []) {
    for (let i = 1; i <= wave.count; i++) ids.push(`${wave.id}-${i}`);
  }
  if (level.boss) ids.push(level.boss.id);
  return ids;
}

/** Map from enemy id to its type. */
export function enemyTypesOf(level: LevelDefinition): Map<string, EnemyType> {
  const types = new Map<string, EnemyType>();
  for (const wave of level.enemyWaves ?? []) {
    for (let i = 1; i <= wave.count; i++) types.set(`${wave.id}-${i}`, wave.type);
  }
  if (level.boss) types.set(level.boss.id, 'boss');
  return types;
}

/** Points for a set of destroyed enemy ids (unknown ids score nothing). */
export function enemyPoints(level: LevelDefinition, destroyedIds: readonly string[]): number {
  const types = enemyTypesOf(level);
  return destroyedIds.reduce((sum, id) => {
    const type = types.get(id);
    return sum + (type ? ENEMY_STATS[type].points : 0);
  }, 0);
}

/** The most enemy points a level can give. */
export function maxEnemyPoints(level: LevelDefinition): number {
  return enemyPoints(level, enemyIdsOf(level));
}

/** Shortest possible boss fight, s (all damage at the best possible rate, plus the phase change). */
export function bossMinSeconds(level: LevelDefinition): number {
  if (!level.boss) return 0;
  return (
    ENEMY_STATS.boss.hp / COMBAT_REFERENCE.maxPlayerDps +
    COMBAT_REFERENCE.bossPhaseTransitionSeconds
  );
}

export function isWaveEnemyType(value: string): value is WaveEnemyType {
  return value === 'scout' || value === 'shooter' || value === 'kamikaze' || value === 'swarm';
}
