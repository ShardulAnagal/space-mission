import { lazy, Suspense, useEffect } from 'react';
import { PhaserGame } from './PhaserGame';

// Dev-only: the dynamic import sits behind a compile-time constant, so production builds drop it.
const TuningPanel = import.meta.env.DEV ? lazy(() => import('./dev/TuningPanel')) : null;

interface PlayScreenProps {
  onExit: () => void;
}

/** Hosts the playable test level, with a way back to the title screen. */
export function PlayScreen({ onExit }: PlayScreenProps) {
  useEffect(() => {
    // Make sure no button keeps focus, so Space/Enter go to the game rather than "clicking" it.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }, []);

  return (
    <main className="play">
      <header className="play-bar">
        <button type="button" className="button button--ghost" onClick={onExit}>
          ← Back to title
        </button>
        <h1 className="play-title">Flight test</h1>
        <p className="play-help">↑/W/Space thrust · ←→/A D steer · P pause · R restart</p>
      </header>
      <section className="play-frame" aria-label="Game">
        <PhaserGame mode="flight" />
      </section>
      {TuningPanel && (
        <Suspense fallback={null}>
          <TuningPanel />
        </Suspense>
      )}
    </main>
  );
}
