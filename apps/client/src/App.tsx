import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, HashRouter, Route, Routes, useLocation } from 'react-router';
import { isDraftLevelId } from '@space-mission/shared';
import { audio } from './audio/audioManager';
import { paths } from './paths';
import { ProgressProvider } from './progress/ProgressProvider';
import { useProgress } from './progress/progressContext';
import { AuthScreen } from './screens/AuthScreen';
import { EndlessRoute } from './screens/EndlessScreen';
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

/**
 * Music follows the route: the gameplay track on /play, the menu track everywhere else. Asking
 * for the track that is already playing is a no-op, so moving between menus never restarts it.
 * Also plays a click for every button press.
 */
function AudioDirector() {
  const { pathname } = useLocation();
  useEffect(() => {
    audio.install();
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('button, a')) audio.play('click');
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
  useEffect(() => {
    // Deep Space Run reuses the gameplay track.
    if (pathname === paths.endless) {
      audio.setMusic('gameplay');
      return;
    }
    if (!pathname.startsWith('/play/')) {
      audio.setMusic('menu');
      return;
    }
    // The Milky Way has no combat, so every level gets the gameplay track. Only the dev-only
    // Andromeda drafts use the combat track (the level switches to the boss track itself).
    const levelId = pathname.slice('/play/'.length);
    const draft = import.meta.env.DEV && isDraftLevelId(levelId);
    audio.setMusic(draft ? 'combat' : 'gameplay');
  }, [pathname]);
  return null;
}

/**
 * Static builds for web portals and the itch.io playtest are served from an unknown subfolder,
 * often inside an iframe, with no server-side fallback for deep links: they use hash URLs
 * (index.html#/galaxy). The normal build keeps clean URLs.
 */
const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

export function App() {
  return (
    <Router>
      <AudioDirector />
      <ProgressProvider>
        <SaveNotice />
        <Routes>
          <Route path={paths.title} element={<TitleScreen />} />
          <Route path={paths.galaxy} element={<GalaxyMapScreen />} />
          <Route path="/system/:systemId" element={<SystemMapScreen />} />
          <Route path="/level/:levelId" element={<LevelIntroScreen />} />
          <Route path="/play/:levelId" element={<PlayRoute />} />
          <Route path={paths.endless} element={<EndlessRoute />} />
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
    </Router>
  );
}
