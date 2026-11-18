import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  allPlayablePlanets,
  ANDROMEDA_DRAFTS,
  getLevelStatus,
  getPlanetById,
  totalStars,
} from '@space-mission/shared';
import { ScreenHeader, StarTotal } from '../../components/ui';
import { TEST_LEVEL_ID } from '../../game/levels/testLevel';
import { useHotkeys } from '../../hooks/useHotkeys';
import { paths } from '../../paths';
import { useProgress } from '../../progress/progressContext';

/**
 * Development-only tools. Lazy-loaded behind `import.meta.env.DEV`, so production builds have
 * neither this screen nor its route.
 */
export default function DevMenuScreen() {
  const navigate = useNavigate();
  const { snapshot, unlockOptions, setUnlockAll, resetProgress } = useProgress();
  const [message, setMessage] = useState('');
  useHotkeys({ Escape: () => void navigate(paths.title) });

  return (
    <main className="screen screen--dev">
      <ScreenHeader backTo={paths.title} backLabel="Title" title="Dev tools">
        <StarTotal stars={totalStars(snapshot.progress)} />
      </ScreenHeader>

      <section className="settings-section">
        <h2>Progress</h2>
        <label className="dev-toggle">
          <input
            type="checkbox"
            data-testid="unlock-all"
            checked={unlockOptions.unlockAll === true}
            onChange={(e) => {
              setUnlockAll(e.target.checked);
              setMessage(e.target.checked ? 'Everything unlocked.' : 'Normal unlock rules.');
            }}
          />
          Unlock everything (dev switch; your real progress is unchanged)
        </label>
        <button
          type="button"
          className="button button--danger"
          data-testid="dev-reset"
          onClick={() =>
            void resetProgress().then(() => setMessage('Progress reset (guest id kept).'))
          }
        >
          Reset progress
        </button>
        {message && (
          <p className="settings-done" role="status">
            {message}
          </p>
        )}
      </section>

      <section className="settings-section">
        <h2>Level jump</h2>
        <p className="settings-muted">“Play” skips the intro and ignores locks.</p>
        <table className="dev-levels">
          <thead>
            <tr>
              <th>Level</th>
              <th>Status</th>
              <th>Best</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {allPlayablePlanets().map((planet) => {
              const best = snapshot.progress.levels[planet.id];
              return (
                <tr key={planet.id}>
                  <td>
                    {planet.name}
                    {planet.isDemo ? ' (training)' : ''}
                  </td>
                  <td>{getLevelStatus(snapshot.progress, planet, unlockOptions)}</td>
                  <td>{best ? `${best.bestStars}★ · ${best.bestCoins} coins` : '–'}</td>
                  <td className="dev-links">
                    <Link to={paths.level(planet.id)}>Intro</Link>
                    <Link to={paths.play(planet.id, true)} data-testid={`dev-play-${planet.id}`}>
                      Play
                    </Link>
                  </td>
                </tr>
              );
            })}
            <tr>
              <td>Phase 1 flight test</td>
              <td>dev</td>
              <td>not saved</td>
              <td className="dev-links">
                <Link to={paths.play(TEST_LEVEL_ID)} data-testid="dev-play-test">
                  Play
                </Link>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="settings-section" data-testid="andromeda-drafts">
        <h2>Andromeda drafts (combat, dev only, not saved)</h2>
        <p className="settings-muted">
          The Phase 5 combat levels, parked for the future Andromeda galaxy so the combat code stays
          exercised. Weapons, enemies, hull and the mini-boss work here only. Runs are never saved
          and never reach the server, the wallet or the leaderboards.
        </p>
        <table className="dev-levels">
          <thead>
            <tr>
              <th>Draft</th>
              <th>Built on</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {ANDROMEDA_DRAFTS.map((draft) => (
              <tr key={draft.id}>
                <td>{draft.title}</td>
                <td>{getPlanetById(draft.basePlanetId)?.name ?? draft.basePlanetId}</td>
                <td className="dev-links">
                  <Link to={paths.play(draft.id)} data-testid={`dev-play-${draft.id}`}>
                    Play
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="settings-muted">
          In a draft: <kbd>X</kbd>/<kbd>J</kbd> fire, <kbd>H</kbd> refill hull and shield,{' '}
          <kbd>K</kbd> skip to the mini-boss, <kbd>G</kbd> god mode; spawn buttons appear in the
          debug panel (<kbd>`</kbd>).
        </p>
      </section>

      <section className="settings-section">
        <h2>Inside a level</h2>
        <ul className="settings-muted">
          <li>
            <kbd>1</kbd>–<kbd>8</kbd> or click the list: replay with a Solar System planet’s gravity
            (results aren’t saved); <kbd>0</kbd> restores the level’s own gravity.
          </li>
          <li>
            <kbd>`</kbd> toggles the debug overlay: hitboxes, FPS, velocity and tuning, plus the
            gravity list and dev key help (hidden otherwise, so they never cover the play area).
          </li>
          <li>
            <kbd>G</kbd> god mode (no crashes, not saved). The combat keys (<kbd>H</kbd>,{' '}
            <kbd>K</kbd>) only exist in the Andromeda drafts.
          </li>
          <li>“◂ Tuning (dev)” at the top right edits the flight feel live.</li>
        </ul>
      </section>
    </main>
  );
}
