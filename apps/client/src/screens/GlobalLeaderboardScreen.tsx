import { useNavigate } from 'react-router';
import { LeaderboardTable } from '../components/LeaderboardPanel';
import { ScreenHeader } from '../components/ui';
import { useHotkeys } from '../hooks/useHotkeys';
import { useLeaderboard } from '../hooks/useLeaderboard';
import { paths } from '../paths';

export function GlobalLeaderboardScreen() {
  const navigate = useNavigate();
  useHotkeys({ Escape: () => void navigate(paths.galaxy) });
  const load = useLeaderboard('/leaderboards/global?limit=25');
  return (
    <main className="screen screen--leaderboard">
      <ScreenHeader backTo={paths.galaxy} backLabel="Galaxy" title="Milky Way leaderboard" />
      <p className="map-subtitle">
        Total stars across every level. Ties go to the lower total of best times.
      </p>
      <section className="settings-section">
        <LeaderboardTable load={load} valueLabel="Stars" format={(v) => `★ ${v}`} />
      </section>
    </main>
  );
}
