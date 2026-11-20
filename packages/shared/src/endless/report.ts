/** `npm run report:endless`: the Deep Space Run zone table, computed from the code. */
import { generateRange } from './generator.js';
import { chunkGapAt, ENDLESS, scrollSpeedAt, secondsToScroll } from './rules.js';
import { zonePlan, type EndlessObstacleType } from './zones.js';

export interface EndlessZoneRow {
  index: number;
  name: string;
  lap: number;
  /** Where the zone starts and how long it is, m. */
  startM: number;
  lengthM: number;
  /** Scroll speed at its start and end, px/s. */
  speedStart: number;
  speedEnd: number;
  /** Free space between chunks at its start (before jitter), px. */
  gapPx: number;
  /** Average obstacles (rocks) per 1 000 px over the sample seeds. */
  obstaclesPer1000: number;
  types: EndlessObstacleType[];
  /** Time to reach the zone and time spent in it, at the scroll speed, s. */
  reachSeconds: number;
  zoneSeconds: number;
}

export function endlessReport(
  zoneCount = 15,
  seeds: readonly number[] = [1, 2, 3, 4, 5],
): EndlessZoneRow[] {
  const rows: EndlessZoneRow[] = [];
  for (let z = 0; z < zoneCount; z++) {
    const plan = zonePlan(z);
    // The scroll is behind the ship's position by its start x.
    const scrollStart = Math.max(0, plan.startPx - ENDLESS.startX);
    const scrollEnd = plan.endPx - ENDLESS.startX;
    let rocks = 0;
    const types = new Set<EndlessObstacleType>();
    for (const seed of seeds) {
      for (const seg of generateRange(seed, plan.startPx, plan.endPx)) {
        if (seg.zoneIndex !== z) continue;
        rocks += seg.asteroids.length;
        for (const t of seg.types) types.add(t);
      }
    }
    const length = plan.endPx - plan.startPx;
    rows.push({
      index: z,
      name: plan.def.name,
      lap: plan.lap,
      startM: Math.round(plan.startPx / ENDLESS.pxPerMetre),
      lengthM: Math.round(length / ENDLESS.pxPerMetre),
      speedStart: Math.round(scrollSpeedAt(scrollStart)),
      speedEnd: Math.round(scrollSpeedAt(scrollEnd)),
      gapPx: Math.round(chunkGapAt(plan.startPx)),
      obstaclesPer1000: Math.round(((rocks / seeds.length) * 1000 * 10) / length) / 10,
      types: [...types],
      reachSeconds: Math.round(secondsToScroll(scrollStart)),
      zoneSeconds: Math.round(secondsToScroll(scrollEnd) - secondsToScroll(scrollStart)),
    });
  }
  return rows;
}

const minSec = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function endlessTable(rows: readonly EndlessZoneRow[]): string {
  const header =
    '| # | Zone | Lap | Starts at | Length | Speed (px/s) | Gap | Rocks / 1000 px | Types | Reached after | Time in zone |';
  const rule = '| - | - | - | - | - | - | - | - | - | - | - |';
  const lines = rows.map(
    (r) =>
      `| ${r.index} | ${r.name} | ${r.lap} | ${r.startM} m | ${r.lengthM} m | ${r.speedStart}–${r.speedEnd} | ${r.gapPx} px | ${r.obstaclesPer1000} | ${r.types.join(', ')} | ${minSec(r.reachSeconds)} | ${r.zoneSeconds} s |`,
  );
  return [header, rule, ...lines].join('\n');
}
