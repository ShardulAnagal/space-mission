/**
 * Deep Space Run: the numbers and formulas (see docs/DEEP-SPACE-RUN.md). Pure, shared by the
 * client (play), the server (anti-cheat) and the tests.
 */

/** Bump whenever the course for a seed changes (chunks, curves, zone plan): old runs are refused. */
export const ENDLESS_GENERATOR_VERSION = 1;

export const ENDLESS = {
  /** World px per metre for the score and the HUD. */
  pxPerMetre: 10,
  /** Where the ship starts (the distance counts from startX). */
  startX: 200,
  startY: 790,
  /** Scroll speed curve: v(d) = start + (cap − start) · (1 − e^(−d / distance)). */
  startSpeed: 160,
  speedCap: 480,
  speedDistance: 120_000,
  /** Free space between chunks: gap(d) = min + (start − min) · e^(−d / distance), plus jitter. */
  gapStart: 850,
  gapMin: 160,
  gapDistance: 100_000,
  gapJitter: 120,
  /** Regular segment length, px. */
  segmentPx: 2400,
  /** Calm stretch at the start of every zone, seconds at the zone's starting speed. */
  breatherSeconds: 4.5,
  /** The very first breather is a full screen, so the first obstacle is not on screen at "GO". */
  firstBreatherPx: 1600,
  /** Planned time in each zone of the second and later laps, s. */
  laterLapZoneSeconds: 50,
  /** Constant gravity for the whole run: Earth's. */
  gravityPlanetId: 'sol-earth',
  /** The ship can get at most this far ahead of the scroll (the soft right edge), px. */
  maxAheadPx: 1600,
  /** Extra allowance on the server's scroll distance (client frame steps differ slightly). */
  distanceTolerance: 0.02,
  minDurationMs: 1000,
  maxDurationMs: 4 * 60 * 60 * 1000,
  /** Score multiplier: 1 + step × zone index, capped. */
  multiplierStep: 0.25,
  multiplierCap: 5,
  /** Points per coin before the multiplier. */
  coinPoints: 10,
  /** Endless coins banked into the wallet per day (server: UTC day; guests: local date). */
  dailyCoinCap: 200,
  /** Endless coins a guest save can carry into an account in the merge. */
  mergeCoinCap: 200,
  /** How far beyond the ship a coin can still be collected (magnet radius + coin radius), px. */
  coinReachPx: 70 + 16,
  /** Upper bound on coins per px of course (the generator never exceeds it; tested). */
  maxCoinsPerPx: 1 / 60,
  /** Shield chance per zone breather, from zone `shieldsFromZone` on. */
  shieldChance: 0.35,
  shieldsFromZone: 2,
} as const;

/** Gentle hazard limits for the endless course (all below the campaign's HAZARD_LIMITS). */
export const ENDLESS_HAZARD_LIMITS = {
  maxWindX: 260,
  maxDustDensity: 0.55,
  maxDustPush: 80,
  maxWellPull: 280,
  maxWellRadius: 230,
  maxDarkness: 0.65,
} as const;

/** Safe-path check (see checkCourse). */
export const ENDLESS_FAIRNESS = {
  columnPx: 10,
  shipRadius: 14,
  /** Extra room around every obstacle on the safe path, px. */
  margin: 10,
  /** Half of what the flight model allows at 1 g (rise 520, fall 900): room for wind, wells, people. */
  climbSpeed: 250,
  dropSpeed: 400,
  /** The inner part of a gravity well (this fraction of its radius) counts as blocked. */
  wellCoreBlock: 0.6,
  /** Moving obstacles' paths are sampled this often, px. */
  sweepStepPx: 8,
} as const;

const B = ENDLESS.speedCap - ENDLESS.startSpeed;

/** Scroll speed at scroll distance `d` px (rises smoothly, never reaches the cap). */
export function scrollSpeedAt(d: number): number {
  return ENDLESS.startSpeed + B * (1 - Math.exp(-Math.max(0, d) / ENDLESS.speedDistance));
}

/**
 * Scroll distance after `seconds` of play (exact solution of ds/dt = v(s), s(0) = 0):
 * s(t) = D · ln(b/a + (1 − b/a) · e^(a t / D)), with a = cap, b = cap − start.
 */
export function scrollDistanceAt(seconds: number): number {
  const a = ENDLESS.speedCap;
  const D = ENDLESS.speedDistance;
  const t = Math.max(0, seconds);
  return D * Math.log(B / a + (1 - B / a) * Math.exp((a * t) / D));
}

/** Seconds of play until the scroll has covered `d` px (inverse of scrollDistanceAt). */
export function secondsToScroll(d: number): number {
  const a = ENDLESS.speedCap;
  const D = ENDLESS.speedDistance;
  const s = Math.max(0, d);
  return (D / a) * Math.log((Math.exp(s / D) - B / a) / (1 - B / a));
}

/** Free space before the next chunk at distance `d` (before jitter), px. */
export function chunkGapAt(d: number): number {
  return (
    ENDLESS.gapMin +
    (ENDLESS.gapStart - ENDLESS.gapMin) * Math.exp(-Math.max(0, d) / ENDLESS.gapDistance)
  );
}

/** Score multiplier in zone `zoneIndex` (0-based, counting on through the laps). */
export function multiplierFor(zoneIndex: number): number {
  return Math.min(ENDLESS.multiplierCap, 1 + ENDLESS.multiplierStep * Math.max(0, zoneIndex));
}

/** Whole metres for a distance in px. */
export function metresFor(distancePx: number): number {
  return Math.floor(Math.max(0, distancePx) / ENDLESS.pxPerMetre);
}

/** Points from coins: coins in each zone × 10 × that zone's multiplier, rounded once. */
export function coinPoints(coinsByZone: readonly number[]): number {
  let total = 0;
  coinsByZone.forEach((coins, zone) => {
    total += coins * ENDLESS.coinPoints * multiplierFor(zone);
  });
  return Math.round(total);
}

/** Score = whole metres + coin points. */
export function endlessScore(distancePx: number, coinsByZone: readonly number[]): number {
  return metresFor(distancePx) + coinPoints(coinsByZone);
}

/** The furthest distance (from the start) the ship can reach in `durationMs` of play, px. */
export function maxDistanceFor(durationMs: number): number {
  return scrollDistanceAt(durationMs / 1000) * (1 + ENDLESS.distanceTolerance) + ENDLESS.maxAheadPx;
}
