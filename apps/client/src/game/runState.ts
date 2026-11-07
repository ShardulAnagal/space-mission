/**
 * State shared between FlightScene (writes) and HudScene (reads) through the game registry.
 * Polling a plain object avoids event-listener cleanup bugs across scene restarts.
 */
export type RunStatus = 'ready' | 'playing' | 'paused' | 'crashed' | 'complete';

export interface RunState {
  status: RunStatus;
  /** True once the crash/complete overlay should be visible. */
  overlayVisible: boolean;
  planetId: string;
  coinsCollected: number;
  coinsTotal: number;
  elapsedMs: number;
  /** Live ship telemetry for the debug overlay. */
  ship: { x: number; y: number; vx: number; vy: number; onGround: boolean; thrusting: boolean };
  cameraScrollX: number;
}

export const REGISTRY_KEYS = {
  run: 'run',
  planetId: 'planetId',
  debug: 'debug',
} as const;

export function createRunState(planetId: string, coinsTotal: number): RunState {
  return {
    status: 'ready',
    overlayVisible: false,
    planetId,
    coinsCollected: 0,
    coinsTotal,
    elapsedMs: 0,
    ship: { x: 0, y: 0, vx: 0, vy: 0, onGround: true, thrusting: false },
    cameraScrollX: 0,
  };
}
