/**
 * Online features (accounts, cloud save, leaderboards) and whether they are reachable.
 *
 * - `ONLINE_FEATURES_BUILT_IN` is false in static builds made for web portals and the playtest
 *   zip (`VITE_ONLINE_FEATURES=false`): the client then never makes a network request at all.
 * - Otherwise the API client reports every outcome here, so screens can show one calm message
 *   instead of errors when the server can't be reached. Nothing retries in a loop: the only
 *   retry is the pending-run queue, which tries again after the next successful request.
 */
import { useSyncExternalStore } from 'react';

export const ONLINE_FEATURES_BUILT_IN = import.meta.env.VITE_ONLINE_FEATURES !== 'false';

/** Shown wherever an online feature can't be used. */
export const OFFLINE_MESSAGE = 'Online features are unavailable right now.';

export type OnlineState = 'unknown' | 'online' | 'offline';

let state: OnlineState = ONLINE_FEATURES_BUILT_IN ? 'unknown' : 'offline';
const listeners = new Set<() => void>();

/** Called by the API client after each request (true = the server answered). */
export function reportReachable(reachable: boolean): void {
  if (!ONLINE_FEATURES_BUILT_IN) return;
  const next: OnlineState = reachable ? 'online' : 'offline';
  if (next === state) return;
  state = next;
  for (const listener of listeners) listener();
}

export function onlineState(): OnlineState {
  return state;
}

/** React hook: re-renders when online features become reachable or unreachable. */
export function useOnlineState(): OnlineState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}
