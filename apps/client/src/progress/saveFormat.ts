/**
 * The guest save file: versioned JSON in localStorage.
 *
 * Loading never throws. Missing data gives a fresh save; old versions are migrated step by step;
 * corrupted or unreadable data falls back to a fresh save (the caller keeps a backup copy).
 * Individual bad level entries are dropped rather than discarding the whole save.
 */
import {
  calculateScore,
  EMPTY_ENDLESS_STATS,
  EMPTY_PROGRESS,
  type EndlessStats,
  getLevel,
  type LevelRecord,
  type ProgressState,
} from '@space-mission/shared';

export const CURRENT_SAVE_VERSION = 2;

export interface SaveFile {
  version: number;
  /** Random UUID identifying this browser's guest player (used to merge into an account in Phase 3). */
  guestId: string;
  /** ISO-8601 timestamps. */
  createdAt: string;
  updatedAt: string;
  progress: ProgressState;
  /**
   * Deep Space Run (added without a version bump: optional, absent until the first run, and
   * older saves read as "never played").
   */
  endless?: GuestEndless;
}

/** A guest's Deep Space Run data. */
export interface GuestEndless {
  stats: EndlessStats;
  /** Endless coins banked into this guest's wallet, all time. */
  coinsBanked: number;
  /** Local date (YYYY-MM-DD) of `bankedToday`, for the daily coin cap. */
  day: string;
  bankedToday: number;
}

export const EMPTY_GUEST_ENDLESS: GuestEndless = {
  stats: EMPTY_ENDLESS_STATS,
  coinsBanked: 0,
  day: '',
  bankedToday: 0,
};

/** YYYY-MM-DD in the player's own time zone. */
export function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Upgrades raw save data from version N to N + 1. Keyed by N. */
export type SaveMigration = (data: Record<string, unknown>) => Record<string, unknown>;

const isRecordObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * v1 → v2 (Phase 3): level records gain `bestScore`. Old saves never stored per-run scores, so
 * the best coins and best time are combined, which is an upper bound. The server caps merged
 * scores at that same bound, so this can't inflate a leaderboard.
 */
function addBestScore(data: Record<string, unknown>): Record<string, unknown> {
  const progress = isRecordObject(data.progress) ? data.progress : {};
  const levels = isRecordObject(progress.levels) ? progress.levels : {};
  const upgraded: Record<string, unknown> = {};
  for (const [id, raw] of Object.entries(levels)) {
    if (!isRecordObject(raw)) continue;
    const par = getLevel(id)?.parTimeSeconds;
    const coins = typeof raw.bestCoins === 'number' ? raw.bestCoins : 0;
    const time = typeof raw.bestTimeMs === 'number' ? raw.bestTimeMs : Infinity;
    upgraded[id] = { ...raw, bestScore: par === undefined ? 0 : calculateScore(coins, time, par) };
  }
  return { ...data, version: 2, progress: { ...progress, levels: upgraded } };
}

/**
 * Migration hook: entry N upgrades version N to N + 1. When the format changes, add an entry
 * and bump CURRENT_SAVE_VERSION.
 */
export const SAVE_MIGRATIONS: Readonly<Record<number, SaveMigration>> = {
  1: addBestScore,
};

export type LoadStatus =
  /** Read successfully at the current version. */
  | 'loaded'
  /** Read successfully after migrating from an older version. */
  | 'migrated'
  /** Nothing was stored: a fresh save was created. */
  | 'new'
  /** Stored data was unusable: a fresh save was created (see `problem`). */
  | 'recovered';

export interface LoadResult {
  save: SaveFile;
  status: LoadStatus;
  problem?: string;
}

export interface ParseOptions {
  now: () => Date;
  newGuestId: () => string;
  migrations?: Readonly<Record<number, SaveMigration>>;
  currentVersion?: number;
}

