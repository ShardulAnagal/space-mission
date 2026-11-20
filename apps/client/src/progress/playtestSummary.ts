import {
  allPlayablePlanets,
  endlessZoneLabel,
  GAME_BRAND,
  getLevel,
  totalStars,
  type EndlessStats,
  type ProgressState,
} from '@space-mission/shared';
import { formatRunTime } from '../lib/format';
import type { PlayStats } from './playStats';

/**
 * The plain-text summary behind the playtest "Copy my results" button: one line per level
 * played (best stars, best coins / total, best time, attempts, crashes) and the furthest level
 * reached. Pure, so it is unit-tested; only game data, nothing personal.
 */
/** YYYY-MM-DD in the player's own time zone. */
function localDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The Deep Space Run line (only once it has been played). */
function endlessLine(endless: EndlessStats | undefined): string[] {
  if (!endless || endless.runs === 0) return [];
  return [
    `Deep Space Run: best score ${endless.bestScore} · best distance ${endless.bestDistanceM} m · furthest: ${endlessZoneLabel(endless.furthestZone)} · runs ${endless.runs}`,
  ];
}

export function playtestSummary(
  progress: ProgressState,
  stats: PlayStats,
  date: Date,
  endless?: EndlessStats,
): string {
  const planets = allPlayablePlanets();
  const played = planets.filter((p) => progress.levels[p.id] || stats[p.id]);
  const lines = [`${GAME_BRAND.name} playtest results (${localDate(date)})`];
  if (played.length === 0) {
    lines.push('No levels played yet.', ...endlessLine(endless));
    return lines.join('\n');
  }
  const reached = played.at(-1);
  const completed = planets.filter((p) => progress.levels[p.id]).at(-1);
  lines.push(
    `Furthest level reached: ${reached?.name ?? '-'} · furthest completed: ${completed?.name ?? 'none'}`,
  );
  lines.push(`Total stars: ${totalStars(progress)}`);
  let attempts = 0;
  let crashes = 0;
  for (const planet of played) {
    const record = progress.levels[planet.id];
    const s = stats[planet.id] ?? { attempts: 0, crashes: 0 };
    attempts += s.attempts;
    crashes += s.crashes;
    const coinsTotal = getLevel(planet.id)?.coins.length ?? 0;
    const name = planet.isDemo ? `${planet.name} (training)` : planet.name;
    const result = !record
      ? 'not finished'
      : planet.isDemo
        ? 'completed'
        : '★'.repeat(record.bestStars) + '☆'.repeat(3 - record.bestStars);
    const best = record
      ? ` · coins ${record.bestCoins}/${coinsTotal} · best time ${formatRunTime(record.bestTimeMs, 2)}`
      : '';
    lines.push(`- ${name}: ${result}${best} · attempts ${s.attempts} · crashes ${s.crashes}`);
  }
  lines.push(`Totals: ${attempts} attempts, ${crashes} crashes`);
  lines.push(...endlessLine(endless));
  return lines.join('\n');
}
