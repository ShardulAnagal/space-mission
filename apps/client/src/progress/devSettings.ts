/**
 * Development-only switches stored in localStorage (never part of the save, never synced).
 * In production builds `import.meta.env.DEV` is false, so these always read as off.
 */
const UNLOCK_ALL_KEY = 'space-mission:dev:unlock-all';

export function readDevUnlockAll(): boolean {
  if (!import.meta.env.DEV) return false;
  try {
    return window.localStorage.getItem(UNLOCK_ALL_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeDevUnlockAll(value: boolean): void {
  if (!import.meta.env.DEV) return;
  try {
    if (value) window.localStorage.setItem(UNLOCK_ALL_KEY, '1');
    else window.localStorage.removeItem(UNLOCK_ALL_KEY);
  } catch {
    // Storage blocked: the switch just won't survive a reload.
  }
}
