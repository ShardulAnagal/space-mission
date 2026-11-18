import {
  applyRunResult,
  usernameKey,
  type ProgressResponse,
  type ProgressState,
  type RunOutcome,
  type RunResponse,
  type RunResult,
  type RunSubmission,
} from '@space-mission/shared';
import { isRetryable, type ApiClient } from '../lib/api';
import { MemoryStorage, type StorageLike } from './LocalStorageProgressRepository';
import { PendingRunQueue } from './PendingRunQueue';
import type {
  ProgressRepository,
  ProgressSnapshot,
  SaveResultResponse,
} from './ProgressRepository';

interface CachedProgress {
  levels: ProgressState['levels'];
  wallet: number;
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
      };
      this.writeCache();
      this.offline = true;
      return { snapshot: this.snapshot(), outcome };
    }
  }

  reset(): Promise<ProgressSnapshot> {
    return Promise.reject(new Error('Account progress cannot be reset from the game.'));
  }

  /** Forgets this account's cached progress and queued runs on this device. */
  forgetLocalData(): void {
    this.queue.clear();
    try {
      this.storage.removeItem(this.cacheKey);
    } catch {
      // ignore
    }
  }

  /** Sends queued runs; the last accepted response becomes the current progress. */
  async flushQueue(): Promise<void> {
    if (this.queue.size === 0) return;
    await this.queue.flush(async (submission) => {
      const response = await this.api.post<RunResponse>('/runs', submission);
      this.setProgress(response.progress);
    });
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
      pendingRuns: this.queue.size,
      offline: this.offline,
    };
  }

  private setProgress(response: ProgressResponse): void {
    this.progress = { levels: response.levels, wallet: response.wallet };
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
