import { describe, expect, it } from 'vitest';
import { ApiError, NetworkError } from '../lib/api';
import { MemoryStorage } from './LocalStorageProgressRepository';
import { MAX_PENDING_RUNS, PendingRunQueue } from './PendingRunQueue';

const run = (timeMs: number) => ({ levelId: 'sol-earth', timeMs, collectedCoinIds: [] });

describe('PendingRunQueue', () => {
  it('persists runs in order', () => {
    const storage = new MemoryStorage();
    const queue = new PendingRunQueue(storage, 'q');
    queue.add(run(1));
    queue.add(run(2));
    expect(new PendingRunQueue(storage, 'q').list().map((p) => p.submission.timeMs)).toEqual([
      1, 2,
    ]);
  });

  it('flushes in order, stops while offline, and resumes later', async () => {
    const queue = new PendingRunQueue(new MemoryStorage(), 'q');
    [1, 2, 3].forEach((t) => queue.add(run(t)));
    const sent: number[] = [];
    let failAt = 2;
    const send = async (s: { timeMs: number }) => {
      if (s.timeMs === failAt) throw new NetworkError(new Error('offline'));
      sent.push(s.timeMs);
    };
    expect(await queue.flush(send)).toEqual({ sent: 1, dropped: 0, remaining: 2 });
    failAt = -1;
    expect(await queue.flush(send)).toEqual({ sent: 2, dropped: 0, remaining: 0 });
    expect(sent).toEqual([1, 2, 3]);
  });

  it('drops runs the server rejects instead of retrying them', async () => {
    const queue = new PendingRunQueue(new MemoryStorage(), 'q');
    queue.add(run(1));
    queue.add(run(2));
    const result = await queue.flush(async (s) => {
      if (s.timeMs === 1) throw new ApiError(422, 'TIME_TOO_FAST', 'nope');
    });
    expect(result).toEqual({ sent: 1, dropped: 1, remaining: 0 });
  });

  it('keeps server errors for later', async () => {
    const queue = new PendingRunQueue(new MemoryStorage(), 'q');
    queue.add(run(1));
    const result = await queue.flush(async () => {
      throw new ApiError(500, 'INTERNAL_ERROR', 'boom');
    });
    expect(result.remaining).toBe(1);
  });

  it('caps its size and survives corrupted storage', () => {
    const storage = new MemoryStorage();
    const queue = new PendingRunQueue(storage, 'q');
    for (let i = 0; i < MAX_PENDING_RUNS + 5; i++) queue.add(run(i));
    expect(queue.size).toBe(MAX_PENDING_RUNS);
    expect(queue.list()[0]?.submission.timeMs).toBe(5);
    storage.setItem('q', '{garbage');
    expect(queue.list()).toEqual([]);
  });
});
