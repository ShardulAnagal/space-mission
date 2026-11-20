import { useEffect, useRef, useState } from 'react';
import { HOW_TO_MS } from './endlessHowToSeen';

/** The first-run card: what Deep Space Run is, in one line. Any key or click skips it. */
export function HowToCard({ onDone }: { onDone: () => void }) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  const [left, setLeft] = useState(Math.ceil(HOW_TO_MS / 1000));
  useEffect(() => {
    const started = Date.now();
    const tick = setInterval(() => {
      const remaining = HOW_TO_MS - (Date.now() - started);
      if (remaining <= 0) done.current();
      else setLeft(Math.ceil(remaining / 1000));
    }, 200);
    const skip = (event: KeyboardEvent) => {
      if (event.repeat) return;
      event.preventDefault();
      done.current();
    };
    window.addEventListener('keydown', skip);
    return () => {
      clearInterval(tick);
      window.removeEventListener('keydown', skip);
    };
  }, []);

  return (
    <div
      className="howto-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="howto-title"
      data-testid="endless-howto"
      onClick={() => done.current()}
    >
      <section className="howto-card">
        <h2 id="howto-title">Deep Space Run</h2>
        <p className="howto-rules">
          Fly as far as you can. One hit ends the run. Collect coins and shields.
        </p>
        <p className="howto-detail">
          The screen moves on by itself and gets faster the further you fly. Same controls as the
          levels.
        </p>
        <button type="button" className="button" data-testid="endless-howto-start">
          Start ({left})
        </button>
      </section>
    </div>
  );
}
