/**
 * Progression rules: best results per level, and what is unlocked. Everything here is pure and
 * derived from (progress, catalogue), so unlocks are never stored and can never drift out of sync.
 */
import { getStarSystems } from '../catalogueQueries.js';
import { getLevel } from '../levels/registry.js';
import {
  MAX_STARS_PER_LEVEL,
  type LevelId,
  type Planet,
  type StarRating,
  type StarSystem,
  type StarSystemId,
} from '../types.js';
import type { RunResult } from './stars.js';
import {
  ResultValidationError,
  validateCompletedRun,
  validateGuestRecord,
  type ResultRejection,
} from './validation.js';

/** Best results on one level. Exists only once the level has been completed at least once. */
export interface LevelRecord {
  bestStars: StarRating;
  /** Fastest completed run, ms. */
  bestTimeMs: number;
  /** Most coins collected in a completed run (independent of the time). */
  bestCoins: number;
  /** Highest leaderboard score in a single completed run (see `calculateScore`). */
  bestScore: number;
  /** Number of completed runs. */
  completions: number;
}

/** A player's progress: their best record for every completed level. */
export interface ProgressState {
  levels: Readonly<Record<LevelId, LevelRecord>>;
}

export const EMPTY_PROGRESS: ProgressState = { levels: {} };

export interface UnlockOptions {
  /** Development tool: treat every MVP level and system as unlocked. */
  unlockAll?: boolean;
}

export type LevelStatus = 'locked' | 'unlocked' | 'completed' | 'coming-soon';

export interface NewBest {
  stars: boolean;
  time: boolean;
  coins: boolean;
  score: boolean;
}

// ── Catalogue helpers ────────────────────────────────────────────────────────

/** A planet is playable when it is in the MVP and has a level definition. */
export function isPlayable(planet: Planet): boolean {
  return planet.inMvp && getLevel(planet.id) !== undefined;
}

/** Playable planets of a system, in play order. */
export function playablePlanets(system: StarSystem): Planet[] {
  return system.planets.filter(isPlayable);
}

/** Every playable planet across the galaxy, in global play order. */
export function allPlayablePlanets(): Planet[] {
  return getStarSystems().flatMap(playablePlanets);
}

function findPlanet(levelId: LevelId): { planet: Planet; system: StarSystem } | undefined {
  for (const system of getStarSystems()) {
    const planet = system.planets.find((p) => p.id === levelId);
    if (planet) return { planet, system };
  }
  return undefined;
}

/** The playable level after this one in global order (crossing into the next system), if any. */
export function nextPlayableAfter(levelId: LevelId): Planet | undefined {
  const all = allPlayablePlanets();
  const index = all.findIndex((p) => p.id === levelId);
  return index >= 0 ? all[index + 1] : undefined;
}

// ── Stars ────────────────────────────────────────────────────────────────────

function recordFor(progress: ProgressState, id: LevelId): LevelRecord | undefined {
  return Object.hasOwn(progress.levels, id) ? progress.levels[id] : undefined;
}

/** Stars currently held on a level (0 if not completed). */
export function levelStars(progress: ProgressState, id: LevelId): StarRating {
  return recordFor(progress, id)?.bestStars ?? 0;
}

/** Stars earned in one system (playable, non-demo levels only). */
export function systemStarsEarned(progress: ProgressState, system: StarSystem): number {
  return playablePlanets(system)
    .filter((p) => !p.isDemo)
    .reduce((sum, p) => sum + levelStars(progress, p.id), 0);
}

/** Stars obtainable in one system right now (3 per playable, non-demo level). */
export function systemStarsAvailable(system: StarSystem): number {
  return playablePlanets(system).filter((p) => !p.isDemo).length * MAX_STARS_PER_LEVEL;
}

/** Stars available across the whole galaxy (every playable, star-earning level × 3). */
export function galaxyStarsAvailable(): number {
  return getStarSystems().reduce((sum, system) => sum + systemStarsAvailable(system), 0);
}

/** The galaxy's last stage in play order (Kepler-90 h): its first clear completes the Milky Way. */
export function milkyWayFinaleId(): LevelId | undefined {
  return allPlayablePlanets().at(-1)?.id;
}

/**
 * True when this run completed the Milky Way: the first ever clear of its last stage. Derived
 * from the run's outcome (which compares against the save), so the celebration shows exactly
 * once per save, for guests and accounts alike, online or offline, with nothing extra stored.
 */
export function completesMilkyWay(levelId: LevelId, outcome: RunOutcome | null): boolean {
  return outcome !== null && outcome.firstClear && levelId === milkyWayFinaleId();
}

/** Total stars across the galaxy. Only catalogue levels count (stale ids in a save are ignored). */
export function totalStars(progress: ProgressState): number {
  return getStarSystems().reduce((sum, system) => sum + systemStarsEarned(progress, system), 0);
}

// ── Unlocks ──────────────────────────────────────────────────────────────────

