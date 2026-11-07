/**
 * Review mode on the client. The setting is VITE_PROGRESSION_LOCKS_ENABLED (see .env.example).
 * It is parsed by the same shared function the server uses, and the server's own value wins
 * whenever the client knows it (GET /api/config), because the server validates the runs.
 *
 * Production builds take the value only from the build environment, never from apps/client/.env,
 * and default to locks ON (vite.config.ts).
 */
import { parseProgressionLocks, unlockOptionsFor, type UnlockOptions } from '@space-mission/shared';

export const REVIEW_BANNER = 'Review mode: all levels unlocked';

/** An unclear value falls back to locks ON (the safe side). */
export function clientLocksSetting(raw: string | undefined): boolean {
  try {
    return parseProgressionLocks(raw);
  } catch {
    return true;
  }
}

export const CLIENT_LOCKS_ENABLED = clientLocksSetting(
  import.meta.env.VITE_PROGRESSION_LOCKS_ENABLED,
);

export interface LockState {
  /** The setting in force: the server's when known, else the client's. */
  locksEnabled: boolean;
  /** Set when client and server disagree (shown as a dev-only warning). */
  mismatch: { client: boolean; server: boolean } | undefined;
}

/** `server` is undefined when the server can't be reached (offline or an older server). */
export function resolveLocks(client: boolean, server: boolean | undefined): LockState {
  if (server === undefined) return { locksEnabled: client, mismatch: undefined };
  return {
    locksEnabled: server,
    mismatch: server === client ? undefined : { client, server },
  };
}

/** The options every unlock query on the client receives. `devUnlockAll` is the dev-menu switch. */
export function effectiveUnlockOptions(locks: LockState, devUnlockAll: boolean): UnlockOptions {
  return devUnlockAll ? { unlockAll: true } : unlockOptionsFor(locks.locksEnabled);
}

export function mismatchMessage(mismatch: NonNullable<LockState['mismatch']>): string {
  const word = (on: boolean) => (on ? 'true' : 'false');
  return (
    `Dev: progression lock settings differ. Client VITE_PROGRESSION_LOCKS_ENABLED=${word(mismatch.client)}, ` +
    `server PROGRESSION_LOCKS_ENABLED=${word(mismatch.server)}. Using the server's value.`
  );
}
