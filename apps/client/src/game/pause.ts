import { onSceneEnd, type SceneEvents } from './sceneLifecycle';

/** The run statuses the pause logic cares about (a subset of RunStatus). */
export type PausableStatus = 'countdown' | 'playing' | 'paused' | 'crashed' | 'complete';

/** Phaser.Core.Events.HIDDEN / BLUR (string values, so tests need no Phaser). */
export const GAME_HIDDEN = 'hidden';
export const GAME_BLUR = 'blur';
/** Game-wide event the HUD's Resume button emits; the running flight scene resumes on it. */
export const RESUME_REQUEST = 'space-mission-resume-request';

/** What the controller needs from a scene: read / write the status and freeze its clocks. */
export interface PauseHost {
  getStatus(): PausableStatus;
  setStatus(status: PausableStatus): void;
  /** Freeze (true) or unfreeze (false) the scene's tweens and timers. */
  freeze(frozen: boolean): void;
}

/**
 * Pause / resume for a flight scene. Only a live run (countdown or playing) can pause, and a
 * resume returns to whichever of the two it paused from, so the countdown pauses too.
 * Auto-pause (tab hidden, window blurred) only ever pauses: the player resumes by key or button.
 */
export class PauseController {
  private before: 'countdown' | 'playing' = 'countdown';

  constructor(private readonly host: PauseHost) {}

  get paused(): boolean {
    return this.host.getStatus() === 'paused';
  }

  pause(): boolean {
    const status = this.host.getStatus();
    if (status !== 'countdown' && status !== 'playing') return false;
    this.before = status;
    this.host.setStatus('paused');
    this.host.freeze(true);
    return true;
  }

  resume(): boolean {
    if (!this.paused) return false;
    this.host.setStatus(this.before);
    this.host.freeze(false);
    return true;
  }

  toggle(): void {
    if (!this.resume()) this.pause();
  }
}

/** The bits of an event emitter `watchPauseEvents` needs (Phaser's or Node's both fit). */
export interface Emitter {
  on(event: string, fn: () => void): unknown;
  off(event: string, fn: () => void): unknown;
}

/**
 * Auto-pause when the tab is hidden or the window loses focus, and resume when the HUD's Resume
 * button is clicked; every listener is removed when the scene ends (restart or game destroyed).
 */
export function watchPauseEvents(
  gameEvents: Emitter,
  sceneEvents: SceneEvents,
  pause: PauseController,
): void {
  const onLoss = () => {
    pause.pause();
  };
  const onResume = () => {
    pause.resume();
  };
  gameEvents.on(GAME_HIDDEN, onLoss);
  gameEvents.on(GAME_BLUR, onLoss);
  gameEvents.on(RESUME_REQUEST, onResume);
  onSceneEnd(sceneEvents, () => {
    gameEvents.off(GAME_HIDDEN, onLoss);
    gameEvents.off(GAME_BLUR, onLoss);
    gameEvents.off(RESUME_REQUEST, onResume);
  });
}
