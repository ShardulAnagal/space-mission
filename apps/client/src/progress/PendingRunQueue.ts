/**
 * Runs that a signed-in player finished while the server was unreachable. Kept in localStorage
 * (per account) and retried on the next launch or after the next successful request.
 * Validation rejections are dropped, never retried.
 */
import type { RunSubmission } from '@space-mission/shared';
import { isRetryable } from '../lib/api';
import type { StorageLike } from './LocalStorageProgressRepository';

export interface PendingRun<T = RunSubmission> {
  submission: T;
  queuedAt: string;
}

/** Cap so a long offline session can't grow storage without bound. */
export const MAX_PENDING_RUNS = 50;

export interface FlushResult {
  sent: number;
  dropped: number;
  remaining: number;
}

/** Also used for Deep Space Runs (`PendingRunQueue<EndlessRunSubmission>`). */
export class PendingRunQueue<T = RunSubmission> {
  private flushing: Promise<FlushResult> | undefined;

  constructor(
    private readonly storage: StorageLike,
    private readonly key: string,
  ) {}

  list(): PendingRun<T>[] {
    try {
      const parsed: unknown = JSON.parse(this.storage.getItem(this.key) ?? '[]');
      return Array.isArray(parsed) ? (parsed as PendingRun<T>[]) : [];
    } catch {
      return [];
    }
  }

  get size(): number {
    return this.list().length;
  }

  add(submission: T, now = new Date()): void {
    const runs = [...this.list(), { submission, queuedAt: now.toISOString() }];
    this.write(runs.slice(-MAX_PENDING_RUNS));
  }

  clear(): void {
    try {
      this.storage.removeItem(this.key);
    } catch {
      // ignore
    }
  }

  /**
   * Sends queued runs in order. Stops at the first retryable failure (still offline); drops
   * runs the server rejects. Concurrent calls share one flush.
   */
  flush(send: (submission: T) => Promise<void>): Promise<FlushResult> {
    this.flushing ??= this.doFlush(send).finally(() => {
      this.flushing = undefined;
    });
    return this.flushing;
  }

  private async doFlush(send: (submission: T) => Promise<void>): Promise<FlushResult> {
    let sent = 0;
    let dropped = 0;
    for (;;) {
      const [next] = this.list();
      if (!next) break;
      try {
        await send(next.submission);
        sent += 1;
      } catch (error) {
        if (isRetryable(error)) break;
        dropped += 1;
        console.warn('Dropping a queued run the server rejected', error);
      }
      this.write(this.list().slice(1));
    }
    return { sent, dropped, remaining: this.size };
  }

  private write(runs: PendingRun<T>[]): void {
    try {
      if (runs.length === 0) this.storage.removeItem(this.key);
      else this.storage.setItem(this.key, JSON.stringify(runs));
    } catch {
      // Storage blocked: queued runs only live as long as this call.
    }
  }
}
