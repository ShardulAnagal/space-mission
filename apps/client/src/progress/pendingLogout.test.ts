import { describe, expect, it, vi } from 'vitest';
import { MemoryStorage } from './LocalStorageProgressRepository';
import { markPendingLogout, PENDING_LOGOUT_KEY, settlePendingLogout } from './pendingLogout';

describe('pending logout (logged out while offline)', () => {
  it('nothing pending: the session can be checked, no request is made', async () => {
    const logout = vi.fn(() => Promise.resolve());
    expect(await settlePendingLogout(new MemoryStorage(), logout)).toBe(true);
    expect(logout).not.toHaveBeenCalled();
  });

  it('sends the pending logout first, then clears it', async () => {
    const storage = new MemoryStorage();
    markPendingLogout(storage);
    const logout = vi.fn(() => Promise.resolve());
    expect(await settlePendingLogout(storage, logout)).toBe(true);
    expect(logout).toHaveBeenCalledTimes(1);
    expect(storage.getItem(PENDING_LOGOUT_KEY)).toBeNull();
  });

  it('still offline: stays pending and the game must not ask who is signed in', async () => {
    const storage = new MemoryStorage();
    markPendingLogout(storage);
    const logout = vi.fn(() => Promise.reject(new Error('offline')));
    expect(await settlePendingLogout(storage, logout)).toBe(false);
    expect(storage.getItem(PENDING_LOGOUT_KEY)).toBe('1');
  });

  it('works without storage', async () => {
    markPendingLogout(null);
    expect(await settlePendingLogout(null, () => Promise.resolve())).toBe(true);
  });
});
