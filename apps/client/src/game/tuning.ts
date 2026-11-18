/**
 * Every gameplay tuning value in one place.
 *
 * Units: pixels (px) and seconds (s). The logical screen is 1600×900 px.
 * Rates marked "per second (exponential)" are decay constants: a value of k removes about
 * 63% of the remaining difference every 1/k seconds, independent of frame rate.
 *
 * `DEFAULT_TUNING` is the committed baseline. `tuning` is a live, mutable copy that the dev-only
 * tuning panel edits while the game runs. Change the defaults here once you like a setting.
 */
export const DEFAULT_TUNING = {
  // ── Gravity and vertical flight ─────────────────────────────────────────────
  /** Downward acceleration on Earth (gravityMultiplier = 1), px/s². Other planets scale this. */
  baseGravity: 700,
  /**
   * Gravity = baseGravity × gravityMultiplier ^ gravityExponent.
   * 1 keeps real ratios (Jupiter is 6.7× Mars). Values below 1 compress the extremes
   * (e.g. 0.75 makes Jupiter ≈ 2.0 g and Mars ≈ 0.48 g) if heavy planets prove too hard.
   */
  gravityExponent: 1,
  /** Upward acceleration while thrusting, px/s². Must exceed Jupiter's gravity (≈1771) to climb there. */
  thrustAcceleration: 2300,
  /** Fastest the ship can climb, px/s. */
  maxRiseSpeed: 520,
  /** Fastest the ship can fall, px/s. */
  maxFallSpeed: 900,
  /**
   * Vertical air resistance, per second (exponential). Higher = less floaty and a lower natural
   * fall speed (terminal fall speed ≈ gravity ÷ damping, so Mars stays gentle and Jupiter hits the cap).
   */
  verticalDamping: 1.0,

  // ── Horizontal flight ───────────────────────────────────────────────────────
  /** Acceleration while Left/Right is held, px/s². Time to reach max speed = max ÷ this. */
  horizontalAcceleration: 1500,
  /** Extra acceleration multiplier when steering against the current motion (snappier turns). */
  reverseAccelerationMultiplier: 2.0,
  /** Horizontal speed cap, px/s. */
  maxHorizontalSpeed: 560,
  /** Horizontal slow-down when no direction is held, per second (exponential). Higher = stops sooner. */
  horizontalDrag: 2.2,
  /** Drag multiplier while resting on the ground (ground friction). */
  groundDragMultiplier: 4,

  // ── Hazards ─────────────────────────────────────────────────────────────────
  /**
   * How quickly wind drift settles, per second (exponential). Wind of W px/s² pushes the ship
   * to a drift of W ÷ this px/s, which the player fights by steering.
   */
  windDriftDamping: 2,

  // ── Hitboxes ────────────────────────────────────────────────────────────────
  /** Radius of the ship's circular hitbox, px. The ship sprite is 72×40, so this is forgiving. */
  shipHitboxRadius: 14,
  /** Asteroid hitbox radius as a fraction of its visual radius (< 1 = fairer near-misses). */
  asteroidHitboxScale: 0.8,
  /** Coin pickup radius as a fraction of its visual radius (> 1 = easier to collect). */
  coinHitboxScale: 1.25,
  /**
   * Coin magnet: coins whose centre comes within this distance of the ship's centre drift towards
   * it, so near-misses still count, px. Modest on purpose (0 turns it off). Visual only for the
   * server: it just makes collecting easier; coin ids are validated as before.
   */
  coinMagnetRadius: 70,
  /** Coin magnet drift speed at the edge of the radius (doubles near the ship), px/s. */
  coinMagnetSpeed: 380,

  // ── Ship visuals ────────────────────────────────────────────────────────────
  /** Ship sprite scale (1.2 = 20% larger, easier to see). The hitbox stays shipHitboxRadius. */
  shipScale: 1.2,

  /** Maximum lean, degrees, reached at max horizontal speed. */
  maxTiltDegrees: 14,
  /** How quickly the lean follows speed changes, per second (exponential). */
  tiltResponsiveness: 10,

  // ── Camera ──────────────────────────────────────────────────────────────────
  /** Width of the central zone where the ship can move without the camera scrolling, px. */
  cameraDeadZoneWidth: 160,
  /** How quickly the camera catches up, per second (exponential). Higher = tighter follow. */
  cameraSharpness: 5,
  /** The camera aims ahead of the ship by velocity × this many seconds… */
  cameraLookAheadSeconds: 0.35,
  /** …but never more than this many px. */
  cameraMaxLookAhead: 240,

  // ── Crash feedback ──────────────────────────────────────────────────────────
  /** Camera shake duration on crash, ms. */
  crashShakeDurationMs: 260,
  /** Camera shake strength on crash (fraction of the screen size). */
  crashShakeIntensity: 0.012,
  /** Combat drafts only: delay before the "Crashed" results appear, ms (lets the explosion play). */
  crashOverlayDelayMs: 750,

  // ── Run flow ────────────────────────────────────────────────────────────────
  /** Length of each countdown step (3, 2, 1), ms. Control starts on "GO!". */
  countdownStepMs: 650,
  /** How long "GO!" stays on screen after control starts, ms. */
  goDisplayMs: 600,
  /** Delay between crossing the finish gate and the results screen, ms. */
  completeResultsDelayMs: 700,
  /** After a crash, respawn at the last checkpoint after this long (the explosion plays), ms. */
  respawnDelayMs: 1000,
  /** After a respawn the ship blinks and can't crash for this long, ms. */
  respawnInvulnerableMs: 2000,

  // ── Game loop ───────────────────────────────────────────────────────────────
  /**
   * Longest frame the simulation will process in one go, s. After a hitch (e.g. a tab switch)
   * the game slows down briefly instead of tunnelling through asteroids.
   */
  maxFrameDeltaSeconds: 1 / 30,
};

export type Tuning = { -readonly [K in keyof typeof DEFAULT_TUNING]: number };

/** Live tuning values read every frame. Mutated only by the dev tuning panel. */
export const tuning: Tuning = { ...DEFAULT_TUNING };

/** Sets one live value (used by the dev tuning panel). */
export function setTuningValue(key: keyof Tuning, value: number): void {
  tuning[key] = value;
}

/** Restores every live value to its default. */
export function resetTuning(): void {
  Object.assign(tuning, DEFAULT_TUNING);
}
