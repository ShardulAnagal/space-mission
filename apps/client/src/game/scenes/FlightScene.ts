import Phaser from 'phaser';
import {
  COIN_RADIUS,
  dustDensityAt,
  getDraftLevel,
  getLevel,
  getPlanetById,
  getPlanetPalette,
  hazardSpan,
  LEVEL_GROUND_Y,
  LEVEL_HEIGHT,
  patrolPosition,
  stepDrift,
  validateLevel,
  wellCentre,
  windAt,
  type AsteroidSpawn,
  type Hazard,
  type LevelDefinition,
  type Planet,
  type Vec2,
} from '@space-mission/shared';
import { BACKDROPS } from '../../art/backdrops';
import { audio } from '../../audio/audioManager';
import { gameSettings } from '../../settings/gameSettings';
import { hexToColour, lightenColour, shadeColour } from '../colours';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import type { DebugSnapshot } from '../debugHook';
import type { FlightLaunch, RunReport } from '../launch';
import { TEST_LEVEL, TEST_LEVEL_ID } from '../levels/testLevel';
import { followCameraX, lookAheadTarget } from '../logic/camera';
import { lastPassedCheckpoint } from '../logic/checkpoints';
import { magnetStep } from '../logic/coinMagnet';
import { CoinTracker } from '../logic/coinTracker';
import { CheckpointRespawns } from '../logic/respawn';
import { stepFlight, type FlightInput } from '../logic/flightModel';
import { seededRandom } from '../logic/random';
import { activePrompt, TutorialProgress } from '../logic/tutorial';
import { SOLAR_PLANETS, TEST_LEVEL_PLANET_ID } from '../planets';
import { onSceneEnd } from '../sceneLifecycle';
import { PauseController, watchPauseEvents } from '../pause';
import { REGISTRY_KEYS, createRunState, type RunState } from '../runState';
import { SCENES } from '../sceneKeys';
import {
  ANIMS,
  ATLAS,
  COMBAT_FRAMES,
  COIN_FRAME,
  ensureCanvasTexture,
  ensureTextures,
  FRAMES,
  OBSTACLE_FRAME,
  obstacleFrame,
  SHIP_SIZE,
} from '../textures';
import { tuning } from '../tuning';
import { CombatSystem, isCombatLevel, type TutorialEvent } from '../combat/CombatSystem';
import type { HitResult } from '../combat/logic/defense';
import { COMBAT_TUNING } from '../combat/combatTuning';
import type { WaveEnemyType } from '@space-mission/shared';
import { BackdropLayers } from './backdrop';
import { DarknessLayer } from './darknessLayer';
import { HazardLayer } from './hazardLayer';
import { TimedHazards } from './timedHazards';

type DynamicImage = Phaser.Types.Physics.Arcade.ImageWithDynamicBody;
type StaticSprite = Phaser.Types.Physics.Arcade.SpriteWithStaticBody;

interface Asteroid {
  spawn: AsteroidSpawn;
  image: DynamicImage;
}

interface Controls {
  fireX: Phaser.Input.Keyboard.Key;
  fireJ: Phaser.Input.Keyboard.Key;
  up: Phaser.Input.Keyboard.Key;
  w: Phaser.Input.Keyboard.Key;
  space: Phaser.Input.Keyboard.Key;
  left: Phaser.Input.Keyboard.Key;
  a: Phaser.Input.Keyboard.Key;
  right: Phaser.Input.Keyboard.Key;
  d: Phaser.Input.Keyboard.Key;
}

const PLANET_KEYS = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT'] as const;
const NO_INPUT: FlightInput = { thrust: false, horizontal: 0 };
const GATE_COLOUR = 0x7ef9ff;
/** Painted obstacles fill their frame minus a small margin; scale maps that to the radius. */
const OBSTACLE_PAINTED_RADIUS = OBSTACLE_FRAME / 2 - 3;
/**
 * Draw order. Coins and obstacles sit above the dust walls (6) and the dust fog (8), so storms
 * hide the background but never what the player has to dodge or collect.
 */
const DEPTH = { coin: 9, obstacle: 9, flame: 9.5, ship: 10 } as const;

function resolveLevel(levelId: string): LevelDefinition {
  if (import.meta.env.DEV) {
    // Dev-only content: dead code (and its data dropped) in production builds.
    if (levelId === TEST_LEVEL_ID) return TEST_LEVEL;
    const draft = getDraftLevel(levelId);
    if (draft) return draft.level;
  }
  const level = getLevel(levelId);
  if (!level) throw new Error(`No level "${levelId}"`);
  return level;
}

/** Dev-only Andromeda draft (combat) for this id, else undefined (always in production). */
function draftFor(levelId: string) {
  return import.meta.env.DEV ? getDraftLevel(levelId) : undefined;
}

/**
 * Planets with no solid surface: their floor is drawn as a glowing cloud deck. All four HR 8799
 * giants, 55 Cancri b, c, f and d and Kepler-90 d–h are gas giants or Neptune-like (NASA), so
 * they get the same look.
 */
const GAS_GIANTS = new Set([
  'sol-jupiter',
  'sol-saturn',
  'sol-uranus',
  'sol-neptune',
  'hr8799-e',
  'hr8799-d',
  'hr8799-c',
  'hr8799-b',
  '55cnc-b',
  '55cnc-c',
  '55cnc-f',
  '55cnc-d',
  'kepler90-d',
  'kepler90-e',
  'kepler90-f',
  'kepler90-g',
  'kepler90-h',
]);

/** How far ahead (px) the HUD announces a hazard. */
const WARNING_DISTANCE = 1100;

/** "Wind ahead →" style heads-up for the next hazard within WARNING_DISTANCE, else null. */
function hazardWarning(hazards: readonly Hazard[] | undefined, x: number): string | null {
  for (const zone of hazards ?? []) {
    const start = hazardSpan(zone)[0];
    const ahead = start - x;
    if (ahead <= 0 || ahead > WARNING_DISTANCE) continue;
    if (zone.type === 'well') return 'Gravity well ahead: it pulls you in';
    if (zone.type === 'dark') return 'Darkness ahead: watch the outlines';
    if (zone.type === 'dust') return 'Dust storm ahead';
    if (zone.type === 'geyser') return 'Lava geysers ahead';
    if (zone.type === 'flare') return 'Flare zone ahead: find shadows';
    if (Math.abs(zone.force.y) > Math.abs(zone.force.x)) {
      return zone.force.y > 0 ? 'Downdraft ahead ↓' : 'Updraft ahead ↑';
    }
    const arrow = zone.force.x < 0 ? '←' : '→';
    return zone.gust && zone.gust.minFactor < 0.5
      ? `Gusty wind ahead ${arrow}`
      : `Wind ahead ${arrow}`;
  }
  return null;
}

function requirePlanet(id: string): Planet {
  const planet = getPlanetById(id);
  if (!planet) throw new Error(`No planet "${id}"`);
  return planet;
}

