import { useEffect, useState } from 'react';
import type { HealthResponse } from '@space-mission/shared';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api';

type Status = { state: 'loading' } | { state: 'ok'; health: HealthResponse } | { state: 'offline' };

/** Small badge that pings GET /api/health, proving the client can reach the server. */
export function ServerStatus() {
  const [status, setStatus] = useState<Status>({ state: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_BASE}/health`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setStatus({ state: 'ok', health: (await res.json()) as HealthResponse });
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus({ state: 'offline' });
      });
    return () => controller.abort();
  }, []);

  const label =
    status.state === 'loading'
      ? 'Checking server…'
      : status.state === 'ok'
        ? `Server online · ${new Date(status.health.timestamp).toLocaleTimeString()}`
        : 'Server offline (guest mode)';

  return (
    <p className={`server-status server-status--${status.state}`} role="status">
      {label}
    </p>
  );
}
