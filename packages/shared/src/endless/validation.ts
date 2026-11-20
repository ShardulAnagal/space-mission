/**
 * Deep Space Run anti-cheat and bests: the server checks a submitted run against the course it
 * regenerates from the seed (see docs/DEEP-SPACE-RUN.md). Also the unlock rule and helpers the
 * client uses for its own (guest) bests.
 */
import { getPlanetById, getSystemById } from '../catalogueQueries.js';
import type { ProgressState, UnlockOptions } from '../progression/progress.js';
import { generateSegment } from './generator.js';
import {
  ENDLESS,
  ENDLESS_GENERATOR_VERSION,
  endlessScore,
  maxDistanceFor,
  metresFor,
} from './rules.js';
import { segmentPlan, zoneDefFor, zoneIndexForDistance, zonePlan } from './zones.js';

/** POST /api/endless/runs body. */
export interface EndlessRunSubmission {
  seed: number;
  generatorVersion: number;
  /** Play time from "GO" to the crash, without pauses, ms. */
  durationMs: number;
  /** How far right the ship got from the start, px. */
  distancePx: number;
  /** Coins collected in each zone (index = zone index), from zone 0 up to the last zone reached. */
  coinsByZone: number[];
  score: number;
}

/** A player's Deep Space Run bests (device-local for guests, on the server for accounts). */
export interface EndlessStats {
  bestScore: number;
  bestDistanceM: number;
  /** Furthest zone index reached (−1 = never played). */
  furthestZone: number;
  runs: number;
}

export const EMPTY_ENDLESS_STATS: EndlessStats = {
  bestScore: 0,
  bestDistanceM: 0,
  furthestZone: -1,
  runs: 0,
};

export type EndlessRejection =
  | 'ENDLESS_VERSION'
  | 'ENDLESS_DURATION'
  | 'ENDLESS_DISTANCE'
  | 'ENDLESS_ZONES'
  | 'ENDLESS_COINS'
  | 'ENDLESS_SCORE'
  /** Server only: the player hasn't unlocked Deep Space Run (Earth not completed). */
  | 'ENDLESS_LOCKED';

export const ENDLESS_REJECTION_MESSAGES: Readonly<Record<EndlessRejection, string>> = {
  ENDLESS_VERSION: 'This run was made with a different course generator.',
  ENDLESS_DURATION: 'The run time is not plausible.',
  ENDLESS_DISTANCE: 'The distance is more than the course allows in that time.',
  ENDLESS_ZONES: 'Coins were reported for a zone the run never reached.',
  ENDLESS_COINS: 'More coins were reported than the course holds.',
  ENDLESS_SCORE: 'The score does not match the distance and coins.',
  ENDLESS_LOCKED: 'Finish Earth to unlock Deep Space Run.',
};

export type EndlessCheck =
  | { ok: true; coins: number; distanceM: number; furthestZone: number }
  | { ok: false; code: EndlessRejection };

/** Coins the generator placed in each zone, within reach of a ship that got `distancePx` far. */
export function coinsPlacedByZone(seed: number, distancePx: number): number[] {
  const reachX = ENDLESS.startX + distancePx + ENDLESS.coinReachPx;
  const lastZone = zoneIndexForDistance(distancePx + ENDLESS.coinReachPx);
  const counts = Array.from({ length: lastZone + 1 }, () => 0);
  for (let i = 0; ; i++) {
    const plan = segmentPlan(i);
    if (plan.startPx > reachX || plan.zone.index > lastZone) break;
    const segment = generateSegment(seed, i);
    counts[segment.zoneIndex] =
      (counts[segment.zoneIndex] ?? 0) + segment.coins.filter((c) => c.x <= reachX).length;
  }
  return counts;
}

/** Checks a submitted run against the course for its seed. */
export function validateEndlessRun(run: EndlessRunSubmission): EndlessCheck {
  if (run.generatorVersion !== ENDLESS_GENERATOR_VERSION)
    return { ok: false, code: 'ENDLESS_VERSION' };
  if (
    !Number.isFinite(run.durationMs) ||
    run.durationMs < ENDLESS.minDurationMs ||
    run.durationMs > ENDLESS.maxDurationMs
  ) {
    return { ok: false, code: 'ENDLESS_DURATION' };
  }
  if (
    !Number.isFinite(run.distancePx) ||
    run.distancePx < 0 ||
    run.distancePx > maxDistanceFor(run.durationMs)
  ) {
    return { ok: false, code: 'ENDLESS_DISTANCE' };
  }
  const furthestZone = zoneIndexForDistance(run.distancePx);
  if (
    run.coinsByZone.length > furthestZone + 1 ||
    run.coinsByZone.some((c) => !Number.isInteger(c) || c < 0)
  ) {
    return { ok: false, code: 'ENDLESS_ZONES' };
  }
  const placed = coinsPlacedByZone(run.seed, run.distancePx);
  if (run.coinsByZone.some((c, zone) => c > (placed[zone] ?? 0))) {
    return { ok: false, code: 'ENDLESS_COINS' };
  }
  if (run.score !== endlessScore(run.distancePx, run.coinsByZone)) {
    return { ok: false, code: 'ENDLESS_SCORE' };
  }
  return {
    ok: true,
    coins: run.coinsByZone.reduce((sum, c) => sum + c, 0),
    distanceM: metresFor(run.distancePx),
    furthestZone,
  };
}

