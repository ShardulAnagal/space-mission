import type { Checkpoint, Vec2 } from '@space-mission/shared';
import { respawnPoint } from './checkpoints';

export interface RespawnTiming {
  /** Delay between the crash and the respawn (the explosion plays), s. */
  respawnDelaySeconds: number;
  /** Blinking invulnerability after a respawn, s. */
  invulnerableSeconds: number;
}

/**
 * Checkpoint respawns for a Milky Way run, as a small pure state machine driven by the level
 * clock (which keeps running through crashes, so moving obstacles and hazards keep their normal
 * timing and the run timer never stops).
 *
 * crash(t) → for `respawnDelaySeconds` the ship is gone → update(t) returns the respawn point
 * (the last checkpoint passed, or the level start) → invulnerable until t + invulnerableSeconds.
 * Collected coins are not touched (they live in the CoinTracker); R restarts the whole level.
 */
export class CheckpointRespawns {
  crashes = 0;
  private respawnAt: number | null = null;
  private invulnerableUntil = -Infinity;

  constructor(
    private readonly checkpoints: readonly Checkpoint[] | undefined,
    private readonly start: Vec2,
    private readonly timing: RespawnTiming,
  ) {}

  /** Between a crash and its respawn. */
  get respawning(): boolean {
    return this.respawnAt !== null;
  }

  invulnerable(t: number): boolean {
    return t < this.invulnerableUntil;
  }

  /** Whether a hit at time t would crash the ship (not while respawning or invulnerable). */
  canCrash(t: number): boolean {
    return !this.respawning && !this.invulnerable(t);
  }

  /** Records a crash at time t. Returns false (and changes nothing) if the ship can't crash. */
  crash(t: number): boolean {
    if (!this.canCrash(t)) return false;
    this.crashes += 1;
    this.respawnAt = t + this.timing.respawnDelaySeconds;
    return true;
  }

  /** Call every frame. Returns where to put the ship when it is time to respawn, else null. */
  update(t: number, furthestX: number): Vec2 | null {
    if (this.respawnAt === null || t < this.respawnAt) return null;
    this.respawnAt = null;
    this.invulnerableUntil = t + this.timing.invulnerableSeconds;
    return respawnPoint(this.checkpoints, furthestX, this.start);
  }
}
