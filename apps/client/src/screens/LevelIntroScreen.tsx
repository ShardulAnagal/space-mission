import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { coinsForTwoStars, nextPlayableAfter } from '@space-mission/shared';
import { LevelLeaderboard } from '../components/LeaderboardPanel';
import { PlanetIcon } from '../components/PlanetIcon';
import { ScreenHeader, StarRow } from '../components/ui';
import { useHotkeys } from '../hooks/useHotkeys';
import { describeGravity, formatGravity, formatRunTime } from '../lib/format';
import { paths } from '../paths';
import { useProgress } from '../progress/progressContext';
import { getLevelInfo, lockReason } from './levelInfo';
import { ONLINE_FEATURES_BUILT_IN } from '../lib/online';

export function LevelIntroScreen() {
  const { levelId = '' } = useParams();
  const navigate = useNavigate();
  const { snapshot, unlockOptions } = useProgress();
  const [tab, setTab] = useState<'fact' | 'leaderboard'>('fact');
  const info = getLevelInfo(levelId);
  const reason = lockReason(snapshot.progress, levelId, unlockOptions);
  const launch = () => {
    if (info && !reason) void navigate(paths.play(levelId));
  };
  useHotkeys({
    Enter: launch,
    Escape: () => void navigate(info ? paths.system(info.system.id) : paths.galaxy),
  });

  if (!info) return <Navigate to={paths.galaxy} replace />;
  const { planet, system, level, label } = info;
  const best = snapshot.progress.levels[planet.id];
  const coinsTotal = level.coins.length;
  const par = formatRunTime(level.parTimeSeconds * 1000);
  const unlocksNext = nextPlayableAfter(planet.id);

  return (
    <main className="screen screen--intro">
      <ScreenHeader backTo={paths.system(system.id)} backLabel={system.name} title={label} />

      <section className="intro">
        <div className="intro-visual">
          <PlanetIcon planet={planet} size={240} />
        </div>
        <div className="intro-body">
          <p className="intro-eyebrow">
            {system.name} · {label}
          </p>
          <h2 className="intro-name" data-testid="intro-name">
            {planet.name}
          </h2>
          <p className="intro-gravity">
            <strong>Gravity {formatGravity(planet.gravityMultiplier)}</strong>
            {planet.gravitySource === 'gameplay' && (
              <span
                className="gravity-note"
                title="No reliable measured value exists for this planet"
              >
                {' '}
                (gameplay value)
              </span>
            )}{' '}
            · {describeGravity(planet.gravityMultiplier)}
          </p>
          {planet.combatEnabled && (
            <p className="intro-combat" data-testid="intro-combat">
              <strong>Combat:</strong> hold <kbd>X</kbd> or <kbd>J</kbd> to fire. 3 hull points and
              a recharging shield; watch the heat bar.
              {level.boss ? ' A mothership guards the warp gate: destroy it to open the gate.' : ''}
            </p>
          )}

          {/* Leaderboards need the server: static builds show the fact card only. */}
          {ONLINE_FEATURES_BUILT_IN && (
            <div className="segmented" role="tablist" aria-label="Level details">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'fact'}
                className={
                  tab === 'fact' ? 'segmented-option segmented-option--on' : 'segmented-option'
                }
                onClick={() => setTab('fact')}
              >
                Fact card
              </button>
              <button
                type="button"
                role="tab"
                data-testid="intro-leaderboard-tab"
                aria-selected={tab === 'leaderboard'}
                className={
                  tab === 'leaderboard'
                    ? 'segmented-option segmented-option--on'
                    : 'segmented-option'
                }
                onClick={() => setTab('leaderboard')}
              >
                Leaderboard
              </button>
            </div>
          )}
          {tab === 'fact' || !ONLINE_FEATURES_BUILT_IN ? (
            <figure className="fact-card">
              <figcaption>Fact card</figcaption>
              <blockquote>{planet.fact}</blockquote>
            </figure>
          ) : (
            <LevelLeaderboard levelId={planet.id} />
          )}

          {planet.isDemo ? (
            <p className="intro-goals">
              Training level: no stars here. Complete it to unlock{' '}
              {unlocksNext ? unlocksNext.name : 'the next level'}.
            </p>
          ) : (
            <ul className="intro-goals intro-goals--stars">
              <li>
                <StarRow earned={1} size="sm" /> Reach the finish gate
              </li>
              <li>
                <StarRow earned={2} size="sm" /> Collect at least {coinsForTwoStars(coinsTotal)} of{' '}
                {coinsTotal} coins
              </li>
              <li>
                <StarRow earned={3} size="sm" /> All {coinsTotal} coins in {par} or less, without
                crashing
                {planet.combatEnabled ? ', taking at most 1 hit' : ''}
              </li>
            </ul>
          )}
          {!planet.isDemo && (
            <p className="intro-checkpoints" data-testid="intro-checkpoints">
              Crashed? No problem: you restart at the last checkpoint beacon you passed, and your
              coins stay collected. Press <kbd>R</kbd> to restart the whole level.
            </p>
          )}

          <div className="intro-best" data-testid="intro-best">
            {best ? (
              <>
                <span className="intro-best-label">Your best</span>
                {!planet.isDemo && <StarRow earned={best.bestStars} size="sm" />}
                <span>Time {formatRunTime(best.bestTimeMs, 2)}</span>
                <span>
                  Coins {best.bestCoins} / {coinsTotal}
                </span>
              </>
            ) : (
              <span className="intro-best-label">Not completed yet</span>
            )}
          </div>

          <div className="intro-actions">
            <button
              type="button"
              className="button button--big"
              data-testid="launch"
              autoFocus
              disabled={reason !== undefined}
              onClick={launch}
            >
              Launch ▶
            </button>
            <span className="key-hint">{reason ?? 'Enter to launch · Esc to go back'}</span>
          </div>
        </div>
      </section>
    </main>
  );
}
