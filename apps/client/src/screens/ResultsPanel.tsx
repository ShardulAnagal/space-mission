import { useEffect, useState } from 'react';
import { audio } from '../audio/audioManager';
import { getSystemById, type RunOutcome } from '@space-mission/shared';
import { LevelLeaderboard } from '../components/LeaderboardPanel';
import { StarRow } from '../components/ui';
import type { RunReport } from '../game/launch';
import { useHotkeys } from '../hooks/useHotkeys';
import { formatRunTime } from '../lib/format';
import { starHint } from './starHint';
import { ONLINE_FEATURES_BUILT_IN } from '../lib/online';

export interface NextLevelChoice {
  name: string;
  playable: boolean;
  reason: string | undefined;
}

interface ResultsPanelProps {
  report: RunReport;
  /** Null when the run was not saved (crash, test level, or dev gravity override). */
  outcome: RunOutcome | null;
  isTraining: boolean;
  parTimeSeconds: number;
  next: NextLevelChoice | undefined;
  /** Shown when the result was not saved, e.g. "Dev gravity override: not saved". */
  unsavedNote: string | undefined;
  persistent: boolean;
  /** Signed-in runs waiting to reach the server. */
  pendingRuns: number;
  /** Catalogue level id (undefined for the dev test level: no leaderboard). */
  levelId: string | undefined;
  /** Combat draft (dev only): shows enemies and hits, and the hits rule in hints. */
  combat: boolean;
  /**
   * False in review mode (or with the dev "unlock everything" switch): every level is already
   * open, so "unlocked" messages would be misleading and are hidden.
   */
  locksEnabled: boolean;
  onRetry: () => void;
  onNext: () => void;
  onMap: () => void;
}

function NewBest({ show }: { show: boolean }) {
  return show ? <span className="new-best">New best!</span> : null;
}

