import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  PASSWORD_RULES,
  USERNAME_RULES,
  validatePassword,
  validateUsername,
} from '@space-mission/shared';
import { ScreenHeader } from '../components/ui';
import { useHotkeys } from '../hooks/useHotkeys';
import { ApiError, NetworkError } from '../lib/api';
import { OFFLINE_MESSAGE, useOnlineState } from '../lib/online';
import { paths } from '../paths';
import { useProgress } from '../progress/progressContext';

function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'RATE_LIMITED') return 'Too many attempts. Wait a minute and try again.';
    return error.message;
  }
  if (error instanceof NetworkError) return `${OFFLINE_MESSAGE} Try again later.`;
  return 'Something went wrong. Try again.';
}

/** Log in (`mode="login"`) or create an account (`mode="register"`). */
export function AuthScreen({ mode }: { mode: 'login' | 'register' }) {
  const navigate = useNavigate();
  const { login, register, account, snapshot } = useProgress();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  useHotkeys({ Escape: () => void navigate(paths.title) });
  const creating = mode === 'register';
  const guestLevels = Object.keys(snapshot.progress.levels).length;
  const online = useOnlineState();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (creating) {
      const problem = validateUsername(username) ?? validatePassword(password);
      if (problem) {
        setError(problem);
        return;
      }
    }
    setBusy(true);
    setError(undefined);
    try {
      await (creating ? register : login)(username, password);
      void navigate(paths.galaxy, { replace: true });
    } catch (caught) {
      setError(errorText(caught));
      setBusy(false);
    }
  };

  if (account) {
    return (
      <main className="screen screen--auth">
        <ScreenHeader backTo={paths.title} backLabel="Title" title="Account" />
        <p>You are signed in as {account.username}.</p>
      </main>
    );
  }

  if (online === 'offline') {
    // No server (a static web build, or it is down): one calm message, no form to fail.
    return (
      <main className="screen screen--auth">
        <ScreenHeader
          backTo={paths.title}
          backLabel="Title"
          title={creating ? 'Create account' : 'Log in'}
        />
        <section className="auth-form" data-testid="online-unavailable">
          <p className="auth-intro">{OFFLINE_MESSAGE}</p>
          <p className="settings-muted">
            You can keep playing as a guest: your stars and best times are saved in this browser.
          </p>
          <button
            type="button"
            className="button button--big"
            onClick={() => void navigate(paths.galaxy)}
          >
            ▶ Keep playing
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="screen screen--auth">
      <ScreenHeader
        backTo={paths.title}
        backLabel="Title"
        title={creating ? 'Create account' : 'Log in'}
      />
      <form className="auth-form" onSubmit={(e) => void submit(e)} noValidate>
        {creating && (
          <p className="auth-intro">
            An account saves your progress to the cloud, so it’s safe and follows you to any
            browser, and puts your times and scores on the leaderboards. Only your username is
            public. No email needed.
          </p>
        )}
        {!creating && (
          <p className="auth-intro">
            Log in to continue your saved progress and leaderboard entries.
          </p>
        )}
        {guestLevels > 0 && (
          <p className="auth-note">
            Your guest progress on this browser ({guestLevels} level{guestLevels === 1 ? '' : 's'})
            will be added to the account.
          </p>
        )}
        <label className="field">
          <span>Username</span>
          <input
            name="username"
            data-testid="auth-username"
            autoComplete="username"
            autoFocus
            maxLength={creating ? USERNAME_RULES.maxLength : 64}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          {creating && (
            <small>
              {USERNAME_RULES.minLength}–{USERNAME_RULES.maxLength} letters, numbers or underscores.
            </small>
          )}
        </label>
        <label className="field">
          <span>Password</span>
          <input
            name="password"
            type="password"
            data-testid="auth-password"
            autoComplete={creating ? 'new-password' : 'current-password'}
            maxLength={PASSWORD_RULES.maxLength}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {creating && <small>At least {PASSWORD_RULES.minLength} characters.</small>}
        </label>
        {error && (
          <p className="auth-error" role="alert" data-testid="auth-error">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="button button--big"
          data-testid="auth-submit"
          disabled={busy}
        >
          {busy ? 'Please wait…' : creating ? 'Create account' : 'Log in'}
        </button>
        <p className="auth-switch">
          {creating ? (
            <>
              Already have an account? <Link to={paths.login}>Log in</Link>
            </>
          ) : (
            <>
              New here? <Link to={paths.register}>Create an account</Link>
            </>
          )}
        </p>
        <p className="settings-muted auth-small">
          There is no password reset yet, so keep your password somewhere safe.
        </p>
      </form>
    </main>
  );
}
