import { useEffect, useState } from 'react';
import type { HealthResponse } from '@space-mission/shared';
import { createApiClient } from '../lib/api';
import { OFFLINE_MESSAGE, ONLINE_FEATURES_BUILT_IN } from '../lib/online';

type Status = { state: 'loading' } | { state: 'ok'; health: HealthResponse } | { state: 'offline' };

const api = createApiClient();

/**
 * Small badge on the title screen: one GET /api/health when it mounts (never polled). Static
 * builds without online features show the offline text straight away, without a request.
 */
export function ServerStatus() {
  const [status, setStatus] = useState<Status>(
    ONLINE_FEATURES_BUILT_IN ? { state: 'loading' } : { state: 'offline' },
  );

  useEffect(() => {
    if (!ONLINE_FEATURES_BUILT_IN) return;
    let cancelled = false;
    api
      .get<HealthResponse>('/health')
      .then((health) => !cancelled && setStatus({ state: 'ok', health }))
      .catch(() => !cancelled && setStatus({ state: 'offline' }));
    return () => {
      cancelled = true;
    };
  }, []);

  const label =
    status.state === 'loading'
      ? 'Checking server…'
      : status.state === 'ok'
        ? `Server online · ${new Date(status.health.timestamp).toLocaleTimeString()}`
        : `${OFFLINE_MESSAGE} Guest play works as normal.`;

  return (
    <p
      className={`server-status server-status--${status.state}`}
      role="status"
      data-testid="server-status"
    >
      {label}
    </p>
  );
}
