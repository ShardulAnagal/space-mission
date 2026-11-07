/** Hull points, the recharging shield and post-hit invulnerability (pure). */
import { COMBAT_TUNING } from '../combatTuning';

export type HitResult = 'ignored' | 'shield' | 'hull' | 'destroyed';

export class Defense {
  hull: number;
  shield = true;
  hitsTaken = 0;
  godMode = false;
  private invulnerableLeft = 0;
  private sinceDamage = 0;

  constructor(
    private readonly t: Pick<
      typeof COMBAT_TUNING,
      'maxHull' | 'shieldRechargeDelaySeconds' | 'invulnerableSeconds'
    > = COMBAT_TUNING,
  ) {
    this.hull = t.maxHull;
  }

  get invulnerable(): boolean {
    return this.invulnerableLeft > 0;
  }

  get destroyed(): boolean {
    return this.hull <= 0;
  }

  /** Seconds until the shield is back (0 if up). */
  get shieldRechargeIn(): number {
    return this.shield ? 0 : Math.max(0, this.t.shieldRechargeDelaySeconds - this.sinceDamage);
  }

  /** Takes a hit: the shield absorbs it if up, otherwise the hull loses a point. */
  hit(): HitResult {
    if (this.destroyed || this.invulnerable || this.godMode) return 'ignored';
    this.hitsTaken += 1;
    this.sinceDamage = 0;
    this.invulnerableLeft = this.t.invulnerableSeconds;
    if (this.shield) {
      this.shield = false;
      return 'shield';
    }
    this.hull -= 1;
    return this.hull <= 0 ? 'destroyed' : 'hull';
  }

  /** Advances timers. Returns true on the frame the shield comes back. */
  update(dt: number): boolean {
    this.invulnerableLeft = Math.max(0, this.invulnerableLeft - dt);
    this.sinceDamage += dt;
    if (!this.shield && !this.destroyed && this.sinceDamage >= this.t.shieldRechargeDelaySeconds) {
      this.shield = true;
      return true;
    }
    return false;
  }

  repair(): void {
    this.hull = Math.min(this.t.maxHull, this.hull + 1);
  }

  rechargeShield(): void {
    this.shield = true;
  }

  refill(): void {
    this.hull = this.t.maxHull;
    this.shield = true;
  }
}
