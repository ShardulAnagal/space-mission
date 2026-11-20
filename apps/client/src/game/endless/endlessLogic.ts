/**
 * Deep Space Run game logic that needs no Phaser (unit-tested): run bookkeeping, which course
 * segments are alive, the screen edges, the "Your best" marker, zone banners and access.
 */
import {
  ENDLESS,
  ENDLESS_GENERATOR_VERSION,
  endlessScore,
  endlessZoneFact,
  isEndlessUnlocked,
  metresFor,
  multiplierFor,
  segmentIndexAt,
  segmentPlan,
  zoneIndexAt,
  zonePlan,
  type EndlessRunSubmission,
  type EndlessSegment,
  type ProgressState,
  type UnlockOptions,
} from '@space-mission/shared';

// ── Run bookkeeping ──────────────────────────────────────────────────────────

/** Distance, zone, coins per zone and the score of the run in progress. */
export class EndlessRunTracker {
  private furthestX: number;
  private readonly coins: number[] = [];
  /** Zone the ship is in (by its furthest x). */
  zone: number;

  constructor(
    readonly seed: number,
    startX: number = ENDLESS.startX,
  ) {
    this.furthestX = startX;
    this.zone = zoneIndexAt(startX);
  }

  /** Call every frame with the ship's x. Returns the new zone index when the ship enters one. */
  update(shipX: number): number | null {
    this.furthestX = Math.max(this.furthestX, shipX);
    const zone = zoneIndexAt(this.furthestX);
    if (zone === this.zone) return null;
    this.zone = zone;
    return zone;
  }

  /** A coin was collected; it counts for the zone it was placed in (as the server counts it). */
  collect(coinZone: number): void {
    while (this.coins.length <= coinZone) this.coins.push(0);
    this.coins[coinZone] = (this.coins[coinZone] ?? 0) + 1;
  }

  get distancePx(): number {
    return Math.max(0, this.furthestX - ENDLESS.startX);
  }

  get distanceM(): number {
    return metresFor(this.distancePx);
  }

  get coinsByZone(): number[] {
    // Up to the zone reached, so the server sees one entry per zone (zeros included).
    const out = [...this.coins];
    while (out.length < this.zone + 1) out.push(0);
    return out;
  }

  get coinsTotal(): number {
    return this.coins.reduce((a, b) => a + b, 0);
  }

  get multiplier(): number {
    return multiplierFor(this.zone);
  }

  get score(): number {
    return endlessScore(this.distancePx, this.coinsByZone);
  }

  /** The run as the server expects it. */
  submission(durationMs: number): EndlessRunSubmission {
    return {
      seed: this.seed,
      generatorVersion: ENDLESS_GENERATOR_VERSION,
      durationMs: Math.round(durationMs),
      distancePx: Math.round(this.distancePx * 100) / 100,
      coinsByZone: this.coinsByZone,
      score: this.score,
    };
  }
}

// ── Which segments are alive ─────────────────────────────────────────────────

/** How far beyond the right edge segments are built, px (they appear before they scroll in). */
export const SPAWN_AHEAD_PX = 900;
/** How far beyond the left edge things live before they are removed, px. */
export const DESPAWN_BEHIND_PX = 300;

/**
 * Keeps the set of live course segments: builds each one shortly before it scrolls into view and
 * releases it once it has left on the left. Pure (the generator is passed in for tests).
 */
export class SegmentWindow {
  private readonly live = new Map<number, EndlessSegment>();
  private nextIndex: number;

  constructor(
    private readonly seed: number,
    private readonly generate: (seed: number, index: number) => EndlessSegment,
    startX = 0,
  ) {
    this.nextIndex = segmentIndexAt(Math.max(0, startX));
  }

  /** Advance to a view [left, left + width): returns segments to build and to release. */
  update(
    viewLeft: number,
    viewWidth: number,
  ): { spawn: EndlessSegment[]; despawn: EndlessSegment[] } {
    const spawn: EndlessSegment[] = [];
    while (segmentPlan(this.nextIndex).startPx < viewLeft + viewWidth + SPAWN_AHEAD_PX) {
      const segment = this.generate(this.seed, this.nextIndex);
      this.live.set(this.nextIndex, segment);
      spawn.push(segment);
      this.nextIndex++;
    }
    const despawn: EndlessSegment[] = [];
    for (const [index, segment] of this.live) {
      if (segment.endPx < viewLeft - DESPAWN_BEHIND_PX) {
        this.live.delete(index);
        despawn.push(segment);
      }
    }
    return { spawn, despawn };
  }

