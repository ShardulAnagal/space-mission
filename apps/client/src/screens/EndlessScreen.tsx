import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import type Phaser from 'phaser';
import { randomSeed } from '@space-mission/shared';
import { MuteButton } from '../components/MuteButton';
import { PhaserGame } from '../components/PhaserGame';
import { restartEndless, type GameOptions } from '../game/createGame';
import type { EndlessDevOptions, EndlessReport } from '../game/endless/endlessLaunch';
import { endlessOpen } from '../game/endless/endlessLogic';
import { ApiError } from '../lib/api';
import { paths } from '../paths';
import { EndlessRejectedError } from '../progress/endlessLocal';
import type { EndlessOutcome } from '../progress/ProgressRepository';
import { useProgress } from '../progress/progressContext';
import { EndlessResults } from './EndlessResults';
import { HowToCard } from './EndlessHowTo';
import { howToSeen, markHowToSeen } from './endlessHowToSeen';

interface Finished {
  report: EndlessReport;
  outcome: EndlessOutcome | null;
  unsavedNote: string | undefined;
}

/** Development builds: `/endless?zone=5&speed=4&god=1&seed=123` (all optional). */
function devOptions(search: URLSearchParams): { dev?: EndlessDevOptions; seed?: number } {
  if (!import.meta.env.DEV) return {};
  const int = (name: string) => {
    const value = Number.parseInt(search.get(name) ?? '', 10);
    return Number.isFinite(value) ? value : undefined;
  };
  const dev: EndlessDevOptions = {
    startZone: Math.max(0, int('zone') ?? 0),
    timeScale: Math.max(1, Math.min(8, int('speed') ?? 1)),
    godMode: search.get('god') === '1',
  };
  const seed = int('seed');
  return { dev, ...(seed !== undefined ? { seed: seed >>> 0 } : {}) };
}

/** Route guard: Deep Space Run opens after Earth (always in review mode and dev builds). */
export function EndlessRoute() {
  const { snapshot, unlockOptions } = useProgress();
  if (!endlessOpen(snapshot.progress, unlockOptions, import.meta.env.DEV)) {
    return <Navigate to={paths.title} replace />;
  }
  return <EndlessScreen />;
}

function EndlessScreen() {
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const { snapshot, recordEndlessRun } = useProgress();
  const gameRef = useRef<Phaser.Game | null>(null);
  const [howTo, setHowTo] = useState(() => !howToSeen());
  const [finished, setFinished] = useState<Finished | null>(null);
  const [dev] = useState(() => devOptions(search));

  // Phaser reads the latest best and calls the latest handler through refs (the game stays put).
  const bestRef = useRef(snapshot.endless.bestDistanceM);
  useEffect(() => {
    bestRef.current = snapshot.endless.bestDistanceM;
  });
  const handlerRef = useRef<(report: EndlessReport) => void>(() => undefined);
  useEffect(() => {
    handlerRef.current = (report) => {
      // Every reason not to save is a dev tool, so production builds drop this branch.
      if (import.meta.env.DEV && report.devUsed) {
        setFinished({
          report,
          outcome: null,
          unsavedNote: 'Dev run (god mode, time scale or start zone): not saved.',
        });
        return;
      }
      recordEndlessRun(report.submission)
        .then((outcome) => setFinished({ report, outcome, unsavedNote: undefined }))
        .catch((error: unknown) => {
          const rejected = error instanceof ApiError || error instanceof EndlessRejectedError;
          if (!rejected) console.error('Could not save the run', error);
          setFinished({
            report,
            outcome: null,
            unsavedNote: rejected
              ? `This run was not accepted: ${error.message}`
              : 'The run could not be saved.',
          });
        });
    };
  });

  const options = useMemo<GameOptions>(
    () => ({
      mode: 'endless',
      launch: {
        nextSeed: () => dev.seed ?? randomSeed(),
        bestDistanceM: () => bestRef.current,
        ...(dev.dev ? { dev: dev.dev } : {}),
        onRunFinished: (report) => handlerRef.current(report),
      },
    }),
    [dev],
  );

  useEffect(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }, [howTo]);

  const closeHowTo = () => {
    markHowToSeen();
    setHowTo(false);
  };
  const retry = () => {
    setFinished(null);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (gameRef.current) restartEndless(gameRef.current);
  };
  const toTitle = () => void navigate(paths.title, { replace: true });

  return (
    <main className="play">
      <header className="play-bar">
        <button type="button" className="button button--ghost" onClick={toTitle}>
          ← Title
        </button>
        <h1 className="play-title">Deep Space Run</h1>
        <p className="play-help">
          ↑/W/Space thrust · ←→/A D steer · P/Esc pause · R restart · M mute
        </p>
        <MuteButton />
      </header>
      <section className="play-frame" aria-label="Game">
        {howTo ? (
          <HowToCard onDone={closeHowTo} />
        ) : (
          <PhaserGame options={options} gameRef={gameRef} />
        )}
        {finished && (
          <EndlessResults
            report={finished.report}
            outcome={finished.outcome}
            best={finished.outcome?.stats ?? snapshot.endless}
            unsavedNote={finished.unsavedNote}
            persistent={snapshot.persistent}
            onRetry={retry}
            onTitle={toTitle}
          />
        )}
      </section>
    </main>
  );
}
