/**
 * Validation of results against the level data. Used by the server for every submitted run and
 * every merged guest record, and by the guest client so it never stores a result the server
 * would reject. Unlock order is checked separately (see `canPlay`).
 */
import { getPlanetById } from '../catalogueQueries.js';
import { getLevel } from '../levels/registry.js';
import type { LevelDefinition } from '../levels/levelTypes.js';
import type { LevelId, Planet, StarRating } from '../types.js';
import type { LevelRecord } from './progress.js';
import { COMBAT_REFERENCE, enemyIdsOf, enemyPoints, maxEnemyPoints } from '../combat.js';
import { calculateScore, calculateStars, type RunResult } from './stars.js';

/** Why a result was rejected. Stable strings: the client and the API both use them. */
export type ResultRejection =
  | 'UNKNOWN_LEVEL'
  | 'LEVEL_NOT_PLAYABLE'
  | 'LEVEL_LOCKED'
  | 'INVALID_TIME'
  | 'TIME_TOO_FAST'
  | 'INVALID_COIN_ID'
  | 'DUPLICATE_COIN_ID'
  | 'TOO_MANY_COINS'
  | 'INVALID_ENEMY_ID'
  | 'DUPLICATE_ENEMY_ID'
  | 'TOO_MANY_ENEMIES'
  | 'BOSS_NOT_DEFEATED'
  | 'INVALID_HITS'
  | 'INVALID_CRASHES'
  | 'INVALID_RECORD';

export const REJECTION_MESSAGES: Readonly<Record<ResultRejection, string>> = {
  UNKNOWN_LEVEL: 'That level does not exist.',
  LEVEL_NOT_PLAYABLE: 'That level is not playable yet.',
  LEVEL_LOCKED: 'That level is still locked.',
  INVALID_TIME: 'The run time is not valid.',
  TIME_TOO_FAST: 'That time is faster than humanly possible.',
  INVALID_COIN_ID: 'A collected coin does not exist in that level.',
  DUPLICATE_COIN_ID: 'A coin was counted twice.',
  TOO_MANY_COINS: 'More coins than the level contains.',
  INVALID_ENEMY_ID: 'A destroyed enemy does not exist in that level.',
  DUPLICATE_ENEMY_ID: 'An enemy was counted twice.',
  TOO_MANY_ENEMIES: 'More enemies than the level contains.',
  BOSS_NOT_DEFEATED: 'The warp gate only opens once the boss is destroyed.',
  INVALID_HITS: 'The number of hits taken is not valid.',
  INVALID_CRASHES: 'The number of crashes is not valid.',
  INVALID_RECORD: 'The saved result is not valid.',
};

/** Thrown by `applyRunResult` for results that fail validation. */
export class ResultValidationError extends Error {
  constructor(readonly code: ResultRejection) {
    super(REJECTION_MESSAGES[code]);
    this.name = 'ResultValidationError';
  }
}

/** Longest accepted run, ms (an hour; anything longer is treated as bogus input). */
export const MAX_RUN_TIME_MS = 60 * 60 * 1000;

/**
 * Most crashes accepted in one run. A crash costs about two seconds (explosion, respawn), so
 * even an hour-long run can't honestly reach this; anything above is treated as bogus input.
 */
export const MAX_CRASHES = 1000;

interface PlayableLevel {
  level: LevelDefinition;
  planet: Planet;
}

/**
 * Finds the planet and level for an id. The default looks in the catalogue and level registry
 * (so draft and other non-catalogue ids are rejected); tests pass their own lookup to exercise
 * rules for content the catalogue doesn't have yet, such as combat levels.
 */
export type LevelLookup = (levelId: LevelId) => {
  planet: Planet | undefined;
  level: LevelDefinition | undefined;
};

const catalogueLookup: LevelLookup = (levelId) => ({
  planet: getPlanetById(levelId),
  level: getLevel(levelId),
});

function findPlayable(levelId: LevelId, lookup: LevelLookup): PlayableLevel | ResultRejection {
  const { planet, level } = lookup(levelId);
  if (!planet) return 'UNKNOWN_LEVEL';
  if (!planet.inMvp || !level) return 'LEVEL_NOT_PLAYABLE';
  return { level, planet };
}

function checkTime(level: LevelDefinition, timeMs: number): ResultRejection | undefined {
  if (!Number.isFinite(timeMs) || timeMs < 0 || timeMs > MAX_RUN_TIME_MS) return 'INVALID_TIME';
  if (timeMs < level.minPlausibleTimeSeconds * 1000) return 'TIME_TOO_FAST';
  return undefined;
}

export type RunCheck =
  | (PlayableLevel & { ok: true; coinsCollected: number; stars: StarRating; score: number })
  | { ok: false; code: ResultRejection };

