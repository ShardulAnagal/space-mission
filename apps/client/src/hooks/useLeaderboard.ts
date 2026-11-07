import { useEffect, useState } from 'react';
import type { LeaderboardResponse } from '@space-mission/shared';
import { createApiClient } from '../lib/api';

const api = createApiClient();

export type LeaderboardLoad =
  { state: 'loading' } | { state: 'error' } | { state: 'ok'; data: LeaderboardResponse };

/** Fetches a leaderboard; `refreshKey` forces a reload (e.g. after a new result). */
export function useLeaderboard(path: string, refreshKey: unknown = 0): LeaderboardLoad {
  const [load, setLoad] = useState<{ key: string; value: LeaderboardLoad }>({
    key: '',
    value: { state: 'loading' },
  });
  const key = `${path}|${String(refreshKey)}`;
  useEffect(() => {
    let cancelled = false;
    api
      .get<LeaderboardResponse>(path)
      .then((data) => !cancelled && setLoad({ key, value: { state: 'ok', data } }))
      .catch(() => !cancelled && setLoad({ key, value: { state: 'error' } }));
    return () => {
      cancelled = true;
    };
  }, [path, key]);
  return load.key === key ? load.value : { state: 'loading' };
}
