import { MILKY_WAY } from '@space-mission/shared';
import { PhaserGame } from './components/PhaserGame';
import { ServerStatus } from './components/ServerStatus';
import { formatGravity, planetTags } from './lib/format';

/** Placeholder title screen: proves React, Phaser, the shared catalogue and the API all work. */
export function App() {
  return (
    <main className="app">
      <header className="title">
        <h1>Space Mission</h1>
        <p className="subtitle">Phase 0 skeleton · no gameplay yet</p>
        <ServerStatus />
      </header>

      <section className="game-frame" aria-label="Game preview">
        <PhaserGame />
      </section>

      <section aria-labelledby="catalogue-heading">
        <h2 id="catalogue-heading">{MILKY_WAY.name}: star systems</h2>
        <ol className="systems">
          {MILKY_WAY.systems.map((system) => (
            <li key={system.id} className="system" style={{ borderColor: system.palette.primary }}>
              <h3>
                <span className="system-order">{system.order}.</span> {system.name}
              </h3>
              <p className="system-description">{system.description}</p>
              <p className="system-meta">
                {system.planets.length} planets ·{' '}
                {system.starsRequiredToUnlock === 0
                  ? 'Unlocked'
                  : `Requires ${system.starsRequiredToUnlock} ★`}
              </p>
              <ol className="planets">
                {system.planets.map((planet) => (
                  <li key={planet.id} className={planet.inMvp ? 'planet planet--mvp' : 'planet'}>
                    <span className="planet-name">{planet.name}</span>
                    <span className="planet-gravity">
                      {formatGravity(planet.gravityMultiplier)}
                    </span>
                    {planetTags(planet).map((tag) => (
                      <span key={tag} className={`tag tag--${tag.toLowerCase()}`}>
                        {tag}
                      </span>
                    ))}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
