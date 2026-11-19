import type { CSSProperties } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import {
  getLevelStatus,
  getSystemById,
  getSystemStatus,
  levelStars,
  type LevelStatus,
  type Planet,
} from '@space-mission/shared';
import { PlanetIcon, StarIcon } from '../components/PlanetIcon';
import { LockIcon, ScreenHeader, StarRow, StarTotal } from '../components/ui';
import { useHotkeys } from '../hooks/useHotkeys';
import { formatGravity } from '../lib/format';
import { smoothSegments, zigzagLayout } from '../lib/mapLayout';
import { paths } from '../paths';
import { useProgress } from '../progress/progressContext';

/** The star sits at the left edge (the centre of its system); x in % of the board. */
const SUN_X = -2;

function statusLabel(status: LevelStatus, planet: Planet): string | null {
  if (status === 'coming-soon') return 'Coming soon';
  if (status === 'locked') return 'Locked';
  if (planet.isDemo) return status === 'completed' ? 'Training done' : 'Training';
  return null;
}

export function SystemMapScreen() {
  const { systemId = '' } = useParams();
  const navigate = useNavigate();
  const { snapshot, unlockOptions } = useProgress();
  useHotkeys({ Escape: () => void navigate(paths.galaxy) });

  const system = getSystemById(systemId);
  if (!system) return <Navigate to={paths.galaxy} replace />;
  const systemStatus = getSystemStatus(snapshot.progress, system, unlockOptions);
  if (!systemStatus.unlocked) return <Navigate to={paths.galaxy} replace />;

  const planets = system.planets;
  const statuses = planets.map((p) => getLevelStatus(snapshot.progress, p, unlockOptions));
  const layout = zigzagLayout(planets.length, 16, 93);
  const segments = smoothSegments(layout);
  const nextUp =
    planets.find((_, i) => statuses[i] === 'unlocked')?.id ??
    planets.find((_, i) => statuses[i] === 'completed')?.id;
  const scored = planets.filter((p) => p.inMvp && !p.isDemo);

  return (
    <main
      className="screen screen--map"
      style={{ '--system-bg': system.palette.background } as CSSProperties}
    >
      <ScreenHeader backTo={paths.galaxy} backLabel="Galaxy" title={system.name}>
        <StarTotal stars={systemStatus.starsEarned} label={`/ ${systemStatus.starsAvailable}`} />
      </ScreenHeader>
      <p className="map-subtitle">{system.description}</p>

      <section className="map-board map-board--system" aria-label={`${system.name} planets`}>
        <div className="map-sun" aria-hidden="true">
          <StarIcon systemId={system.id} size={360} />
        </div>
        <svg
          className="map-paths"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* Orbits: circles around the star (drawn in board %, so x and y radii differ). */}
          {layout.map((p, i) => {
            const rx = Math.hypot(p.x - SUN_X, ((p.y - 50) * 9) / 16);
            return (
              <ellipse
                key={`orbit-${i}`}
                className="map-orbit"
                cx={SUN_X}
                cy={50}
                rx={rx}
                ry={(rx * 16) / 9}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
          {segments.map((d, i) => {
            const next = statuses[i + 1];
            const open = next === 'unlocked' || next === 'completed';
            return (
              <path
                key={d}
                d={d}
                className={open ? 'map-path map-path--open' : 'map-path'}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>
        <ol className="map-nodes">
          {planets.map((planet, i) => {
            const status = statuses[i] ?? 'locked';
            const position = layout[i] ?? { x: 50, y: 50 };
            const playable = status === 'unlocked' || status === 'completed';
            const label = statusLabel(status, planet);
            const style = {
              left: `${position.x}%`,
              top: `${position.y}%`,
              '--node-colour': system.palette.primary,
            } as CSSProperties;
            return (
              <li key={planet.id} className="map-node-slot" style={style}>
                <button
                  type="button"
                  className={`map-node map-node--${status}${planet.isDemo ? ' map-node--training' : ''}`}
                  data-testid={`planet-${planet.id}`}
                  data-status={status}
                  disabled={!playable}
                  autoFocus={planet.id === nextUp}
                  onClick={() => void navigate(paths.level(planet.id))}
                >
                  <PlanetIcon planet={planet} size={planet.isDemo ? 50 : 64} dimmed={!playable} />
                  <span className="map-card">
                    <span className="map-card-title">{planet.name}</span>
                    <span className="map-card-meta">{formatGravity(planet.gravityMultiplier)}</span>
                    {!planet.isDemo && status !== 'coming-soon' && (
                      <StarRow earned={levelStars(snapshot.progress, planet.id)} size="sm" />
                    )}
                    {label && (
                      <span className={`map-card-tag map-card-tag--${status}`}>
                        {status === 'locked' && <LockIcon />}
                        {label}
                      </span>
                    )}
                    {!planet.isDemo && planet.inMvp && status === 'unlocked' && (
                      <span className="map-card-tag map-card-tag--new">
                        Level {scored.indexOf(planet) + 1}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>
      <p className="map-hint">
        {systemStatus.levelsCompleted} / {systemStatus.levelsPlayable} levels completed.
        {statuses.includes('coming-soon') &&
          ' Planets marked “Coming soon” arrive in later updates.'}
      </p>
    </main>
  );
}
