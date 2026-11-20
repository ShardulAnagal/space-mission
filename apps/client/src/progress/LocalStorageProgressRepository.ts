import {
  applyRunResult,
  walletFromProgress,
  type EndlessRunSubmission,
  type EndlessStats,
  type LevelRecord,
  type RunResult,
} from '@space-mission/shared';
import { applyEndlessLocally, bankGuestEndlessCoins } from './endlessLocal';
import { newGuestId } from './guestId';
import type {
  ProgressRepository,
  ProgressSnapshot,
  SaveEndlessResponse,
  SaveResultResponse,
} from './ProgressRepository';
import {
  createSave,
  EMPTY_GUEST_ENDLESS,
  parseSave,
  serializeSave,
  type ParseOptions,
  type SaveFile,
} from './saveFormat';

/** The subset of the Web Storage API the repository needs (lets tests pass an in-memory store). */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const SAVE_KEY = 'space-mission:save';
/** Where unreadable save data is copied before being replaced, so it is never silently lost. */
export const BACKUP_KEY = 'space-mission:save:backup';
/** Where a guest save is kept (as a backup, unused) after being merged into an account. */
export const archiveKey = (guestId: string) => `space-mission:save:merged:${guestId}`;

/** Simple in-memory storage, used when localStorage is unavailable. */
export class MemoryStorage implements StorageLike {
  private readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
}

/** window.localStorage, or null if the browser blocks it (accessing it can throw). */
export function browserStorage(): StorageLike | null {
  try {
    const storage = window.localStorage;
    const probe = '__space-mission-probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

export interface LocalRepositoryOptions extends Partial<ParseOptions> {
  storage: StorageLike | null;
}

/** Guest-mode progress stored in the browser. */
export class LocalStorageProgressRepository implements ProgressRepository {
  private readonly storage: StorageLike;
  private persistent: boolean;
  private readonly parseOptions: ParseOptions;
  private save: SaveFile | undefined;
  /** Notice from the first load, repeated by later loads (React may load twice in dev). */
  private loadNotice: string | undefined;

  constructor(options: LocalRepositoryOptions) {
    this.storage = options.storage ?? new MemoryStorage();
    this.persistent = options.storage !== null;
    this.parseOptions = {
      now: options.now ?? (() => new Date()),
      newGuestId: options.newGuestId ?? newGuestId,
      ...(options.migrations ? { migrations: options.migrations } : {}),
      ...(options.currentVersion ? { currentVersion: options.currentVersion } : {}),
    };
  }

  load(): Promise<ProgressSnapshot> {
    return Promise.resolve(this.loadSync());
  }

  saveResult(run: RunResult): Promise<SaveResultResponse> {
    try {
      const current = this.save ?? this.loadSave().save;
      const outcome = applyRunResult(current.progress, run);
      if (outcome.progress !== current.progress) {
        this.write({
          ...current,
          progress: outcome.progress,
          updatedAt: this.parseOptions.now().toISOString(),
        });
      }
      return Promise.resolve({ snapshot: this.snapshot(), outcome });
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
  }

  saveEndlessRun(run: EndlessRunSubmission): Promise<SaveEndlessResponse> {
    try {
      const current = this.save ?? this.loadSave().save;
      const before = current.endless ?? EMPTY_GUEST_ENDLESS;
      const result = applyEndlessLocally(before.stats, run);
      const now = this.parseOptions.now();
      const bank = bankGuestEndlessCoins({ ...before, stats: result.stats }, result.coins, now);
      this.write({ ...current, endless: bank.endless, updatedAt: now.toISOString() });
      return Promise.resolve({
        snapshot: this.snapshot(),
        outcome: { ...result, coinsBanked: bank.banked, queued: false },
      });
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
  }

  reset(): Promise<ProgressSnapshot> {
    const guestId = (this.save ?? this.loadSave().save).guestId;
    this.write(createSave(guestId, this.parseOptions.now()));
    return Promise.resolve(this.snapshot());
  }

  /** The stored guest progress to merge into an account, or null if there is nothing to merge. */
  guestExport(): {
    guestId: string;
    levels: Record<string, LevelRecord>;
    endless?: { stats: EndlessStats; coins: number };
  } | null {
    const raw = this.read(SAVE_KEY);
    if (raw === null) return null;
    const { save } = parseSave(raw, this.parseOptions);
    const endless = save.endless && save.endless.stats.runs > 0 ? save.endless : undefined;
    if (Object.keys(save.progress.levels).length === 0 && !endless) return null;
    return {
      guestId: save.guestId,
      levels: { ...save.progress.levels },
      ...(endless ? { endless: { stats: { ...endless.stats }, coins: endless.coinsBanked } } : {}),
    };
  }

  /**
   * Stops using the current guest save: it is copied to an archive key (kept as a backup) and
   * removed, so the next guest session starts fresh with a new guest id.
   */
  archive(): void {
    const raw = this.read(SAVE_KEY);
    if (raw !== null) {
      const { save } = parseSave(raw, this.parseOptions);
      this.writeRaw(archiveKey(save.guestId), raw);
    }
    try {
      this.storage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    this.save = undefined;
    this.loadNotice = undefined;
  }

  private loadSync(): ProgressSnapshot {
    if (!this.save) this.loadNotice = this.loadSave().notice;
    const notice = this.loadNotice;
    return { ...this.snapshot(), ...(notice ? { notice } : {}) };
  }

  private loadSave(): { save: SaveFile; notice?: string } {
    const raw = this.read(SAVE_KEY);
    const result = parseSave(raw, this.parseOptions);
    let notice: string | undefined;
    if (result.status === 'recovered' && raw !== null) {
      this.writeRaw(BACKUP_KEY, raw);
      notice = `Your saved progress could not be read (${result.problem ?? 'unknown problem'}), so a new save was started. A copy of the old data was kept.`;
    }
    if (result.status === 'loaded') {
      this.save = result.save;
    } else {
      this.write(result.save);
    }
    return notice ? { save: result.save, notice } : { save: result.save };
  }

  private snapshot(): ProgressSnapshot {
    const save = this.save ?? createSave('', this.parseOptions.now());
    return {
      guestId: save.guestId,
      progress: save.progress,
      persistent: this.persistent,
      wallet: walletFromProgress(save.progress) + (save.endless?.coinsBanked ?? 0),
      endless: { ...(save.endless ?? EMPTY_GUEST_ENDLESS).stats },
      pendingRuns: 0,
      offline: false,
    };
  }

  private read(key: string): string | null {
    try {
      return this.storage.getItem(key);
    } catch {
      this.persistent = false;
      return null;
    }
  }

  private write(save: SaveFile): void {
    this.save = save;
    this.writeRaw(SAVE_KEY, serializeSave(save));
  }

  private writeRaw(key: string, value: string): void {
    try {
      this.storage.setItem(key, value);
    } catch {
      // Quota exceeded or storage blocked: keep playing from memory.
      this.persistent = false;
    }
  }
}
