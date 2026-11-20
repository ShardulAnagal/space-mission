/**
 * The hand-designed chunks the Deep Space Run course is built from. Each chunk is a small, fair
 * piece of course (coordinates relative to its left edge; y is absolute, the ground at 830) with
 * seeded variation. Tags: tier (1 gentle … 3 hard), the earliest zone it may appear in, and the
 * obstacle types it uses. Every generated course is checked by checkCourse (tests).
 */
import type { Gust, Hazard, ObstacleKind, PatrolPath, Vec2 } from '../levels/levelTypes.js';
import type { Rng } from './random.js';
import type { EndlessObstacleType } from './zones.js';

export interface ChunkRock {
  x: number;
  y: number;
  radius: number;
  spin: number;
  kind?: ObstacleKind;
  patrol?: PatrolPath;
}

/** A hazard with chunk-relative x (ids are added by the generator). */
export type ChunkHazard =
  | { type: 'wind'; fromX: number; toX: number; force: Vec2; gust?: Gust }
  | { type: 'dust'; fromX: number; toX: number; density: number; push?: Vec2 }
  | { type: 'well'; x: number; y: number; radius: number; strength: number; gust?: Gust }
  | { type: 'dark'; fromX: number; toX: number; darkness: number };

export interface ChunkContent {
  width: number;
  rocks: ChunkRock[];
  coins: Vec2[];
  hazards: ChunkHazard[];
}

export interface ChunkDef {
  id: string;
  tier: 1 | 2 | 3;
  /** Lap-1 zone order (0 = Mercury) from which the chunk may appear. */
  earliestZone: number;
  uses: readonly EndlessObstacleType[];
  build(rng: Rng): ChunkContent;
}

const rock = (rng: Rng, x: number, y: number, radius: number): ChunkRock => ({
  x,
  y,
  radius,
  spin: rng.range(-30, 30),
});

/** A rock moving back and forth (ping-pong) from a to b. */
const mover = (
  rng: Rng,
  a: Vec2,
  b: Vec2,
  radius: number,
  speed: number,
  kind?: ObstacleKind,
): ChunkRock => ({
  x: a.x,
  y: a.y,
  radius,
  spin: rng.range(-40, 40),
  ...(kind ? { kind } : {}),
  patrol: { points: [a, b], speed },
});

/** `n` coins evenly spaced from (x0, y0) to (x1, y1). */
function coinLine(n: number, x0: number, y0: number, x1: number, y1: number): Vec2[] {
  if (n === 1) return [{ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }];
  return Array.from({ length: n }, (_, i) => ({
    x: x0 + ((x1 - x0) * i) / (n - 1),
    y: y0 + ((y1 - y0) * i) / (n - 1),
  }));
}

/** Coins on the roomier side (above or below) of a rock at height y. */
function sideOf(y: number, clearance: number): number {
  return y < 430 ? Math.min(780, y + clearance) : Math.max(130, y - clearance);
}

/** A vertically bobbing rock in the band [top, top + span]. */
function bobber(rng: Rng, x: number, top: number, span: number): ChunkRock {
  return mover(rng, { x, y: top }, { x, y: top + span }, rng.range(40, 52), rng.range(55, 85));
}

/** A stream of small debris drifting back and forth in a horizontal band at height y. */
function debrisStream(rng: Rng, x0: number, count: number, y: number): ChunkRock[] {
  return Array.from({ length: count }, (_, i) => {
    const x = x0 + i * 200;
    const yy = y + rng.range(-12, 12);
    const reach = rng.range(60, 110);
    const a = rng.chance(0.5) ? { x, y: yy } : { x: x + reach, y: yy };
    const b = a.x === x ? { x: x + reach, y: yy } : { x, y: yy };
    return mover(rng, a, b, rng.range(20, 28), rng.range(55, 90), 'debris');
  });
}

