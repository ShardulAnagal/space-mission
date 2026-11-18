import { useState } from 'react';
import { Link } from 'react-router';
import type { LevelLeaderboardType } from '@space-mission/shared';
import { useLeaderboard, type LeaderboardLoad } from '../hooks/useLeaderboard';
import { formatRunTime } from '../lib/format';
import { OFFLINE_MESSAGE } from '../lib/online';
import { paths } from '../paths';
import { useProgress } from '../progress/progressContext';

export function LeaderboardTable({
  load,
  format,
  valueLabel,
}: {
  load: LeaderboardLoad;
  format: (value: number) => string;
  valueLabel: string;
}) {
  const { account } = useProgress();
  if (load.state === 'loading') return <p className="leaderboard-note">Loading…</p>;
  if (load.state === 'error') {
    return (
      <p className="leaderboard-note leaderboard-note--offline" data-testid="online-unavailable">
        {OFFLINE_MESSAGE} Your progress is still saved in this browser.
      </p>
    );
  }
  const { entries, me } = load.data;
  return (
    <div className="leaderboard" data-testid="leaderboard">
      {entries.length === 0 ? (
        <p className="leaderboard-note">No entries yet. Be the first!</p>
      ) : (
        <table className="leaderboard-table">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Pilot</th>
              <th scope="col">{valueLabel}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr
                key={`${entry.rank}-${entry.username}`}
                className={entry.username === account?.username ? 'leaderboard-me' : undefined}
              >
                <td>{entry.rank}</td>
                <td>{entry.username}</td>
                <td>{format(entry.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {account ? (
        <p className="leaderboard-own" data-testid="leaderboard-own">
          {me ? `Your rank: #${me.rank} · ${format(me.value)}` : 'You are not on this board yet.'}
        </p>
      ) : (
        <p className="leaderboard-own">
          <Link to={paths.register}>Create an account</Link> to appear on leaderboards.
        </p>
      )}
    </div>
  );
}

/** Per-level leaderboard with Time / Score tabs (top 10 + your rank). */
export function LevelLeaderboard({
  levelId,
  refreshKey,
}: {
  levelId: string;
  refreshKey?: unknown;
}) {
  const [type, setType] = useState<LevelLeaderboardType>('time');
  const load = useLeaderboard(`/leaderboards/levels/${levelId}?type=${type}&limit=10`, refreshKey);
  return (
    <div className="leaderboard-panel">
      <div className="segmented" role="tablist" aria-label="Leaderboard type">
        {(['time', 'score'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={type === t}
            className={type === t ? 'segmented-option segmented-option--on' : 'segmented-option'}
            onClick={() => setType(t)}
          >
            {t === 'time' ? 'Fastest time' : 'Best score'}
          </button>
        ))}
      </div>
      <LeaderboardTable
        load={load}
        valueLabel={type === 'time' ? 'Time' : 'Score'}
        format={(v) => (type === 'time' ? formatRunTime(v, 2) : v.toLocaleString('en-US'))}
      />
    </div>
  );
}
