/**
 * Every combat tuning value in one place (combat levels only; the Solar System has no weapon).
 * Units: px, seconds. Enemy health and points live in @space-mission/shared (ENEMY_STATS), because
 * the server needs them for scores and minimum times.
 */
export const COMBAT_TUNING = {
  // ── Weapon ──────────────────────────────────────────────────────────────────
  /** Seconds between shots while fire is held (7 shots/s). */
  fireIntervalSeconds: 1 / 7,
  /** Rapid-fire power-up: shots/s may not exceed COMBAT_REFERENCE.maxPlayerDps (validation). */
  rapidFireIntervalSeconds: 1 / 10,
  /** How long rapid fire lasts (no heat build-up meanwhile), s. */
  rapidFireSeconds: 6,
  bulletSpeed: 1150,
  bulletDamage: 1,
  bulletLifetimeSeconds: 1.1,
  /** Heat added per shot (0–100 scale). 7 shots/s ≈ 63 heat/s vs 45 cooling: ~5 s of fire. */
  heatPerShot: 9,
  heatMax: 100,
  /** Heat lost per second while firing; twice this once released for `coolDelaySeconds`. */
  coolPerSecond: 45,
  coolDelaySeconds: 0.2,
  /** At max heat the gun locks for at least this long… */
  overheatLockSeconds: 1.2,
  /** …and until it has cooled to this heat. */
  overheatResumeHeat: 40,
  /** Auto-fire (accessibility): fires while a target is within this many px ahead on screen. */
  autoFireRange: 1300,

  // ── Hull, shield, damage ────────────────────────────────────────────────────
  maxHull: 3,
  /** The shield comes back after this long without taking damage, s. */
  shieldRechargeDelaySeconds: 4,
  /** Invulnerable (blinking) after any hit, s. */
  invulnerableSeconds: 1,
  /** Speed the ship is pushed away from a rock or enemy it hits, px/s. */
  knockbackSpeed: 340,

  // ── Rocks ───────────────────────────────────────────────────────────────────
  /** Rock health = ceil(radius × this): a 30 px rock takes 2 shots, a 95 px rock 5. */
  rockHpPerRadius: 1 / 20,
  /** Rocks at least this big split into fragments; smaller ones shatter. */
  splitMinRadius: 50,
  /** Rocks at least this big split into 3 fragments instead of 2. */
  splitThreeRadius: 85,
  fragmentRadiusFactor: 0.42,
  fragmentMinRadius: 18,
  fragmentSpeed: 150,
  /** Small screen shake when a big rock breaks (skipped with reduced motion). */
  bigBreakShake: { durationMs: 140, intensity: 0.006 },

  // ── Enemies ─────────────────────────────────────────────────────────────────
  /** Enemies enter this far beyond the right edge of the screen. */
  spawnMarginPx: 70,
  scout: { speed: 240, amplitude: 90, periodSeconds: 2.2, swoopDepth: 260, swoopSeconds: 2.6 },
  shooter: {
    enterSeconds: 1.1,
    /** Hover this far left of the screen's right edge (stays on screen). */
    hoverFromRightPx: 300,
    bobAmplitude: 30,
    chargeSeconds: 0.85,
    fireEverySeconds: 2.4,
    shots: 3,
    bulletSpeed: 270,
  },
  kamikaze: { lockSeconds: 1.1, dashSpeed: 720 },
  swarm: { speed: 175, spacing: 48, weaveAmplitude: 70, weavePeriodSeconds: 2.2 },
  /** Enemy and boss bullets disappear after this long, s. */
  enemyBulletLifetimeSeconds: 7,
  /** Contact radius per type, px. */
  radius: { scout: 22, shooter: 30, kamikaze: 20, swarm: 14, boss: 95 },

  // ── Boss ────────────────────────────────────────────────────────────────────
  boss: {
    hoverAmplitude: 110,
    hoverPeriodSeconds: 4.5,
    /** Pause between attacks, s. */
    gapSeconds: 1.1,
    /** Warning before every attack (the core glows / an indicator shows), s. */
    telegraphSeconds: 0.9,
    /** Phase 2 starts at this fraction of health. */
    phase2Fraction: 0.5,
    /** Invulnerable phase change, s (must be ≥ COMBAT_REFERENCE.bossPhaseTransitionSeconds). */
    transitionSeconds: 1.5,
    aimedSpeed: 320,
    ringBullets: 12,
    ringSpeed: 230,
    minions: 3,
  },

  // ── Power-ups ───────────────────────────────────────────────────────────────
  powerUpRadius: 22,
} as const;
