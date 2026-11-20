import { useNavigate } from 'react-router';
import {
  allPlayablePlanets,
  endlessZoneLabel,
  GAME_BRAND,
  totalStars,
} from '@space-mission/shared';
import { PhaserGame } from '../components/PhaserGame';
import { PlaytestTools } from '../components/PlaytestTools';
import { ServerStatus } from '../components/ServerStatus';
import { StarTotal, SyncBadge, WalletBadge } from '../components/ui';
import type { GameOptions } from '../game/createGame';
import { endlessOpen, ENDLESS_LOCKED_TEXT } from '../game/endless/endlessLogic';
import { useHotkeys } from '../hooks/useHotkeys';
import { paths } from '../paths';
import { useProgress } from '../progress/progressContext';
import { ONLINE_FEATURES_BUILT_IN } from '../lib/online';

const PREVIEW: GameOptions = { mode: 'preview' };

export function TitleScreen() {
  const navigate = useNavigate();
  const { snapshot, account, logout, unlockOptions } = useProgress();
  const endlessUnlocked = endlessOpen(snapshot.progress, unlockOptions, import.meta.env.DEV);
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
        <h1 className="title-logo">{GAME_BRAND.name}</h1>
        <p className="title-tagline">{GAME_BRAND.tagline}</p>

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
            className="button button--secondary button--endless"
            data-testid="endless"
            disabled={!endlessUnlocked}
            onClick={() => void navigate(paths.endless)}
          >
            🚀 Deep Space Run
            {!endlessUnlocked ? (
              <span className="button-sub" data-testid="endless-locked">
                {ENDLESS_LOCKED_TEXT}
              </span>
            ) : snapshot.endless.runs > 0 ? (
              <span className="button-sub" data-testid="endless-title-best">
                My best: {endlessZoneLabel(snapshot.endless.furthestZone)}
              </span>
            ) : null}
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
              <WalletBadge coins={snapshot.wallet} />
              <span>
                {completed} / {levelCount} levels completed
              </span>
            </>
          ) : (
            <span>{levelCount} levels across 5 star systems</span>
          )}
          <SyncBadge pending={snapshot.pendingRuns} offline={snapshot.offline} />
        </div>

        {/* Static builds (web portals, the playtest zip) have no accounts: no account bar. */}
        {(ONLINE_FEATURES_BUILT_IN || account) && (
          <div className="account-bar" data-testid="account-bar">
            {account ? (
              <>
                <span>
                  Signed in as <strong data-testid="account-name">{account.username}</strong>
                </span>
                <button
                  type="button"
                  className="button button--ghost"
                  data-testid="logout"
                  onClick={() => void logout()}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="button button--ghost"
                  data-testid="login-link"
                  onClick={() => void navigate(paths.login)}
                >
                  Log in
                </button>
                <button
                  type="button"
                  className="button button--ghost"
                  data-testid="register-link"
                  onClick={() => void navigate(paths.register)}
                >
                  Create account
                </button>
              </>
            )}
          </div>
        )}
        <PlaytestTools />
        <div className="title-footer">
          {ONLINE_FEATURES_BUILT_IN && <ServerStatus />}
          <span className="guest-note">
            {account
              ? 'Progress is saved to your account'
              : snapshot.persistent
                ? 'Guest mode · progress is saved in this browser'
                : 'Guest mode · this browser is blocking storage, so progress lasts until you close the tab'}
          </span>
        </div>
      </div>
    </main>
  );
}