/**
 * Plays one side-scrolling level (chosen by React through the registry's FlightLaunch).
 *
 * Run flow: countdown (3-2-1, no control, hazards frozen) → playing (timer runs from "GO") →
 * complete, then the result is reported to React. In the Milky Way a crash never ends the run:
 * after the explosion the ship respawns at the last checkpoint passed (or the start), blinking
 * and safe for a moment; coins stay collected, the timer and the world keep running, and the
 * crash is counted (3 stars need none). Only the combat drafts (dev) end the run on a crash.
 *
 * Loop per frame: input → pure flight model (exact velocity + displacement) + exact wind drift →
 * hand the total displacement to Arcade Physics as this frame's velocity → step the world
 * manually (`customUpdate`) → react to contacts → camera, visuals, audio.
 */
export class FlightScene extends Phaser.Scene {
  private launch!: FlightLaunch;
  private level!: LevelDefinition;
  /** The planet the level belongs to (colours, name). */
  private levelPlanet!: Planet;
  /** The planet whose gravity is used (the level's own unless a dev override is active). */
  private gravityPlanet!: Planet;
  private run!: RunState;
  private pause!: PauseController;
  private countdownMs = 0;
  private reported = false;
  private training = false;
  /** Dev-only Andromeda draft: combat on, never saved. */
  private isDraft = false;

  private ship!: DynamicImage;
  private flame!: Phaser.GameObjects.Sprite;
  private booster!: Phaser.GameObjects.Sprite;
  private coins!: Phaser.Physics.Arcade.StaticGroup;
  private asteroids: Asteroid[] = [];
  private gateCurtain!: Phaser.GameObjects.Image;
  private gateSparks: { image: Phaser.GameObjects.Image; speed: number }[] = [];
  private finishZone!: Phaser.GameObjects.Zone;
  private beacons: { image: Phaser.GameObjects.Image; x: number; lit: boolean }[] = [];
  private deadZoneGuide!: Phaser.GameObjects.Graphics;
  private controls!: Controls;
  private backdrop!: BackdropLayers;
  private hazardLayer: HazardLayer | undefined;
  private darknessLayer: DarknessLayer | undefined;
  private timedHazards: TimedHazards | undefined;

  private velocity: Vec2 = { x: 0, y: 0 };
  /** Extra velocity from wind (separate from the steering model, see stepDrift). */
  private drift: Vec2 = { x: 0, y: 0 };
  private onGround = true;
  private tiltDeg = 0;
  private facing: 1 | -1 = 1;
  private levelSeconds = 0;
  private furthestX = 0;
  private respawns!: CheckpointRespawns;
  /** Dev god mode (development builds only): nothing can crash the ship. */
  private godMode = false;
  /** God mode was on at some point in this run, so the result must not be saved. */
  private godModeUsed = false;
  private lastScrollX = 0;
  private thrustSounding = false;
  private coinTracker!: CoinTracker;
  private tutorial!: TutorialProgress;
  private coinThisFrame = false;
  /** Combat levels only (never the Solar System). */
  private combat: CombatSystem | undefined;
  private gateBarrier: Phaser.GameObjects.Image | undefined;
  /** During the boss fight the camera stays on the final screen. */
  private arenaLocked = false;
  private readonly tutorialEvents = new Set<TutorialEvent>();

  constructor() {
    super(SCENES.flight);
  }

  init(): void {
    this.launch = this.registry.get(REGISTRY_KEYS.launch) as FlightLaunch;
    this.level = resolveLevel(this.launch.levelId);
    const isTestLevel = import.meta.env.DEV && this.level.id === TEST_LEVEL_ID;
    const draft = draftFor(this.level.id);
    this.isDraft = draft !== undefined;
    this.levelPlanet = requirePlanet(
      isTestLevel ? TEST_LEVEL_PLANET_ID : (draft?.basePlanetId ?? this.level.id),
    );
    const override = import.meta.env.DEV
      ? (this.registry.get(REGISTRY_KEYS.gravityOverride) as string | undefined)
      : undefined;
    this.gravityPlanet = (override && getPlanetById(override)) || this.levelPlanet;
    this.training = this.levelPlanet.isDemo && !isTestLevel;

    this.run = createRunState({
      levelId: this.level.id,
      gravityPlanetId: this.gravityPlanet.id,
      gravityOverridden: this.gravityPlanet.id !== this.levelPlanet.id,
      isTraining: this.training,
      parTimeSeconds: this.level.parTimeSeconds,
      coinsTotal: this.level.coins.length,
    });
    this.registry.set(REGISTRY_KEYS.run, this.run);
    this.pause = new PauseController({
      getStatus: () => this.run.status,
      setStatus: (status) => (this.run.status = status),
      freeze: (frozen) => {
        if (frozen) this.tweens.pauseAll();
        else this.tweens.resumeAll();
        this.time.paused = frozen;
      },
    });
    this.countdownMs = 0;
    this.reported = false;
    this.asteroids = [];
    this.beacons = [];
    this.gateSparks = [];
    this.velocity = { x: 0, y: 0 };
    this.drift = { x: 0, y: 0 };
    this.onGround = true;
    this.tiltDeg = 0;
    this.facing = 1;
    this.levelSeconds = 0;
    this.furthestX = this.level.start.x;
    this.respawns = new CheckpointRespawns(this.level.checkpoints, this.level.start, {
      respawnDelaySeconds: tuning.respawnDelayMs / 1000,
      invulnerableSeconds: tuning.respawnInvulnerableMs / 1000,
    });
    this.godMode = import.meta.env.DEV && this.registry.get(REGISTRY_KEYS.godMode) === true;
    this.godModeUsed = this.godMode;
    this.run.godMode = this.godMode;
    this.lastScrollX = 0;
    this.thrustSounding = false;
    this.coinTracker = new CoinTracker(this.level.coins.map((c) => c.id));
    this.tutorial = new TutorialProgress();
    this.combat = undefined;
    this.gateBarrier = undefined;
    this.arenaLocked = false;
    this.tutorialEvents.clear();
  }

