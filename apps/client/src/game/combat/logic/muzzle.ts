import type { Vec2 } from '@space-mission/shared';

/**
 * Where the ship is pointing. The sprite is painted nose-right; FlightScene mirrors it with
 * `flipX` when it faces left (`facing = -1`) and tilts it with `rotation` (radians, Phaser's
 * clockwise-positive screen convention). Both together give the nose direction.
 */
export interface ShipPose {
  x: number;
  y: number;
  /** Sprite rotation in radians (the tilt), applied after the mirror. */
  rotation: number;
  /** 1 = nose to the right (sprite as painted), -1 = mirrored, nose to the left. */
  facing: 1 | -1;
  /** The ship's current velocity (flight + wind drift), px/s. */
  velocity: Vec2;
}

export interface MuzzleShot {
  /** Spawn point: the nose of the ship. */
  position: Vec2;
  /** World velocity: muzzle speed along the nose plus the ship's own velocity. */
  velocity: Vec2;
  /** Rotation for a sprite painted pointing right (`atan2` of the nose direction). */
  rotation: number;
}

/** Unit vector of the ship's nose in world space. */
export function noseDirection(pose: Pick<ShipPose, 'rotation' | 'facing'>): Vec2 {
  return { x: pose.facing * Math.cos(pose.rotation), y: pose.facing * Math.sin(pose.rotation) };
}

/**
 * A shot leaving the ship's nose. `noseOffset` is the muzzle in the unmirrored, untilted sprite's
 * frame (x forward, y down). The shot inherits the ship's velocity, so relative to the ship it
 * always leaves at `speed` along the nose and never looks slower than the ship.
 */
export function muzzleShot(pose: ShipPose, noseOffset: Vec2, speed: number): MuzzleShot {
  const dir = noseDirection(pose);
  // Mirror the local offset first (flipX), then rotate by the tilt.
  const lx = noseOffset.x * pose.facing;
  const ly = noseOffset.y;
  const cos = Math.cos(pose.rotation);
  const sin = Math.sin(pose.rotation);
  return {
    position: { x: pose.x + lx * cos - ly * sin, y: pose.y + lx * sin + ly * cos },
    velocity: { x: dir.x * speed + pose.velocity.x, y: dir.y * speed + pose.velocity.y },
    rotation: Math.atan2(dir.y, dir.x),
  };
}

/** Whether a point is in front of the ship (on the nose side), for auto-fire targeting. */
export function isAhead(pose: Pick<ShipPose, 'x' | 'facing'>, x: number): boolean {
  return (x - pose.x) * pose.facing > 0;
}
