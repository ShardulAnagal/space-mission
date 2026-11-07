import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { paths } from './paths';
import { ProgressProvider } from './progress/ProgressProvider';
import { useProgress } from './progress/progressContext';
import { AuthScreen } from './screens/AuthScreen';
import { GalaxyMapScreen } from './screens/GalaxyMapScreen';
import { GlobalLeaderboardScreen } from './screens/GlobalLeaderboardScreen';
import { LevelIntroScreen } from './screens/LevelIntroScreen';
import { NotFoundScreen } from './screens/NotFoundScreen';
import { PlayRoute } from './screens/PlayScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SystemMapScreen } from './screens/SystemMapScreen';
import { TitleScreen } from './screens/TitleScreen';

// Dev-only route: behind a compile-time constant, so production builds drop it entirely.
const DevMenuScreen = import.meta.env.DEV
  ? lazy(() => import('./screens/dev/DevMenuScreen'))
  : null;

/** One-off messages (a corrupted save was reset, guest progress was merged, …). */
function SaveNotice() {
  const { notice, dismissNotice } = useProgress();
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(dismissNotice, 9000);
    return () => clearTimeout(timer);
  }, [notice, dismissNotice]);
  if (!notice) return null;
  return (
    <div className="save-notice" role="status" data-testid="save-notice">
      <span>{notice}</span>
      <button type="button" className="button button--ghost" onClick={dismissNotice}>
        OK
      </button>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ProgressProvider>
        <SaveNotice />
        <Routes>
          <Route path={paths.title} element={<TitleScreen />} />
          <Route path={paths.galaxy} element={<GalaxyMapScreen />} />
          <Route path="/system/:systemId" element={<SystemMapScreen />} />
          <Route path="/level/:levelId" element={<LevelIntroScreen />} />
          <Route path="/play/:levelId" element={<PlayRoute />} />
          <Route path={paths.settings} element={<SettingsScreen />} />
          <Route path={paths.login} element={<AuthScreen mode="login" />} />
          <Route path={paths.register} element={<AuthScreen mode="register" />} />
          <Route path={paths.leaderboards} element={<GlobalLeaderboardScreen />} />
          {DevMenuScreen && (
            <Route
              path={paths.dev}
              element={
                <Suspense fallback={null}>
                  <DevMenuScreen />
                </Suspense>
              }
            />
          )}
          <Route path="*" element={<NotFoundScreen />} />
        </Routes>
      </ProgressProvider>
    </BrowserRouter>
  );
}
