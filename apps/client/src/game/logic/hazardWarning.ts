import { hazardSpan, type Hazard } from '@space-mission/shared';

/** How far ahead (px) the HUD announces a hazard. */
export const WARNING_DISTANCE = 1100;

/** "Wind ahead →" style heads-up for the next hazard within WARNING_DISTANCE, else null. */
export function hazardWarning(hazards: readonly Hazard[] | undefined, x: number): string | null {
  for (const zone of hazards ?? []) {
    const start = hazardSpan(zone)[0];
    const ahead = start - x;
    if (ahead <= 0 || ahead > WARNING_DISTANCE) continue;
    if (zone.type === 'well') return 'Gravity well ahead: it pulls you in';
    if (zone.type === 'dark') return 'Darkness ahead: watch the outlines';
    if (zone.type === 'dust') return 'Dust storm ahead';
    if (zone.type === 'geyser') return 'Lava geysers ahead';
    if (zone.type === 'flare') return 'Flare zone ahead: find shadows';
    if (Math.abs(zone.force.y) > Math.abs(zone.force.x)) {
      return zone.force.y > 0 ? 'Downdraft ahead ↓' : 'Updraft ahead ↑';
    }
    const arrow = zone.force.x < 0 ? '←' : '→';
    return zone.gust && zone.gust.minFactor < 0.5
      ? `Gusty wind ahead ${arrow}`
      : `Wind ahead ${arrow}`;
  }
  return null;
}
