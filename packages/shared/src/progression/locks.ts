/**
 * Review mode: one setting that turns progression locks on or off.
 *
 * The server reads `PROGRESSION_LOCKS_ENABLED` and the client reads
 * `VITE_PROGRESSION_LOCKS_ENABLED`. Both parse the value with `parseProgressionLocks` and turn it
 * into unlock options with `unlockOptionsFor`, so they always read it the same way. The unlock
 * rules in progress.ts are never changed. With locks off, the existing `unlockAll` option is
 * passed into them.
 *
 * Safe default: a missing or empty value means locks ON, so a deployment that forgets the
 * variable can never ship with everything unlocked.
 */
import type { UnlockOptions } from './progress.js';

/** Server variable name. The client's is `VITE_` + this. */
export const PROGRESSION_LOCKS_ENV = 'PROGRESSION_LOCKS_ENABLED';

const TRUE_VALUES = new Set(['true', '1', 'yes', 'on']);
const FALSE_VALUES = new Set(['false', '0', 'no', 'off']);

/** `undefined`/empty → true (locked). Throws on anything that isn't clearly true or false. */
export function parseProgressionLocks(raw: string | undefined): boolean {
  if (raw === undefined) return true;
  const value = raw.trim().toLowerCase();
  if (value === '') return true;
  if (TRUE_VALUES.has(value)) return true;
  if (FALSE_VALUES.has(value)) return false;
  throw new Error(`Invalid ${PROGRESSION_LOCKS_ENV}: "${raw}" (use true or false)`);
}

/** The options to pass into every unlock query (`canPlay`, `getLevelStatus`, …). */
export function unlockOptionsFor(locksEnabled: boolean): UnlockOptions {
  return locksEnabled ? {} : { unlockAll: true };
}
