import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ScreenHeader } from '../components/ui';
import { useHotkeys } from '../hooks/useHotkeys';
import { paths } from '../paths';
import { useProgress } from '../progress/progressContext';

export function SettingsScreen() {
  const navigate = useNavigate();
  const { snapshot, resetProgress } = useProgress();
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  useHotkeys({
    Escape: () => (confirming ? setConfirming(false) : void navigate(paths.title)),
  });

  const reset = async () => {
    await resetProgress();
    setConfirming(false);
    setDone(true);
  };

  return (
    <main className="screen screen--settings">
      <ScreenHeader backTo={paths.title} backLabel="Title" title="Settings" />

      <section className="settings-section" aria-labelledby="settings-progress">
        <h2 id="settings-progress">Progress</h2>
        <p>
          You are playing as a guest. Your stars and best times are saved in this browser only.
          Accounts and cloud saves are coming in a later update.
        </p>
        {!confirming ? (
          <button
            type="button"
            className="button button--danger"
            data-testid="reset-progress"
            onClick={() => {
              setDone(false);
              setConfirming(true);
            }}
          >
            Reset progress…
          </button>
        ) : (
          <div className="confirm-box" role="alertdialog" aria-labelledby="confirm-reset-text">
            <p id="confirm-reset-text">
              This permanently deletes every star, best time and unlock in this browser. It cannot
              be undone.
            </p>
            <div className="confirm-actions">
              <button
                type="button"
                className="button button--danger"
                data-testid="confirm-reset"
                onClick={() => void reset()}
              >
                Yes, reset everything
              </button>
              <button
                type="button"
                className="button button--ghost"
                autoFocus
                onClick={() => setConfirming(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
        {done && (
          <p className="settings-done" role="status">
            Progress reset.
          </p>
        )}
      </section>

      <section className="settings-section" aria-labelledby="settings-audio">
        <h2 id="settings-audio">Audio</h2>
        <p className="settings-muted">
          Music and sound effect volumes will appear here once the game has audio.
        </p>
      </section>

      <section className="settings-section" aria-labelledby="settings-about">
        <h2 id="settings-about">About this save</h2>
        <p className="settings-muted">
          Guest id: <code>{snapshot.guestId}</code>
          <br />
          {snapshot.persistent
            ? 'Stored in this browser’s local storage.'
            : 'This browser is blocking storage, so progress lasts until you close the tab.'}
        </p>
      </section>
    </main>
  );
}
