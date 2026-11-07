import { createContext, useContext } from 'react';
import type { RunOutcome, RunResult, UnlockOptions } from '@space-mission/shared';
import type { ProgressSnapshot } from './ProgressRepository';

export interface ProgressContextValue {
  snapshot: ProgressSnapshot;
  /** Pass to every unlock query (carries the dev "unlock everything" switch). */
  unlockOptions: UnlockOptions;
  recordRun: (run: RunResult) => Promise<RunOutcome>;
  resetProgress: () => Promise<void>;
  /** Development only. */
  setUnlockAll: (value: boolean) => void;
  dismissNotice: () => void;
}

export const ProgressContext = createContext<ProgressContextValue | null>(null);

export function useProgress(): ProgressContextValue {
  const value = useContext(ProgressContext);
  if (!value) throw new Error('useProgress must be used inside <ProgressProvider>');
  return value;
}
