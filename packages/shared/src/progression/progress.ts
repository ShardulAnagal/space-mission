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
import { calculateStars, type RunResult } from './stars.js';

/** Best results on one level. Exists only once the level has been completed at least once. */
export interface LevelRecord {
  bestStars: StarRating;
  /** Fastest completed run, ms. */
  bestTimeMs: number;
  /** Most coins collected in a completed run (independent of the time). */
  bestCoins: number;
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
  run: { stars: StarRating; timeMs: number; coinsCollected: number },
): { record: LevelRecord; newBest: NewBest } {
  if (!previous) {
    return {
      record: {
        bestStars: run.stars,
        bestTimeMs: run.timeMs,
        bestCoins: run.coinsCollected,
        completions: 1,
      },
      newBest: { stars: true, time: true, coins: true },
    };
  }
  const newBest: NewBest = {
    stars: run.stars > previous.bestStars,
    time: run.timeMs < previous.bestTimeMs,
    coins: run.coinsCollected > previous.bestCoins,
  };
  return {
    record: {
      bestStars: newBest.stars ? run.stars : previous.bestStars,
      bestTimeMs: newBest.time ? run.timeMs : previous.bestTimeMs,
      bestCoins: newBest.coins ? run.coinsCollected : previous.bestCoins,
      completions: previous.completions + 1,
    },
    newBest,
  };
}

export interface RunOutcome {
  progress: ProgressState;
  stars: StarRating;
  completed: boolean;
  /** First time this level has been completed. */
  firstClear: boolean;
  /** Which bests this run improved (all false for a crash). */
  newBest: NewBest;
  /** Levels that became playable because of this run. */
  unlockedLevelIds: LevelId[];
  /** Star systems that became accessible because of this run. */
  unlockedSystemIds: StarSystemId[];
}

const NO_BEST: NewBest = { stars: false, time: false, coins: false };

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
 * Applies one run to the progress. Crashes change nothing. Throws for ids that are not playable
 * levels (the server will reject those in Phase 3; the client never sends them).
 */
export function applyRunResult(progress: ProgressState, run: RunResult): RunOutcome {
  const found = findPlanet(run.levelId);
  const level = getLevel(run.levelId);
  if (!found || !level || !isPlayable(found.planet)) {
    throw new Error(`"${run.levelId}" is not a playable level`);
  }
  if (!run.completed) {
    return {
      progress,
      stars: 0,
      completed: false,
      firstClear: false,
      newBest: NO_BEST,
      unlockedLevelIds: [],
      unlockedSystemIds: [],
    };
  }

  const coinsTotal = level.coins.length;
  const coinsCollected = Math.max(0, Math.min(coinsTotal, Math.floor(run.coinsCollected)));
  const timeMs = Math.max(0, run.timeMs);
  const stars = calculateStars(
    { completed: true, coinsCollected, coinsTotal, timeMs },
    { isDemo: found.planet.isDemo, parTimeSeconds: level.parTimeSeconds },
  );

  const previous = recordFor(progress, run.levelId);
  const { record, newBest } = mergeLevelRecord(previous, { stars, timeMs, coinsCollected });
  const next: ProgressState = { levels: { ...progress.levels, [run.levelId]: record } };

  const before = unlockedSnapshot(progress);
  const after = unlockedSnapshot(next);
  return {
    progress: next,
    stars,
    completed: true,
    firstClear: previous === undefined,
    newBest,
    unlockedLevelIds: [...after.levels].filter((id) => !before.levels.has(id)),
    unlockedSystemIds: [...after.systems].filter((id) => !before.systems.has(id)),
  };
}
