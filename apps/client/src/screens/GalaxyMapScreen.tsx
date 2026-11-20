import { useMemo, type CSSProperties } from 'react';
import { useNavigate } from 'react-router';
import { getStarSystems, getSystemStatus, MILKY_WAY, totalStars } from '@space-mission/shared';
import { StarIcon } from '../components/PlanetIcon';
import { LockIcon, ScreenHeader, StarTotal, SyncBadge, WalletBadge } from '../components/ui';
import { seededRandom } from '../game/logic/random';
import { mismatchMessage, REVIEW_BANNER } from '../settings/progressionLocks';
import { useHotkeys } from '../hooks/useHotkeys';
import { formatDistance } from '../lib/format';
import { GALAXY_NODE_POSITIONS, smoothSegments, spiralArm } from '../lib/mapLayout';
import { paths } from '../paths';
import { useProgress } from '../progress/progressContext';
import { ONLINE_FEATURES_BUILT_IN } from '../lib/online';

/** Decorative Milky Way: two faint spiral arms, a bright core, and scattered stars. */
function GalaxyBackdrop() {
  const stars = useMemo(() => {
    const rand = seededRandom(2026);
    return Array.from({ length: 140 }, () => ({
      x: rand() * 100,
      y: rand() * 100,
      r: 0.08 + rand() * 0.22,
      o: 0.25 + rand() * 0.6,
    }));
  }, []);
  const arms = useMemo(
    () =>
      [0, Math.PI].map((angle) =>
        spiralArm(angle)
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
          .join(' '),
      ),
    [],
  );
  return (
    <svg
      className="galaxy-backdrop"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="galaxy-core">
          <stop offset="0%" stopColor="#fff6d8" stopOpacity="0.55" />
          <stop offset="40%" stopColor="#b9a6ff" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <filter id="galaxy-blur">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>
      <ellipse cx="50" cy="50" rx="34" ry="20" fill="url(#galaxy-core)" />
      {arms.map((d) => (
        <path
          key={d}
          d={d}
          fill="none"
          stroke="#8fa6ff"
          strokeOpacity="0.16"
          strokeWidth="5"
          filter="url(#galaxy-blur)"
        />
      ))}
      {stars.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={s.o} />
      ))}
    </svg>
  );
}

/**
 * A small locked teaser after Kepler-90 for the next galaxy. Purely decorative: not a button,
 * not focusable, and not counted in any star or level total.
 */
function AndromedaTeaser() {
  return (
    <div className="map-teaser" data-testid="andromeda-teaser" aria-disabled="true">
      <span className="map-teaser-title">
        <LockIcon /> Andromeda: coming soon
      </span>
      <span className="map-teaser-text">Weapons unlock in the next galaxy.</span>
    </div>
  );
}

export function GalaxyMapScreen() {
  const navigate = useNavigate();
  const { snapshot, unlockOptions, reviewMode, locksMismatch } = useProgress();
  const systems = getStarSystems();
  const statuses = systems.map((s) => getSystemStatus(snapshot.progress, s, unlockOptions));
  const segments = smoothSegments(GALAXY_NODE_POSITIONS);
  // Focus the furthest system the player can enter.
  const current = statuses.filter((s) => s.unlocked).at(-1)?.system.id;
  useHotkeys({ Escape: () => void navigate(paths.title) });

  return (
    <main className="screen screen--map">
      <ScreenHeader backTo={paths.title} backLabel="Title" title={MILKY_WAY.name}>
        <SyncBadge pending={snapshot.pendingRuns} offline={snapshot.offline} />
        <WalletBadge coins={snapshot.wallet} />
        <StarTotal stars={totalStars(snapshot.progress)} />
        {ONLINE_FEATURES_BUILT_IN && (
          <button
            type="button"
            className="button button--ghost"
            data-testid="global-leaderboard"
            onClick={() => void navigate(paths.leaderboards)}
          >
            🏆 Leaderboard
          </button>
        )}
      </ScreenHeader>

      {reviewMode && (
        <p className="review-banner" role="status" data-testid="review-banner">
          {REVIEW_BANNER}
        </p>
      )}
      {import.meta.env.DEV && locksMismatch && (
        <p
          className="review-banner review-banner--warning"
          role="alert"
          data-testid="locks-mismatch"
        >
          {mismatchMessage(locksMismatch)}
        </p>
      )}

      <section className="map-board map-board--galaxy" aria-label="Star systems">
        <GalaxyBackdrop />
        <svg
          className="map-paths"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {segments.map((d, i) => (
            <path
              key={d}
              d={d}
              className={statuses[i + 1]?.unlocked ? 'map-path map-path--open' : 'map-path'}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        <ol className="map-nodes">
          {statuses.map((status, i) => {
            const { system } = status;
            const position = GALAXY_NODE_POSITIONS[i] ?? { x: 50, y: 50 };
            const locked = !status.unlocked;
            const style = {
              left: `${position.x}%`,
              top: `${position.y}%`,
              '--node-colour': system.palette.primary,
            } as CSSProperties;
            return (
              <li key={system.id} className="map-node-slot" style={style}>
                <button
                  type="button"
                  className={`map-node${locked ? ' map-node--locked' : ''}`}
                  data-testid={`system-${system.id}`}
                  data-locked={locked}
                  disabled={locked}
                  autoFocus={system.id === current}
                  onClick={() => void navigate(paths.system(system.id))}
                >
                  <StarIcon systemId={system.id} size={i === 0 ? 110 : 92} dimmed={locked} />
                  <span className="map-card">
                    <span className="map-card-title">
                      <span className="map-card-order">{system.order}</span> {system.name}
                    </span>
                    <span
                      className="map-card-meta"
                      title={
                        system.distanceLightYears > 0
                          ? `About ${system.distanceLightYears.toLocaleString('en-US')} light-years from Earth`
                          : undefined
                      }
                    >
                      {formatDistance(system.distanceLightYears)}
                    </span>
                    <span className="map-card-stars">
                      ★ {status.starsEarned} / {status.starsAvailable}
                    </span>
                    {locked && (
                      <span className="map-card-lock">
                        <LockIcon />
                        {status.starsMissing > 0
                          ? `Need ${system.starsRequiredToUnlock} ★`
                          : `Finish ${status.previousSystemIncomplete?.name ?? 'the previous system'}`}
                      </span>
                    )}
                    {locked && status.starsMissing > 0 && status.previousSystemIncomplete && (
                      <span className="map-card-lock map-card-lock--minor">
                        and finish {status.previousSystemIncomplete.name}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <AndromedaTeaser />
      </section>
      <p className="map-hint">
        Earn stars and finish every level in a system to travel further. Esc goes back.
      </p>
    </main>
  );
}