/** Results after a run: stars one by one, coins, time vs par, unlocks, and what to do next. */
export function ResultsPanel(props: ResultsPanelProps) {
  const { report, outcome, isTraining, parTimeSeconds, next } = props;
  const completed = report.completed;
  const [tab, setTab] = useState<'summary' | 'leaderboard'>('summary');
  const canNext = completed && next?.playable === true;
  useHotkeys({
    r: props.onRetry,
    Escape: props.onMap,
    Enter: canNext ? props.onNext : props.onRetry,
  });

  const stars = outcome?.stars ?? 0;
  const unlockedSystems = props.locksEnabled ? (outcome?.unlockedSystemIds.length ?? 0) : 0;
  // One bell per star, in time with the pop-in animation; then the fanfare for a new system.
  useEffect(() => {
    if (!completed || isTraining) return;
    const timers = Array.from({ length: stars }, (_, i) =>
      setTimeout(() => audio.playStar(i), 250 + i * 350),
    );
    if (unlockedSystems > 0) timers.push(setTimeout(() => audio.play('unlock'), 400 + stars * 350));
    return () => timers.forEach(clearTimeout);
  }, [completed, isTraining, stars, unlockedSystems]);
  const parMs = parTimeSeconds * 1000;
  const combat = report.destroyedEnemyIds.length > 0 || report.hitsTaken > 0 || props.combat;
  const underPar = report.timeMs <= parMs;
  const showBest = outcome !== null && !outcome.firstClear;
  // Unsaved runs (dev tools, drafts) have no outcome: use the report's own numbers for the hint.
  const hint = starHint(report, stars, { isTraining, parTimeSeconds, combat });
  const showCrashes = !isTraining && !combat;

  const title = !completed ? 'Crashed' : isTraining ? 'Training complete!' : 'Level complete!';
  const systems = props.locksEnabled
    ? (outcome?.unlockedSystemIds ?? []).map((id) => getSystemById(id)?.name ?? id)
    : [];

  return (
    <div className="results-backdrop">
      <section
        className={`results ${completed ? 'results--complete' : 'results--crashed'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="results-title"
        data-testid="results"
        data-outcome={completed ? 'complete' : 'crashed'}
      >
        <h2 id="results-title" className="results-title">
          {title}
        </h2>
        {outcome?.firstClear && <p className="first-clear">First clear!</p>}

        {completed && !isTraining && <StarRow earned={stars} size="lg" animate />}
        {completed && isTraining && <p className="results-note">Training levels award no stars.</p>}

        {systems.map((name) => (
          <p key={name} className="unlock-banner" data-testid="unlock-banner">
            New star system unlocked: <strong>{name}</strong>
          </p>
        ))}

        {completed && props.levelId && ONLINE_FEATURES_BUILT_IN && (
          <div className="segmented segmented--center" role="tablist" aria-label="Results">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'summary'}
              className={
                tab === 'summary' ? 'segmented-option segmented-option--on' : 'segmented-option'
              }
              onClick={() => setTab('summary')}
            >
              Summary
            </button>
            <button
              type="button"
              role="tab"
              data-testid="results-leaderboard-tab"
              aria-selected={tab === 'leaderboard'}
              className={
                tab === 'leaderboard' ? 'segmented-option segmented-option--on' : 'segmented-option'
              }
              onClick={() => setTab('leaderboard')}
            >
              Leaderboard
            </button>
          </div>
        )}
        {tab === 'leaderboard' && props.levelId ? (
          <LevelLeaderboard levelId={props.levelId} refreshKey={outcome} />
        ) : (
          <>
            <dl className="results-stats">
              <div>
                <dt>Coins</dt>
                <dd data-testid="results-coins">
                  {report.coinsCollected} / {report.coinsTotal}
                  <NewBest show={showBest && (outcome?.newBest.coins ?? false)} />
                </dd>
              </div>
              <div>
                <dt>Time</dt>
                <dd>
                  {formatRunTime(report.timeMs, 2)}
                  {completed && !isTraining && (
                    <span className={underPar ? 'par par--ok' : 'par'}>
                      par {formatRunTime(parMs)} {underPar ? '✓' : ''}
                    </span>
                  )}
                  <NewBest show={showBest && (outcome?.newBest.time ?? false)} />
                </dd>
              </div>
              {showCrashes && (
                <div>
                  <dt>Crashes</dt>
                  <dd data-testid="results-crashes">
                    {report.crashes}
                    <span className={report.crashes === 0 ? 'par par--ok' : 'par'}>
                      {report.crashes === 0 ? 'none ✓' : 'respawned at checkpoints'}
                    </span>
                  </dd>
                </div>
              )}
              {combat && (
                <div>
                  <dt>Combat</dt>
                  <dd data-testid="results-combat">
                    {report.destroyedEnemyIds.length} destroyed
                    <span className={report.hitsTaken <= 1 ? 'par par--ok' : 'par'}>
                      {report.hitsTaken} hit{report.hitsTaken === 1 ? '' : 's'} taken
                    </span>
                  </dd>
                </div>
              )}
            </dl>

            {outcome && outcome.coinsBanked > 0 && (
              <p className="coins-banked" data-testid="coins-banked">
                +{outcome.coinsBanked} coin{outcome.coinsBanked === 1 ? '' : 's'} banked
              </p>
            )}
            {hint && <p className="results-hint">{hint}</p>}
            {props.locksEnabled &&
            completed &&
            next?.playable &&
            outcome?.unlockedLevelIds.length ? (
              <p className="results-note">{next.name} unlocked!</p>
            ) : null}
            {props.unsavedNote && <p className="results-warning">{props.unsavedNote}</p>}
            {!props.persistent && (
              <p className="results-warning">
                Storage is blocked: progress lasts until you close the tab.
              </p>
            )}
          </>
        )}
        {props.pendingRuns > 0 && (
          <p className="results-warning" data-testid="results-not-synced">
            Not synced yet: the server can’t be reached, so this result will be sent later.
          </p>
        )}
        <div className="results-actions">
          <button
            type="button"
            className={canNext ? 'button button--secondary' : 'button'}
            data-testid="retry"
            autoFocus={!canNext}
            onClick={props.onRetry}
          >
            ↻ Retry <kbd>R</kbd>
          </button>
          {completed && next && (
            <button
              type="button"
              className="button"
              data-testid="next-level"
              autoFocus={canNext}
              disabled={!next.playable}
              title={next.reason}
              onClick={props.onNext}
            >
              Next: {next.name} ▶ <kbd>Enter</kbd>
            </button>
          )}
          <button
            type="button"
            className="button button--ghost"
            data-testid="back-to-map"
            onClick={props.onMap}
          >
            Back to map <kbd>Esc</kbd>
          </button>
        </div>
        {completed && next && !next.playable && next.reason && (
          <p className="results-note">Next level: {next.reason}</p>
        )}
      </section>
    </div>
  );
}
