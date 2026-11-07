/** The ship's gun: fire rate, heat build-up, overheating and rapid fire (pure, frame-rate safe). */
import { COMBAT_TUNING } from '../combatTuning';

type WeaponTuning = Pick<
  typeof COMBAT_TUNING,
  | 'fireIntervalSeconds'
  | 'rapidFireIntervalSeconds'
  | 'rapidFireSeconds'
  | 'heatPerShot'
  | 'heatMax'
  | 'coolPerSecond'
  | 'coolDelaySeconds'
  | 'overheatLockSeconds'
  | 'overheatResumeHeat'
>;

export interface WeaponStep {
  /** Shots to spawn this frame. */
  shots: number;
  /** True on the frame the gun overheats. */
  overheated: boolean;
}

export class Weapon {
  heat = 0;
  overheated = false;
  rapidFireLeft = 0;
  private cooldown = 0;
  private lockLeft = 0;
  private sinceShot = Infinity;

  constructor(private readonly t: WeaponTuning = COMBAT_TUNING) {}

  get rapid(): boolean {
    return this.rapidFireLeft > 0;
  }

  /** 0–1 for the HUD. */
  get heatFraction(): number {
    return this.heat / this.t.heatMax;
  }

  startRapidFire(): void {
    this.rapidFireLeft = this.t.rapidFireSeconds;
    this.overheated = false;
    this.lockLeft = 0;
  }

  update(dt: number, triggerHeld: boolean): WeaponStep {
    let shots = 0;
    let justOverheated = false;
    this.rapidFireLeft = Math.max(0, this.rapidFireLeft - dt);
    this.cooldown -= dt;
    this.sinceShot += dt;

    if (this.overheated) {
      this.lockLeft -= dt;
    }
    const interval = this.rapid ? this.t.rapidFireIntervalSeconds : this.t.fireIntervalSeconds;
    while (triggerHeld && !this.overheated && this.cooldown <= 0) {
      shots += 1;
      this.cooldown += interval;
      this.sinceShot = 0;
      if (!this.rapid) {
        this.heat = Math.min(this.t.heatMax, this.heat + this.t.heatPerShot);
        if (this.heat >= this.t.heatMax) {
          this.overheated = true;
          this.lockLeft = this.t.overheatLockSeconds;
          justOverheated = true;
        }
      }
    }
    if (this.cooldown < 0) this.cooldown = 0;

    // Cools all the time (so steady fire heats up slowly), twice as fast once released.
    const idle = this.sinceShot > this.t.coolDelaySeconds || this.overheated;
    this.heat = Math.max(0, this.heat - this.t.coolPerSecond * (idle ? 2 : 1) * dt);
    if (this.overheated && this.lockLeft <= 0 && this.heat <= this.t.overheatResumeHeat) {
      this.overheated = false;
    }
    return { shots, overheated: justOverheated };
  }
}
