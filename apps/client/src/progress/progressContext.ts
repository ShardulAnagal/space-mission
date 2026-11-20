import { createContext, useContext } from 'react';
import type {
  EndlessRunSubmission,
  PublicUser,
  RunOutcome,
  RunResult,
  UnlockOptions,
} from '@space-mission/shared';
import type { LockState } from '../settings/progressionLocks';
import type { EndlessOutcome, ProgressSnapshot } from './ProgressRepository';

export interface ProgressContextValue {
  snapshot: ProgressSnapshot;
  /** The signed-in player, or null in guest mode. */
  account: PublicUser | null;
  /** Pass to every unlock query (carries the dev "unlock everything" switch). */
  unlockOptions: UnlockOptions;
  /** Review mode: PROGRESSION_LOCKS_ENABLED is false, so every MVP level is open. */
  reviewMode: boolean;
  /** Development builds only: client and server lock settings disagree. */
  locksMismatch: LockState['mismatch'];
  recordRun: (run: RunResult) => Promise<RunOutcome>;
  /** Saves a finished Deep Space Run (bests, coins; sent to the server when signed in). */
  recordEndlessRun: (run: EndlessRunSubmission) => Promise<EndlessOutcome>;
  /** Guest saves only. */
  resetProgress: () => Promise<void>;
  /** Signs in, merges any local guest progress into the account, then uses the account. */
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  /** Signs out and returns to guest mode with a fresh local save. */
  logout: () => Promise<void>;
  /** Permanently deletes the signed-in account (needs the password), then acts like logout. */
  deleteAccount: (password: string) => Promise<void>;
  /** Development only. */
  setUnlockAll: (value: boolean) => void;
  /** One-off messages (save recovered, guest progress merged, …). */
  notice: string | undefined;
  dismissNotice: () => void;
}

export const ProgressContext = createContext<ProgressContextValue | null>(null);

export function useProgress(): ProgressContextValue {
  const value = useContext(ProgressContext);
  if (!value) throw new Error('useProgress must be used inside <ProgressProvider>');
  return value;
}
