import type { CSSProperties } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import {
  getLevelStatus,
  getPlanetPalette,
  getSystemById,
  getSystemStatus,
  levelStars,
  type LevelStatus,
  type Planet,
} from '@space-mission/shared';
import { LockIcon, PlanetOrb, ScreenHeader, StarRow, StarTotal } from '../components/ui';
import { useHotkeys } from '../hooks/useHotkeys';
import { formatGravity } from '../lib/format';
import { smoothSegments, zigzagLayout } from '../lib/mapLayout';
import { paths } from '../paths';
import { useProgress } from '../progress/progressContext';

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
  const layout = zigzagLayout(planets.length);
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
        <svg
          className="map-paths"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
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
            const palette = getPlanetPalette(planet);
            const label = statusLabel(status, planet);
            const style = {
              left: `${position.x}%`,
              top: `${position.y}%`,
              '--node-colour': palette.primary,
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
                  <PlanetOrb
                    palette={palette}
                    size={planet.isDemo ? 46 : 58}
                    dimmed={!playable}
                    ringed={planet.id === 'sol-saturn'}
                  />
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
        {systemStatus.levelsCompleted} / {systemStatus.levelsPlayable} playable levels completed.
        Planets marked “Coming soon” arrive in later updates.
      </p>
    </main>
  );
}
