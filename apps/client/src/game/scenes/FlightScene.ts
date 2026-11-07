import Phaser from 'phaser';
import {
  COIN_RADIUS,
  getLevel,
  getPlanetById,
  getPlanetPalette,
  LEVEL_GROUND_Y,
  LEVEL_HEIGHT,
  patrolPosition,
  validateLevel,
  type AsteroidSpawn,
  type LevelDefinition,
  type Planet,
} from '@space-mission/shared';
import { hexToColour, shadeColour } from '../colours';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import type { DebugSnapshot } from '../debugHook';
import type { FlightLaunch, RunReport } from '../launch';
import { TEST_LEVEL, TEST_LEVEL_ID } from '../levels/testLevel';
import { followCameraX, lookAheadTarget } from '../logic/camera';
import { CoinTracker } from '../logic/coinTracker';
import { stepFlight, type FlightInput, type Vec2 } from '../logic/flightModel';
import { seededRandom } from '../logic/random';
import { SOLAR_PLANETS, TEST_LEVEL_PLANET_ID } from '../planets';
import { REGISTRY_KEYS, createRunState, type RunState, type RunStatus } from '../runState';
import { SCENES } from '../sceneKeys';
import { SHIP_SIZE, TEXTURES, asteroidTextureKey, ensureTextures } from '../textures';
import { tuning } from '../tuning';

type DynamicImage = Phaser.Types.Physics.Arcade.ImageWithDynamicBody;
type StaticImage = Phaser.Types.Physics.Arcade.ImageWithStaticBody;

interface Asteroid {
  spawn: AsteroidSpawn;
  image: DynamicImage;
}

interface Controls {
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

function resolveLevel(levelId: string): LevelDefinition {
  // Dev-only test level: dead code (and its data dropped) in production builds.
  if (import.meta.env.DEV && levelId === TEST_LEVEL_ID) return TEST_LEVEL;
  const level = getLevel(levelId);
  if (!level) throw new Error(`No level "${levelId}"`);
  return level;
}

function requirePlanet(id: string): Planet {
  const planet = getPlanetById(id);
  if (!planet) throw new Error(`No planet "${id}"`);
  return planet;
}

/**
 * Plays one side-scrolling level (chosen by React through the registry's FlightLaunch),
 * drawn with placeholder shapes in the planet's palette.
 *
 * Run flow: countdown (3-2-1, no control, hazards frozen) → playing (timer runs from "GO") →
 * crashed | complete, then the result is reported to React, which shows the results screen.
 *
 * Loop per frame: read input → pure flight model (exact velocity + displacement) → hand the
 * displacement to Arcade Physics as this frame's velocity → step the world manually
 * (`customUpdate`) → react to world-bound contacts and overlaps → camera/visuals.
 */
export class FlightScene extends Phaser.Scene {
  private launch!: FlightLaunch;
  private level!: LevelDefinition;
  /** The planet the level belongs to (colours, name). */
  private levelPlanet!: Planet;
  /** The planet whose gravity is used (the level's own unless a dev override is active). */
  private gravityPlanet!: Planet;
  private run!: RunState;
  private statusBeforePause: RunStatus = 'countdown';
  private countdownMs = 0;
  private reported = false;

  private ship!: DynamicImage;
  private flame!: Phaser.GameObjects.Image;
  private booster!: Phaser.GameObjects.Image;
  private coins!: Phaser.Physics.Arcade.StaticGroup;
  private asteroids: Asteroid[] = [];
  private gateField!: Phaser.GameObjects.Rectangle;
  private finishZone!: Phaser.GameObjects.Zone;
  private deadZoneGuide!: Phaser.GameObjects.Graphics;
  private controls!: Controls;

  private velocity: Vec2 = { x: 0, y: 0 };
  private onGround = true;
  private tiltDeg = 0;
  private facing: 1 | -1 = 1;
  private levelSeconds = 0;
  private coinTracker!: CoinTracker;

  constructor() {
    super(SCENES.flight);
  }

