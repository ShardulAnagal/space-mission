/**
 * Gameplay accessibility settings, saved on the device and readable from Phaser at any time.
 * - autoFire: combat levels fire automatically while a target is on screen ahead.
 * - reducedMotion: no screen shake and fewer particles. Defaults to the system preference.
 */
export interface GameSettings {
  autoFire: boolean;
  reducedMotion: boolean;
}

export const GAME_SETTINGS_KEY = 'space-mission:settings';

function systemPrefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function parseGameSettings(raw: string | null, prefersReduced = false): GameSettings {
  const defaults: GameSettings = { autoFire: false, reducedMotion: prefersReduced };
  if (!raw) return defaults;
  try {
    const data = JSON.parse(raw) as Partial<Record<keyof GameSettings, unknown>>;
    return {
      autoFire: typeof data.autoFire === 'boolean' ? data.autoFire : defaults.autoFire,
      reducedMotion:
        typeof data.reducedMotion === 'boolean' ? data.reducedMotion : defaults.reducedMotion,
    };
  } catch {
    return defaults;
  }
}

class GameSettingsStore {
  private settings: GameSettings;
  private readonly listeners = new Set<() => void>();

  constructor() {
    let raw: string | null;
    try {
      raw = typeof window === 'undefined' ? null : window.localStorage.getItem(GAME_SETTINGS_KEY);
    } catch {
      raw = null;
    }
    this.settings = parseGameSettings(
      raw,
      typeof window === 'undefined' ? false : systemPrefersReducedMotion(),
    );
  }

  get = (): GameSettings => this.settings;

  update(changes: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...changes };
    try {
      window.localStorage.setItem(GAME_SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore: the setting lasts for this session
    }
    this.listeners.forEach((listener) => listener());
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
}

export const gameSettings = new GameSettingsStore();