export interface SystemStatus {
  system: StarSystem;
  unlocked: boolean;
  starsEarned: number;
  starsAvailable: number;
  /** Stars still needed to meet `starsRequiredToUnlock` (0 if met). */
  starsMissing: number;
  /** The previous system, if its playable levels are not all completed yet. */
  previousSystemIncomplete: StarSystem | undefined;
  levelsCompleted: number;
  levelsPlayable: number;
}

/** Whether every playable level of a system has been completed. */
export function isSystemCompleted(progress: ProgressState, system: StarSystem): boolean {
  return playablePlanets(system).every((p) => recordFor(progress, p.id) !== undefined);
}

export function getSystemStatus(
  progress: ProgressState,
  system: StarSystem,
  options: UnlockOptions = {},
): SystemStatus {
  const systems = getStarSystems();
  const index = systems.findIndex((s) => s.id === system.id);
  const previous = index > 0 ? systems[index - 1] : undefined;
  const starsMissing = Math.max(0, system.starsRequiredToUnlock - totalStars(progress));
  const previousSystemIncomplete =
    previous && !isSystemCompleted(progress, previous) ? previous : undefined;
  const playable = playablePlanets(system);
  return {
    system,
    unlocked:
      options.unlockAll === true ||
      index === 0 ||
      (starsMissing === 0 && previousSystemIncomplete === undefined),
    starsEarned: systemStarsEarned(progress, system),
    starsAvailable: systemStarsAvailable(system),
    starsMissing,
    previousSystemIncomplete,
    levelsCompleted: playable.filter((p) => recordFor(progress, p.id) !== undefined).length,
    levelsPlayable: playable.length,
  };
}

export function isSystemUnlocked(
  progress: ProgressState,
  system: StarSystem,
  options: UnlockOptions = {},
): boolean {
  return getSystemStatus(progress, system, options).unlocked;
}

/**
 * A level's state on the system map.
 * - coming-soon: not in the MVP (or no level yet); never playable.
 * - completed: finished at least once.
 * - unlocked: the first playable level of an unlocked system, or the previous one is completed.
 *   (This rule also gives the training chain: Mercury → Venus → Earth.)
 * - locked: otherwise.
 */
export function getLevelStatus(
  progress: ProgressState,
  planet: Planet,
  options: UnlockOptions = {},
): LevelStatus {
  if (!isPlayable(planet)) return 'coming-soon';
  if (recordFor(progress, planet.id)) return 'completed';
  if (options.unlockAll) return 'unlocked';

  const found = findPlanet(planet.id);
  if (!found || !isSystemUnlocked(progress, found.system)) return 'locked';
  const playable = playablePlanets(found.system);
  const index = playable.findIndex((p) => p.id === planet.id);
  const previous = index > 0 ? playable[index - 1] : undefined;
  if (!previous) return 'unlocked';
  return recordFor(progress, previous.id) ? 'unlocked' : 'locked';
}

/** Whether a level can be launched right now. */
export function canPlay(progress: ProgressState, levelId: LevelId, options: UnlockOptions = {}) {
  const found = findPlanet(levelId);
  if (!found) return false;
  const status = getLevelStatus(progress, found.planet, options);
  return status === 'unlocked' || status === 'completed';
}

// ── Recording results ────────────────────────────────────────────────────────

/**
 * Merges a completed run into a level's record. Each best is tracked separately: a slower run
 * with more coins still raises `bestCoins`, and a faster run with fewer coins still lowers
 * `bestTimeMs`. Stars only ever go up.
 */
export function mergeLevelRecord(
  previous: LevelRecord | undefined,
  run: { stars: StarRating; timeMs: number; coinsCollected: number; score: number },
): { record: LevelRecord; newBest: NewBest } {
  if (!previous) {
    return {
      record: {
        bestStars: run.stars,
        bestTimeMs: run.timeMs,
        bestCoins: run.coinsCollected,
        bestScore: run.score,
        completions: 1,
      },
      newBest: { stars: true, time: true, coins: true, score: true },
    };
  }
  const newBest: NewBest = {
    stars: run.stars > previous.bestStars,
    time: run.timeMs < previous.bestTimeMs,
    coins: run.coinsCollected > previous.bestCoins,
    score: run.score > previous.bestScore,
  };
  return {
    record: {
      bestStars: newBest.stars ? run.stars : previous.bestStars,
      bestTimeMs: newBest.time ? run.timeMs : previous.bestTimeMs,
      bestCoins: newBest.coins ? run.coinsCollected : previous.bestCoins,
      bestScore: newBest.score ? run.score : previous.bestScore,
      completions: previous.completions + 1,
    },
    newBest,
  };
}

/**
 * Wallet rule: coins are banked only when a level's best coin count improves, by the
 * improvement. Replaying a level can never bank the same coins twice.
 */
export function coinsToBank(previousBestCoins: number, newBestCoins: number): number {
  return Math.max(0, newBestCoins - previousBestCoins);
}

/**
 * Coins a player has banked in total. Because banking telescopes, this is simply the sum of
 * best coin counts (before any future shop spending). Guests see this as their wallet.
 */