  init(): void {
    this.launch = this.registry.get(REGISTRY_KEYS.launch) as FlightLaunch;
    this.level = resolveLevel(this.launch.levelId);
    const isTestLevel = import.meta.env.DEV && this.level.id === TEST_LEVEL_ID;
    this.levelPlanet = requirePlanet(isTestLevel ? TEST_LEVEL_PLANET_ID : this.level.id);
    const override = import.meta.env.DEV
      ? (this.registry.get(REGISTRY_KEYS.gravityOverride) as string | undefined)
      : undefined;
    this.gravityPlanet = (override && getPlanetById(override)) || this.levelPlanet;

    this.run = createRunState({
      levelId: this.level.id,
      gravityPlanetId: this.gravityPlanet.id,
      gravityOverridden: this.gravityPlanet.id !== this.levelPlanet.id,
      isTraining: this.levelPlanet.isDemo && !isTestLevel,
      parTimeSeconds: this.level.parTimeSeconds,
      coinsTotal: this.level.coins.length,
    });
    this.registry.set(REGISTRY_KEYS.run, this.run);
    this.statusBeforePause = 'countdown';
    this.countdownMs = 0;
    this.reported = false;
    this.asteroids = [];
    this.velocity = { x: 0, y: 0 };
    this.onGround = true;
    this.tiltDeg = 0;
    this.facing = 1;
    this.levelSeconds = 0;
    this.coinTracker = new CoinTracker(this.level.coins.map((c) => c.id));
  }

  create(): void {
    if (import.meta.env.DEV) {
      const problems = validateLevel(this.level);
      if (problems.length > 0) console.error(`Level "${this.level.id}" is invalid:`, problems);
    }

    const { width } = this.level;
    ensureTextures(this, this.level.asteroids);
    // A restart from the pause screen must not inherit the paused clock or tweens.
    this.time.paused = false;
    this.tweens.resumeAll();

    const background = getPlanetPalette(this.levelPlanet).background;
    this.cameras.main.setBounds(0, 0, width, LEVEL_HEIGHT).setBackgroundColor(background);
    // World bounds: ceiling, left and right walls, and the ground surface as the floor.
    this.physics.world.setBounds(0, 0, width, LEVEL_GROUND_Y);

    this.createBackground();
    this.createGround();
    this.createFinishGate();
    this.createCoins();
    this.createAsteroids();
    this.createShip();
    this.createControls();

    this.deadZoneGuide = this.add.graphics().setScrollFactor(0).setDepth(50).setVisible(false);
    this.applyDebug(Boolean(this.registry.get(REGISTRY_KEYS.debug)));
    this.updateCamera(1);

    if (!this.scene.isActive(SCENES.hud)) this.scene.launch(SCENES.hud);
    this.installDebugHook();
  }

  override update(time: number, deltaMs: number): void {
    if (this.run.status === 'paused') return;
    const dt = Math.min(deltaMs / 1000, tuning.maxFrameDeltaSeconds);

    if (this.run.status === 'countdown') this.advanceCountdown(dt);
    const flying = this.run.status === 'playing';
    // Hazards are frozen until "GO", so every attempt starts from the same layout.
    if (flying) this.levelSeconds += dt;
    this.moveAsteroids(dt);

    const input = flying ? this.readFlightInput() : NO_INPUT;
    if (flying) this.stepShip(input, dt);

    // Step Arcade Physics ourselves so it uses exactly the same dt as the flight model.
    this.physics.world.update(time, dt * 1000);

    if (this.run.status === 'playing') {
      this.resolveBounds();
      this.run.elapsedMs += dt * 1000;
      if (this.run.countdown === 0 && this.run.elapsedMs >= tuning.goDisplayMs) {
        this.run.countdown = null;
      }
    }

    this.updateShipVisuals(input, dt);
    this.updateCamera(dt);
    this.publishTelemetry(input);
  }

  private advanceCountdown(dt: number): void {
    this.countdownMs += dt * 1000;
    const step = Math.floor(this.countdownMs / tuning.countdownStepMs);
    if (step >= 3) {
      this.run.status = 'playing';
      this.run.countdown = 0; // "GO!"
    } else {
      this.run.countdown = 3 - step;
    }
  }

  // ── Setup ──────────────────────────────────────────────────────────────────

