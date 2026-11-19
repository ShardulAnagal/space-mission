import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import type Phaser from 'phaser';
import {
  canPlay,
  completesMilkyWay,
  galaxyStarsAvailable,
  getDraftLevel,
  ResultValidationError,
  totalStars,
  type RunOutcome,
} from '@space-mission/shared';
import { MuteButton } from '../components/MuteButton';
import { PhaserGame } from '../components/PhaserGame';
import { restartFlight, type GameOptions } from '../game/createGame';
import type { RunReport } from '../game/launch';
import { TEST_LEVEL, TEST_LEVEL_ID } from '../game/levels/testLevel';
import { ApiError } from '../lib/api';
import { paths } from '../paths';
import { browserStorage } from '../progress/LocalStorageProgressRepository';
import { recordAttempt, recordCrash } from '../progress/playStats';
import { useProgress } from '../progress/progressContext';
import { getLevelInfo, nextLevelFor } from './levelInfo';
import { MilkyWayComplete } from './MilkyWayComplete';
import { ResultsPanel } from './ResultsPanel';
import { unsavedNoteFor } from './unsavedNote';

// Dev-only: the dynamic import sits behind a compile-time constant, so production builds drop it.
const TuningPanel = import.meta.env.DEV
  ? lazy(() => import('../components/dev/TuningPanel'))
  : null;

interface Finished {
  report: RunReport;
  outcome: RunOutcome | null;
  unsavedNote: string | undefined;
}

/** Route guard: only launch levels that exist and are unlocked (dev jumps excepted). */
export function PlayRoute() {
  const { levelId = '' } = useParams();
  const [search] = useSearchParams();
  const { snapshot, unlockOptions } = useProgress();
  // Dev-only levels (the flight test and the Andromeda combat drafts) are never saved.
  const isTest =
    import.meta.env.DEV && (levelId === TEST_LEVEL_ID || getDraftLevel(levelId) !== undefined);
  const devJump = import.meta.env.DEV && search.get('dev') === '1';
  const info = getLevelInfo(levelId);
  if (!isTest && !info) return <Navigate to={paths.galaxy} replace />;
  if (!isTest && !devJump && !canPlay(snapshot.progress, levelId, unlockOptions)) {
    return <Navigate to={paths.level(levelId)} replace />;
  }
  // key: a new level always gets a fresh game.
  return <PlayScreen key={levelId} levelId={levelId} />;
}

function PlayScreen({ levelId }: { levelId: string }) {
  const navigate = useNavigate();
  const { snapshot, unlockOptions, recordRun } = useProgress();
  const gameRef = useRef<Phaser.Game | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [celebrated, setCelebrated] = useState(false);

  const info = getLevelInfo(levelId);
  const isTest = import.meta.env.DEV && levelId === TEST_LEVEL_ID;
  const draft = import.meta.env.DEV ? getDraftLevel(levelId) : undefined;
  const parTimeSeconds =
    info?.level.parTimeSeconds ??
    (import.meta.env.DEV ? (draft?.level ?? TEST_LEVEL).parTimeSeconds : 0);
  const mapPath = info ? paths.system(info.system.id) : paths.dev;

  // Phaser calls the latest handler through a ref, so the launch object (and game) stays stable.
  const handlerRef = useRef<(report: RunReport) => void>(() => undefined);
  useEffect(() => {
    handlerRef.current = (report) => {
      // Every reason not to save is a dev tool, so production builds drop this check entirely.
      const unsavedNote = import.meta.env.DEV
        ? unsavedNoteFor(report, { dev: true, isTest })
        : undefined;
      if (!report.completed || unsavedNote) {
        setFinished({ report, outcome: null, unsavedNote });
        return;
      }
      recordRun(report)
        .then((outcome) => setFinished({ report, outcome, unsavedNote }))
        .catch((error: unknown) => {
          // Validation rejections (local or server) are expected for impossible runs: no console noise.
          const rejected = error instanceof ApiError || error instanceof ResultValidationError;
          if (!rejected) console.error('Could not save the result', error);
          setFinished({
            report,
            outcome: null,
            unsavedNote: rejected
              ? `This result was not accepted: ${error.message}`
              : 'The result could not be saved.',
          });
        });
    };
  });
  const options = useMemo<GameOptions>(() => {
    // Local play statistics (attempts, crashes) for catalogue levels only; never sent anywhere.
    const tracked = getLevelInfo(levelId) !== undefined;
    return {
      mode: 'flight',
      launch: {
        levelId,
        onRunFinished: (r) => handlerRef.current(r),
        onRunEvent: (event) => {
          if (!tracked) return;
          if (event === 'start') recordAttempt(browserStorage(), levelId);
          else recordCrash(browserStorage(), levelId);
        },
      },
    };
  }, [levelId]);

  useEffect(() => {
    // Make sure no button keeps focus, so Space/Enter go to the game rather than "clicking" it.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }, []);

  const retry = () => {
    setFinished(null);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (gameRef.current) restartFlight(gameRef.current);
  };
  const next = info ? nextLevelFor(snapshot.progress, levelId, unlockOptions) : undefined;
  const goNext = () => {
    if (next?.playable) void navigate(paths.level(next.planet.id), { replace: true });
  };
  const goMap = () => void navigate(mapPath, { replace: true });

  return (
    <main className="play">
      <header className="play-bar">
        <button type="button" className="button button--ghost" onClick={goMap}>
          ← {info ? info.system.name : 'Back'}
        </button>
        <h1 className="play-title">
          {info
            ? `${info.planet.name} · ${info.label}`
            : import.meta.env.DEV
              ? draft
                ? `Andromeda draft (combat, dev only, not saved) · ${draft.title}`
                : 'Flight test (dev)'
              : ''}
        </h1>
        <p className="play-help">
          ↑/W/Space thrust · ←→/A D steer · P/Esc pause · R restart · M mute
          {draft ? ' · X/J fire' : ''}
        </p>
        <MuteButton />
      </header>
      <section className="play-frame" aria-label="Game">
        <PhaserGame options={options} gameRef={gameRef} />
        {finished?.outcome && completesMilkyWay(levelId, finished.outcome) && !celebrated ? (
          <MilkyWayComplete
            totalStars={totalStars(finished.outcome.progress)}
            starsAvailable={galaxyStarsAvailable()}
            onContinue={() => setCelebrated(true)}
          />
        ) : finished ? (
          <ResultsPanel
            report={finished.report}
            outcome={finished.outcome}
            isTraining={info?.planet.isDemo ?? false}
            parTimeSeconds={parTimeSeconds}
            next={
              next && {
                name: next.planet.name,
                playable: next.playable,
                reason: next.reason,
              }
            }
            unsavedNote={finished.unsavedNote}
            persistent={snapshot.persistent}
            pendingRuns={snapshot.pendingRuns}
            levelId={info ? levelId : undefined}
            combat={draft !== undefined}
            locksEnabled={unlockOptions.unlockAll !== true}
            onRetry={retry}
            onNext={goNext}
            onMap={goMap}
          />
        ) : null}
      </section>
      {TuningPanel && (
        <Suspense fallback={null}>
          <TuningPanel />
        </Suspense>
      )}
    </main>
  );
}
