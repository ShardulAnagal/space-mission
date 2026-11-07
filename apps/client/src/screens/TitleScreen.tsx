import { useNavigate } from 'react-router';
import { allPlayablePlanets, totalStars } from '@space-mission/shared';
import { PhaserGame } from '../components/PhaserGame';
import { ServerStatus } from '../components/ServerStatus';
import { StarTotal } from '../components/ui';
import type { GameOptions } from '../game/createGame';
import { useHotkeys } from '../hooks/useHotkeys';
import { paths } from '../paths';
import { useProgress } from '../progress/progressContext';

const PREVIEW: GameOptions = { mode: 'preview' };

export function TitleScreen() {
  const navigate = useNavigate();
  const { snapshot } = useProgress();
  const completed = Object.keys(snapshot.progress.levels).length;
  const levelCount = allPlayablePlanets().length;
  const stars = totalStars(snapshot.progress);
  const play = () => void navigate(paths.galaxy);
  useHotkeys({ Enter: play });

  return (
    <main className="title-screen">
      <div className="title-backdrop" aria-hidden="true">
        <PhaserGame options={PREVIEW} />
      </div>
      <div className="title-content">
        <h1 className="title-logo">Space Mission</h1>
        <p className="title-tagline">Fly across the Milky Way, one planet at a time.</p>

        <nav className="title-menu" aria-label="Main menu">
          <button
            type="button"
            className="button button--big"
            data-testid="play"
            autoFocus
            onClick={play}
          >
            ▶ {completed > 0 ? 'Continue' : 'Play'}
          </button>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => void navigate(paths.settings)}
          >
            Settings
          </button>
          {import.meta.env.DEV && (
            <button
              type="button"
              className="button button--ghost"
              data-testid="dev-tools"
              onClick={() => void navigate(paths.dev)}
            >
              Dev tools
            </button>
          )}
        </nav>

        <div className="title-progress">
          {completed > 0 ? (
            <>
              <StarTotal stars={stars} />
              <span>
                {completed} / {levelCount} levels completed
              </span>
            </>
          ) : (
            <span>{levelCount} levels across 5 star systems</span>
          )}
        </div>
        <div className="title-footer">
          <ServerStatus />
          <span className="guest-note">
            {snapshot.persistent
              ? 'Guest mode · progress is saved in this browser'
              : 'Guest mode · this browser is blocking storage, so progress lasts until you close the tab'}
          </span>
        </div>
      </div>
    </main>
  );
}