export function walletFromProgress(progress: ProgressState): number {
  return Object.values(progress.levels).reduce((sum, record) => sum + record.bestCoins, 0);
}

export interface RunOutcome {
  progress: ProgressState;
  stars: StarRating;
  completed: boolean;
  /** First time this level has been completed. */
  firstClear: boolean;
  /** Which bests this run improved (all false for a crash). */
  newBest: NewBest;
  /** Leaderboard score of this run (0 for a crash). */
  score: number;
  /** Coins added to the wallet (only when the best coin count improved). */
  coinsBanked: number;
  /** Levels that became playable because of this run. */
  unlockedLevelIds: LevelId[];
  /** Star systems that became accessible because of this run. */
  unlockedSystemIds: StarSystemId[];
}

const NO_BEST: NewBest = { stars: false, time: false, coins: false, score: false };

function unlockedSnapshot(progress: ProgressState) {
  const systems = new Set(
    getStarSystems()
      .filter((s) => isSystemUnlocked(progress, s))
      .map((s) => s.id),
  );
  const levels = new Set(
    allPlayablePlanets()
      .filter((p) => getLevelStatus(progress, p) !== 'locked')
      .map((p) => p.id),
  );
  return { systems, levels };
}

/**
 * Applies one run to the progress. Crashes change nothing. Completed runs are validated against
 * the level data first (throws ResultValidationError); unlock order is the caller's concern.
 */
export function applyRunResult(progress: ProgressState, run: RunResult): RunOutcome {
  const found = findPlanet(run.levelId);
  if (!found || !isPlayable(found.planet)) {
    throw new ResultValidationError(found ? 'LEVEL_NOT_PLAYABLE' : 'UNKNOWN_LEVEL');
  }
  if (!run.completed) {
    return {
      progress,
      stars: 0,
      score: 0,
      coinsBanked: 0,
      completed: false,
      firstClear: false,
      newBest: NO_BEST,
      unlockedLevelIds: [],
      unlockedSystemIds: [],
    };
  }

  const check = validateCompletedRun(run);
  if (!check.ok) throw new ResultValidationError(check.code);
  const { stars, score, coinsCollected } = check;
  const timeMs = run.timeMs;

  const previous = recordFor(progress, run.levelId);
  const { record, newBest } = mergeLevelRecord(previous, { stars, timeMs, coinsCollected, score });
  const next: ProgressState = { levels: { ...progress.levels, [run.levelId]: record } };

  const before = unlockedSnapshot(progress);
  const after = unlockedSnapshot(next);
  return {
    progress: next,
    stars,
    score,
    coinsBanked: coinsToBank(previous?.bestCoins ?? 0, record.bestCoins),
    completed: true,
    firstClear: previous === undefined,
    newBest,
    unlockedLevelIds: [...after.levels].filter((id) => !before.levels.has(id)),
    unlockedSystemIds: [...after.systems].filter((id) => !before.systems.has(id)),
  };
}

export interface GuestMergeResult {
  progress: ProgressState;
  /** Per level: the merged record and the coins banked by the merge. */
  changes: { levelId: LevelId; record: LevelRecord; coinsBanked: number }[];
  rejected: { levelId: LevelId; code: ResultRejection }[];
  coinsBanked: number;
}

/**
 * Merges a guest's records into an account's progress: every guest record is validated
 * (`validateGuestRecord`), then each best is merged best-of. Completions are added. Coins are
 * banked by best-coin improvement only, so nothing is double counted. Unlock order is not
 * checked (guest unlocks used the same shared rules); impossible results are rejected.
 */
export function mergeGuestProgress(
  account: ProgressState,
  guest: Readonly<Record<LevelId, LevelRecord>>,
): GuestMergeResult {
  const levels: Record<LevelId, LevelRecord> = { ...account.levels };
  const changes: GuestMergeResult['changes'] = [];
  const rejected: GuestMergeResult['rejected'] = [];
  for (const [levelId, raw] of Object.entries(guest)) {
    const check = validateGuestRecord(levelId, raw);
    if (!check.ok) {
      rejected.push({ levelId, code: check.code });
      continue;
    }
    const g = check.record;
    const a = recordFor(account, levelId);
    const record: LevelRecord = a
      ? {
          bestStars: Math.max(a.bestStars, g.bestStars) as StarRating,
          bestTimeMs: Math.min(a.bestTimeMs, g.bestTimeMs),
          bestCoins: Math.max(a.bestCoins, g.bestCoins),
          bestScore: Math.max(a.bestScore, g.bestScore),
          completions: a.completions + g.completions,
        }
      : g;
    levels[levelId] = record;
    changes.push({
      levelId,
      record,
      coinsBanked: coinsToBank(a?.bestCoins ?? 0, record.bestCoins),
    });
  }
  return {
    progress: { levels },
    changes,
    rejected,
    coinsBanked: changes.reduce((sum, c) => sum + c.coinsBanked, 0),
  };
}