  get size(): number {
    return this.live.size;
  }
}

// ── Screen edges ─────────────────────────────────────────────────────────────

export const EDGES = {
  /** The left wall (carries the ship) sits this far inside the left edge of the screen. */
  leftWall: 50,
  /** Within this distance of the left wall, the ship is eased forward. */
  leftSoftZone: 170,
  /** The right limit sits this far inside the right edge of the screen. */
  rightMargin: 140,
  /** Within this distance of the right limit, forward speed is eased down to the scroll speed. */
  rightSoftZone: 260,
} as const;

/**
 * The ship's horizontal speed after the screen edges: near the left wall it is eased up towards
 * the scroll speed (so the ship drifts forward instead of being shoved), near the right limit it
 * is eased down to the scroll speed (a soft limit, not a wall).
 */
export function edgeAdjustedSpeed(
  vx: number,
  shipX: number,
  scrollX: number,
  scrollSpeed: number,
  viewWidth: number,
): number {
  const wall = scrollX + EDGES.leftWall;
  const intoLeft = (shipX - wall) / EDGES.leftSoftZone;
  let out = vx;
  if (intoLeft < 1) {
    const minSpeed = scrollSpeed * Math.min(1, Math.max(0, 1 - intoLeft));
    out = Math.max(out, minSpeed);
  }
  const limit = scrollX + viewWidth - EDGES.rightMargin;
  const toRight = (limit - shipX) / EDGES.rightSoftZone;
  if (toRight < 1 && out > scrollSpeed) {
    const k = Math.max(0, toRight);
    out = Math.min(out, scrollSpeed + (out - scrollSpeed) * k);
  }
  return out;
}

// ── "Your best" marker ───────────────────────────────────────────────────────

/** World x of the "Your best" line, or null before a first run. */
export function bestMarkerX(bestDistanceM: number): number | null {
  return bestDistanceM > 0 ? ENDLESS.startX + bestDistanceM * ENDLESS.pxPerMetre : null;
}

/** Tells the scene once, the moment the run passes the previous best distance. */
export class BestPassTracker {
  private passed = false;

  constructor(private readonly bestDistanceM: number) {}

  /** True exactly once: the first frame the distance beats a previous best (> 0). */
  update(distanceM: number): boolean {
    if (this.passed || this.bestDistanceM <= 0 || distanceM <= this.bestDistanceM) return false;
    this.passed = true;
    return true;
  }
}

// ── Zone banners ─────────────────────────────────────────────────────────────

export const ANDROMEDA_TEASER = 'Andromeda: weapons unlock in the next galaxy. Coming soon.';

export interface ZoneBanner {
  title: string;
  line: string;
  /** Warp jump or second-lap notice. */
  extra?: string;
}

/** What the banner says when the ship enters zone `index`. */
export function zoneBanner(index: number): ZoneBanner {
  const plan = zonePlan(index);
  const banner: ZoneBanner = {
    title: `Now passing ${plan.def.name}`,
    line: endlessZoneFact(index),
  };
  if (plan.def.order === 0 && plan.lap >= 2) {
    banner.title = `Deep Space: lap ${plan.lap}`;
    banner.extra = ANDROMEDA_TEASER;
  } else if (plan.def.warp) {
    banner.extra = `Warp jump to ${plan.def.name}`;
  }
  return banner;
}

// ── Access ───────────────────────────────────────────────────────────────────

/**
 * Can the player open Deep Space Run? After Earth, always in review mode (unlockAll) and in
 * development builds (`dev`).
 */
export function endlessOpen(progress: ProgressState, unlock: UnlockOptions, dev: boolean): boolean {
  return dev || isEndlessUnlocked(progress, unlock);
}

export const ENDLESS_LOCKED_TEXT = 'Finish Earth to unlock';