  private createBackground(): void {
    const { width } = this.level;
    const groundY = LEVEL_GROUND_Y;
    const rand = seededRandom(1234);
    // Three parallax star layers: far (slow, dim, small) to near (fast, bright, larger).
    const layers = [
      { factor: 0.12, count: 160, size: [0.6, 1.3], alpha: [0.25, 0.55] },
      { factor: 0.35, count: 120, size: [1.0, 1.8], alpha: [0.4, 0.75] },
      { factor: 0.7, count: 70, size: [1.6, 2.6], alpha: [0.6, 1.0] },
    ] as const;
    for (const layer of layers) {
      const layerWidth = GAME_WIDTH + (width - GAME_WIDTH) * layer.factor + 200;
      const g = this.add.graphics().setScrollFactor(layer.factor, 1);
      for (let i = 0; i < layer.count; i++) {
        const size = layer.size[0] + rand() * (layer.size[1] - layer.size[0]);
        g.fillStyle(0xffffff, layer.alpha[0] + rand() * (layer.alpha[1] - layer.alpha[0]));
        g.fillCircle(rand() * layerWidth, rand() * (groundY - 20), size);
      }
    }

    // Atmospheric glow above the horizon, in the planet's primary colour.
    const glow = this.add.graphics().setScrollFactor(0, 1);
    const colour = hexToColour(getPlanetPalette(this.levelPlanet).primary);
    glow.fillGradientStyle(colour, colour, colour, colour, 0, 0, 0.28, 0.28);
    glow.fillRect(0, groundY - 260, GAME_WIDTH, 260);
  }

  private createGround(): void {
    const { width } = this.level;
    const groundY = LEVEL_GROUND_Y;
    const surface = hexToColour(getPlanetPalette(this.levelPlanet).secondary);
    const g = this.add.graphics();
    g.fillStyle(shadeColour(surface, 0.55));
    g.fillRect(0, groundY, width, LEVEL_HEIGHT - groundY);
    g.fillStyle(surface);
    g.fillRect(0, groundY, width, 6);
    const rand = seededRandom(99);
    g.fillStyle(0x000000, 0.18);
    for (let x = 40; x < width; x += 90 + rand() * 120) {
      g.fillEllipse(x, groundY + 22 + rand() * 40, 20 + rand() * 50, 6 + rand() * 8);
    }
  }

