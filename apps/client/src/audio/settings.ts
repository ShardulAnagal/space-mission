/** Audio settings: saved in localStorage, sanitised on load (never throws). */
export interface AudioSettings {
  /** 0–1 */
  musicVolume: number;
  /** 0–1 */
  sfxVolume: number;
  muted: boolean;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  musicVolume: 0.6,
  sfxVolume: 0.8,
  muted: false,
};
export const AUDIO_SETTINGS_KEY = 'space-mission:audio';

const clamp01 = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;

export function parseAudioSettings(raw: string | null): AudioSettings {
  if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
  try {
    const data = JSON.parse(raw) as Partial<Record<keyof AudioSettings, unknown>>;
    return {
      musicVolume: clamp01(data.musicVolume, DEFAULT_AUDIO_SETTINGS.musicVolume),
      sfxVolume: clamp01(data.sfxVolume, DEFAULT_AUDIO_SETTINGS.sfxVolume),
      muted: typeof data.muted === 'boolean' ? data.muted : DEFAULT_AUDIO_SETTINGS.muted,
    };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

/** Perceived loudness is roughly logarithmic, so slider position → gain is squared. */
export function sliderToGain(value: number): number {
  return Math.max(0, Math.min(1, value)) ** 2;
}
