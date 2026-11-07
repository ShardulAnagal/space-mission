/** The contract between React (which owns screens and saving) and Phaser (which runs a level). */

/** What the game reports when a run ends. */
export interface RunReport {
  levelId: string;
  completed: boolean;
  coinsCollected: number;
  /** Ids of the collected coins (the server validates them). */
  collectedCoinIds: string[];
  coinsTotal: number;
  /** Time from "GO" to the finish (or the crash), ms. */
  timeMs: number;
  /** True if a dev tool changed the gravity, so the result must not be saved. */
  gravityOverridden: boolean;
  /** True if dev god mode was on at any point in the run: the result must not be saved. */
  devGodMode: boolean;
  /** Combat levels: destroyed enemy ids, and hits taken (shield or hull). */
  destroyedEnemyIds: string[];
  hitsTaken: number;
}

export interface FlightLaunch {
  levelId: string;
  /** Called once per run, after the crash explosion or finish flash has played. */
  onRunFinished: (report: RunReport) => void;
}
