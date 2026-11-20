/**
 * Where progress lives: LocalStorageProgressRepository for guests, ApiProgressRepository when
 * signed in (server-validated results). The app picks one at startup and after login/logout.
 */
import type {
  EndlessRunSubmission,
  EndlessStats,
  ProgressState,
  RunOutcome,
  RunResult,
} from '@space-mission/shared';

export interface ProgressSnapshot {
  /** Guest save UUID; null when signed in (the account owns the progress). */
  guestId: string | null;
  progress: ProgressState;
  /** Coins banked (guests: derived locally with the same rule as the server). */
  wallet: number;
  /** Deep Space Run bests (guests: this browser; accounts: the server's). */
  endless: EndlessStats;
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

/** What a finished Deep Space Run earned. */
export interface EndlessOutcome {
  score: number;
  distanceM: number;
  furthestZone: number;
  coins: number;
  /** Coins that went into the wallet (0 when over the day's cap, or queued while offline). */
  coinsBanked: number;
  newBest: { score: boolean; distance: boolean; zone: boolean };
  /** Bests after this run. */
  stats: EndlessStats;
  /** Signed in but offline: the run is queued and will be sent later. */
  queued: boolean;
}

export interface SaveEndlessResponse {
  snapshot: ProgressSnapshot;
  outcome: EndlessOutcome;
}

export interface ProgressRepository {
  load(): Promise<ProgressSnapshot>;
  /** Records a finished run. Only completed runs change progress. */
  saveResult(run: RunResult): Promise<SaveResultResponse>;
  /** Records a finished Deep Space Run (checked with the same rules as the server). */
  saveEndlessRun(run: EndlessRunSubmission): Promise<SaveEndlessResponse>;
  /** Deletes all progress (guest saves only; the guest id is kept). */
  reset(): Promise<ProgressSnapshot>;
}
