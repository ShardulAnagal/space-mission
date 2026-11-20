import { useState, type FormEvent } from 'react';
import { GAME_BRAND } from '@space-mission/shared';
import { useNavigate } from 'react-router';
import { ApiError, NetworkError } from '../lib/api';
import { audio } from '../audio/audioManager';
import { ScreenHeader } from '../components/ui';
import { useAudioSettings } from '../hooks/useAudioSettings';
import { useGameSettings } from '../hooks/useGameSettings';
import { gameSettings } from '../settings/gameSettings';
import { useHotkeys } from '../hooks/useHotkeys';
import { paths } from '../paths';
import { useProgress } from '../progress/progressContext';
import { ONLINE_FEATURES_BUILT_IN } from '../lib/online';

export function SettingsScreen() {
  const navigate = useNavigate();
  const { snapshot, resetProgress, account } = useProgress();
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
        {account ? (
          <p>
            Signed in as <strong>{account.username}</strong>. Your progress is saved to your account
            on the server. Resetting an account isn’t available in the game yet.
          </p>
        ) : (
          <p>
            You are playing as a guest. Your stars and best times are saved in this browser only.
            {ONLINE_FEATURES_BUILT_IN && ' Create an account to keep them safe in the cloud.'}
          </p>
        )}
        {account ? null : !confirming ? (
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

      {account && <DeleteAccountSection />}

      <AudioSettingsSection />

      <AccessibilitySection />

      <section className="settings-section" aria-labelledby="settings-about">
        <h2 id="settings-about">About this save</h2>
        <p className="settings-muted">
          {snapshot.guestId ? (
            <>
              Guest id: <code>{snapshot.guestId}</code>
              <br />
              {snapshot.persistent
                ? 'Stored in this browser’s local storage.'
                : 'This browser is blocking storage, so progress lasts until you close the tab.'}
            </>
          ) : (
            `Stored on the ${GAME_BRAND.name} server. Only your username is public.`
          )}
        </p>
      </section>
    </main>
  );
}

function AudioSettingsSection() {
  const settings = useAudioSettings();
  const slider = (key: 'musicVolume' | 'sfxVolume', label: string) => (
    <label className="volume-row">
      <span>{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        data-testid={`volume-${key}`}
        value={Math.round(settings[key] * 100)}
        onChange={(e) => audio.updateSettings({ [key]: Number(e.target.value) / 100 })}
      />
      <output>{Math.round(settings[key] * 100)}%</output>
    </label>
  );
  return (
    <section className="settings-section" aria-labelledby="settings-audio">
      <h2 id="settings-audio">Audio</h2>
      {slider('musicVolume', 'Music')}
      {slider('sfxVolume', 'Sound effects')}
      <label className="dev-toggle">
        <input
          type="checkbox"
          data-testid="mute-all"
          checked={settings.muted}
          onChange={(e) => audio.updateSettings({ muted: e.target.checked })}
        />
        Mute everything (M during play)
      </label>
      <p className="settings-muted">
        All music and sound effects are generated live by the game. Sound starts after your first
        click or key press (a browser rule).
      </p>
    </section>
  );
}

function DeleteAccountSection() {
  const navigate = useNavigate();
  const { account, deleteAccount } = useProgress();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await deleteAccount(password);
      void navigate(paths.title, { replace: true });
    } catch (caught) {
      setBusy(false);
      setError(
        caught instanceof ApiError
          ? caught.message
          : caught instanceof NetworkError
            ? 'The server can’t be reached. Try again later.'
            : 'Something went wrong.',
      );
    }
  };

  return (
    <section className="settings-section settings-danger" aria-labelledby="settings-delete">
      <h2 id="settings-delete">Delete account</h2>
      <p className="settings-muted">
        Permanently deletes <strong>{account?.username}</strong> and everything saved with it:
        progress, best times, coins and leaderboard entries. This cannot be undone.
      </p>
      {!open ? (
        <button
          type="button"
          className="button button--danger"
          data-testid="delete-account"
          onClick={() => setOpen(true)}
        >
          Delete account…
        </button>
      ) : (
        <form className="confirm-box" onSubmit={(e) => void submit(e)}>
          <label className="field">
            <span>Type your password to confirm</span>
            <input
              type="password"
              autoComplete="current-password"
              data-testid="delete-password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <div className="confirm-actions">
            <button
              type="submit"
              className="button button--danger"
              data-testid="confirm-delete-account"
              disabled={busy || password.length === 0}
            >
              {busy ? 'Deleting…' : 'Permanently delete my account'}
            </button>
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setOpen(false);
                setPassword('');
                setError(undefined);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function AccessibilitySection() {
  const settings = useGameSettings();
  return (
    <section className="settings-section" aria-labelledby="settings-access">
      <h2 id="settings-access">Accessibility</h2>
      <label className="dev-toggle">
        <input
          type="checkbox"
          data-testid="auto-fire"
          checked={settings.autoFire}
          onChange={(e) => gameSettings.update({ autoFire: e.target.checked })}
        />
        Auto-fire: in combat levels the ship fires by itself while an enemy or breakable rock is on
        screen ahead
      </label>
      <label className="dev-toggle">
        <input
          type="checkbox"
          data-testid="reduced-motion"
          checked={settings.reducedMotion}
          onChange={(e) => gameSettings.update({ reducedMotion: e.target.checked })}
        />
        Reduced motion: no screen shake and fewer particles
      </label>
    </section>
  );
}
