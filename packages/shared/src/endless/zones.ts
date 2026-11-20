/**
 * Deep Space Run zones (the changing scenery) and the course plan: which zone and segment covers
 * which stretch of the run. Pure and cached, so the client and the server agree exactly.
 */
import type { ObstacleKind } from '../levels/levelTypes.js';
import { ENDLESS, scrollSpeedAt } from './rules.js';

/** Obstacle types, in the order the campaign taught them. */
export type EndlessObstacleType =
  'static' | 'moving' | 'debris' | 'diagonal' | 'wind' | 'dust' | 'well' | 'dark';

export interface EndlessZoneDef {
  /** Position in the lap, 0–11. */
  order: number;
  name: string;
  /** Catalogue planet whose backdrop (and floor) the zone shows. */
  backdropPlanetId: string;
  /** The banner's line comes from this planet's fact or this system's description. */
  fact: { planetId: string } | { systemId: string };
  plannedSeconds: number;
  /** How obstacles are drawn here. */
  obstacleKind: ObstacleKind;
  /** Obstacle types that first appear in this zone. */
  introduces: readonly EndlessObstacleType[];
  /** The banner also announces a warp jump (into the exoplanet systems). */
  warp?: boolean;
}

export const ENDLESS_ZONES: readonly EndlessZoneDef[] = [
  {
    order: 0,
    name: 'Mercury',
    backdropPlanetId: 'sol-mercury-demo',
    fact: { planetId: 'sol-mercury-demo' },
    plannedSeconds: 34,
    obstacleKind: 'rock',
    introduces: ['static'],
  },
  {
    order: 1,
    name: 'Venus',
    backdropPlanetId: 'sol-venus-demo',
    fact: { planetId: 'sol-venus-demo' },
    plannedSeconds: 54,
    obstacleKind: 'rock',
    introduces: ['moving'],
  },
  {
    order: 2,
    name: 'Earth',
    backdropPlanetId: 'sol-earth',
    fact: { planetId: 'sol-earth' },
    plannedSeconds: 50,
    obstacleKind: 'satellite',
    introduces: ['debris'],
  },
  {
    order: 3,
    name: 'Mars',
    backdropPlanetId: 'sol-mars',
    fact: { planetId: 'sol-mars' },
    plannedSeconds: 56,
    obstacleKind: 'rock',
    introduces: ['diagonal'],
  },
  {
    order: 4,
    name: 'Jupiter',
    backdropPlanetId: 'sol-jupiter',
    fact: { planetId: 'sol-jupiter' },
    plannedSeconds: 55,
    obstacleKind: 'rock',
    introduces: ['wind'],
  },
  {
    order: 5,
    name: 'Saturn',
    backdropPlanetId: 'sol-saturn',
    fact: { planetId: 'sol-saturn' },
    plannedSeconds: 58,
    obstacleKind: 'ice',
    introduces: [],
  },
  {
    order: 6,
    name: 'Uranus',
    backdropPlanetId: 'sol-uranus',
    fact: { planetId: 'sol-uranus' },
    plannedSeconds: 60,
    obstacleKind: 'ice',
    introduces: ['dust'],
  },
  {
    order: 7,
    name: 'Neptune',
    backdropPlanetId: 'sol-neptune',
    fact: { planetId: 'sol-neptune' },
    plannedSeconds: 62,
    obstacleKind: 'ice',
    introduces: [],
  },
  {
    order: 8,
    name: 'HR 8799',
    backdropPlanetId: 'hr8799-e',
    fact: { systemId: 'hr8799' },
    plannedSeconds: 65,
    obstacleKind: 'debris',
    introduces: [],
    warp: true,
  },
  {
    order: 9,
    name: '55 Cancri',
    backdropPlanetId: '55cnc-e',
    fact: { systemId: '55cnc' },
    plannedSeconds: 68,
    obstacleKind: 'rock',
    introduces: ['well'],
  },
  {
    order: 10,
    name: 'TRAPPIST-1',
    backdropPlanetId: 'trappist1-b',
    fact: { systemId: 'trappist1' },
    plannedSeconds: 70,
    obstacleKind: 'rock',
    introduces: ['dark'],
  },
  {
    order: 11,
    name: 'Kepler-90',
    backdropPlanetId: 'kepler90-b',
    fact: { systemId: 'kepler90' },
    plannedSeconds: 72,
    obstacleKind: 'metal',
    introduces: [],
  },
];

