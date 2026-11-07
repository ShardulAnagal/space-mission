/**
 * Where progress lives: LocalStorageProgressRepository for guests, ApiProgressRepository when
 * signed in (server-validated results). The app picks one at startup and after login/logout.
 */
import type { ProgressState, RunOutcome, RunResult } from '@space-mission/shared';

export interface ProgressSnapshot {
  /** Guest save UUID; null when signed in (the account owns the progress). */
  guestId: string | null;
  progress: ProgressState;
  /** Coins banked (guests: derived locally with the same rule as the server). */
  wallet: number;
  /** Runs finished while offline and not yet accepted by the server (accounts only). */
  pendingRuns: number;
  /** True when signed in but the server can't be reached (showing cached progress). */
  offline: boolean;
  /** False if progress cannot be stored (e.g. storage blocked); it then lasts for this tab only. */
  persistent: boolean;
  /** A message worth showing the player once, e.g. that a corrupted save was reset. */
  notice?: string;
}

export interface SaveResultResponse {
  snapshot: ProgressSnapshot;
  /** Stars, new bests and unlocks for this run (the server computes these in Phase 3). */
  outcome: RunOutcome;
}

export interface ProgressRepository {
  load(): Promise<ProgressSnapshot>;
  /** Records a finished run. Only completed runs change progress. */
  saveResult(run: RunResult): Promise<SaveResultResponse>;
  /** Deletes all progress (guest saves only; the guest id is kept). */
  reset(): Promise<ProgressSnapshot>;
}
