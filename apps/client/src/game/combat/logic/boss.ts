/**
 * The mini-boss's brain (pure): two phases, each cycling through telegraphed attacks.
 *   Phase 1 (above half health): aimed triple shot, launch minions.
 *   Phase 2 (half health and below): ring burst, aimed five-way spread, minions; faster pace.
 * Between phases it is invulnerable for `transitionSeconds`. Every attack is preceded by a
 * telegraph of `telegraphSeconds`.
 */
import { COMBAT_TUNING } from '../combatTuning';

export type BossAttack = 'aimed3' | 'aimed5' | 'ring' | 'minions';
export type BossEvent =
  | { type: 'telegraph'; attack: BossAttack }
  | { type: 'attack'; attack: BossAttack }
  | { type: 'phase2' };

const PATTERNS: Readonly<Record<1 | 2, readonly BossAttack[]>> = {
  1: ['aimed3', 'aimed3', 'minions'],
  2: ['ring', 'aimed5', 'ring', 'minions'],
};

type Mode = 'gap' | 'telegraph' | 'transition';

export class BossBrain {
  phase: 1 | 2 = 1;
  mode: Mode = 'gap';
  /** The attack currently being telegraphed, if any. */
  pending: BossAttack | null = null;
  private timer: number;
  private index = 0;

  constructor(private readonly t: typeof COMBAT_TUNING.boss = COMBAT_TUNING.boss) {
    this.timer = t.gapSeconds;
  }

  /** True while the boss cannot be damaged (phase change). */
  get invulnerable(): boolean {
    return this.mode === 'transition';
  }

  /** Advances time; `hpFraction` is current / max health. Returns what happened this frame. */
  update(dt: number, hpFraction: number): BossEvent[] {
    const events: BossEvent[] = [];
    if (this.phase === 1 && hpFraction <= this.t.phase2Fraction) {
      this.phase = 2;
      this.mode = 'transition';
      this.pending = null;
      this.timer = this.t.transitionSeconds;
      this.index = 0;
      events.push({ type: 'phase2' });
      return events;
    }
    this.timer -= dt;
    while (this.timer <= 0) {
      if (this.mode === 'telegraph' && this.pending) {
        events.push({ type: 'attack', attack: this.pending });
        this.pending = null;
        this.mode = 'gap';
        this.timer += this.phase === 2 ? this.t.gapSeconds * 0.75 : this.t.gapSeconds;
      } else {
        const pattern = PATTERNS[this.phase];
        const attack = pattern[this.index % pattern.length] ?? 'aimed3';
        this.index += 1;
        this.pending = attack;
        this.mode = 'telegraph';
        this.timer += this.t.telegraphSeconds;
        events.push({ type: 'telegraph', attack });
      }
    }
    return events;
  }
}

/** Directions (radians) for a ring burst with a gap the player can fly through. */
export function ringAngles(count: number, gapCentre: number, gapSize = 2): number[] {
  const angles: number[] = [];
  for (let i = 0; i < count + gapSize; i++) {
    const a = (i / (count + gapSize)) * Math.PI * 2;
    const distance = Math.abs(Math.atan2(Math.sin(a - gapCentre), Math.cos(a - gapCentre)));
    if (distance > (Math.PI * gapSize) / (count + gapSize)) angles.push(a);
  }
  return angles;
}

/** Directions for an aimed spread of `count` shots, `spread` radians apart, centred on `aim`. */
export function spreadAngles(aim: number, count: number, spread = 0.18): number[] {
  return Array.from({ length: count }, (_, i) => aim + (i - (count - 1) / 2) * spread);
}
