import type { CombatHud } from './combat/CombatSystem';
/**
 * State shared between FlightScene (writes) and HudScene (reads) through the game registry.
 * Polling a plain object avoids event-listener cleanup bugs across scene restarts.
 */
export type RunStatus = 'countdown' | 'playing' | 'paused' | 'crashed' | 'complete';

export interface RunState {
  status: RunStatus;
  levelId: string;
  /** Planet whose gravity is in use (the level's own, or a dev override). */
  gravityPlanetId: string;
  gravityOverridden: boolean;
  /** Dev god mode is on (development builds only): the HUD marks the run. */
  godMode: boolean;
  /** Training levels show no par time. */
  isTraining: boolean;
  parTimeSeconds: number;
  /** 3, 2, 1 during the countdown; 0 while "GO!" is shown; null otherwise. */
  countdown: number | null;
  /** Tutorial prompt for the ship's current position, if any. */
  prompt: string | null;
  /** Run time (ms) until which "Nice!" feedback for a completed tutorial step is shown. */
  promptDoneUntilMs: number;
  /** Short banner (checkpoint reached, respawned), shown until `messageUntilMs` of run time. */
  message: string | null;
  messageUntilMs: number;
  /** Dust overlay strength at the ship (0–1). */
  dust: number;
  /** Heads-up for the next hazard just ahead (e.g. "Wind ahead →"), or null. */
  warning: string | null;
  /** Combat drafts (dev only): hull, shield, heat and boss state for the HUD (null elsewhere). */
  combat: CombatHud | null;
  /** Seconds until a flare hits (ship near a flare zone), else null. */
  flareWarning: number | null;
  /** A flare is burning near the ship. */
  flareActive: boolean;
  /** Crashes so far in this run (each respawned the ship at a checkpoint). */
  crashes: number;
  coinsCollected: number;
  coinsTotal: number;
  elapsedMs: number;
  /** Live ship telemetry for the debug overlay. */
  ship: { x: number; y: number; vx: number; vy: number; onGround: boolean; thrusting: boolean };
  cameraScrollX: number;
}

export const REGISTRY_KEYS = {
  run: 'run',
  /** FlightLaunch: which level to play and where to report the result (set by React). */
  launch: 'launch',
  /** Dev tool: planet id whose gravity replaces the level's own. */
  gravityOverride: 'gravityOverride',
  /** Dev tool: god mode stays on across restarts until G turns it off. */
  godMode: 'godMode',
  debug: 'debug',
} as const;

export function createRunState(init: {
  levelId: string;
  gravityPlanetId: string;
  gravityOverridden: boolean;
  isTraining: boolean;
  parTimeSeconds: number;
  coinsTotal: number;
}): RunState {
  return {
    ...init,
    status: 'countdown',
    godMode: false,
    countdown: 3,
    prompt: null,
    promptDoneUntilMs: 0,
    message: null,
    messageUntilMs: 0,
    dust: 0,
    warning: null,
    combat: null,
    flareWarning: null,
    flareActive: false,
    crashes: 0,
    coinsCollected: 0,
    elapsedMs: 0,
    ship: { x: 0, y: 0, vx: 0, vy: 0, onGround: true, thrusting: false },
    cameraScrollX: 0,
  };
}
