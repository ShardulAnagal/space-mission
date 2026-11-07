/** Pure horizontal camera-follow logic (frame-rate independent). */

export interface CameraFollowInput {
  /** Current camera scroll (left edge of the view), px. */
  scrollX: number;
  /** World x the camera should keep in view (ship x plus look-ahead), px. */
  targetX: number;
  viewWidth: number;
  worldWidth: number;
  /** Width of the central zone where the target can move without scrolling, px. */
  deadZoneWidth: number;
  /** Catch-up rate, per second (exponential). */
  sharpness: number;
  /** Frame time, s. */
  dt: number;
}

/** Returns the new camera scrollX, clamped to the world. */
export function followCameraX(input: CameraFollowInput): number {
  const { scrollX, targetX, viewWidth, worldWidth, deadZoneWidth, sharpness, dt } = input;
  const center = scrollX + viewWidth / 2;
  const offset = targetX - center;
  const halfZone = deadZoneWidth / 2;

  let desired = scrollX;
  if (offset > halfZone) desired = scrollX + (offset - halfZone);
  else if (offset < -halfZone) desired = scrollX + (offset + halfZone);

  const blend = 1 - Math.exp(-sharpness * Math.max(0, dt));
  const next = scrollX + (desired - scrollX) * blend;
  return Math.min(Math.max(next, 0), Math.max(0, worldWidth - viewWidth));
}

/** Look-ahead target: ship x shifted in the direction of travel, capped. */
export function lookAheadTarget(
  shipX: number,
  velocityX: number,
  lookAheadSeconds: number,
  maxLookAhead: number,
): number {
  const ahead = Math.min(Math.max(velocityX * lookAheadSeconds, -maxLookAhead), maxLookAhead);
  return shipX + ahead;
}
