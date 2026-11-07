/** Destructible rocks: health by size, and how big rocks split (pure). */
import type { ObstacleKind } from '@space-mission/shared';
import { COMBAT_TUNING } from '../combatTuning';

/** Health of an obstacle; metal (and satellites) can't be destroyed. */
export function rockHp(radius: number, kind: ObstacleKind = 'rock'): number {
  if (kind === 'metal' || kind === 'satellite') return Infinity;
  return Math.max(1, Math.ceil(radius * COMBAT_TUNING.rockHpPerRadius));
}

export interface Fragment {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  spin: number;
}

/**
 * Fragments a destroyed rock breaks into: none for small rocks (they shatter), 2 or 3 for big
 * ones, fanned out evenly with a little randomness. `rand` returns [0, 1).
 */
export function splitRock(
  rock: { x: number; y: number; radius: number },
  rand: () => number,
): Fragment[] {
  const t = COMBAT_TUNING;
  if (rock.radius < t.splitMinRadius) return [];
  const count = rock.radius >= t.splitThreeRadius ? 3 : 2;
  const radius = Math.max(t.fragmentMinRadius, Math.round(rock.radius * t.fragmentRadiusFactor));
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + rand() * 0.6;
    const speed = t.fragmentSpeed * (0.7 + rand() * 0.6);
    return {
      x: rock.x + Math.cos(angle) * rock.radius * 0.4,
      y: rock.y + Math.sin(angle) * rock.radius * 0.4,
      radius,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      spin: (rand() - 0.5) * 200,
    };
  });
}
