/**
 * Local-only play statistics per level: attempts and crashes. Kept in their own storage key,
 * next to (not inside) the progress save, so the save format and the server are unchanged.
 * Used by the playtest "Copy my results" summary. No personal data: level ids and counts only.
 */
import type { StorageLike } from './LocalStorageProgressRepository';

export const PLAY_STATS_KEY = 'space-mission:play-stats';

export interface LevelPlayStats {
  /** Runs started (each "GO", including restarts with R and Retry). */
  attempts: number;
  /** Crashes across all runs (each one respawned the ship at a checkpoint). */
  crashes: number;
}

export type PlayStats = Record<string, LevelPlayStats>;

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;

/** Reads the stats; anything malformed is dropped rather than breaking the game. */
export function readPlayStats(storage: StorageLike | null): PlayStats {
  if (!storage) return {};
  try {
    const raw: unknown = JSON.parse(storage.getItem(PLAY_STATS_KEY) ?? '{}');
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
    const stats: PlayStats = {};
    for (const [levelId, value] of Object.entries(raw as Record<string, unknown>)) {
      const v = value as Partial<LevelPlayStats> | null;
      if (v && isCount(v.attempts) && isCount(v.crashes)) {
        stats[levelId] = { attempts: v.attempts, crashes: v.crashes };
      }
    }
    return stats;
  } catch {
    return {};
  }
}

function update(
  storage: StorageLike | null,
  levelId: string,
  change: (s: LevelPlayStats) => LevelPlayStats,
): void {
  if (!storage) return;
  const stats = readPlayStats(storage);
  stats[levelId] = change(stats[levelId] ?? { attempts: 0, crashes: 0 });
  try {
    storage.setItem(PLAY_STATS_KEY, JSON.stringify(stats));
  } catch {
    // Storage full or blocked: statistics are optional.
  }
}

export function recordAttempt(storage: StorageLike | null, levelId: string): void {
  update(storage, levelId, (s) => ({ ...s, attempts: s.attempts + 1 }));
}

export function recordCrash(storage: StorageLike | null, levelId: string): void {
  update(storage, levelId, (s) => ({ ...s, crashes: s.crashes + 1 }));
}

export function clearPlayStats(storage: StorageLike | null): void {
  try {
    storage?.removeItem(PLAY_STATS_KEY);
  } catch {
    // ignore
  }
}
