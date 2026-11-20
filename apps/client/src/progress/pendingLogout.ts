import type { StorageLike } from './LocalStorageProgressRepository';

/**
 * A logout that could not reach the server. The session cookie is httpOnly, so the client cannot
 * delete it; without this, the next online launch would sign the previous player straight back
 * in (and merge whoever played as a guest meanwhile into their account).
 */
export const PENDING_LOGOUT_KEY = 'space-mission:pending-logout';

export function markPendingLogout(storage: StorageLike | null): void {
  try {
    storage?.setItem(PENDING_LOGOUT_KEY, '1');
  } catch {
    // Storage blocked: nothing more we can do offline.
  }
}

function hasPendingLogout(storage: StorageLike | null): boolean {
  try {
    return storage?.getItem(PENDING_LOGOUT_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Before checking the session at launch: sends a logout left over from an offline session.
 * Returns true when it is safe to ask the server who is signed in, false while the logout still
 * can't be delivered (then the game must stay in guest mode).
 */
export async function settlePendingLogout(
  storage: StorageLike | null,
  logout: () => Promise<unknown>,
): Promise<boolean> {
  if (!hasPendingLogout(storage)) return true;
  try {
    await logout();
  } catch {
    return false;
  }
  try {
    storage?.removeItem(PENDING_LOGOUT_KEY);
  } catch {
    // ignore
  }
  return true;
}
