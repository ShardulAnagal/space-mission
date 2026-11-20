import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type {
  AuthResponse,
  EndlessRunSubmission,
  MeResponse,
  MergeResponse,
  PublicUser,
  RunResult,
  ServerConfigResponse,
} from '@space-mission/shared';
import { ApiError, createApiClient, NetworkError, type ApiClient } from '../lib/api';
import {
  CLIENT_LOCKS_ENABLED,
  effectiveUnlockOptions,
  resolveLocks,
} from '../settings/progressionLocks';
import { ApiProgressRepository } from './ApiProgressRepository';
import { readDevUnlockAll, writeDevUnlockAll } from './devSettings';
import { markPendingLogout, settlePendingLogout } from './pendingLogout';
import { clearPlayStats } from './playStats';
import { browserStorage, LocalStorageProgressRepository } from './LocalStorageProgressRepository';
import type { ProgressRepository, ProgressSnapshot } from './ProgressRepository';
import { ProgressContext, type ProgressContextValue } from './progressContext';

/** Remembers who was signed in, so the game can open offline with that account's cached progress. */
const ACCOUNT_KEY = 'space-mission:account';

function rememberAccount(username: string | null): void {
  try {
    if (username) window.localStorage.setItem(ACCOUNT_KEY, username);
    else window.localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    // ignore
  }
}

function rememberedAccount(): string | null {
  try {
    return window.localStorage.getItem(ACCOUNT_KEY);
  } catch {
    return null;
  }
}

function mergeNotice(merge: MergeResponse['merge']): string | undefined {
  if (
    merge.alreadyMerged ||
    (merge.levelsMerged === 0 && merge.rejected.length === 0 && !merge.endlessMerged)
  ) {
    return undefined;
  }
  const parts = [
    `Your guest progress was added to your account: ${merge.levelsMerged} level${merge.levelsMerged === 1 ? '' : 's'}, ${merge.coinsBanked} coin${merge.coinsBanked === 1 ? '' : 's'}${merge.endlessMerged ? ' and your Deep Space Run best' : ''}.`,
  ];
  if (merge.rejected.length > 0) {
    parts.push(`${merge.rejected.length} result(s) could not be verified and were skipped.`);
  }
  return parts.join(' ');
}

interface State {
  repo: ProgressRepository;
  account: PublicUser | null;
  snapshot: ProgressSnapshot;
}

interface ProgressProviderProps {
  children: ReactNode;
  api?: ApiClient;
}

/**
 * Owns the session and the progress repository: guests use localStorage, signed-in players the
 * API. Decides at startup (GET /api/auth/me) and again after login/logout.
 */
