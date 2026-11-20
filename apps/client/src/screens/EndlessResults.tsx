import { endlessZoneLabel, type EndlessStats } from '@space-mission/shared';
import type { EndlessReport } from '../game/endless/endlessLaunch';
import { useHotkeys } from '../hooks/useHotkeys';
import { grouped } from '../lib/format';
import type { EndlessOutcome } from '../progress/ProgressRepository';

interface EndlessResultsProps {
  report: EndlessReport;
  /** Null when the run was not saved (dev tools, or the save failed). */
  outcome: EndlessOutcome | null;
  /** The player's bests after this run (or as they were, if it wasn't saved). */
  best: EndlessStats;
  unsavedNote: string | undefined;
  persistent: boolean;
  onRetry: () => void;
  onTitle: () => void;
}

function NewBest({ show }: { show: boolean }) {
  return show ? <span className="new-best">New best!</span> : null;
}

/** After a Deep Space Run: score, distance, furthest zone, coins, bests; Run again or Title. */
export function EndlessResults(props: EndlessResultsProps) {
  const { report, outcome, best } = props;
  useHotkeys({ r: props.onRetry, Enter: props.onRetry, Escape: props.onTitle });
  const score = report.submission.score;
  const newBest = outcome?.newBest;
  const anyBest = newBest !== undefined && (newBest.score || newBest.distance || newBest.zone);

  return (
    <div className="results-backdrop">
      <section
        className="results results--endless"
        role="dialog"
        aria-modal="true"
        aria-labelledby="endless-results-title"
        data-testid="endless-results"
      >
        <h2 id="endless-results-title" className="results-title">
          {anyBest && best.runs > 1 ? 'New best!' : 'Run over'}
        </h2>
        <p className="endless-score" data-testid="endless-score">
          {grouped(score)}
          <span className="endless-score-label">points</span>
          <NewBest show={newBest?.score === true && best.runs > 1} />
        </p>
        <dl className="results-stats">
          <div>
            <dt>Distance</dt>
            <dd data-testid="endless-distance">
              {grouped(report.distanceM)} m
              <NewBest show={newBest?.distance === true && best.runs > 1} />
            </dd>
          </div>
          <div>
            <dt>Furthest</dt>
            <dd data-testid="endless-furthest">
              {endlessZoneLabel(report.furthestZone)}
              <NewBest show={newBest?.zone === true && best.runs > 1} />
            </dd>
          </div>
          <div>
            <dt>Coins</dt>
            <dd data-testid="endless-coins">{report.coins}</dd>
          </div>
        </dl>
        {outcome && outcome.coinsBanked > 0 && (
          <p className="coins-banked" data-testid="coins-banked">
            +{outcome.coinsBanked} coin{outcome.coinsBanked === 1 ? '' : 's'} banked
          </p>
        )}
        {outcome && !outcome.queued && outcome.coinsBanked < outcome.coins && (
          <p className="results-note">Today&apos;s Deep Space coin limit is reached.</p>
        )}
        {best.runs > 0 && (
          <p className="endless-best" data-testid="endless-best">
            My best: <strong>{endlessZoneLabel(best.furthestZone)}</strong> ·{' '}
            {grouped(best.bestScore)} points · {grouped(best.bestDistanceM)} m
          </p>
        )}
        {outcome?.queued && (
          <p className="results-note">Saved on this device; it is sent when you are back online.</p>
        )}
        {props.unsavedNote && <p className="results-warning">{props.unsavedNote}</p>}
        {!props.persistent && (
          <p className="results-warning">
            Storage is blocked: your best lasts until you close the tab.
          </p>
        )}
        <div className="results-actions">
          <button
            type="button"
            className="button button--big"
            data-testid="endless-run-again"
            onClick={props.onRetry}
          >
            ▶ Run again <kbd>R</kbd>
          </button>
          <button
            type="button"
            className="button button--secondary"
            data-testid="endless-title"
            onClick={props.onTitle}
          >
            Title <kbd>Esc</kbd>
          </button>
        </div>
      </section>
    </div>
  );
}
