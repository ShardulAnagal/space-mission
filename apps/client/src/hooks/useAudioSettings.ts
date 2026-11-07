import { useSyncExternalStore } from 'react';
import { audio } from '../audio/audioManager';
import type { AudioSettings } from '../audio/settings';

/** Current audio settings, re-rendering when they change. */
export function useAudioSettings(): AudioSettings {
  return useSyncExternalStore(audio.subscribe, () => audio.getSettings());
}