export const CHUNKS: readonly ChunkDef[] = [
  // ── Static asteroids (Mercury) ──
  {
    id: 'lone-rock',
    tier: 1,
    earliestZone: 0,
    uses: ['static'],
    build(rng) {
      const y = rng.range(200, 680);
      const radius = rng.range(45, 75);
      const cy = sideOf(y, radius + 110);
      return {
        width: 320,
        rocks: [rock(rng, 160, y, radius)],
        coins: coinLine(3, 90, cy, 230, cy),
        hazards: [],
      };
    },
  },
  {
    id: 'rock-pair',
    tier: 1,
    earliestZone: 0,
    uses: ['static'],
    build(rng) {
      const top = rng.range(150, 240);
      const bottom = rng.range(590, 680);
      const mid = (top + bottom) / 2;
      return {
        width: 420,
        rocks: [rock(rng, 210, top, rng.range(55, 75)), rock(rng, 210, bottom, rng.range(55, 75))],
        coins: coinLine(4, 90, mid, 330, mid),
        hazards: [],
      };
    },
  },
  {
    id: 'rock-steps',
    tier: 1,
    earliestZone: 0,
    uses: ['static'],
    build(rng) {
      const up = rng.chance(0.5);
      const ys = up ? [600, 430, 260] : [260, 430, 600];
      return {
        width: 900,
        rocks: ys.map((y, i) => rock(rng, 150 + i * 300, y + rng.range(-25, 25), 55)),
        coins: [
          { x: 300, y: ((ys[0] ?? 0) + (ys[1] ?? 0)) / 2 },
          { x: 600, y: ((ys[1] ?? 0) + (ys[2] ?? 0)) / 2 },
        ],
        hazards: [],
      };
    },
  },
  {
    id: 'high-rocks',
    tier: 1,
    earliestZone: 0,
    uses: ['static'],
    build(rng) {
      return {
        width: 660,
        rocks: [120, 330, 540].map((x) => rock(rng, x, rng.range(130, 290), rng.range(55, 85))),
        coins: coinLine(5, 100, 700, 560, 700),
        hazards: [],
      };
    },
  },
  {
    id: 'low-rocks',
    tier: 1,
    earliestZone: 0,
    uses: ['static'],
    build(rng) {
      return {
        width: 660,
        rocks: [120, 330, 540].map((x) => rock(rng, x, rng.range(660, 760), rng.range(55, 80))),
        coins: coinLine(5, 100, 330, 560, 330),
        hazards: [],
      };
    },
  },
  {
    id: 'rock-field',
    tier: 2,
    earliestZone: 0,
    uses: ['static'],
    build(rng) {
      const yA = rng.range(280, 580);
      const yB = Math.max(240, Math.min(620, yA + rng.range(-220, 220)));
      const lane = (x: number) => yA + ((yB - yA) * x) / 1000;
      const rocks: ChunkRock[] = [];
      for (let i = 0; i < 6; i++) {
        const x = 80 + i * 170 + rng.range(-25, 25);
        const above = i % 2 === 0;
        const y = lane(x) + (above ? -1 : 1) * rng.range(150, 210);
        if (y > 70 && y < 790) rocks.push(rock(rng, x, y, rng.range(40, 58)));
      }
      const coins = [165, 505, 845].map((x) => ({ x, y: lane(x) }));
      return { width: 1000, rocks, coins, hazards: [] };
    },
  },
  {
    id: 'slalom',
    tier: 3,
    earliestZone: 0,
    uses: ['static'],
    build(rng) {
      const topFirst = rng.chance(0.5);
      const rocks = [150, 520, 890].map((x, i) =>
        (i % 2 === 0) === topFirst ? rock(rng, x, 220, 140) : rock(rng, x, 610, 140),
      );
      const coins = rocks.map((r) => ({ x: r.x, y: r.y < 400 ? 560 : 270 }));
      return { width: 1040, rocks, coins, hazards: [] };
    },
  },
  // ── Moving asteroids (Venus) ──
  {
    id: 'bobber',
    tier: 1,
    earliestZone: 1,
    uses: ['moving'],
    build(rng) {
      const top = rng.range(140, 420);
      const span = rng.range(170, 240);
      const below = top + span < 560;
      const cy = below ? Math.min(780, top + span + 130) : Math.max(130, top - 130);
      return {
        width: 500,
        rocks: [bobber(rng, 250, top, span)],
        coins: coinLine(3, 160, cy, 340, cy),
        hazards: [],
      };
    },
  },
  {
    id: 'twin-bobbers',
    tier: 2,
    earliestZone: 1,
    uses: ['moving'],
    build(rng) {
      const highFirst = rng.chance(0.5);
      const high = () => rng.range(110, 160);
      const low = () => rng.range(450, 500);
      const tops = highFirst ? [high(), low()] : [low(), high()];
      return {
        width: 900,
        rocks: tops.map((top, i) => bobber(rng, 250 + i * 400, top, rng.range(170, 200))),
        coins: [{ x: 450, y: 420 }],
        hazards: [],
      };
    },
  },
  // ── Debris streams (Earth) ──
  {
    id: 'debris-stream',
    tier: 1,
    earliestZone: 2,
    uses: ['debris'],
    build(rng) {
      const y = rng.range(220, 640);
      const cy = y < 430 ? y + 170 : y - 170;
      return {
        width: 1100,
        rocks: debrisStream(rng, 120, 5, y),
        coins: coinLine(5, 150, cy, 950, cy),
        hazards: [],
      };
    },
  },
  {
    id: 'debris-belt',
    tier: 2,
    earliestZone: 2,
    uses: ['debris'],
    build(rng) {
      const top = rng.range(190, 280);
      const bottom = rng.range(580, 660);
      return {
        width: 1200,
        rocks: [...debrisStream(rng, 120, 5, top), ...debrisStream(rng, 220, 5, bottom)],
        coins: coinLine(5, 200, (top + bottom) / 2, 1000, (top + bottom) / 2),
        hazards: [],
      };
    },
  },
  // ── Diagonal movers (Mars) ──
  {
    id: 'diagonal',
    tier: 1,
    earliestZone: 3,
    uses: ['diagonal'],
    build(rng) {
      const down = rng.chance(0.5);
      const high = rng.range(150, 240);
      const low = rng.range(540, 620);
      const a = { x: 200, y: down ? high : low };
      const b = { x: 500, y: down ? low : high };
      return {
        width: 700,
        rocks: [mover(rng, a, b, rng.range(40, 50), rng.range(75, 100))],
        coins: coinLine(4, 150, 760, 550, 760),
        hazards: [],
      };
    },
  },
  {
    id: 'diagonal-cross',
    tier: 3,
    earliestZone: 3,
    uses: ['diagonal'],
    build(rng) {
      const speed = rng.range(80, 105);
      return {
        width: 800,
        rocks: [
          mover(rng, { x: 200, y: 180 }, { x: 600, y: 640 }, 42, speed),
          mover(rng, { x: 600, y: 180 }, { x: 200, y: 640 }, 42, speed),
        ],
        coins: [
          { x: 400, y: 240 },
          { x: 400, y: 580 },
        ],
        hazards: [],
      };
    },
  },
  // ── Wind (Jupiter) ──
  {
    id: 'wind',
    tier: 1,
    earliestZone: 4,
    uses: ['wind', 'static'],
    build(rng) {
      const tail = rng.chance(0.5);
      const force = { x: tail ? rng.range(150, 260) : -rng.range(150, 220), y: 0 };
      const rocks = [350, 750].map((x) => rock(rng, x, rng.range(200, 660), 50));
      const coins = rocks.map((r) => ({ x: r.x, y: sideOf(r.y, 230) }));
      return { width: 1100, rocks, coins, hazards: [{ type: 'wind', fromX: 0, toX: 1100, force }] };
    },
  },
  {
    id: 'wind-gusty',
    tier: 2,
    earliestZone: 4,
    uses: ['wind', 'moving'],
    build(rng) {
      const tail = rng.chance(0.5);
      const force = { x: tail ? rng.range(180, 260) : -rng.range(160, 220), y: 0 };
      const gust = { periodSeconds: rng.range(3, 4.5), minFactor: 0.2 };
      return {
        width: 1100,
        rocks: [bobber(rng, 550, rng.range(150, 380), 200)],
        coins: coinLine(4, 250, 760, 850, 760),
        hazards: [{ type: 'wind', fromX: 0, toX: 1100, force, gust }],
      };
    },
  },
  // ── Dust (Uranus) ──
  {
    id: 'dust',
    tier: 1,
    earliestZone: 6,
    uses: ['dust', 'static'],
    build(rng) {
      const rocks = [380, 820].map((x) => rock(rng, x, rng.range(200, 660), rng.range(45, 60)));
      const coins = rocks.map((r) => ({ x: r.x, y: sideOf(r.y, 220) }));
      const push = { x: rng.range(-60, 60), y: 0 };
      return {
        width: 1200,
        rocks,
        coins,
        hazards: [{ type: 'dust', fromX: 0, toX: 1200, density: rng.range(0.35, 0.55), push }],
      };
    },
  },
  // ── Gravity wells (55 Cancri) ──
  {
    id: 'well',
    tier: 1,
    earliestZone: 9,
    uses: ['well'],
    build(rng) {
      const high = rng.chance(0.5);
      const radius = rng.range(170, 230);
      const y = high ? rng.range(230, 290) : rng.range(560, 620);
      const cy = high ? 760 : 160;
      return {
        width: 900,
        rocks: [],
        coins: coinLine(4, 250, cy, 650, cy),
        hazards: [{ type: 'well', x: 450, y, radius, strength: rng.range(180, 280) }],
      };
    },
  },
  {
    id: 'well-pair',
    tier: 2,
    earliestZone: 9,
    uses: ['well'],
    build(rng) {
      const highFirst = rng.chance(0.5);
      const ys = highFirst ? [260, 590] : [590, 260];
      const gust = { periodSeconds: rng.range(3, 5), minFactor: 0.3 };
      return {
        width: 1300,
        rocks: [],
        coins: ys.map((y, i) => ({ x: 350 + i * 600, y: y < 430 ? 720 : 170 })),
        hazards: ys.map((y, i) => ({
          type: 'well' as const,
          x: 350 + i * 600,
          y,
          radius: rng.range(170, 210),
          strength: rng.range(200, 280),
          ...(i === 1 ? { gust } : {}),
        })),
      };
    },
  },
  // ── Darkness (TRAPPIST-1) ──
  {
    id: 'dark',
    tier: 1,
    earliestZone: 10,
    uses: ['dark', 'static'],
    build(rng) {
      const rocks = [300, 650, 1000].map((x) =>
        rock(rng, x, rng.range(190, 670), rng.range(45, 62)),
      );
      const coins = rocks.map((r) => ({ x: r.x, y: sideOf(r.y, 220) }));
      return {
        width: 1300,
        rocks,
        coins,
        hazards: [{ type: 'dark', fromX: 0, toX: 1300, darkness: rng.range(0.45, 0.65) }],
      };
    },
  },
  {
    id: 'dark-bobbers',
    tier: 2,
    earliestZone: 10,
    uses: ['dark', 'moving'],
    build(rng) {
      return {
        width: 1300,
        rocks: [
          bobber(rng, 400, rng.range(120, 200), 200),
          bobber(rng, 900, rng.range(440, 500), 180),
        ],
        coins: [{ x: 650, y: 430 }],
        hazards: [{ type: 'dark', fromX: 0, toX: 1300, darkness: rng.range(0.45, 0.6) }],
      };
    },
  },
  // ── Everything mixed (Kepler-90) ──
  {
    id: 'wind-debris',
    tier: 3,
    earliestZone: 11,
    uses: ['wind', 'debris'],
    build(rng) {
      const y = rng.range(250, 600);
      const cy = y < 430 ? y + 180 : y - 180;
      const force = { x: rng.chance(0.5) ? rng.range(150, 240) : -rng.range(150, 200), y: 0 };
      return {
        width: 1100,
        rocks: debrisStream(rng, 120, 5, y),
        coins: coinLine(4, 200, cy, 900, cy),
        hazards: [{ type: 'wind', fromX: 0, toX: 1100, force }],
      };
    },
  },
  {
    id: 'dust-diagonal',
    tier: 3,
    earliestZone: 11,
    uses: ['dust', 'diagonal'],
    build(rng) {
      const down = rng.chance(0.5);
      const a = { x: 300, y: down ? 190 : 600 };
      const b = { x: 650, y: down ? 600 : 190 };
      return {
        width: 950,
        rocks: [mover(rng, a, b, 44, rng.range(80, 100))],
        coins: coinLine(4, 250, 765, 700, 765),
        hazards: [{ type: 'dust', fromX: 0, toX: 950, density: rng.range(0.35, 0.5) }],
      };
    },
  },
  {
    id: 'dark-well',
    tier: 3,
    earliestZone: 11,
    uses: ['dark', 'well'],
    build(rng) {
      const high = rng.chance(0.5);
      return {
        width: 1000,
        rocks: [rock(rng, 800, high ? 640 : 220, 50)],
        coins: [{ x: 450, y: high ? 740 : 150 }],
        hazards: [
          { type: 'dark', fromX: 0, toX: 1000, darkness: rng.range(0.45, 0.6) },
          {
            type: 'well',
            x: 450,
            y: high ? 260 : 590,
            radius: rng.range(160, 200),
            strength: rng.range(180, 250),
          },
        ],
      };
    },
  },
];

/** Builds a chunk's hazard as a level Hazard at absolute x (offset), with the given id. */
export function placeHazard(h: ChunkHazard, offset: number, id: string): Hazard {
  switch (h.type) {
    case 'wind':
      return { ...h, id, fromX: h.fromX + offset, toX: h.toX + offset };
    case 'dust':
      return { ...h, id, fromX: h.fromX + offset, toX: h.toX + offset };
    case 'dark':
      return { ...h, id, fromX: h.fromX + offset, toX: h.toX + offset };
    case 'well':
      return { ...h, id, x: h.x + offset };
  }
}
