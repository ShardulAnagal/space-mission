/** Shared API contracts between the client and the server. */
import type { LevelRecord, LevelStatus, NewBest } from './progression/progress.js';
import type { ResultRejection } from './progression/validation.js';
import type { LevelId, StarRating, StarSystemId } from './types.js';

/** Response body of `GET /api/health`. */
/** GET /api/config: public server settings the client needs to agree with. */
export interface ServerConfigResponse {
  /** False = review mode: the server accepts runs on any MVP level (other checks stay on). */
  progressionLocksEnabled: boolean;
}

export interface HealthResponse {
  status: 'ok';
  /** ISO-8601 timestamp of when the response was generated. */
  timestamp: string;
  /** Seconds the server process has been running. */
  uptimeSeconds: number;
}

// ── Errors ───────────────────────────────────────────────────────────────────

/** Every non-2xx response body. `code` is stable; `message` is for people. */
export interface ApiErrorBody {
  error: { code: string; message: string };
}

// ── Accounts ─────────────────────────────────────────────────────────────────

/** The only user information the API ever returns. */
export interface PublicUser {
  username: string;
}

export interface CredentialsRequest {
  username: string;
  password: string;
}

export interface AuthResponse {
  user: PublicUser;
}

/** `DELETE /api/auth/account`: the current password confirms the deletion. */
export interface DeleteAccountRequest {
  password: string;
}

export interface MeResponse {
  user: PublicUser | null;
}

// ── Progress and runs ────────────────────────────────────────────────────────

export interface ProgressResponse {
  levels: Record<LevelId, LevelRecord>;
  totalStars: number;
  /** Wallet balance (derived from the coin ledger). */
  wallet: number;
  /** Computed from progress with the shared rules on every request; never stored. */
  unlocks: {
    levels: Record<LevelId, LevelStatus>;
    systems: Record<StarSystemId, { unlocked: boolean; starsMissing: number }>;
  };
}

/** A completed run. Stars, score and coins banked are computed by the server. */
export interface RunSubmission {
  levelId: LevelId;
  timeMs: number;
  collectedCoinIds: string[];
  /** Combat levels: destroyed enemy ids (validated against the level). Default []. */
  destroyedEnemyIds?: string[];
  /** Combat levels: hits taken. Self-reported (the server can only sanity-check it). Default 0. */
  hitsTaken?: number;
  /**
   * Crashes (checkpoint respawns) during the run; 3 stars need none. Self-reported (the server
   * can only sanity-check it). Default 0, so runs queued by older clients still sync.
   */
  crashes?: number;
}

export interface RunResultSummary {
  stars: StarRating;
  score: number;
  coinsBanked: number;
  firstClear: boolean;
  newBest: NewBest;
  unlockedLevelIds: LevelId[];
  unlockedSystemIds: StarSystemId[];
}

export interface RunResponse {
  result: RunResultSummary;
  progress: ProgressResponse;
}

export interface MergeRequest {
  /** The guest save's UUID. Each guest id is merged at most once. */
  guestId: string;
  levels: Record<LevelId, LevelRecord>;
}

export interface MergeResponse {
  progress: ProgressResponse;
  merge: {
    /** True if this guest id had already been merged (nothing changed). */
    alreadyMerged: boolean;
    levelsMerged: number;
    coinsBanked: number;
    rejected: { levelId: LevelId; code: ResultRejection }[];
  };
}

// ── Leaderboards ─────────────────────────────────────────────────────────────

export type LevelLeaderboardType = 'time' | 'score';

export interface LeaderboardEntry {
  rank: number;
  username: string;
  /** Time in ms ("time"), score points ("score") or total stars (global). */
  value: number;
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  /** The requesting player's own position, if logged in and on the board. */
  me: { rank: number; value: number } | null;
}
