/** Development-only window hook used by the browser smoke test (scripts/smoke.mjs). */
export interface DebugSnapshot {
  status: string;
  planet: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  coins: number;
  cameraScrollX: number;
}

export interface DebugHook {
  ready: boolean;
  snapshot: () => DebugSnapshot;
  /** Moves the ship instantly (velocity reset). For automated tests only. */
  teleport: (x: number, y: number) => void;
}

declare global {
  interface Window {
    __SPACE_MISSION_DEBUG__?: DebugHook;
  }
}
