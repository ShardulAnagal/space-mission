/** The contract between React (which owns screens and saving) and Phaser (which runs a level). */

/** What the game reports when a run ends. */
export interface RunReport {
  levelId: string;
  completed: boolean;
  coinsCollected: number;
  /** Ids of the collected coins (the server validates them). */
  collectedCoinIds: string[];
  coinsTotal: number;
  /** Time from "GO" to the finish (or, in a combat draft, the crash), ms. Includes respawns. */
  timeMs: number;
  /** True if a dev tool changed the gravity, so the result must not be saved. */
  gravityOverridden: boolean;
  /** True if dev god mode was on at any point in the run: the result must not be saved. */
  devGodMode: boolean;
  /** Combat drafts: destroyed enemy ids, and hits taken (shield or hull). Empty/0 elsewhere. */
  destroyedEnemyIds: string[];
  hitsTaken: number;
  /** Crashes during the run (each one respawned the ship at a checkpoint). 3 stars need none. */
  crashes: number;
  /** True for a dev-only Andromeda draft (combat): never saved. */
  draft: boolean;
}

export interface FlightLaunch {
  levelId: string;
  /** Called once per run, after the crash explosion or finish flash has played. */
  onRunFinished: (report: RunReport) => void;
  /** Optional: a run started ("GO") or the ship crashed (local play statistics only). */
  onRunEvent?: (event: 'start' | 'crash') => void;
}