export function createSave(guestId: string, now: Date): SaveFile {
  const stamp = now.toISOString();
  return {
    version: CURRENT_SAVE_VERSION,
    guestId,
    createdAt: stamp,
    updatedAt: stamp,
    progress: EMPTY_PROGRESS,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNonNegativeNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

function sanitizeRecord(value: unknown): LevelRecord | undefined {
  if (!isRecord(value)) return undefined;
  const { bestStars, bestTimeMs, bestCoins, bestScore, completions } = value;
  if (bestStars !== 0 && bestStars !== 1 && bestStars !== 2 && bestStars !== 3) return undefined;
  if (!isNonNegativeNumber(bestTimeMs) || !isNonNegativeNumber(bestCoins)) return undefined;
  return {
    bestStars,
    bestTimeMs,
    bestCoins: Math.floor(bestCoins),
    bestScore: isNonNegativeNumber(bestScore) ? Math.floor(bestScore) : 0,
    completions: isNonNegativeNumber(completions) ? Math.max(1, Math.floor(completions)) : 1,
  };
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

/** A well-formed endless block, or undefined (bad data reads as "never played"). */
export function sanitizeEndless(value: unknown): GuestEndless | undefined {
  if (!isRecord(value) || !isRecord(value.stats)) return undefined;
  const { bestScore, bestDistanceM, furthestZone, runs } = value.stats;
  if (!isCount(bestScore) || !isCount(bestDistanceM) || !isCount(runs)) return undefined;
  if (typeof furthestZone !== 'number' || !Number.isInteger(furthestZone) || furthestZone < -1) {
    return undefined;
  }
  return {
    stats: { bestScore, bestDistanceM, furthestZone, runs },
    coinsBanked: isCount(value.coinsBanked) ? value.coinsBanked : 0,
    day: typeof value.day === 'string' ? value.day : '',
    bankedToday: isCount(value.bankedToday) ? value.bankedToday : 0,
  };
}

/** Keeps every well-formed level record and drops the rest. */
export function sanitizeProgress(value: unknown): ProgressState {
  if (!isRecord(value) || !isRecord(value.levels)) return EMPTY_PROGRESS;
  const levels: Record<string, LevelRecord> = {};
  for (const [id, raw] of Object.entries(value.levels)) {
    const record = sanitizeRecord(raw);
    if (record) levels[id] = record;
  }
  return { levels };
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Parses stored save text. Never throws. */
export function parseSave(raw: string | null, options: ParseOptions): LoadResult {
  const migrations = options.migrations ?? SAVE_MIGRATIONS;
  const currentVersion = options.currentVersion ?? CURRENT_SAVE_VERSION;
  const fresh = (): SaveFile => ({
    ...createSave(options.newGuestId(), options.now()),
    version: currentVersion,
  });
  const recovered = (problem: string): LoadResult => ({
    save: fresh(),
    status: 'recovered',
    problem,
  });

  if (raw === null || raw === '') return { save: fresh(), status: 'new' };

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return recovered('save data is not valid JSON');
  }
  if (!isRecord(data)) return recovered('save data is not an object');

  const version = data.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return recovered('save data has no valid version');
  }
  if (version > currentVersion) {
    return recovered(`save version ${version} is newer than this game (${currentVersion})`);
  }

  let migrated = data;
  for (let v = version; v < currentVersion; v++) {
    const migrate = migrations[v];
    if (!migrate) return recovered(`no migration from save version ${v}`);
    try {
      migrated = migrate(migrated);
    } catch {
      return recovered(`migration from save version ${v} failed`);
    }
  }

  const stamp = options.now().toISOString();
  const guestId =
    typeof migrated.guestId === 'string' && UUID_PATTERN.test(migrated.guestId)
      ? migrated.guestId
      : options.newGuestId();
  const save: SaveFile = {
    version: currentVersion,
    guestId,
    createdAt: typeof migrated.createdAt === 'string' ? migrated.createdAt : stamp,
    updatedAt: typeof migrated.updatedAt === 'string' ? migrated.updatedAt : stamp,
    progress: sanitizeProgress(migrated.progress),
  };
  const endless = sanitizeEndless(migrated.endless);
  if (endless) save.endless = endless;
  return { save, status: version === currentVersion ? 'loaded' : 'migrated' };
}

export function serializeSave(save: SaveFile): string {
  return JSON.stringify(save);
}
