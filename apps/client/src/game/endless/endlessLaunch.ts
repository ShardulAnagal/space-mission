/** The contract between React (screens, saving) and Phaser for Deep Space Run. */
import type { EndlessRunSubmission } from '@space-mission/shared';

/** What the game reports when a run ends. */
export interface EndlessReport {
  submission: EndlessRunSubmission;
  coins: number;
  distanceM: number;
  furthestZone: number;
  /** A dev tool (god mode, time scale, start zone) was used: never saved or sent. */
  devUsed: boolean;
}

/** Development builds only (stripped from production). */
export interface EndlessDevOptions {
  /** Zone to start in (0 = Mercury). */
  startZone: number;
  /** Simulation steps per frame (1 = normal), for testing late zones. */
  timeScale: number;
  godMode: boolean;
}

export interface EndlessLaunch {
  /** The course seed for the next run (asked at every start and restart). */
  nextSeed: () => number;
  /** Best distance so far, m: where the "Your best" line stands (asked at every start). */
  bestDistanceM: () => number;
  dev?: EndlessDevOptions;
  /** Called once per run, after the crash explosion has played. */
  onRunFinished: (report: EndlessReport) => void;
}

export type EndlessStatus = 'countdown' | 'playing' | 'paused' | 'crashed';

/** Shared between EndlessScene (writes) and EndlessHudScene (reads) through the registry. */
export interface EndlessRunState {
  status: EndlessStatus;
  /** 3, 2, 1 during the countdown; 0 while "GO!" is shown; null otherwise. */
  countdown: number | null;
  elapsedMs: number;
  score: number;
  distanceM: number;
  coins: number;
  multiplier: number;
  zoneIndex: number;
  zoneName: string;
  shield: boolean;
  banner: { title: string; line: string; extra?: string } | null;
  bannerUntilMs: number;
  message: string | null;
  messageUntilMs: number;
  warning: string | null;
  dust: number;
  /** Dev builds: god mode on, and a debug line (seed, zone, speed). */
  godMode: boolean;
  devLine: string | null;
}

export const ENDLESS_REGISTRY = {
  launch: 'endlessLaunch',
  run: 'endlessRun',
} as const;

export function createEndlessRunState(): EndlessRunState {
  return {
    status: 'countdown',
    countdown: 3,
    elapsedMs: 0,
    score: 0,
    distanceM: 0,
    coins: 0,
    multiplier: 1,
    zoneIndex: 0,
    zoneName: '',
    shield: false,
    banner: null,
    bannerUntilMs: 0,
    message: null,
    messageUntilMs: 0,
    warning: null,
    dust: 0,
    godMode: false,
    devLine: null,
  };
}
