import { describe, expect, it } from 'vitest';
import { getLevel } from '@space-mission/shared';
import {
  BACKUP_KEY,
  LocalStorageProgressRepository,
  MemoryStorage,
  SAVE_KEY,
  type StorageLike,
} from './LocalStorageProgressRepository';

const GUEST = '11111111-2222-4333-8444-555555555555';
const make = (storage: StorageLike | null) =>
  new LocalStorageProgressRepository({
    storage,
    now: () => new Date('2026-11-07T10:00:00Z'),
    newGuestId: () => GUEST,
  });

const mercuryRun = () => {
  const coinsTotal = getLevel('sol-mercury-demo')?.coins.length ?? 0;
  return {
    levelId: 'sol-mercury-demo',
    completed: true,
    coinsCollected: coinsTotal,
    coinsTotal,
    timeMs: 9000,
  };
};

describe('LocalStorageProgressRepository', () => {
  it('creates and stores a guest save on first load', async () => {
    const storage = new MemoryStorage();
    const snapshot = await make(storage).load();
    expect(snapshot.guestId).toBe(GUEST);
    expect(snapshot.persistent).toBe(true);
    expect(snapshot.notice).toBeUndefined();
    expect(JSON.parse(storage.getItem(SAVE_KEY) ?? '{}')).toMatchObject({
      version: 1,
      guestId: GUEST,
    });
  });

  it('saves results and reads them back in a new session', async () => {
    const storage = new MemoryStorage();
    const { outcome, snapshot } = await make(storage).saveResult(mercuryRun());
    expect(outcome.firstClear).toBe(true);
    expect(outcome.unlockedLevelIds).toEqual(['sol-venus-demo']);
    expect(snapshot.progress.levels['sol-mercury-demo']?.completions).toBe(1);

    const reloaded = await make(storage).load();
    expect(reloaded.progress.levels['sol-mercury-demo']?.bestTimeMs).toBe(9000);
  });

  it('does not write anything for a crash', async () => {
    const storage = new MemoryStorage();
    const repo = make(storage);
    await repo.load();
    const before = storage.getItem(SAVE_KEY);
    await repo.saveResult({ ...mercuryRun(), completed: false });
    expect(storage.getItem(SAVE_KEY)).toBe(before);
  });

  it('backs up corrupted data, starts fresh and tells the player', async () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, '{definitely not json');
    const snapshot = await make(storage).load();
    expect(snapshot.notice).toContain('could not be read');
    expect(snapshot.progress.levels).toEqual({});
    expect(storage.getItem(BACKUP_KEY)).toBe('{definitely not json');
    expect(JSON.parse(storage.getItem(SAVE_KEY) ?? '{}').version).toBe(1);
  });

  it('repeats the recovery notice if load is called again (React StrictMode loads twice)', async () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, '{broken');
    const repo = make(storage);
    await repo.load();
    expect((await repo.load()).notice).toContain('could not be read');
    expect(storage.getItem(BACKUP_KEY)).toBe('{broken');
  });

  it('resets progress but keeps the guest id', async () => {
    const storage = new MemoryStorage();
    const repo = make(storage);
    await repo.saveResult(mercuryRun());
    const snapshot = await repo.reset();
    expect(snapshot.progress.levels).toEqual({});
    expect(snapshot.guestId).toBe(GUEST);
    expect((await make(storage).load()).progress.levels).toEqual({});
  });

  it('keeps working in memory when storage is unavailable', async () => {
    const repo = make(null);
    const { snapshot } = await repo.saveResult(mercuryRun());
    expect(snapshot.persistent).toBe(false);
    expect(snapshot.progress.levels['sol-mercury-demo']).toBeDefined();
  });

  it('keeps working when storage throws on write (e.g. quota exceeded)', async () => {
    const failing: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => undefined,
    };
    const repo = make(failing);
    const { snapshot } = await repo.saveResult(mercuryRun());
    expect(snapshot.persistent).toBe(false);
    expect(snapshot.progress.levels['sol-mercury-demo']).toBeDefined();
  });

  it('rejects results for levels that cannot be played', async () => {
    await expect(
      make(new MemoryStorage()).saveResult({ ...mercuryRun(), levelId: 'hr8799-d' }),
    ).rejects.toThrow();
  });
});
