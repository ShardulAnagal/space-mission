/**
 * The guest save file: versioned JSON in localStorage.
 *
 * Loading never throws. Missing data gives a fresh save; old versions are migrated step by step;
 * corrupted or unreadable data falls back to a fresh save (the caller keeps a backup copy).
 * Individual bad level entries are dropped rather than discarding the whole save.
 */
import { EMPTY_PROGRESS, type LevelRecord, type ProgressState } from '@space-mission/shared';

export const CURRENT_SAVE_VERSION = 1;

export interface SaveFile {
  version: number;
  /** Random UUID identifying this browser's guest player (used to merge into an account in Phase 3). */
  guestId: string;
  /** ISO-8601 timestamps. */
  createdAt: string;
  updatedAt: string;
  progress: ProgressState;
}

/** Upgrades raw save data from version N to N + 1. Keyed by N. */
export type SaveMigration = (data: Record<string, unknown>) => Record<string, unknown>;

/**
 * Migration hook. Add an entry here whenever the format changes, e.g.
 * `1: (old) => ({ ...old, version: 2, settings: {} })`, then bump CURRENT_SAVE_VERSION.
 */
export const SAVE_MIGRATIONS: Readonly<Record<number, SaveMigration>> = {};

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
  const { bestStars, bestTimeMs, bestCoins, completions } = value;
  if (bestStars !== 0 && bestStars !== 1 && bestStars !== 2 && bestStars !== 3) return undefined;
  if (!isNonNegativeNumber(bestTimeMs) || !isNonNegativeNumber(bestCoins)) return undefined;
  return {
    bestStars,
    bestTimeMs,
    bestCoins: Math.floor(bestCoins),
    completions: isNonNegativeNumber(completions) ? Math.max(1, Math.floor(completions)) : 1,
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
  return { save, status: version === currentVersion ? 'loaded' : 'migrated' };
}

export function serializeSave(save: SaveFile): string {
  return JSON.stringify(save);
}