/** Checks a completed run: level, time, coin ids, crashes (and combat). Computes stars and score. */
export function validateCompletedRun(
  run: Omit<RunResult, 'completed'>,
  lookup: LevelLookup = catalogueLookup,
): RunCheck {
  const found = findPlayable(run.levelId, lookup);
  if (typeof found === 'string') return { ok: false, code: found };
  const { level, planet } = found;

  const timeProblem = checkTime(level, run.timeMs);
  if (timeProblem) return { ok: false, code: timeProblem };

  if (run.collectedCoinIds.length > level.coins.length)
    return { ok: false, code: 'TOO_MANY_COINS' };
  const valid = new Set(level.coins.map((c) => c.id));
  const seen = new Set<string>();
  for (const id of run.collectedCoinIds) {
    if (!valid.has(id)) return { ok: false, code: 'INVALID_COIN_ID' };
    if (seen.has(id)) return { ok: false, code: 'DUPLICATE_COIN_ID' };
    seen.add(id);
  }

  // Crashes: self-reported, so only sanity-checked (see docs/ARCHITECTURE.md).
  const crashes = run.crashes ?? 0;
  if (!Number.isInteger(crashes) || crashes < 0 || crashes > MAX_CRASHES) {
    return { ok: false, code: 'INVALID_CRASHES' };
  }

  // Enemies and hits. Non-combat levels have no enemies and every hit is a crash.
  const destroyed = run.destroyedEnemyIds ?? [];
  const hitsTaken = run.hitsTaken ?? 0;
  const combat = planet.combatEnabled;
  if (!Number.isInteger(hitsTaken) || hitsTaken < 0) return { ok: false, code: 'INVALID_HITS' };
  if (!combat && hitsTaken !== 0) return { ok: false, code: 'INVALID_HITS' };
  if (hitsTaken > COMBAT_REFERENCE.maxHitsTaken) return { ok: false, code: 'INVALID_HITS' };
  if (!combat && destroyed.length > 0) return { ok: false, code: 'INVALID_ENEMY_ID' };
  const enemyIds = enemyIdsOf(level);
  if (destroyed.length > enemyIds.length) return { ok: false, code: 'TOO_MANY_ENEMIES' };
  const validEnemies = new Set(enemyIds);
  const seenEnemies = new Set<string>();
  for (const id of destroyed) {
    if (!validEnemies.has(id)) return { ok: false, code: 'INVALID_ENEMY_ID' };
    if (seenEnemies.has(id)) return { ok: false, code: 'DUPLICATE_ENEMY_ID' };
    seenEnemies.add(id);
  }
  if (level.boss && !seenEnemies.has(level.boss.id))
    return { ok: false, code: 'BOSS_NOT_DEFEATED' };

  const coinsCollected = seen.size;
  const stars = calculateStars(
    {
      completed: true,
      coinsCollected,
      coinsTotal: level.coins.length,
      timeMs: run.timeMs,
      hitsTaken,
      crashes,
    },
    { isDemo: planet.isDemo, parTimeSeconds: level.parTimeSeconds, combat },
  );
  const score = calculateScore(
    coinsCollected,
    run.timeMs,
    level.parTimeSeconds,
    enemyPoints(level, destroyed),
  );
  return { ok: true, level, planet, coinsCollected, stars, score };
}

export type RecordCheck = { ok: true; record: LevelRecord } | { ok: false; code: ResultRejection };

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;

/**
 * Checks a guest's best record for one level (used by the guest → account merge). A record's
 * best time and best coins may come from different runs, so claimed stars and score are capped
 * at what those bests could possibly give together; they are never raised.
 */
export function validateGuestRecord(
  levelId: LevelId,
  record: LevelRecord,
  lookup: LevelLookup = catalogueLookup,
): RecordCheck {
  const found = findPlayable(levelId, lookup);
  if (typeof found === 'string') return { ok: false, code: found };
  const { level, planet } = found;
  if (
    !isCount(record.bestCoins) ||
    !isCount(record.completions) ||
    record.completions < 1 ||
    !isCount(record.bestScore) ||
    ![0, 1, 2, 3].includes(record.bestStars)
  ) {
    return { ok: false, code: 'INVALID_RECORD' };
  }
  const timeProblem = checkTime(level, record.bestTimeMs);
  if (timeProblem) return { ok: false, code: timeProblem };
  if (record.bestCoins > level.coins.length) return { ok: false, code: 'TOO_MANY_COINS' };

  const maxStars = calculateStars(
    {
      completed: true,
      coinsCollected: record.bestCoins,
      coinsTotal: level.coins.length,
      timeMs: record.bestTimeMs,
    },
    { isDemo: planet.isDemo, parTimeSeconds: level.parTimeSeconds },
  );
  // Best time and best score may come from different runs: cap at the best both allow, with every
  // enemy (and the boss) destroyed.
  const maxScore = calculateScore(
    record.bestCoins,
    record.bestTimeMs,
    level.parTimeSeconds,
    maxEnemyPoints(level),
  );
  return {
    ok: true,
    record: {
      bestStars: Math.min(record.bestStars, maxStars) as StarRating,
      bestTimeMs: record.bestTimeMs,
      bestCoins: record.bestCoins,
      bestScore: Math.min(record.bestScore, maxScore),
      completions: record.completions,
    },
  };
}
