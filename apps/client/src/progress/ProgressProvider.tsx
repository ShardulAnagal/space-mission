import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { RunResult } from '@space-mission/shared';
import { readDevUnlockAll, writeDevUnlockAll } from './devSettings';
import { browserStorage, LocalStorageProgressRepository } from './LocalStorageProgressRepository';
import type { ProgressRepository, ProgressSnapshot } from './ProgressRepository';
import { ProgressContext, type ProgressContextValue } from './progressContext';

/** Guest mode: progress in this browser. Phase 3 swaps in an API repository when signed in. */
function createDefaultRepository(): ProgressRepository {
  return new LocalStorageProgressRepository({ storage: browserStorage() });
}

interface ProgressProviderProps {
  children: ReactNode;
  repository?: ProgressRepository;
}

/** Loads progress once and shares it (plus save/reset actions) with every screen. */
export function ProgressProvider({ children, repository }: ProgressProviderProps) {
  const [repo] = useState<ProgressRepository>(() => repository ?? createDefaultRepository());
  const [snapshot, setSnapshot] = useState<ProgressSnapshot | null>(null);
  const [unlockAll, setUnlockAllState] = useState(readDevUnlockAll);

  useEffect(() => {
    let cancelled = false;
    void repo.load().then((loaded) => {
      if (!cancelled) setSnapshot(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [repo]);

  const recordRun = useCallback(
    async (run: RunResult) => {
      const { snapshot: next, outcome } = await repo.saveResult(run);
      setSnapshot((previous) => ({
        ...next,
        ...(previous?.notice ? { notice: previous.notice } : {}),
      }));
      return outcome;
    },
    [repo],
  );

  const resetProgress = useCallback(async () => {
    setSnapshot(await repo.reset());
  }, [repo]);

  const setUnlockAll = useCallback((value: boolean) => {
    writeDevUnlockAll(value);
    setUnlockAllState(value);
  }, []);

  const dismissNotice = useCallback(() => {
    setSnapshot((previous) => {
      if (!previous) return previous;
      const { notice: _dismissed, ...rest } = previous;
      return rest;
    });
  }, []);

  const value = useMemo<ProgressContextValue | null>(
    () =>
      snapshot && {
        snapshot,
        unlockOptions: { unlockAll: import.meta.env.DEV && unlockAll },
        recordRun,
        resetProgress,
        setUnlockAll,
        dismissNotice,
      },
    [snapshot, unlockAll, recordRun, resetProgress, setUnlockAll, dismissNotice],
  );

  if (!value) return <div className="loading-screen">Loading…</div>;
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}