  create(): void {
    if (import.meta.env.DEV) {
      const problems = validateLevel(this.level);
      if (problems.length > 0) console.error(`Level "${this.level.id}" is invalid:`, problems);
    }

    const { width } = this.level;
    ensureTextures(this);
    // A restart from the pause screen must not inherit the paused clock or tweens.
    this.time.paused = false;
    this.tweens.resumeAll();

    const palette = getPlanetPalette(this.levelPlanet);
    this.cameras.main.setBounds(0, 0, width, LEVEL_HEIGHT).setBackgroundColor(palette.background);
    // World bounds: ceiling, left and right walls, and the ground surface as the floor.
    this.physics.world.setBounds(0, 0, width, LEVEL_GROUND_Y);

    this.backdrop = new BackdropLayers(
      this,
      this.levelPlanet.id,
      width,
      hexToColour(palette.primary),
    );
    this.createGround();
    this.createFinishGate();
    this.createCheckpoints();
    this.createCoins();
    this.createAsteroids();
    if (this.level.hazards?.length) {
      const nearColour = BACKDROPS[this.levelPlanet.id]?.nearColour ?? '#ffffff';
      this.hazardLayer = new HazardLayer(this, this.level.hazards, palette.secondary, nearColour);
    } else {
      this.hazardLayer = undefined;
    }
    this.darknessLayer = this.level.hazards?.some((h) => h.type === 'dark')
      ? new DarknessLayer(this, this.level.hazards)
      : undefined;
    this.createShip();
    // Combat only exists in the Andromeda drafts (dev); every Milky Way level has none.
    if (isCombatLevel(this.levelPlanet, this.isDraft)) this.createCombat();
    // Geysers and flares work with or without combat: a hit crashes (or damages, in a draft).
    const timed = (this.level.hazards ?? []).some((h) => h.type === 'geyser' || h.type === 'flare');
    this.timedHazards = timed
      ? new TimedHazards(
          this,
          this.level,
          this.ship,
          () =>
            this.combat?.shadowCasters() ??
            this.asteroids.map(({ spawn, image }) => ({
              x: image.x,
              y: image.y,
              radius: spawn.radius,
            })),
          (from) => (this.combat ? this.combat.hitShip(from) : this.crash()),
        )
      : undefined;
    this.createControls();

    this.deadZoneGuide = this.add.graphics().setScrollFactor(0).setDepth(50).setVisible(false);
    this.applyDebug(Boolean(this.registry.get(REGISTRY_KEYS.debug)));
    this.updateCamera(1);
    this.lastScrollX = this.cameras.main.scrollX;

    if (!this.scene.isActive(SCENES.hud)) this.scene.launch(SCENES.hud);
    // SHUTDOWN (restart) or DESTROY (React left the play screen while thrust was held).
    onSceneEnd(this.events, () => audio.setThrust(false));
    // Tab hidden or window blurred: pause (P / Esc or the Resume button resumes, never by itself).
    watchPauseEvents(this.game.events, this.events, this.pause);
    this.installDebugHook();
  }

  override update(time: number, deltaMs: number): void {
    if (this.run.status === 'paused') {
      this.setThrustSound(false);
      return;
    }
    const dt = Math.min(deltaMs / 1000, tuning.maxFrameDeltaSeconds);

    if (this.run.status === 'countdown') this.advanceCountdown(dt);
    const playing = this.run.status === 'playing';
    // Hazards are frozen until "GO", so every attempt starts from the same layout. After that the
    // world clock never stops, not even while the ship explodes and respawns.
    if (playing) this.levelSeconds += dt;
    if (playing) this.updateRespawn();
    const flying = playing && !this.respawns.respawning;
    this.moveAsteroids(dt);

    const input = flying ? this.readFlightInput() : NO_INPUT;
    this.coinThisFrame = false;
    if (flying) {
      this.stepShip(input, dt);
      this.pullCoins(dt);
    }

    // Step Arcade Physics ourselves so it uses exactly the same dt as the flight model.
    this.physics.world.update(time, dt * 1000);
    if (this.combat) {
      const fire = this.controls.fireX.isDown || this.controls.fireJ.isDown;
      this.combat.update(dt, flying && fire, flying);
    }
    this.timedHazards?.update(this.levelSeconds, flying);

    if (this.run.status === 'playing') {
      // The run timer keeps running through crashes (a respawn only ever adds time).
      this.run.elapsedMs += dt * 1000;
      if (this.run.countdown === 0 && this.run.elapsedMs >= tuning.goDisplayMs) {
        this.run.countdown = null;
      }
    }
    if (this.run.status === 'playing' && !this.respawns.respawning) {
      this.resolveBounds();
      this.furthestX = Math.max(this.furthestX, this.ship.x);
      this.updateCheckpoints();
      this.updateTutorial(input, dt);
    }

    this.setThrustSound(flying && input.thrust);
    this.updateShipVisuals(input, dt);
    this.updateCamera(dt);
    const scrollX = this.cameras.main.scrollX;
    this.backdrop.update(scrollX - this.lastScrollX, dt);
    this.lastScrollX = scrollX;
    this.hazardLayer?.update(this.levelSeconds, dt, this.ship.x, this.ship.y);
    this.updateDarkness();
    this.updateGate(dt);
    this.publishTelemetry(input);
  }

  private advanceCountdown(dt: number): void {
    const before = this.run.countdown;
    this.countdownMs += dt * 1000;
    const step = Math.floor(this.countdownMs / tuning.countdownStepMs);
    if (step >= 3) {
      if (this.run.status === 'countdown') this.launch.onRunEvent?.('start');
      this.run.status = 'playing';
      this.run.countdown = 0; // "GO!"
    } else {
      this.run.countdown = 3 - step;
    }
    if (this.run.countdown !== before) audio.play(this.run.countdown === 0 ? 'go' : 'countdown');
  }

  // ── Setup ──────────────────────────────────────────────────────────────────

  private createGround(): void {
    if (GAS_GIANTS.has(this.levelPlanet.id)) {
      this.createCloudDeck();
      return;
    }
    const { width } = this.level;
    const groundY = LEVEL_GROUND_Y;
    const surface = hexToColour(getPlanetPalette(this.levelPlanet).secondary);
    const g = this.add.graphics().setDepth(2);
    g.fillGradientStyle(
      shadeColour(surface, 0.62),
      shadeColour(surface, 0.62),
      shadeColour(surface, 0.3),
      shadeColour(surface, 0.3),
      1,
    );
    g.fillRect(0, groundY, width, LEVEL_HEIGHT - groundY);
    g.fillStyle(surface, 0.9);
    g.fillRect(0, groundY, width, 4);
    g.fillStyle(0xffffff, 0.25);
    g.fillRect(0, groundY, width, 1);
    const rand = seededRandom(99);
    g.fillStyle(0x000000, 0.16);
    for (let x = 40; x < width; x += 90 + rand() * 120) {
      g.fillEllipse(x, groundY + 22 + rand() * 40, 20 + rand() * 50, 6 + rand() * 8);
    }
  }

