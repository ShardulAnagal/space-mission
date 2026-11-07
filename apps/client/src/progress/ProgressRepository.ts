/**
 * Where progress lives. Guest mode uses LocalStorageProgressRepository; Phase 3 adds an API
 * implementation (server-validated results, guest-to-account merge) behind this same interface.
 * Methods are async so a network implementation fits without changing callers.
 */
import type { ProgressState, RunOutcome, RunResult } from '@space-mission/shared';

export interface ProgressSnapshot {
  /** Guest UUID (Phase 3 also gets an account id). */
  guestId: string;
  progress: ProgressState;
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
  /** Deletes all progress (the guest id is kept). */
  reset(): Promise<ProgressSnapshot>;
}
