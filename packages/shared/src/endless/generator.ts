/**
 * The Deep Space Run course generator: `generateSegment(seed, index)` is pure and deterministic
 * (same seed and index → the same segment, on the client and on the server).
 */
import type { AsteroidSpawn, CoinSpawn, Hazard } from '../levels/levelTypes.js';
import { CHUNKS, placeHazard, type ChunkDef } from './chunks.js';
import { makeRng, mixSeed } from './random.js';
import { chunkGapAt, ENDLESS } from './rules.js';
import {
  segmentIndexAt,
  segmentPlan,
  zonePlan,
  type EndlessObstacleType,
  type SegmentKind,
  type ZonePlan,
} from './zones.js';

export interface ShieldSpawn {
  id: string;
  x: number;
  y: number;
}

export interface EndlessSegment {
  index: number;
  kind: SegmentKind;
  zoneIndex: number;
  startPx: number;
  endPx: number;
  asteroids: AsteroidSpawn[];
  coins: CoinSpawn[];
  hazards: Hazard[];
  shields: ShieldSpawn[];
  /** Chunk ids used, left to right (for reports and tests). */
  chunks: string[];
  /** Obstacle types in this segment. */
  types: EndlessObstacleType[];
}

/** Highest chunk tier allowed in a zone. */
export function maxTierFor(zone: ZonePlan): number {
  if (zone.lap >= 2) return 3;
  if (zone.def.order < 3) return 1;
  if (zone.def.order < 8) return 2;
  return 3;
}

/** Chunks that may appear in a zone, with their pick weights. */
export function eligibleChunks(zone: ZonePlan): { item: ChunkDef; weight: number }[] {
  const maxTier = maxTierFor(zone);
  const order = zone.def.order;
  return CHUNKS.filter((c) => c.tier <= maxTier && (zone.lap >= 2 || c.earliestZone <= order)).map(
    (c) => {
      let weight = c.tier === 1 && zone.lap >= 2 ? 0.25 : 1;
      // The zone that introduces a type shows it often, so the player gets to know it.
      if (zone.lap === 1 && c.earliestZone === order && order > 0) weight *= 3;
      return { item: c, weight };
    },
  );
}

/** Builds segment `index` of the run with this seed. */
export function generateSegment(seed: number, index: number): EndlessSegment {
  const plan = segmentPlan(index);
  const zone = plan.zone;
  const rng = makeRng(mixSeed(seed, index));
  const segment: EndlessSegment = {
    index,
    kind: plan.kind,
    zoneIndex: zone.index,
    startPx: plan.startPx,
    endPx: plan.endPx,
    asteroids: [],
    coins: [],
    hazards: [],
    shields: [],
    chunks: [],
    types: [],
  };
  const length = plan.endPx - plan.startPx;

  if (plan.kind === 'breather') {
    // A gentle wave of coins across the middle of the screen, and sometimes a shield after it.
    const n = Math.max(6, Math.min(14, Math.round(length / 120)));
    const x0 = plan.startPx + length * (index === 0 ? 0.45 : 0.15);
    const x1 = plan.startPx + length * 0.8;
    for (let i = 0; i < n; i++) {
      segment.coins.push({
        id: `s${index}-c${i}`,
        x: Math.round(x0 + ((x1 - x0) * i) / (n - 1)),
        y: Math.round(450 + 70 * Math.sin(i * 0.6)),
      });
    }
    if (zone.index >= ENDLESS.shieldsFromZone && rng.chance(ENDLESS.shieldChance)) {
      segment.shields.push({
        id: `s${index}-shield`,
        x: Math.round(plan.startPx + length * 0.9),
        y: 400,
      });
    }
    return segment;
  }

  const pool = eligibleChunks(zone);
  const types = new Set<EndlessObstacleType>();
  let cursor = plan.startPx + chunkGapAt(plan.startPx) / 2;
  for (let placed = 0; placed < 8; placed++) {
    const limit = plan.endPx - chunkGapAt(cursor) / 2;
    const fitting = pool.filter((p) => cursor + chunkWidthHint(p.item) <= limit);
    if (fitting.length === 0) break;
    const def = rng.weighted(fitting);
    const content = def.build(rng);
    if (cursor + content.width > limit) break;
    const x0 = Math.round(cursor);
    const k = segment.chunks.length;
    content.rocks.forEach((r, i) => {
      const id = `s${index}-k${k}-r${i}`;
      const kind = r.kind ?? zone.def.obstacleKind;
      const spawn: AsteroidSpawn = {
        id,
        kind,
        x: Math.round(r.x + x0),
        y: Math.round(r.y),
        radius: Math.round(r.radius),
        spinDegPerSec: Math.round(r.spin),
      };
      if (r.patrol) {
        const points = r.patrol.points.map((p) => ({
          x: Math.round(p.x + x0),
          y: Math.round(p.y),
        }));
        spawn.patrol = { points, speed: Math.round(r.patrol.speed) };
        const first = points[0];
        if (first) {
          spawn.x = first.x;
          spawn.y = first.y;
        }
      }
      segment.asteroids.push(spawn);
    });
    content.coins.forEach((c, i) => {
      segment.coins.push({
        id: `s${index}-k${k}-c${i}`,
        x: Math.round(c.x + x0),
        y: Math.round(c.y),
      });
    });
    content.hazards.forEach((h, i) => {
      segment.hazards.push(placeHazard(h, x0, `s${index}-k${k}-h${i}`));
    });
    segment.chunks.push(def.id);
    for (const t of def.uses) types.add(t);
    cursor = x0 + content.width + chunkGapAt(x0 + content.width) + rng.range(0, ENDLESS.gapJitter);
  }
  segment.types = [...types];
  return segment;
}

/** Widest a chunk can be, measured once with a fixed seed (widths don't depend on the seed). */
const widthCache = new Map<string, number>();
function chunkWidthHint(def: ChunkDef): number {
  let width = widthCache.get(def.id);
  if (width === undefined) {
    width = def.build(makeRng(1)).width;
    widthCache.set(def.id, width);
  }
  return width;
}

/** Every segment that overlaps course positions [fromX, toX). */
export function generateRange(seed: number, fromX: number, toX: number): EndlessSegment[] {
  const out: EndlessSegment[] = [];
  for (let i = segmentIndexAt(Math.max(0, fromX)); ; i++) {
    const plan = segmentPlan(i);
    if (plan.startPx >= toX) break;
    out.push(generateSegment(seed, i));
  }
  return out;
}

/** Every segment of zones 0 … zoneCount − 1. */
export function generateZones(seed: number, zoneCount: number): EndlessSegment[] {
  const last = zonePlan(zoneCount - 1);
  return generateRange(seed, 0, last.endPx);
}
