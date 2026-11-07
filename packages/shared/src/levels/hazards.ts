/**
 * Pure hazard maths (no Phaser), shared so the client simulation and any future server-side
 * replay agree. Zone strength ramps up over HAZARD_LIMITS.edgeRampPx at every edge, so a hazard
 * never shoves the ship without warning, and gusts change smoothly (sine waves).
 */
import {
  HAZARD_LIMITS,
  LEVEL_GROUND_Y,
  REFERENCE_MAX_HORIZONTAL_SPEED,
  type LevelDefinition,
  type Gust,
  type Hazard,
  type Vec2,
  type WindZone,
} from './levelTypes.js';

/** Strength factor of a gust at time t (s): between minFactor and 1; 1 with no gust. */
export function gustFactor(gust: Gust | undefined, t: number): number {
  if (!gust) return 1;
  const phase = (t / gust.periodSeconds + (gust.phase ?? 0)) * Math.PI * 2;
  const wave = 0.5 + 0.5 * Math.sin(phase);
  return gust.minFactor + (1 - gust.minFactor) * wave;
}

/** 0…1 weight of position `p` within [from, to], ramping linearly over `ramp` at both ends. */
export function rampWeight(
  p: number,
  from: number,
  to: number,
  ramp: number = HAZARD_LIMITS.edgeRampPx,
): number {
  if (p <= from || p >= to) return 0;
  const edge = Math.min(p - from, to - p);
  const r = Math.min(ramp, (to - from) / 2);
  return r <= 0 ? 1 : Math.min(1, edge / r);
}

function windBand(zone: WindZone): { top: number; bottom: number } {
  return { top: zone.top ?? 0, bottom: zone.bottom ?? LEVEL_GROUND_Y };
}

/** How strongly a zone acts at (x, y), 0…1 (before gusts). */
export function zoneWeight(zone: Hazard, x: number, y: number): number {
  const horizontal = rampWeight(x, zone.fromX, zone.toX);
  if (horizontal === 0 || zone.type === 'dust') return horizontal;
  const { top, bottom } = windBand(zone);
  const fullHeight = top <= 0 && bottom >= LEVEL_GROUND_Y;
  return fullHeight ? horizontal : horizontal * rampWeight(y, top, bottom, 80);
}

/** Total push (px/s²) from every wind zone and dust gust at (x, y) and time t. */
export function windAt(
  hazards: readonly Hazard[] | undefined,
  x: number,
  y: number,
  t: number,
): Vec2 {
  let fx = 0;
  let fy = 0;
  for (const zone of hazards ?? []) {
    const force = zone.type === 'wind' ? zone.force : zone.push;
    if (!force) continue;
    const w = zoneWeight(zone, x, y) * gustFactor(zone.gust, t);
    fx += force.x * w;
    fy += force.y * w;
  }
  return { x: fx, y: fy };
}

/** Dust overlay opacity (0…1) at x: the densest dust storm covering that point. */
export function dustDensityAt(hazards: readonly Hazard[] | undefined, x: number): number {
  let density = 0;
  for (const zone of hazards ?? []) {
    if (zone.type === 'dust') density = Math.max(density, zone.density * zoneWeight(zone, x, 0));
  }
  return density;
}

/**
 * Exact drift velocity under a constant push: d(drift)/dt = push − k·drift (terminal drift is
 * push / k). Returns the new drift and the displacement it causes over dt. Frame-rate independent.
 */
export function stepDrift(
  drift: Vec2,
  push: Vec2,
  k: number,
  dt: number,
): { drift: Vec2; displacement: Vec2 } {
  const axis = (v0: number, a: number) => {
    if (k <= 0) return { v: v0 + a * dt, d: v0 * dt + 0.5 * a * dt * dt };
    const vInf = a / k;
    const decay = Math.exp(-k * dt);
    return { v: vInf + (v0 - vInf) * decay, d: vInf * dt + ((v0 - vInf) * (1 - decay)) / k };
  };
  const x = axis(drift.x, push.x);
  const y = axis(drift.y, push.y);
  return { drift: { x: x.v, y: y.v }, displacement: { x: x.d, y: y.d } };
}

/**
 * Fastest physically possible time from the start to the finish gate, s: full speed all the way,
 * plus the most any tailwind (at full gust strength) could add. minPlausibleTimeSeconds must not
 * exceed this, or the server would reject honest runs.
 */
export function fastestPossibleSeconds(level: LevelDefinition): number {
  const step = 10;
  const endX = level.finish.x - 14;
  let seconds = 0;
  for (let x = level.start.x; x < endX; x += step) {
    let tailwind = 0;
    for (const zone of level.hazards ?? []) {
      const force = zone.type === 'wind' ? zone.force : zone.push;
      if (!force || x < zone.fromX || x >= zone.toX) continue;
      // Full strength is factor 1; a gust with a negative minimum turns a headwind into a
      // tailwind of force × minFactor.
      const strongest = Math.max(force.x, force.x * Math.min(0, zone.gust?.minFactor ?? 0));
      tailwind += Math.max(0, strongest);
    }
    const speed = REFERENCE_MAX_HORIZONTAL_SPEED + tailwind / HAZARD_LIMITS.referenceDriftDamping;
    seconds += Math.min(step, endX - x) / speed;
  }
  return seconds;
}
