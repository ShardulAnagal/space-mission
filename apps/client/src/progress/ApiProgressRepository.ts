import {
  applyRunResult,
  EMPTY_ENDLESS_STATS,
  usernameKey,
  type EndlessRunResponse,
  type EndlessRunSubmission,
  type EndlessStats,
  type ProgressResponse,
  type ProgressState,
  type RunOutcome,
  type RunResponse,
  type RunResult,
  type RunSubmission,
} from '@space-mission/shared';
import { isRetryable, type ApiClient } from '../lib/api';
import { applyEndlessLocally } from './endlessLocal';
import { MemoryStorage, type StorageLike } from './LocalStorageProgressRepository';
import { PendingRunQueue } from './PendingRunQueue';
import type {
  ProgressRepository,
  ProgressSnapshot,
  SaveEndlessResponse,
  SaveResultResponse,
} from './ProgressRepository';

interface CachedProgress {
  levels: ProgressState['levels'];
  wallet: number;
  /** Missing in caches written before Deep Space Run. */
  endless?: EndlessStats;
}

/**
 * Signed-in progress. The server validates every run and computes stars, score and coins.
 * If the server can't be reached, the run is queued (PendingRunQueue) and an optimistic result
 * is computed locally with the same shared rules; the queue is retried on the next load or the
 * next successful request. The last known progress is cached so the game opens offline too.
 */
export class ApiProgressRepository implements ProgressRepository {
  private readonly storage: StorageLike;
  private readonly queue: PendingRunQueue;
  /** Deep Space Runs finished offline, sent with the level runs. */
  private readonly endlessQueue: PendingRunQueue<EndlessRunSubmission>;
  private readonly cacheKey: string;
  private progress: CachedProgress | undefined;
  private offline = false;

  constructor(
    private readonly api: ApiClient,
    username: string,
    storage: StorageLike | null,
  ) {
    this.storage = storage ?? new MemoryStorage();
    const prefix = `space-mission:account:${usernameKey(username)}`;
    this.cacheKey = `${prefix}:progress`;
    this.queue = new PendingRunQueue(this.storage, `${prefix}:pending`);
    this.endlessQueue = new PendingRunQueue<EndlessRunSubmission>(
      this.storage,
      `${prefix}:pending-endless`,
    );
  }

  async load(): Promise<ProgressSnapshot> {
    try {
      await this.flushQueue();
      this.setProgress(await this.api.get<ProgressResponse>('/progress'));
      this.offline = false;
    } catch (error) {
      if (!isRetryable(error)) throw error;
      const cached = this.readCache();
      if (!cached) throw error;
      this.progress = cached;
      this.offline = true;
    }
    return this.snapshot();
  }

  async saveResult(run: RunResult): Promise<SaveResultResponse> {
    const current = this.current();
    if (!run.completed) {
      return { snapshot: this.snapshot(), outcome: applyRunResult(current, run) };
    }
    const submission: RunSubmission = {
      levelId: run.levelId,
      timeMs: Math.round(run.timeMs),
      collectedCoinIds: [...run.collectedCoinIds],
      destroyedEnemyIds: [...(run.destroyedEnemyIds ?? [])],
      hitsTaken: run.hitsTaken ?? 0,
      crashes: run.crashes ?? 0,
    };
    try {
      const response = await this.api.post<RunResponse>('/runs', submission);
      this.setProgress(response.progress);
      this.offline = false;
      void this.flushQueue().catch(() => undefined);
      const outcome: RunOutcome = {
        ...response.result,
        completed: true,
        progress: { levels: response.progress.levels },
      };
      return { snapshot: this.snapshot(), outcome };
    } catch (error) {
      if (!isRetryable(error)) throw error;
      // Offline: validate and score locally (throws for impossible runs), queue for the server.
      const outcome = applyRunResult(current, run);
      this.queue.add(submission);
      this.progress = {
        levels: outcome.progress.levels,
        wallet: (this.progress?.wallet ?? 0) + outcome.coinsBanked,
        endless: this.endless(),
      };
      this.writeCache();
      this.offline = true;
      return { snapshot: this.snapshot(), outcome };
    }
  }

  async saveEndlessRun(run: EndlessRunSubmission): Promise<SaveEndlessResponse> {
    try {
      const response = await this.api.post<EndlessRunResponse>('/endless/runs', run);
      this.setProgress(response.progress);
      this.offline = false;
      void this.flushQueue().catch(() => undefined);
      return {
        snapshot: this.snapshot(),
        outcome: { ...response.result, stats: response.progress.endless, queued: false },
      };
    } catch (error) {
      if (!isRetryable(error)) throw error;
      // Offline: check and apply locally (throws for impossible runs), queue for the server.
      // Coins are banked by the server when the run arrives (it knows today's total).
      const result = applyEndlessLocally(this.endless(), run);
      this.endlessQueue.add(run);
      this.progress = {
        levels: this.progress?.levels ?? {},
        wallet: this.progress?.wallet ?? 0,
        endless: result.stats,
      };
      this.writeCache();
      this.offline = true;
      return { snapshot: this.snapshot(), outcome: { ...result, coinsBanked: 0, queued: true } };
    }
  }

  reset(): Promise<ProgressSnapshot> {
    return Promise.reject(new Error('Account progress cannot be reset from the game.'));
  }

  /** Forgets this account's cached progress and queued runs on this device. */
  forgetLocalData(): void {
    this.queue.clear();
    this.endlessQueue.clear();
    try {
      this.storage.removeItem(this.cacheKey);
    } catch {
      // ignore
    }
  }

  /** Sends queued runs; the last accepted response becomes the current progress. */
  async flushQueue(): Promise<void> {
    if (this.queue.size > 0) {
      await this.queue.flush(async (submission) => {
        const response = await this.api.post<RunResponse>('/runs', submission);
        this.setProgress(response.progress);
      });
    }
    if (this.endlessQueue.size > 0) {
      await this.endlessQueue.flush(async (submission) => {
        const response = await this.api.post<EndlessRunResponse>('/endless/runs', submission);
        this.setProgress(response.progress);
      });
    }
  }

  private endless(): EndlessStats {
    return this.progress?.endless ?? EMPTY_ENDLESS_STATS;
  }

  private current(): ProgressState {
    return { levels: this.progress?.levels ?? {} };
  }

  private snapshot(): ProgressSnapshot {
    return {
      guestId: null,
      progress: this.current(),
      persistent: true,
      wallet: this.progress?.wallet ?? 0,
      endless: { ...this.endless() },
      pendingRuns: this.queue.size + this.endlessQueue.size,
      offline: this.offline,
    };
  }

  private setProgress(response: ProgressResponse): void {
    this.progress = {
      levels: response.levels,
      wallet: response.wallet,
      endless: response.endless ?? EMPTY_ENDLESS_STATS,
    };
    this.writeCache();
  }

  private readCache(): CachedProgress | undefined {
    try {
      const parsed = JSON.parse(
        this.storage.getItem(this.cacheKey) ?? 'null',
      ) as CachedProgress | null;
      return parsed && typeof parsed === 'object' && parsed.levels ? parsed : undefined;
    } catch {
      return undefined;
    }
  }

  private writeCache(): void {
    try {
      this.storage.setItem(this.cacheKey, JSON.stringify(this.progress));
    } catch {
      // ignore
    }
  }
}
