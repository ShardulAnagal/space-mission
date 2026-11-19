import { describe, expect, it } from 'vitest';
import { getLevel } from '@space-mission/shared';
import {
  archiveKey,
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

const mercuryRun = () => ({
  levelId: 'sol-mercury-demo',
  completed: true,
  collectedCoinIds: getLevel('sol-mercury-demo')?.coins.map((c) => c.id) ?? [],
  timeMs: 9000,
});

describe('LocalStorageProgressRepository', () => {
  it('creates and stores a guest save on first load', async () => {
    const storage = new MemoryStorage();
    const snapshot = await make(storage).load();
    expect(snapshot.guestId).toBe(GUEST);
    expect(snapshot.persistent).toBe(true);
    expect(snapshot.notice).toBeUndefined();
    expect(JSON.parse(storage.getItem(SAVE_KEY) ?? '{}')).toMatchObject({
      version: 2,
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
    expect(JSON.parse(storage.getItem(SAVE_KEY) ?? '{}').version).toBe(2);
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

  it('derives the guest wallet from best coin counts', async () => {
    const { snapshot } = await make(new MemoryStorage()).saveResult(mercuryRun());
    expect(snapshot.wallet).toBe(9);
    expect(snapshot.pendingRuns).toBe(0);
  });

  it('exports guest progress for merging, then archives it so the next guest starts fresh', async () => {
    const storage = new MemoryStorage();
    const repo = make(storage);
    expect(repo.guestExport()).toBeNull(); // nothing to merge yet
    await repo.saveResult(mercuryRun());
    const exported = repo.guestExport();
    expect(exported?.guestId).toBe(GUEST);
    expect(Object.keys(exported?.levels ?? {})).toEqual(['sol-mercury-demo']);

    repo.archive();
    expect(storage.getItem(SAVE_KEY)).toBeNull();
    expect(storage.getItem(archiveKey(GUEST))).toContain('sol-mercury-demo');
    const fresh = new LocalStorageProgressRepository({
      storage,
      newGuestId: () => '99999999-2222-4333-8444-555555555555',
    });
    const snapshot = await fresh.load();
    expect(snapshot.progress.levels).toEqual({});
    expect(snapshot.guestId).toBe('99999999-2222-4333-8444-555555555555');
  });

  it('refuses impossible runs (same validation as the server)', async () => {
    await expect(
      make(new MemoryStorage()).saveResult({ ...mercuryRun(), timeMs: 100 }),
    ).rejects.toThrow('faster than humanly possible');
  });

  it('rejects results for levels that cannot be played', async () => {
    await expect(
      make(new MemoryStorage()).saveResult({ ...mercuryRun(), levelId: 'kepler90-h' }),
    ).rejects.toThrow();
  });
});