/** One zone of the run (zone indices count on through the laps: 12 is lap 2's Mercury). */
export interface ZonePlan {
  index: number;
  /** 1 for the first lap, 2 for "Deep Space" and so on. */
  lap: number;
  def: EndlessZoneDef;
  startPx: number;
  breatherPx: number;
  /** Regular segments after the breather. */
  segments: number;
  endPx: number;
  /** Global index of the zone's breather segment. */
  firstSegment: number;
  plannedSeconds: number;
}

export type SegmentKind = 'breather' | 'course';

export interface SegmentPlan {
  index: number;
  zone: ZonePlan;
  kind: SegmentKind;
  startPx: number;
  endPx: number;
}

const plans: ZonePlan[] = [];

/** The zone definition for a zone index (laps repeat the list). */
export function zoneDefFor(index: number): EndlessZoneDef {
  const def = ENDLESS_ZONES[index % ENDLESS_ZONES.length];
  if (!def) throw new Error(`No zone ${index}`);
  return def;
}

/** The plan of zone `index` (built in order and cached). */
export function zonePlan(index: number): ZonePlan {
  if (!(index >= 0) || !Number.isInteger(index)) throw new Error(`Bad zone index ${index}`);
  while (plans.length <= index) {
    const i = plans.length;
    const previous = plans[i - 1];
    const startPx = previous ? previous.endPx : 0;
    const def = zoneDefFor(i);
    const lap = Math.floor(i / ENDLESS_ZONES.length) + 1;
    const plannedSeconds = lap === 1 ? def.plannedSeconds : ENDLESS.laterLapZoneSeconds;
    const speed = scrollSpeedAt(startPx);
    const breatherPx =
      i === 0 ? ENDLESS.firstBreatherPx : Math.round(ENDLESS.breatherSeconds * speed);
    const segments = Math.max(
      1,
      Math.round((plannedSeconds * speed - breatherPx) / ENDLESS.segmentPx),
    );
    plans.push({
      index: i,
      lap,
      def,
      startPx,
      breatherPx,
      segments,
      endPx: startPx + breatherPx + segments * ENDLESS.segmentPx,
      firstSegment: previous ? previous.firstSegment + 1 + previous.segments : 0,
      plannedSeconds,
    });
  }
  const plan = plans[index];
  if (!plan) throw new Error(`No zone ${index}`);
  return plan;
}

/** Index of the zone that contains course position `x` (px from the course start, x ≥ 0). */
export function zoneIndexAt(x: number): number {
  let i = 0;
  while (zonePlan(i).endPx <= x) i++;
  return i;
}

/** The zone a run reached with this distance from the start (the ship starts at ENDLESS.startX). */
export function zoneIndexForDistance(distancePx: number): number {
  return zoneIndexAt(ENDLESS.startX + Math.max(0, distancePx));
}

/** Where segment `index` lies and what it is. */
export function segmentPlan(index: number): SegmentPlan {
  if (!(index >= 0) || !Number.isInteger(index)) throw new Error(`Bad segment index ${index}`);
  let z = 0;
  while (zonePlan(z).firstSegment + zonePlan(z).segments < index) z++;
  const zone = zonePlan(z);
  const local = index - zone.firstSegment;
  if (local === 0) {
    return {
      index,
      zone,
      kind: 'breather',
      startPx: zone.startPx,
      endPx: zone.startPx + zone.breatherPx,
    };
  }
  const startPx = zone.startPx + zone.breatherPx + (local - 1) * ENDLESS.segmentPx;
  return { index, zone, kind: 'course', startPx, endPx: startPx + ENDLESS.segmentPx };
}

/** Index of the segment that contains course position `x`. */
export function segmentIndexAt(x: number): number {
  const zone = zonePlan(zoneIndexAt(Math.max(0, x)));
  const into = x - zone.startPx;
  if (into < zone.breatherPx) return zone.firstSegment;
  return (
    zone.firstSegment +
    1 +
    Math.min(zone.segments - 1, Math.floor((into - zone.breatherPx) / ENDLESS.segmentPx))
  );
}