export function ProgressProvider({ children, api: apiProp }: ProgressProviderProps) {
  const [api] = useState<ApiClient>(() => apiProp ?? createApiClient());
  const [state, setState] = useState<State | null>(null);
  const [notice, setNotice] = useState<string | undefined>();
  const [unlockAll, setUnlockAllState] = useState(readDevUnlockAll);
  /** The server's PROGRESSION_LOCKS_ENABLED (undefined until known, or when offline). */
  const [serverLocks, setServerLocks] = useState<boolean | undefined>();

  const guestState = useCallback(async (): Promise<State> => {
    const repo = new LocalStorageProgressRepository({ storage: browserStorage() });
    const snapshot = await repo.load();
    if (snapshot.notice) setNotice(snapshot.notice);
    return { repo, account: null, snapshot };
  }, []);

  /** Merges any unmerged local guest save into the signed-in account (idempotent on the server). */
  const mergeLocalGuest = useCallback(async () => {
    const local = new LocalStorageProgressRepository({ storage: browserStorage() });
    const guest = local.guestExport();
    if (!guest) {
      local.archive();
      return;
    }
    try {
      const response = await api.post<MergeResponse>('/progress/merge', guest);
      local.archive();
      setNotice(mergeNotice(response.merge));
    } catch (error) {
      if (error instanceof ApiError && error.code === 'GUEST_ALREADY_MERGED') {
        local.archive();
      } else if (!(
        error instanceof NetworkError ||
        (error instanceof ApiError && error.status >= 500)
      )) {
        throw error;
      }
      // Offline or server error: the guest save stays and is merged on the next launch.
    }
  }, [api]);

  const accountState = useCallback(
    async (user: PublicUser): Promise<State> => {
      rememberAccount(user.username);
      await mergeLocalGuest();
      const repo = new ApiProgressRepository(api, user.username, browserStorage());
      return { repo, account: user, snapshot: await repo.load() };
    },
    [api, mergeLocalGuest],
  );

  useEffect(() => {
    let cancelled = false;
    // Ask the server for its lock setting alongside the session check (it wins over the client's).
    api
      .get<ServerConfigResponse>('/config')
      .then((config) => {
        if (!cancelled) setServerLocks(config.progressionLocksEnabled);
      })
      .catch(() => undefined);
    const boot = async (): Promise<State> => {
      // A logout made offline is sent first; until it gets through, stay a guest (otherwise the
      // still-valid cookie would sign the previous player back in).
      if (!(await settlePendingLogout(browserStorage(), () => api.post('/auth/logout')))) {
        rememberAccount(null);
        return guestState();
      }
      try {
        const me = await api.get<MeResponse>('/auth/me');
        if (me.user) return await accountState(me.user);
        rememberAccount(null);
      } catch (error) {
        // Server unreachable: reopen the remembered account from its cache, else play as a guest.
        const username = rememberedAccount();
        if (error instanceof NetworkError && username) {
          try {
            const repo = new ApiProgressRepository(api, username, browserStorage());
            return { repo, account: { username }, snapshot: await repo.load() };
          } catch {
            // no cache: fall through to guest mode
          }
        }
      }
      return guestState();
    };
    void boot().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, [api, accountState, guestState]);

  const recordRun = useCallback(
    async (run: RunResult) => {
      const current = state;
      if (!current) throw new Error('Progress is not loaded yet');
      const { snapshot, outcome } = await current.repo.saveResult(run);
      setState((previous) =>
        previous && previous.repo === current.repo ? { ...previous, snapshot } : previous,
      );
      return outcome;
    },
    [state],
  );

  const recordEndlessRun = useCallback(
    async (run: EndlessRunSubmission) => {
      const current = state;
      if (!current) throw new Error('Progress is not loaded yet');
      const { snapshot, outcome } = await current.repo.saveEndlessRun(run);
      setState((previous) =>
        previous && previous.repo === current.repo ? { ...previous, snapshot } : previous,
      );
      return outcome;
    },
    [state],
  );

  const resetProgress = useCallback(async () => {
    const current = state;
    if (!current || current.account) return;
    const snapshot = await current.repo.reset();
    clearPlayStats(browserStorage());
    setState({ ...current, snapshot });
  }, [state]);

  const signIn = useCallback(
    async (path: '/auth/login' | '/auth/register', username: string, password: string) => {
      const { user } = await api.post<AuthResponse>(path, { username, password });
      setState(await accountState(user));
    },
    [api, accountState],
  );
  const login = useCallback((u: string, p: string) => signIn('/auth/login', u, p), [signIn]);
  const register = useCallback((u: string, p: string) => signIn('/auth/register', u, p), [signIn]);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Offline: the httpOnly cookie stays, so the logout is sent on the next launch.
      markPendingLogout(browserStorage());
    }
    rememberAccount(null);
    // Never reuse a save that was merged: start a fresh guest.
    new LocalStorageProgressRepository({ storage: browserStorage() }).archive();
    setNotice(undefined);
    setState(await guestState());
  }, [api, guestState]);

  const deleteAccount = useCallback(
    async (password: string) => {
      await api.delete('/auth/account', { password });
      if (state?.repo instanceof ApiProgressRepository) state.repo.forgetLocalData();
      rememberAccount(null);
      new LocalStorageProgressRepository({ storage: browserStorage() }).archive();
      setNotice('Your account and all its data were deleted.');
      setState(await guestState());
    },
    [api, guestState, state],
  );

  const setUnlockAll = useCallback((value: boolean) => {
    writeDevUnlockAll(value);
    setUnlockAllState(value);
  }, []);
  const dismissNotice = useCallback(() => setNotice(undefined), []);

  const locks = useMemo(() => resolveLocks(CLIENT_LOCKS_ENABLED, serverLocks), [serverLocks]);
  const value = useMemo<ProgressContextValue | null>(
    () =>
      state && {
        snapshot: state.snapshot,
        account: state.account,
        unlockOptions: effectiveUnlockOptions(locks, import.meta.env.DEV && unlockAll),
        reviewMode: !locks.locksEnabled,
        locksMismatch: import.meta.env.DEV ? locks.mismatch : undefined,
        recordRun,
        recordEndlessRun,
        resetProgress,
        login,
        register,
        logout,
        deleteAccount,
        setUnlockAll,
        notice,
        dismissNotice,
      },
    [
      state,
      locks,
      unlockAll,
      recordRun,
      recordEndlessRun,
      resetProgress,
      login,
      register,
      logout,
      deleteAccount,
      setUnlockAll,
      notice,
      dismissNotice,
    ],
  );

  if (!value) return <div className="loading-screen">Loading…</div>;
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}
