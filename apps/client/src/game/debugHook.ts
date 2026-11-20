/** Development-only window hook used by the browser smoke test (scripts/smoke.mjs). */
export interface DebugSnapshot {
  status: string;
  levelId: string;
  /** Name of the planet whose gravity is in use. */
  planet: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  coins: number;
  collectedCoinIds: string[];
  /** Crashes so far (each respawned the ship at a checkpoint). */
  crashes: number;
  /** Between a crash and its respawn. */
  respawning: boolean;
  /** Blinking after a respawn: can't crash. */
  invulnerable: boolean;
  elapsedMs: number;
  /** Tutorial prompt currently shown, if any. */
  prompt: string | null;
  /** Combat drafts only (null in every Milky Way level). */
  combat: {
    hull: number;
    shield: boolean;
    hitsTaken: number;
    heat: number;
    shotsFired: number;
    rocksDestroyed: number;
    enemiesDestroyed: number;
    gateLocked: boolean;
    enemiesAlive: number;
    bulletsActive: number;
    fragments: number;
    bossAlive: boolean;
    /** Velocity of the latest player shot (null before the first). */
    lastShotVelocity: { x: number; y: number } | null;
  } | null;
  cameraScrollX: number;
  /** Live counts: display objects (flight, HUD), tweens, timer events, physics bodies. */
  objects: { flight: number; hud: number; tweens: number; timers: number; bodies: number };
}

export interface DebugHook {
  ready: boolean;
  snapshot: () => DebugSnapshot;
  /** Coin, finish gate, checkpoint and (live) obstacle positions of the current level. */
  layout: () => {
    coins: { id: string; x: number; y: number }[];
    finish: { x: number; width: number };
    minPlausibleTimeSeconds: number;
    checkpoints: { id: string; x: number; y: number }[];
    asteroids: { id: string; x: number; y: number; radius: number }[];
  };
  /** Combat dev tools. */
  godMode: (on: boolean) => void;
  refill: () => void;
  skipToBoss: () => void;
  spawn: (type: 'scout' | 'shooter' | 'kamikaze' | 'swarm') => void;
  damageBoss: (amount: number) => void;
  /** Moves the ship instantly (velocity reset). For automated tests only. */
  teleport: (x: number, y: number) => void;
}

declare global {
  interface Window {
    __SPACE_MISSION_DEBUG__?: DebugHook;
  }
}