/** Bests after one more run (each field improves independently; runs + 1). */
export function applyEndlessRun(
  stats: EndlessStats,
  run: { score: number; distanceM: number; furthestZone: number },
): { stats: EndlessStats; newBest: { score: boolean; distance: boolean; zone: boolean } } {
  const newBest = {
    score: run.score > stats.bestScore,
    distance: run.distanceM > stats.bestDistanceM,
    zone: run.furthestZone > stats.furthestZone,
  };
  return {
    stats: {
      bestScore: Math.max(stats.bestScore, run.score),
      bestDistanceM: Math.max(stats.bestDistanceM, run.distanceM),
      furthestZone: Math.max(stats.furthestZone, run.furthestZone),
      runs: stats.runs + 1,
    },
    newBest,
  };
}

/** Coins of a run that fit under the day's cap, given how many were banked today already. */
export function endlessCoinsToBank(coins: number, bankedToday: number): number {
  return Math.max(0, Math.min(coins, ENDLESS.dailyCoinCap - Math.max(0, bankedToday)));
}

/**
 * Is a merged (unverifiable) guest best possible at all? The score must fit the distance with
 * the most coins the course could hold at the highest multiplier, and the zone must match it.
 */
export function plausibleEndlessStats(stats: EndlessStats): boolean {
  const ints = [stats.bestScore, stats.bestDistanceM, stats.runs];
  if (ints.some((n) => !Number.isInteger(n) || n < 0) || !Number.isInteger(stats.furthestZone)) {
    return false;
  }
  if (stats.runs === 0) return stats.bestScore === 0 && stats.bestDistanceM === 0;
  const distancePx = stats.bestDistanceM * ENDLESS.pxPerMetre;
  if (
    stats.furthestZone < 0 ||
    stats.furthestZone > zoneIndexForDistance(distancePx + ENDLESS.pxPerMetre)
  ) {
    return false;
  }
  const maxCoins = Math.ceil(
    (ENDLESS.startX + distancePx + ENDLESS.coinReachPx) * ENDLESS.maxCoinsPerPx,
  );
  const maxScore = stats.bestDistanceM + maxCoins * ENDLESS.coinPoints * ENDLESS.multiplierCap;
  return stats.bestScore <= maxScore;
}

/** Merges a guest's endless bests into an account's (each field: the higher; runs added). */
export function mergeEndlessStats(account: EndlessStats, guest: EndlessStats): EndlessStats {
  return {
    bestScore: Math.max(account.bestScore, guest.bestScore),
    bestDistanceM: Math.max(account.bestDistanceM, guest.bestDistanceM),
    furthestZone: Math.max(account.furthestZone, guest.furthestZone),
    runs: account.runs + guest.runs,
  };
}

/** The level that unlocks Deep Space Run. */
export const ENDLESS_UNLOCK_LEVEL = 'sol-earth';

/** Deep Space Run opens once Earth is completed (or with every level unlocked: review mode). */
export function isEndlessUnlocked(progress: ProgressState, options: UnlockOptions = {}): boolean {
  if (options.unlockAll) return true;
  return (progress.levels[ENDLESS_UNLOCK_LEVEL]?.completions ?? 0) > 0;
}

/** The name players repeat: the furthest zone, e.g. "Saturn" or "Deep Space (Mars)". */
export function endlessZoneLabel(zoneIndex: number): string {
  if (zoneIndex < 0) return '—';
  const plan = zonePlan(zoneIndex);
  return plan.lap === 1 ? plan.def.name : `Deep Space ${plan.lap} · ${plan.def.name}`;
}

/** The banner line for a zone: the first sentence of its catalogue fact or system description. */
export function endlessZoneFact(zoneIndex: number): string {
  const def = zoneDefFor(zoneIndex);
  const text =
    'planetId' in def.fact
      ? (getPlanetById(def.fact.planetId)?.fact ?? '')
      : (getSystemById(def.fact.systemId)?.description ?? '');
  const match = /^.*?[.!?](?=\s|$)/.exec(text);
  return (match ? match[0] : text).trim();
}