  private createFinishGate(): void {
    const { finish } = this.level;
    const groundY = LEVEL_GROUND_Y;
    const centerX = finish.x + finish.width / 2;
    this.gateField = this.add
      .rectangle(centerX, groundY / 2, finish.width, groundY, 0x7ef9ff, 0.16)
      .setDepth(1);
    this.tweens.add({
      targets: this.gateField,
      fillAlpha: 0.32,
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    const posts = this.add.graphics().setDepth(2);
    posts.fillStyle(0x7ef9ff);
    posts.fillRect(finish.x - 6, 0, 8, groundY);
    posts.fillRect(finish.x + finish.width - 2, 0, 8, groundY);
    for (let y = 30; y < groundY; y += 80) {
      posts.fillStyle(0xffffff, 0.5);
      posts.fillTriangle(centerX - 14, y, centerX - 14, y + 28, centerX + 12, y + 14);
    }
    this.add
      .text(finish.x - 24, 90, 'FINISH', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '40px',
        fontStyle: 'bold',
        color: '#7ef9ff',
      })
      .setOrigin(1, 0.5)
      .setDepth(2);

    const zone = this.add.zone(centerX, groundY / 2, finish.width, groundY);
    this.physics.add.existing(zone, true);
    this.finishZone = zone;
  }

  private createCoins(): void {
    this.coins = this.physics.add.staticGroup();
    const textureSize = COIN_RADIUS * 2 + 4;
    const hitRadius = COIN_RADIUS * tuning.coinHitboxScale;
    for (const spawn of this.level.coins) {
      const coin = this.coins.create(spawn.x, spawn.y, TEXTURES.coin) as StaticImage;
      coin.setData('id', spawn.id);
      coin.body.setCircle(hitRadius, textureSize / 2 - hitRadius, textureSize / 2 - hitRadius);
      // "Spinning" coin: squash horizontally. Visual only (the static body is unaffected).
      this.tweens.add({
        targets: coin,
        scaleX: 0.25,
        duration: 600 + (spawn.x % 7) * 40,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private createAsteroids(): void {
    for (const spawn of this.level.asteroids) {
      const start = spawn.patrol ? patrolPosition(spawn.patrol, 0) : { x: spawn.x, y: spawn.y };
      const image = this.physics.add.image(start.x, start.y, asteroidTextureKey(spawn));
      const hitRadius = spawn.radius * tuning.asteroidHitboxScale;
      const half = image.width / 2;
      image.body.setCircle(hitRadius, half - hitRadius, half - hitRadius);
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
      .image(start.x, start.y, TEXTURES.flame)
      .setOrigin(0.5, 0)
      .setVisible(false);
    this.booster = this.add.image(start.x, start.y, TEXTURES.booster).setVisible(false);
    this.ship = this.physics.add.image(start.x, start.y, TEXTURES.ship).setDepth(10);
    this.flame.setDepth(9);
    this.booster.setDepth(9);

    const r = tuning.shipHitboxRadius;
    this.ship.body.setCircle(r, SHIP_SIZE.width / 2 - r, SHIP_SIZE.height / 2 - r);
    this.ship.body.setAllowGravity(false);
    this.ship.body.setCollideWorldBounds(true);
    this.ship.body.setBounce(0, 0);

    this.physics.add.overlap(this.ship, this.coins, (_ship, coin) => {
      this.collectCoin(coin as StaticImage);
    });
    this.physics.add.overlap(
      this.ship,
      this.asteroids.map((a) => a.image),
      () => this.crash(),
    );
    this.physics.add.overlap(this.ship, this.finishZone, () => this.complete());
  }

  private createControls(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error('Keyboard input is not available');
    const K = Phaser.Input.Keyboard.KeyCodes;
    // Held keys are polled each frame (flight).
    this.controls = {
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
    onPress('P', () => this.togglePause());
    onPress('ESC', () => this.togglePause());
    if (import.meta.env.DEV) {
      onPress('BACKTICK', () => this.toggleDebug());
      PLANET_KEYS.forEach((keyName, index) => {
        const planet = SOLAR_PLANETS[index];
        if (planet) onPress(keyName, () => this.selectGravity(planet.id));
      });
      onPress('ZERO', () => this.selectGravity(undefined));
    }
  }

  // ── Per-frame logic ────────────────────────────────────────────────────────

  private toggleDebug(): void {
    const next = !this.registry.get(REGISTRY_KEYS.debug);
    this.registry.set(REGISTRY_KEYS.debug, next);
    this.applyDebug(next);
  }

  /** Dev tool: restart the level under another planet's gravity (undefined = the level's own). */
  selectGravity(planetId: string | undefined): void {
    if (this.runEnded()) return;
    this.registry.set(REGISTRY_KEYS.gravityOverride, planetId);
    this.scene.restart();
  }

  private runEnded(): boolean {
    return this.run.status === 'crashed' || this.run.status === 'complete';
  }

  private togglePause(): void {
    if (this.run.status === 'paused') {
      this.run.status = this.statusBeforePause;
      this.tweens.resumeAll();
      this.time.paused = false;
    } else if (this.run.status === 'countdown' || this.run.status === 'playing') {
      this.statusBeforePause = this.run.status;
      this.run.status = 'paused';
      this.tweens.pauseAll();
      this.time.paused = true;
    }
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
    // Arcade integrates position as velocity × dt, so passing displacement ÷ dt makes it move by
    // exactly the analytic displacement (frame-rate independent positions, not just velocities).
    this.ship.body.setVelocity(result.displacement.x / dt, result.displacement.y / dt);
    if (input.horizontal !== 0) this.facing = input.horizontal;
  }

  /** Zero the velocity component pushing into a world bound (ceiling, walls, ground). */
  private resolveBounds(): void {
    const blocked = this.ship.body.blocked;
    if (blocked.down && this.velocity.y > 0) this.velocity.y = 0;
    if (blocked.up && this.velocity.y < 0) this.velocity.y = 0;
    if (blocked.left && this.velocity.x < 0) this.velocity.x = 0;
    if (blocked.right && this.velocity.x > 0) this.velocity.x = 0;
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

  private updateShipVisuals(input: FlightInput, dt: number): void {
    const ship = this.ship;
    const flying = ship.visible && this.run.status !== 'complete';

    const targetTilt = (this.velocity.x / tuning.maxHorizontalSpeed) * tuning.maxTiltDegrees;
    this.tiltDeg += (targetTilt - this.tiltDeg) * (1 - Math.exp(-tuning.tiltResponsiveness * dt));
    ship.setAngle(this.tiltDeg);
    ship.setFlipX(this.facing < 0);

    const rot = ship.rotation;
    const sin = Math.sin(rot);
    const cos = Math.cos(rot);

    // Main flame under the nozzle, pointing "down" relative to the ship.
    const flameOffset = 15;
    this.flame.setVisible(flying && input.thrust);
    if (this.flame.visible) {
      this.flame
        .setPosition(ship.x - sin * flameOffset, ship.y + cos * flameOffset)
        .setRotation(rot)
        .setScale(0.9 + Math.random() * 0.15, 0.8 + Math.random() * 0.35);
    }

    // Rear booster while steering.
    const rearOffset = SHIP_SIZE.width / 2 - 8; // overlap the hull slightly (drawn behind it)
    this.booster.setVisible(flying && input.horizontal !== 0);
    if (this.booster.visible) {
      const lx = -rearOffset * this.facing;
      const ly = 2;
      this.booster
        .setPosition(ship.x + lx * cos - ly * sin, ship.y + lx * sin + ly * cos)
        .setRotation(rot)
        .setFlipX(this.facing < 0)
        .setOrigin(this.facing > 0 ? 1 : 0, 0.5)
        .setScale(0.85 + Math.random() * 0.3, 1);
    }
  }

  private updateCamera(dt: number): void {
    const cam = this.cameras.main;
    const target = lookAheadTarget(
      this.ship.x,
      this.velocity.x,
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
      this.level.tutorialPrompts?.find((p) => x >= p.fromX && x < p.toX)?.text ?? null;
    this.run.coinsCollected = this.coinTracker.collected;
    this.run.cameraScrollX = this.cameras.main.scrollX;
    this.run.ship = {
      x: this.ship.x,
      y: this.ship.y,
      vx: this.velocity.x,
      vy: this.velocity.y,
      onGround: this.onGround,
      thrusting: input.thrust,
    };
  }

  // ── Events ─────────────────────────────────────────────────────────────────

  private collectCoin(coin: StaticImage): void {
    const id = coin.getData('id') as string;
    if (!this.coinTracker.collect(id)) return;
    coin.disableBody(false, false);
    this.tweens.killTweensOf(coin);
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
    this.burst(coin.x, coin.y, 0xffd23f, 6, 50, 300);
  }

  private crash(): void {
    if (this.run.status !== 'playing') return;
    this.run.status = 'crashed';
    this.run.countdown = null;
    const { x, y } = this.ship;
    this.ship.disableBody(true, true);
    this.flame.setVisible(false);
    this.booster.setVisible(false);

    this.burst(x, y, 0xffa94d, 22, 170, 750);
    this.burst(x, y, 0xffffff, 10, 90, 450);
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
    this.cameras.main.shake(tuning.crashShakeDurationMs, tuning.crashShakeIntensity);
    this.time.delayedCall(tuning.crashOverlayDelayMs, () => this.report());
  }

  private complete(): void {
    if (this.run.status !== 'playing') return;
    this.run.status = 'complete';
    this.run.countdown = null;
    this.velocity = { x: 0, y: 0 };
    this.ship.body.setVelocity(0, 0);
    this.ship.body.enable = false;
    this.tweens.add({
      targets: this.gateField,
      fillAlpha: 0.7,
      duration: 150,
      yoyo: true,
      repeat: 2,
    });
    this.burst(this.ship.x, this.ship.y, 0x7ef9ff, 16, 120, 600);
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
    };
    this.launch.onRunFinished(report);
  }

  /** Simple shape-based particle burst (no particle emitter needed). */
  private burst(
    x: number,
    y: number,
    colour: number,
    count: number,
    distance: number,
    duration: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = distance * (0.4 + Math.random() * 0.6);
      const spark = this.add
        .image(x, y, TEXTURES.spark)
        .setTint(colour)
        .setScale(0.6 + Math.random() * 1.2)
        .setDepth(21);
      this.tweens.add({
        targets: spark,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.1,
        duration: duration * (0.7 + Math.random() * 0.3),
        ease: 'Cubic.easeOut',
        onComplete: () => spark.destroy(),
      });
    }
  }

  // ── Dev tools ──────────────────────────────────────────────────────────────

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
      vx: this.velocity.x,
      vy: this.velocity.y,
      coins: this.coinTracker.collected,
      elapsedMs: this.run.elapsedMs,
      cameraScrollX: this.cameras.main.scrollX,
    });
    const teleport = (x: number, y: number) => {
      this.velocity = { x: 0, y: 0 };
      this.ship.body.reset(x, y);
    };
    const layout = () => ({
      coins: this.level.coins.map(({ id, x, y }) => ({ id, x, y })),
      finish: { ...this.level.finish },
      minPlausibleTimeSeconds: this.level.minPlausibleTimeSeconds,
    });
    const hook = { ready: true, snapshot, layout, teleport };
    window.__SPACE_MISSION_DEBUG__ = hook;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (window.__SPACE_MISSION_DEBUG__ === hook) delete window.__SPACE_MISSION_DEBUG__;
    });
  }
}