  /**
   * Gas giants have no surface: the floor is drawn as a glowing deck of cloud tops instead of
   * solid ground. Gameplay is unchanged: it is still the safe floor at LEVEL_GROUND_Y.
   */
  private createCloudDeck(): void {
    const { width } = this.level;
    const groundY = LEVEL_GROUND_Y;
    const cloud = hexToColour(getPlanetPalette(this.levelPlanet).secondary);
    const light = lightenColour(cloud, 0.35);
    const glowKey = ensureCanvasTexture(this, 'cloud-deck-glow', 4, 64, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(255,255,255,0.5)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 4, 64);
    });
    // A soft glow rising off the deck.
    this.add
      .image(0, groundY - 46, glowKey)
      .setOrigin(0)
      .setDisplaySize(width, 52)
      .setTint(light)
      .setAlpha(0.35)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(2);
    const g = this.add.graphics().setDepth(2);
    g.fillGradientStyle(
      shadeColour(cloud, 0.75),
      shadeColour(cloud, 0.75),
      shadeColour(cloud, 0.32),
      shadeColour(cloud, 0.32),
      1,
    );
    g.fillRect(0, groundY + 8, width, LEVEL_HEIGHT - groundY - 8);
    const rand = seededRandom(77);
    // Bands of lighter cloud drifting in the deck.
    for (let y = groundY + 26; y < LEVEL_HEIGHT; y += 14 + rand() * 10) {
      g.fillStyle(light, 0.05 + rand() * 0.07);
      for (let x = rand() * 200; x < width; x += 240 + rand() * 260) {
        g.fillEllipse(x, y, 180 + rand() * 280, 5 + rand() * 6);
      }
    }
    // Soft, uneven cloud tops: wide, flat billows in two layers, lower ones darker.
    for (let x = -60; x < width + 80; x += 50 + rand() * 60) {
      g.fillStyle(shadeColour(cloud, 0.8), 0.9);
      g.fillEllipse(x, groundY + 14 + rand() * 6, 110 + rand() * 90, 26 + rand() * 12);
    }
    for (let x = -40; x < width + 80; x += 70 + rand() * 90) {
      g.fillStyle(lightenColour(cloud, 0.12), 0.55);
      g.fillEllipse(x, groundY + 6 + rand() * 5, 70 + rand() * 80, 14 + rand() * 8);
    }
    for (let x = 0; x < width; x += 120 + rand() * 160) {
      g.fillStyle(light, 0.35);
      g.fillEllipse(x, groundY + 2 + rand() * 3, 40 + rand() * 50, 5 + rand() * 4);
    }
    g.fillStyle(0xffffff, 0.22);
    g.fillRect(0, groundY, width, 1);
  }

  private createFinishGate(): void {
    const { finish } = this.level;
    const groundY = LEVEL_GROUND_Y;
    const centerX = finish.x + finish.width / 2;
    const curtainKey = ensureCanvasTexture(this, 'gate-curtain', 64, 256, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 64, 0);
      g.addColorStop(0, 'rgba(126,249,255,0)');
      g.addColorStop(0.5, 'rgba(126,249,255,0.55)');
      g.addColorStop(1, 'rgba(126,249,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 256);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (let y = 0; y < 256; y += 32) ctx.fillRect(28, y, 8, 12);
    });
    this.gateCurtain = this.add
      .image(centerX, groundY / 2, curtainKey)
      .setDisplaySize(finish.width + 70, groundY)
      .setDepth(1)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({
      targets: this.gateCurtain,
      alpha: 0.55,
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    for (const x of [finish.x - 4, finish.x + finish.width + 4]) {
      this.add
        .image(x, groundY / 2, ATLAS, FRAMES.pylon)
        .setDisplaySize(28, groundY)
        .setDepth(2);
    }
    const rand = seededRandom(5);
    for (let i = 0; i < 26; i++) {
      const image = this.add
        .image(finish.x + rand() * finish.width, rand() * groundY, ATLAS, FRAMES.dot)
        .setTint(GATE_COLOUR)
        .setScale(0.3 + rand() * 0.5)
        .setAlpha(0.8)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(2);
      this.gateSparks.push({ image, speed: 60 + rand() * 120 });
    }
    this.add
      .text(finish.x - 30, 90, 'WARP GATE', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#7ef9ff',
        shadow: { offsetX: 0, offsetY: 0, color: '#7ef9ff', blur: 12, fill: true },
      })
      .setOrigin(1, 0.5)
      .setDepth(2);

    const zone = this.add.zone(centerX, groundY / 2, finish.width, groundY);
    this.physics.add.existing(zone, true);
    this.finishZone = zone;
  }

  private createCheckpoints(): void {
    for (const cp of this.level.checkpoints ?? []) {
      const image = this.add
        .image(cp.x, LEVEL_GROUND_Y - 40, ATLAS, FRAMES.beacon)
        .setTint(0x8892a6)
        .setDepth(DEPTH.obstacle);
      this.beacons.push({ image, x: cp.x, lit: false });
    }
  }

  private createCoins(): void {
    this.coins = this.physics.add.staticGroup();
    const hitRadius = COIN_RADIUS * tuning.coinHitboxScale;
    for (const spawn of this.level.coins) {
      const coin = this.coins.create(spawn.x, spawn.y, ATLAS, 'coin-0') as StaticSprite;
      coin.setData('id', spawn.id).setDepth(DEPTH.coin);
      coin.body.setCircle(hitRadius, COIN_FRAME / 2 - hitRadius, COIN_FRAME / 2 - hitRadius);
      coin.play({ key: ANIMS.coin, startFrame: spawn.x % 12 });
    }
  }

  private createAsteroids(): void {
    for (const spawn of this.level.asteroids) {
      const start = spawn.patrol ? patrolPosition(spawn.patrol, 0) : { x: spawn.x, y: spawn.y };
      const image = this.physics.add.image(start.x, start.y, ATLAS, obstacleFrame(spawn));
      const scale = spawn.radius / OBSTACLE_PAINTED_RADIUS;
      image.setScale(scale).setDepth(DEPTH.obstacle);
      // Body radius and offset are in frame pixels (Arcade scales both with the sprite).
      const frameRadius = (spawn.radius * tuning.asteroidHitboxScale) / scale;
      const offset = OBSTACLE_FRAME / 2 - frameRadius;
      image.body.setCircle(frameRadius, offset, offset);
      image.body.setAllowGravity(false);
      image.body.setImmovable(true);
      // Positions are driven by the level data each frame, not by physics integration.
      image.body.moves = false;
      image.setAngle(spawn.x % 360);
      this.asteroids.push({ spawn, image });
    }
  }

  private createShip(): void {
    const { start } = this.level;
    this.flame = this.add
      .sprite(start.x, start.y, ATLAS, 'flame-0')
      .setOrigin(0.5, 0)
      .setVisible(false)
      .setScale(tuning.shipScale)
      .setDepth(DEPTH.flame)
      .play(ANIMS.flame);
    this.booster = this.add
      .sprite(start.x, start.y, ATLAS, 'booster-0')
      .setVisible(false)
      .setScale(tuning.shipScale)
      .setDepth(DEPTH.flame)
      .play(ANIMS.booster);
    this.ship = this.physics.add
      .image(start.x, start.y, ATLAS, FRAMES.ship)
      .setScale(tuning.shipScale)
      .setDepth(DEPTH.ship);

    // The sprite is drawn larger (easier to see) but the hitbox keeps its size: Arcade scales
    // body sizes and offsets with the sprite, so they are given in unscaled frame pixels.
    const r = tuning.shipHitboxRadius / tuning.shipScale;
    this.ship.body.setCircle(r, SHIP_SIZE.width / 2 - r, SHIP_SIZE.height / 2 - r);
    this.ship.body.setAllowGravity(false);
    this.ship.body.setCollideWorldBounds(true);
    this.ship.body.setBounce(0, 0);

    this.physics.add.overlap(this.ship, this.coins, (_ship, coin) => {
      this.collectCoin(coin as StaticSprite);
    });
    this.physics.add.overlap(
      this.ship,
      this.asteroids.map((a) => a.image),
      (_ship, rock) => this.onRockContact(rock as Phaser.GameObjects.GameObject),
    );
    this.physics.add.overlap(this.ship, this.finishZone, () => this.complete());
  }

  private createControls(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error('Keyboard input is not available');
    const K = Phaser.Input.Keyboard.KeyCodes;
    // Held keys are polled each frame (flight).
    this.controls = {
      fireX: keyboard.addKey(K.X),
      fireJ: keyboard.addKey(K.J),
      up: keyboard.addKey(K.UP),
      w: keyboard.addKey(K.W),
      space: keyboard.addKey(K.SPACE),
      left: keyboard.addKey(K.LEFT),
      a: keyboard.addKey(K.A),
      right: keyboard.addKey(K.RIGHT),
      d: keyboard.addKey(K.D),
    };
    // One-shot actions use keydown events: polling JustDown can miss a tap whose press and
    // release land in the same frame. Phaser re-dispatches the whole frame's key queue on every
    // DOM key event (deduping only against the previous event), so with 3+ key events in one
    // frame a keydown can be emitted twice. Track handled events so each press acts exactly once.
    // The keyboard plugin removes these listeners on scene shutdown.
    const handled = new WeakSet<KeyboardEvent>();
    const onPress = (keyName: string, action: () => void) => {
      keyboard.on(`keydown-${keyName}`, (event: KeyboardEvent) => {
        if (event.repeat || handled.has(event)) return;
        handled.add(event);
        action();
      });
    };
    // R restarts mid-run; once a run has ended, the React results screen owns R / Enter / Esc.
    onPress('R', () => {
      if (!this.runEnded()) this.scene.restart();
    });
    onPress('P', () => this.pause.toggle());
    onPress('ESC', () => this.pause.toggle());
    if (import.meta.env.DEV) {
      onPress('BACKTICK', () => this.toggleDebug());
      PLANET_KEYS.forEach((keyName, index) => {
        const planet = SOLAR_PLANETS[index];
        if (planet) onPress(keyName, () => this.selectGravity(planet.id));
      });
      onPress('ZERO', () => this.selectGravity(undefined));
      // God mode works in every level: no crash outside combat, no damage inside it.
      onPress('G', () => this.devGodMode(!this.godMode));
      if (this.godMode) this.showMessage('God mode on (G to turn off)', 1600);
      if (this.combat) {
        onPress('H', () => this.combat?.refill());
        onPress('K', () => this.devSkipToBoss());
      }
    }
  }

  // ── Per-frame logic ────────────────────────────────────────────────────────

  private toggleDebug(): void {
    if (!import.meta.env.DEV) return; // dev tool: compiled out of production builds
    const next = !this.registry.get(REGISTRY_KEYS.debug);
    this.registry.set(REGISTRY_KEYS.debug, next);
    this.applyDebug(next);
  }

  /** Dev tool: restart the level under another planet's gravity (undefined = the level's own). */
  selectGravity(planetId: string | undefined): void {
    if (!import.meta.env.DEV) return; // dev tool: compiled out of production builds
    if (this.runEnded()) return;
    this.registry.set(REGISTRY_KEYS.gravityOverride, planetId);
    this.scene.restart();
  }

  private runEnded(): boolean {
    return this.run.status === 'crashed' || this.run.status === 'complete';
  }

  private readFlightInput(): FlightInput {
    const c = this.controls;
    const thrust = c.up.isDown || c.w.isDown || c.space.isDown;
    const left = c.left.isDown || c.a.isDown;
    const right = c.right.isDown || c.d.isDown;
    const horizontal = left === right ? 0 : right ? 1 : -1;
    return { thrust, horizontal };
  }

  private stepShip(input: FlightInput, dt: number): void {
    const result = stepFlight(
      this.velocity,
      input,
      this.gravityPlanet.gravityMultiplier,
      dt,
      tuning,
      this.onGround,
    );
    this.velocity = result.velocity;
    // Wind and dust gusts act on a separate drift velocity (exact, frame-rate independent).
    const push = windAt(this.level.hazards, this.ship.x, this.ship.y, this.levelSeconds);
    const drift = stepDrift(this.drift, push, tuning.windDriftDamping, dt);
    this.drift = drift.drift;
    // Arcade integrates position as velocity × dt, so passing displacement ÷ dt makes it move by
    // exactly the analytic displacement (frame-rate independent positions, not just velocities).
    this.ship.body.setVelocity(
      (result.displacement.x + drift.displacement.x) / dt,
      (result.displacement.y + drift.displacement.y) / dt,
    );
    if (input.horizontal !== 0) this.facing = input.horizontal;
  }

  /** Zero the velocity components pushing into a world bound (ceiling, walls, ground). */
  private resolveBounds(): void {
    const blocked = this.ship.body.blocked;
    if (blocked.down && this.velocity.y > 0) this.velocity.y = 0;
    if (blocked.up && this.velocity.y < 0) this.velocity.y = 0;
    if (blocked.left && this.velocity.x < 0) this.velocity.x = 0;
    if (blocked.right && this.velocity.x > 0) this.velocity.x = 0;
    if ((blocked.down && this.drift.y > 0) || (blocked.up && this.drift.y < 0)) this.drift.y = 0;
    if ((blocked.left && this.drift.x < 0) || (blocked.right && this.drift.x > 0)) this.drift.x = 0;
    this.onGround = blocked.down;
  }

  private moveAsteroids(dt: number): void {
    for (const { spawn, image } of this.asteroids) {
      if (spawn.patrol && this.run.status === 'playing') {
        const p = patrolPosition(spawn.patrol, this.levelSeconds);
        image.setPosition(p.x, p.y);
      }
      if (spawn.spinDegPerSec !== 0) image.angle += spawn.spinDegPerSec * dt;
    }
  }

  private updateCheckpoints(): void {
    const passed = lastPassedCheckpoint(this.level.checkpoints, this.furthestX);
    for (const beacon of this.beacons) {
      if (beacon.lit || !passed || beacon.x > passed.x) continue;
      beacon.lit = true;
      beacon.image.setTint(0x7dffa8);
      this.tweens.add({ targets: beacon.image, scale: 1.4, duration: 180, yoyo: true });
      this.showMessage('Checkpoint');
      audio.play('checkpoint');
    }
  }

  private updateTutorial(input: FlightInput, dt: number): void {
    this.tutorial.retirePassedHints(this.level.tutorialPrompts, this.furthestX);
    const prompt = activePrompt(this.level.tutorialPrompts, this.ship.x, this.tutorial.completed);
    const events = this.tutorialEvents;
    const done = this.tutorial.update(
      prompt,
      {
        thrust: input.thrust,
        steer: input.horizontal !== 0,
        coin: this.coinThisFrame,
        fire: events.has('fire'),
        destroy: events.has('destroy'),
        overheat: events.has('overheat'),
        split: events.has('split'),
      },
      dt,
    );
    events.clear();
    if (done) {
      this.run.promptDoneUntilMs = this.run.elapsedMs + 1100;
      audio.play('prompt');
    }
  }

  private showMessage(text: string, ms = 1500): void {
    this.run.message = text;
    this.run.messageUntilMs = this.run.elapsedMs + ms;
  }

  private setThrustSound(on: boolean): void {
    if (on === this.thrustSounding) return;
    this.thrustSounding = on;
    audio.setThrust(on);
  }

  private updateShipVisuals(input: FlightInput, dt: number): void {
    const ship = this.ship;
    const flying = ship.visible && this.run.status !== 'complete';

    const vx = this.velocity.x + this.drift.x;
    const targetTilt = (vx / tuning.maxHorizontalSpeed) * tuning.maxTiltDegrees;
    this.tiltDeg += (targetTilt - this.tiltDeg) * (1 - Math.exp(-tuning.tiltResponsiveness * dt));
    ship.setAngle(this.tiltDeg);
    ship.setFlipX(this.facing < 0);
    // Blink while invulnerable (after a respawn, or after a hit in combat).
    const safe =
      this.respawns.invulnerable(this.levelSeconds) || this.combat?.defense.invulnerable === true;
    ship.setAlpha(safe ? 0.45 + 0.4 * Math.sin(this.levelSeconds * 30) : 1);

    const rot = ship.rotation;
    const sin = Math.sin(rot);
    const cos = Math.cos(rot);

    // Main flame under the nozzle, pointing "down" relative to the ship.
    const flameOffset = 14 * tuning.shipScale;
    this.flame.setVisible(flying && input.thrust);
    if (this.flame.visible) {
      this.flame
        .setPosition(ship.x - sin * flameOffset, ship.y + cos * flameOffset)
        .setRotation(rot);
    }

    // Rear booster while steering.
    // Overlap the hull slightly (drawn behind it).
    const rearOffset = (SHIP_SIZE.width / 2 - 8) * tuning.shipScale;
    this.booster.setVisible(flying && input.horizontal !== 0);
    if (this.booster.visible) {
      const lx = -rearOffset * this.facing;
      const ly = 2 * tuning.shipScale;
      this.booster
        .setPosition(ship.x + lx * cos - ly * sin, ship.y + lx * sin + ly * cos)
        .setRotation(rot)
        .setFlipX(this.facing < 0)
        .setOrigin(this.facing > 0 ? 1 : 0, 0.5);
    }
  }

  private updateGate(dt: number): void {
    for (const spark of this.gateSparks) {
      spark.image.y -= spark.speed * dt;
      if (spark.image.y < 0) spark.image.y += LEVEL_GROUND_Y;
    }
  }

  private updateCamera(dt: number): void {
    const cam = this.cameras.main;
    const target = lookAheadTarget(
      this.ship.x,
      this.velocity.x + this.drift.x,
      tuning.cameraLookAheadSeconds,
      tuning.cameraMaxLookAhead,
    );
    cam.scrollX = followCameraX({
      scrollX: cam.scrollX,
      targetX: target,
      viewWidth: GAME_WIDTH,
      worldWidth: this.level.width,
      deadZoneWidth: tuning.cameraDeadZoneWidth,
      sharpness: tuning.cameraSharpness,
      dt,
    });
    if (this.arenaLocked) {
      const target = this.level.width - GAME_WIDTH;
      cam.scrollX += (target - cam.scrollX) * (1 - Math.exp(-4 * dt));
    }
    cam.scrollY = 0;

    if (this.deadZoneGuide.visible) {
      const g = this.deadZoneGuide.clear();
      const half = tuning.cameraDeadZoneWidth / 2;
      g.lineStyle(2, 0x00ff88, 0.6);
      g.lineBetween(GAME_WIDTH / 2 - half, 0, GAME_WIDTH / 2 - half, GAME_HEIGHT);
      g.lineBetween(GAME_WIDTH / 2 + half, 0, GAME_WIDTH / 2 + half, GAME_HEIGHT);
      g.lineStyle(2, 0xff66ff, 0.8);
      const tx = target - cam.scrollX;
      g.lineBetween(tx, GAME_HEIGHT / 2 - 30, tx, GAME_HEIGHT / 2 + 30);
    }
  }

  private publishTelemetry(input: FlightInput): void {
    const x = this.ship.x;
    this.run.prompt =
      activePrompt(this.level.tutorialPrompts, x, this.tutorial.completed)?.text ?? null;
    if (this.run.message && this.run.elapsedMs >= this.run.messageUntilMs) this.run.message = null;
    this.run.dust = dustDensityAt(this.level.hazards, x);
    this.run.combat = this.combat?.hud() ?? null;
    const flare = this.timedHazards?.hud();
    this.run.flareWarning = flare?.warning ?? null;
    this.run.flareActive = flare?.active ?? false;
    this.run.crashes = this.respawns.crashes;
    this.run.warning = hazardWarning(this.level.hazards, x);
    this.run.coinsCollected = this.coinTracker.collected;
    this.run.cameraScrollX = this.cameras.main.scrollX;
    this.run.ship = {
      x: this.ship.x,
      y: this.ship.y,
      vx: this.velocity.x + this.drift.x,
      vy: this.velocity.y + this.drift.y,
      onGround: this.onGround,
      thrusting: input.thrust,
    };
  }

  // ── Events ─────────────────────────────────────────────────────────────────

  private collectCoin(coin: StaticSprite): void {
    const id = coin.getData('id') as string;
    if (!this.coinTracker.collect(id)) return;
    this.coinThisFrame = true;
    audio.play('coin');
    coin.disableBody(false, false);
    coin.stop();
    this.tweens.add({
      targets: coin,
      scale: 1.8,
      alpha: 0,
      duration: 220,
      ease: 'Back.easeOut',
      onComplete: () => coin.setVisible(false),
    });
    const label = this.add
      .text(coin.x, coin.y - 24, '+1', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffd23f',
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.tweens.add({
      targets: label,
      y: label.y - 40,
      alpha: 0,
      duration: 600,
      ease: 'Cubic.easeOut',
      onComplete: () => label.destroy(),
    });
    this.burst(coin.x, coin.y, 0xffd23f, 7, 55, 380, FRAMES.sparkle);
  }

  private crash(): void {
    if (this.run.status !== 'playing' || this.respawns.respawning) return;
    if (import.meta.env.DEV && this.godMode) return; // dev god mode: fly through anything
    if (!this.respawns.canCrash(this.levelSeconds)) return;
    const { x, y } = this.ship;
    this.ship.disableBody(true, true);
    this.flame.setVisible(false);
    this.booster.setVisible(false);
    this.setThrustSound(false);
    audio.play('crash');

    this.burst(x, y, 0xffa94d, 22, 170, 750, FRAMES.dot);
    this.burst(x, y, 0xffffff, 10, 90, 450, FRAMES.sparkle);
    const ring = this.add.circle(x, y, 14).setStrokeStyle(5, 0xffd23f).setDepth(21);
    ring.isFilled = false;
    this.tweens.add({
      targets: ring,
      scale: 7,
      alpha: 0,
      duration: 480,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
    const flash = this.add.circle(x, y, 40, 0xffffff, 0.9).setDepth(22);
    this.tweens.add({
      targets: flash,
      scale: 2.5,
      alpha: 0,
      duration: 220,
      onComplete: () => flash.destroy(),
    });
    if (!gameSettings.get().reducedMotion) {
      this.cameras.main.shake(tuning.crashShakeDurationMs, tuning.crashShakeIntensity);
    }

    if (!this.combat) {
      // Milky Way: never a game over. The crash is counted and the ship respawns at the last
      // checkpoint about a second later (see updateRespawn); coins and the timer are kept.
      if (this.respawns.crash(this.levelSeconds)) this.launch.onRunEvent?.('crash');
      this.velocity = { x: 0, y: 0 };
      this.drift = { x: 0, y: 0 };
      return;
    }
    // Combat drafts (dev): losing the hull ends the run, as in Phase 5.
    this.run.status = 'crashed';
    this.run.countdown = null;
    this.time.delayedCall(tuning.crashOverlayDelayMs, () => this.report());
  }

  /** Puts the ship back at the last checkpoint once the respawn delay has passed. */
  private updateRespawn(): void {
    const point = this.respawns.update(this.levelSeconds, this.furthestX);
    if (!point) return;
    this.velocity = { x: 0, y: 0 };
    this.drift = { x: 0, y: 0 };
    this.ship.enableBody(true, point.x, point.y, true, true);
    this.onGround = false;
    const passed = lastPassedCheckpoint(this.level.checkpoints, this.furthestX);
    this.showMessage(passed ? 'Back to the last checkpoint' : 'Back to the start');
  }

  /** Night-side darkness: the fog follows the ship; obstacles, coins and wells get outlines. */
  private updateDarkness(): void {
    if (!this.darknessLayer) return;
    const obstacles = this.asteroids.map(({ spawn, image }) => ({
      x: image.x,
      y: image.y,
      radius: spawn.radius * 0.9,
    }));
    const coins: { x: number; y: number; radius: number }[] = [];
    for (const child of this.coins.getChildren()) {
      const coin = child as StaticSprite;
      if (coin.body.enable && coin.visible) coins.push({ x: coin.x, y: coin.y, radius: 15 });
    }
    const wells = (this.level.hazards ?? []).flatMap((zone) =>
      zone.type === 'well' ? [{ ...wellCentre(zone, this.levelSeconds), radius: zone.radius }] : [],
    );
    this.darknessLayer.update(this.ship.x, this.ship.y, obstacles, coins, wells);
  }

  /** Coin magnet: coins close to the ship drift towards it (see logic/coinMagnet). */
  private pullCoins(dt: number): void {
    if (tuning.coinMagnetRadius <= 0) return;
    const ship = { x: this.ship.x, y: this.ship.y };
    for (const child of this.coins.getChildren()) {
      const coin = child as StaticSprite;
      if (!coin.body.enable) continue;
      const next = magnetStep(coin, ship, dt, tuning);
      if (next.x === coin.x && next.y === coin.y) continue;
      coin.setPosition(next.x, next.y);
      coin.body.updateFromGameObject();
    }
  }

  private complete(): void {
    if (this.run.status !== 'playing' || this.respawns.respawning || this.combat?.gateLocked) {
      return;
    }
    this.run.status = 'complete';
    this.run.countdown = null;
    this.velocity = { x: 0, y: 0 };
    this.drift = { x: 0, y: 0 };
    this.ship.body.setVelocity(0, 0);
    this.ship.body.enable = false;
    this.setThrustSound(false);
    audio.play('complete');
    this.tweens.add({
      targets: this.gateCurtain,
      alpha: 1,
      scaleX: this.gateCurtain.scaleX * 1.6,
      duration: 150,
      yoyo: true,
      repeat: 2,
    });
    this.burst(this.ship.x, this.ship.y, GATE_COLOUR, 18, 130, 650, FRAMES.sparkle);
    this.time.delayedCall(tuning.completeResultsDelayMs, () => this.report());
  }

  /** Hands the finished run to React (once). Scene clocks are cleared on restart, so a stale
   *  delayed call can never report a previous attempt. */
  private report(): void {
    if (this.reported) return;
    this.reported = true;
    const report: RunReport = {
      levelId: this.level.id,
      completed: this.run.status === 'complete',
      coinsCollected: this.coinTracker.collected,
      collectedCoinIds: this.coinTracker.collectedIdList(),
      coinsTotal: this.coinTracker.total,
      timeMs: this.run.elapsedMs,
      gravityOverridden: this.run.gravityOverridden,
      devGodMode: this.godModeUsed,
      destroyedEnemyIds: [...(this.combat?.destroyedEnemyIds ?? [])],
      hitsTaken: this.combat?.defense.hitsTaken ?? 0,
      crashes: this.respawns.crashes,
      draft: this.isDraft,
    };
    this.launch.onRunFinished(report);
  }

  /** Simple sprite-based particle burst. */
  private burst(
    x: number,
    y: number,
    colour: number,
    count: number,
    distance: number,
    duration: number,
    frame: string,
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = distance * (0.4 + Math.random() * 0.6);
      const spark = this.add
        .image(x, y, ATLAS, frame)
        .setTint(colour)
        .setScale(0.3 + Math.random() * 0.6)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(21);
      this.tweens.add({
        targets: spark,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.05,
        angle: Math.random() * 180,
        duration: duration * (0.7 + Math.random() * 0.3),
        ease: 'Cubic.easeOut',
        onComplete: () => spark.destroy(),
      });
    }
  }

  // ── Combat ─────────────────────────────────────────────────────────────────

  private createCombat(): void {
    this.combat = new CombatSystem(
      this,
      this.level,
      this.ship,
      this.asteroids.map(({ spawn, image }) => ({ spawn, image })),
      {
        onShipHit: (result, from) => this.onShipHit(result, from),
        onBossStart: () => this.lockArena(),
        onBossDefeated: () => this.openGate(),
        onTutorialEvent: (event) => this.tutorialEvents.add(event),
        shipPose: () => ({
          x: this.ship.x,
          y: this.ship.y,
          rotation: this.ship.rotation,
          facing: this.facing,
          velocity: { x: this.velocity.x + this.drift.x, y: this.velocity.y + this.drift.y },
        }),
      },
    );
    if (this.godMode) this.combat.setGodMode(true);
    audio.setMusic('combat');
    if (this.combat.gateLocked) {
      const { finish } = this.level;
      // The gate is sealed until the boss falls: the world ends just before it.
      this.physics.world.setBounds(0, 0, finish.x - 24, LEVEL_GROUND_Y);
      this.gateBarrier = this.add
        .image(finish.x + finish.width / 2, LEVEL_GROUND_Y / 2, ATLAS, COMBAT_FRAMES.barrier)
        .setDisplaySize(finish.width + 60, LEVEL_GROUND_Y)
        .setDepth(2.5);
      this.tweens.add({
        targets: this.gateBarrier,
        alpha: 0.6,
        duration: 400,
        yoyo: true,
        repeat: -1,
      });
    }
  }

  /** Ship touched an asteroid: a crash outside combat, damage inside combat. */
  private onRockContact(rock: Phaser.GameObjects.GameObject): void {
    if (this.combat) this.combat.shipTouchedRock(rock);
    else this.crash();
  }

  private onShipHit(result: HitResult, from: Vec2): void {
    if (result === 'destroyed') {
      this.crash();
      return;
    }
    // Knock the ship away from whatever hit it.
    const dx = this.ship.x - from.x;
    const dy = this.ship.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    this.velocity = {
      x: (dx / length) * COMBAT_TUNING.knockbackSpeed,
      y: (dy / length) * COMBAT_TUNING.knockbackSpeed,
    };
    const reduced = gameSettings.get().reducedMotion;
    if (result === 'hull') {
      this.cameras.main.flash(140, 255, 60, 60);
      if (!reduced) this.cameras.main.shake(120, 0.006);
    } else {
      this.burstRing(this.ship.x, this.ship.y, 0x4aa8ff);
    }
  }

  private burstRing(x: number, y: number, colour: number): void {
    const ring = this.add.circle(x, y, 24).setStrokeStyle(4, colour).setDepth(21);
    ring.isFilled = false;
    this.tweens.add({
      targets: ring,
      scale: 3,
      alpha: 0,
      duration: 380,
      onComplete: () => ring.destroy(),
    });
  }

  /** Boss fight: the camera holds the final screen and the arena closes behind the ship. */
  private lockArena(): void {
    this.arenaLocked = true;
    const left = this.level.width - GAME_WIDTH;
    this.physics.world.setBounds(left, 0, this.level.finish.x - 24 - left, LEVEL_GROUND_Y);
    if (this.ship.x < left + 60) this.ship.body.reset(left + 60, this.ship.y);
  }

  private openGate(): void {
    this.arenaLocked = false;
    this.physics.world.setBounds(0, 0, this.level.width, LEVEL_GROUND_Y);
    if (this.gateBarrier) {
      this.tweens.killTweensOf(this.gateBarrier);
      this.tweens.add({
        targets: this.gateBarrier,
        alpha: 0,
        scaleX: 0,
        duration: 600,
        onComplete: () => this.gateBarrier?.destroy(),
      });
    }
    this.tweens.add({ targets: this.gateCurtain, alpha: 1, duration: 200, yoyo: true, repeat: 3 });
    audio.play('gateUnlock');
    audio.setMusic('combat');
    this.showMessage('Warp gate open!', 2200);
  }

  // ── Dev tools ──────────────────────────────────────────────────────────────

  devGodMode(on: boolean): void {
    if (!import.meta.env.DEV) return; // dev tool: compiled out of production builds
    this.godMode = on;
    this.run.godMode = on;
    if (on) this.godModeUsed = true;
    this.registry.set(REGISTRY_KEYS.godMode, on);
    this.combat?.setGodMode(on);
    this.showMessage(on ? 'God mode on' : 'God mode off', 900);
  }

  devSkipToBoss(): void {
    if (!import.meta.env.DEV) return; // dev tool: compiled out of production builds
    const boss = this.level.boss;
    if (!this.combat || !boss) return;
    this.combat.skipWavesBefore(boss.x + 400);
    this.velocity = { x: 0, y: 0 };
    this.drift = { x: 0, y: 0 };
    this.ship.body.reset(boss.x - 1000, 450);
    this.cameras.main.scrollX = Math.max(0, boss.x - 1000 - 400);
    this.combat.forceBoss();
  }

  devSpawn(type: WaveEnemyType): void {
    if (!import.meta.env.DEV) return; // dev tool: compiled out of production builds
    this.combat?.devSpawn(type);
  }

  private applyDebug(enabled: boolean): void {
    const world = this.physics.world;
    if (enabled && !world.debugGraphic) world.createDebugGraphic();
    world.drawDebug = enabled;
    if (world.debugGraphic) {
      world.debugGraphic.clear();
      world.debugGraphic.setVisible(enabled).setDepth(100);
    }
    this.deadZoneGuide.setVisible(enabled);
  }

  private installDebugHook(): void {
    if (!import.meta.env.DEV) return;
    const snapshot = (): DebugSnapshot => ({
      status: this.run.status,
      levelId: this.level.id,
      planet: this.gravityPlanet.name,
      x: this.ship.x,
      y: this.ship.y,
      vx: this.velocity.x + this.drift.x,
      vy: this.velocity.y + this.drift.y,
      coins: this.coinTracker.collected,
      collectedCoinIds: this.coinTracker.collectedIdList(),
      crashes: this.respawns.crashes,
      respawning: this.respawns.respawning,
      invulnerable: this.respawns.invulnerable(this.levelSeconds),
      elapsedMs: this.run.elapsedMs,
      prompt: this.run.prompt,
      combat: this.combat
        ? {
            hull: this.combat.defense.hull,
            shield: this.combat.defense.shield,
            hitsTaken: this.combat.defense.hitsTaken,
            heat: this.combat.weapon.heatFraction,
            shotsFired: this.combat.shotsFired,
            rocksDestroyed: this.combat.rocksDestroyed,
            enemiesDestroyed: this.combat.destroyedEnemyIds.length,
            gateLocked: this.combat.gateLocked,
            ...this.combat.stats(),
          }
        : null,
      cameraScrollX: this.cameras.main.scrollX,
      // Live object counts, for the stress test (they must stay flat over a long run).
      objects: {
        flight: this.children.length,
        hud: this.scene.get(SCENES.hud).children?.length ?? 0,
        tweens: this.tweens.getTweens().length,
        timers: (this.time as unknown as { _active: unknown[] })._active.length,
        bodies: this.physics.world.bodies.size + this.physics.world.staticBodies.size,
      },
    });
    const teleport = (x: number, y: number) => {
      this.velocity = { x: 0, y: 0 };
      this.drift = { x: 0, y: 0 };
      this.ship.body.reset(x, y);
    };
    const layout = () => ({
      coins: this.level.coins.map(({ id, x, y }) => ({ id, x, y })),
      finish: { ...this.level.finish },
      minPlausibleTimeSeconds: this.level.minPlausibleTimeSeconds,
      checkpoints: (this.level.checkpoints ?? []).map(({ id, x, y }) => ({ id, x, y })),
      // Live obstacle positions (moving ones included), for scripted crash tests.
      asteroids: this.asteroids.map(({ spawn, image }) => ({
        id: spawn.id,
        x: image.x,
        y: image.y,
        radius: spawn.radius,
      })),
    });
    const hook = {
      ready: true,
      snapshot,
      layout,
      teleport,
      godMode: (on: boolean) => this.devGodMode(on),
      refill: () => this.combat?.refill(),
      skipToBoss: () => this.devSkipToBoss(),
      spawn: (type: WaveEnemyType) => this.devSpawn(type),
      damageBoss: (amount: number) => this.combat?.devDamageBoss(amount),
    };
    window.__SPACE_MISSION_DEBUG__ = hook;
    onSceneEnd(this.events, () => {
      if (window.__SPACE_MISSION_DEBUG__ === hook) delete window.__SPACE_MISSION_DEBUG__;
    });
  }
}
