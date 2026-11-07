import { useEffect } from 'react';
import { audio } from '../audio/audioManager';
import { useAudioSettings } from '../hooks/useAudioSettings';

/** Quick mute toggle (also on the M key while this button is on screen). */
export function MuteButton() {
  const { muted } = useAudioSettings();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'm' || event.key === 'M') {
        if (event.repeat || event.target instanceof HTMLInputElement) return;
        audio.toggleMute();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <button
      type="button"
      className="button button--ghost mute-button"
      data-testid="mute"
      aria-pressed={muted}
      aria-label={muted ? 'Unmute sound (M)' : 'Mute sound (M)'}
      title={muted ? 'Unmute (M)' : 'Mute (M)'}
      onClick={(e) => {
        audio.toggleMute();
        e.currentTarget.blur(); // keep keyboard focus on the game
      }}
    >
      {muted ? '🔇' : '🔊'}
    </button>
  );
}
