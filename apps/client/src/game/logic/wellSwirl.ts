/**
 * Gravity-well swirl geometry (visual only; the pull itself is radial, see `wellPull`).
 * The painted arms wind clockwise outwards (angle grows with radius, screen y down), so spinning
 * the image clockwise (rotation increasing) makes every arm appear to flow in towards the centre,
 * matching the pull and the specks, which spiral inwards clockwise.
 */

/** Turns of each arm from the core to the rim. */
export const SWIRL_ARM_TURN = Math.PI * 1.6;

/** Point `k` (0 = core, 1 = rim) of arm `arm` (0–3) in a texture of radius 128 around (0, 0). */
export function swirlArmPoint(arm: number, k: number): { x: number; y: number } {
  const a = arm * (Math.PI / 2) + k * SWIRL_ARM_TURN;
  const rr = 14 + k * 104;
  return { x: Math.cos(a) * rr, y: Math.sin(a) * rr };
}

/** Change in the swirl image's rotation this frame (positive = clockwise = inward flow). */
export function swirlSpin(strength: number, spinPer100: number, pulse: number, dt: number): number {
  return (strength / 100) * spinPer100 * pulse * dt;
}

/** Change in a speck's orbit angle as it spirals in (positive = clockwise, like the swirl). */
export function speckSpin(t: number, dt: number): number {
  return (1.2 / Math.max(0.15, t)) * dt;
}
