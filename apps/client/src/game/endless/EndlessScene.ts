import Phaser from 'phaser';
import {
  COIN_RADIUS,
  dustDensityAt,
  ENDLESS,
  generateSegment,
  getPlanetById,
  getPlanetPalette,
  LEVEL_GROUND_Y,
  patrolPosition,
  scrollDistanceAt,
  scrollSpeedAt,
  secondsToScroll,
  stepDrift,
  wellCentre,
  windAt,
  zonePlan,
  type AsteroidSpawn,
  type EndlessSegment,
  type Hazard,
  type Planet,
  type Vec2,
} from '@space-mission/shared';
import { BACKDROPS } from '../../art/backdrops';
import { audio } from '../../audio/audioManager';
import { gameSettings } from '../../settings/gameSettings';
import { hexToColour } from '../colours';
import { GAME_WIDTH } from '../constants';
import { magnetStep } from '../logic/coinMagnet';
import { stepFlight, type FlightInput } from '../logic/flightModel';
import { hazardWarning } from '../logic/hazardWarning';
import { PauseController, watchPauseEvents } from '../pause';
import { onSceneEnd } from '../sceneLifecycle';
import { BackdropLayers } from '../scenes/backdrop';
import { DarknessLayer } from '../scenes/darknessLayer';
import { HazardLayer } from '../scenes/hazardLayer';
import {
  ANIMS,
  ATLAS,
  COIN_FRAME,
  ensureCanvasTexture,
  ensureTextures,
  FRAMES,
  OBSTACLE_FRAME,
  obstacleFrame,
  SHIP_SIZE,
} from '../textures';
import { tuning } from '../tuning';
import { EndlessGround } from './endlessGround';
import {
  createEndlessRunState,
  ENDLESS_REGISTRY,
  type EndlessLaunch,
  type EndlessRunState,
} from './endlessLaunch';
import {
  BestPassTracker,
  bestMarkerX,
  DESPAWN_BEHIND_PX,
  EDGES,
  edgeAdjustedSpeed,
  EndlessRunTracker,
  SegmentWindow,
  zoneBanner,
} from './endlessLogic';

export const ENDLESS_SCENES = { play: 'EndlessScene', hud: 'EndlessHudScene' } as const;

type DynamicImage = Phaser.Types.Physics.Arcade.ImageWithDynamicBody;

interface Controls {
  up: Phaser.Input.Keyboard.Key;
  w: Phaser.Input.Keyboard.Key;
  space: Phaser.Input.Keyboard.Key;
  left: Phaser.Input.Keyboard.Key;
  a: Phaser.Input.Keyboard.Key;
  right: Phaser.Input.Keyboard.Key;
  d: Phaser.Input.Keyboard.Key;
}

interface LiveRock {
  spawn: AsteroidSpawn;
  image: DynamicImage;
  /** Rightmost point it can reach: released once that is off screen on the left. */
  maxX: number;
}

interface LiveCoin {
  image: DynamicImage;
  zone: number;
}

interface LiveShield {
  image: Phaser.GameObjects.Image;
}

interface ZoneVisual {
  zone: number;
  backdrop: BackdropLayers;
  ground: EndlessGround;
  background: number;
}

const NO_INPUT: FlightInput = { thrust: false, horizontal: 0 };
const OBSTACLE_PAINTED_RADIUS = OBSTACLE_FRAME / 2 - 3;
const DEPTH = { marker: 3, coin: 9, obstacle: 9, flame: 9.5, ship: 10, shield: 10.5 } as const;
/** Crossfade between zone backdrops, s. */
const CROSSFADE_SECONDS = 2;
/** The next zone's backdrop is built this long after the previous fade ends (in the breather). */
const PREPARE_DELAY_SECONDS = 0.6;
const BANNER_MS = 4200;
/** A used shield leaves the ship blinking and safe this long, s. */
const SHIELD_SAFE_SECONDS = 1.2;
/** The levels' typical width: zone backdrops scroll their far layers as if a zone were this long. */
const PARALLAX_REFERENCE_PX = 7000;

function planetFor(id: string): Planet {
  const planet = getPlanetById(id);
  if (!planet) throw new Error(`No planet "${id}"`);
  return planet;
}

/**
 * Deep Space Run: one long auto-scrolling flight with the campaign's flight model, Earth gravity
 * and one life. The course comes from the shared seeded generator, segment by segment, and is
 * removed again once it has scrolled off on the left (rocks and coins are pooled). Zone backdrops
 * crossfade at each border; at most two exist at a time.
 */
export class EndlessScene extends Phaser.Scene {
  private launch!: EndlessLaunch;
  private run!: EndlessRunState;
  private pause!: PauseController;
  private tracker!: EndlessRunTracker;
  private window!: SegmentWindow;
  private best!: BestPassTracker;
  private gravity = 1;
  private seed = 0;
  private devUsed = false;
  private godMode = false;
  private timeScale = 1;

  private runSeconds = 0;
  private countdownMs = 0;
  private reported = false;
  private scrollX = 0;
  private lastScrollX = 0;

  private ship!: DynamicImage;
  private flame!: Phaser.GameObjects.Sprite;
  private booster!: Phaser.GameObjects.Sprite;
  private shieldRing!: Phaser.GameObjects.Arc;
  private controls!: Controls;
  private velocity: Vec2 = { x: 0, y: 0 };
  private drift: Vec2 = { x: 0, y: 0 };
  private onGround = true;
  private tiltDeg = 0;
  private facing: 1 | -1 = 1;
  private thrustSounding = false;
  private shieldHeld = false;
  private safeUntil = 0;

  private rockGroup!: Phaser.Physics.Arcade.Group;
  private coinGroup!: Phaser.Physics.Arcade.Group;
  private rocks: LiveRock[] = [];
  private coins: LiveCoin[] = [];
  private shields: LiveShield[] = [];
  private rockPool: DynamicImage[] = [];
  private coinPool: DynamicImage[] = [];
  /** Hazards of the live segments (one array, shared with the darkness layer and the wind). */
  private readonly hazards: Hazard[] = [];
  private hazardLayers = new Map<number, HazardLayer>();
  private darkness!: DarknessLayer;

  private visual!: ZoneVisual;
  private nextVisual: ZoneVisual | null = null;
  private fading: { from: ZoneVisual; t: number } | null = null;
  private prepareAt = 0;
  /** World x of the "Your best" line (null: none this run). */
  private bestLineX: number | null = null;

  constructor() {
    super(ENDLESS_SCENES.play);
  }

  init(): void {
    this.launch = this.registry.get(ENDLESS_REGISTRY.launch) as EndlessLaunch;
    this.seed = this.launch.nextSeed() >>> 0;
    const dev = import.meta.env.DEV ? this.launch.dev : undefined;
    this.godMode = import.meta.env.DEV && dev?.godMode === true;
    this.timeScale = import.meta.env.DEV ? Math.max(1, Math.min(8, dev?.timeScale ?? 1)) : 1;
    const startZone = import.meta.env.DEV ? Math.max(0, dev?.startZone ?? 0) : 0;
    this.devUsed = this.godMode || this.timeScale !== 1 || startZone > 0;

    this.run = createEndlessRunState();
    this.run.godMode = this.godMode;
    this.registry.set(ENDLESS_REGISTRY.run, this.run);
    this.pause = new PauseController({
      getStatus: () => this.run.status,
      setStatus: (status) => {
        if (status !== 'complete') this.run.status = status;
      },
      freeze: (frozen) => {
        if (frozen) this.tweens.pauseAll();
        else this.tweens.resumeAll();
        this.time.paused = frozen;
      },
    });

    // A dev start zone begins with the scroll already at that zone's border.
    const startPx = startZone > 0 ? zonePlan(startZone).startPx : 0;
    this.runSeconds = startPx > 0 ? secondsToScroll(Math.max(0, startPx - ENDLESS.startX)) : 0;
    this.scrollX = scrollDistanceAt(this.runSeconds);
    this.lastScrollX = this.scrollX;
    this.tracker = new EndlessRunTracker(this.seed, this.scrollX + ENDLESS.startX);
    this.window = new SegmentWindow(this.seed, generateSegment, this.scrollX);
    this.best = new BestPassTracker(this.launch.bestDistanceM());
    this.gravity = planetFor(ENDLESS.gravityPlanetId).gravityMultiplier;

    this.countdownMs = 0;
    this.reported = false;
    this.velocity = { x: 0, y: 0 };
    this.drift = { x: 0, y: 0 };
    this.onGround = true;
    this.tiltDeg = 0;
    this.facing = 1;
    this.thrustSounding = false;
    this.shieldHeld = false;
    this.safeUntil = 0;
    this.rocks = [];
    this.coins = [];
    this.shields = [];
    this.rockPool = [];
    this.coinPool = [];
    this.hazards.length = 0;
    this.hazardLayers = new Map();
    this.nextVisual = null;
    this.fading = null;
    this.prepareAt = 0;
  }

  create(): void {
    ensureTextures(this);
    this.time.paused = false;
    this.tweens.resumeAll();
    this.cameras.main.setScroll(this.scrollX, 0);

    this.visual = this.createZoneVisual(this.tracker.zone);
    this.cameras.main.setBackgroundColor(this.visual.background);
    this.prepareAt = this.runSeconds + PREPARE_DELAY_SECONDS;

    this.rockGroup = this.physics.add.group({ allowGravity: false, immovable: true });
    this.coinGroup = this.physics.add.group({ allowGravity: false, immovable: true });
    this.darkness = new DarknessLayer(this, this.hazards);
    this.createShip();
    this.createBestMarker();
    this.createControls();
    this.updateWorldBounds();
    this.spawnAndDespawn();
    this.run.zoneIndex = this.tracker.zone;
    this.run.zoneName = zonePlan(this.tracker.zone).def.name;

    if (!this.scene.isActive(ENDLESS_SCENES.hud)) this.scene.launch(ENDLESS_SCENES.hud);
    onSceneEnd(this.events, () => {
      audio.setThrust(false);
      // Release the big zone textures (refcounted, see BackdropLayers).
      this.visual.backdrop.destroy();
      this.fading?.from.backdrop.destroy();
      this.nextVisual?.backdrop.destroy();
      for (const layer of this.hazardLayers.values()) layer.destroy();
    });
    watchPauseEvents(this.game.events, this.events, this.pause);
    if (import.meta.env.DEV && this.godMode) this.message('God mode on (G to turn off)', 1800);
    this.installDebugHook();
  }

  override update(time: number, deltaMs: number): void {
    if (this.run.status === 'paused') {
      this.setThrustSound(false);
      return;
    }
    const dt = Math.min(deltaMs / 1000, tuning.maxFrameDeltaSeconds);
    let input = NO_INPUT;
    // Dev time scale: several normal steps per frame (keeps the physics exact).
    for (let i = 0; i < this.timeScale; i++) {
      input = this.step(time, dt);
    }
    this.updateShipVisuals(input, dt);
    this.updateVisuals(dt);
    this.publish();
  }

  /** One simulation step. */
  private step(time: number, dt: number): FlightInput {
    if (this.run.status === 'countdown') this.advanceCountdown(dt);
    const playing = this.run.status === 'playing';
    if (playing) {
      this.runSeconds += dt;
      this.run.elapsedMs += dt * 1000;
      if (this.run.countdown === 0 && this.run.elapsedMs >= tuning.goDisplayMs) {
        this.run.countdown = null;
      }
      this.scrollX = scrollDistanceAt(this.runSeconds);
    }
    this.cameras.main.setScroll(this.scrollX, 0);
    this.updateWorldBounds();
    this.spawnAndDespawn();
    this.moveRocks(dt);

    const input = playing ? this.readInput() : NO_INPUT;
    if (playing) {
      this.stepShip(input, dt);
      this.pullCoins(dt);
    }
    this.physics.world.update(time, dt * 1000);
    if (this.run.status === 'playing') {
      this.resolveBounds();
      const zone = this.tracker.update(this.ship.x);
      if (zone !== null) this.enterZone(zone);
      if (this.best.update(this.tracker.distanceM)) {
        this.message('New best!', 1800);
        audio.play('checkpoint');
      }
    }
    this.setThrustSound(playing && input.thrust);
    if (this.nextVisual === null && this.fading === null && this.runSeconds >= this.prepareAt) {
      this.nextVisual = this.createZoneVisual(this.tracker.zone + 1);
      this.nextVisual.backdrop.setVisible(false);
      this.nextVisual.ground.setVisible(false);
    }
    return input;
  }

  private advanceCountdown(dt: number): void {
    const before = this.run.countdown;
    this.countdownMs += dt * 1000;
    const step = Math.floor(this.countdownMs / tuning.countdownStepMs);
    if (step >= 3) {
      this.run.status = 'playing';
      this.run.countdown = 0;
    } else {
      this.run.countdown = 3 - step;
    }
    if (this.run.countdown !== before) audio.play(this.run.countdown === 0 ? 'go' : 'countdown');
  }

  // ── Course ─────────────────────────────────────────────────────────────────

  private spawnAndDespawn(): void {
    const { spawn, despawn } = this.window.update(this.scrollX, GAME_WIDTH);
    for (const segment of spawn) this.spawnSegment(segment);
    for (const segment of despawn) this.despawnSegment(segment);
    const behind = this.scrollX - DESPAWN_BEHIND_PX;
    this.rocks = this.rocks.filter((rock) => {
      if (rock.maxX >= behind) return true;
      rock.image.disableBody(true, true);
      this.rockPool.push(rock.image);
      return false;
    });
    this.coins = this.coins.filter((coin) => {
      if (coin.image.active && coin.image.x >= behind) return true;
      this.releaseCoin(coin.image);
      return false;
    });
    this.shields = this.shields.filter((shield) => {
      if (shield.image.active && shield.image.x >= behind) return true;
      shield.image.destroy();
      return false;
    });
  }

  private spawnSegment(segment: EndlessSegment): void {
    for (const spawn of segment.asteroids) this.acquireRock(spawn);
    for (const coin of segment.coins) this.acquireCoin(coin.x, coin.y, segment.zoneIndex);
    for (const shield of segment.shields) {
      const key = ensureCanvasTexture(this, 'endless-shield', 56, 56, paintShield);
      const image = this.add.image(shield.x, shield.y, key).setDepth(DEPTH.coin);
      this.tweens.add({ targets: image, scale: 1.15, duration: 600, yoyo: true, repeat: -1 });
      this.shields.push({ image });
    }
    if (segment.hazards.length > 0) {
      this.hazards.push(...segment.hazards);
      const def = zonePlan(segment.zoneIndex).def;
      const planet = planetFor(def.backdropPlanetId);
      const near = BACKDROPS[def.backdropPlanetId]?.nearColour ?? '#ffffff';
      this.hazardLayers.set(
        segment.index,
        new HazardLayer(this, segment.hazards, getPlanetPalette(planet).secondary, near),
      );
    }
  }

  private despawnSegment(segment: EndlessSegment): void {
    if (segment.hazards.length === 0) return;
    const ids = new Set(segment.hazards.map((h) => h.id));
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      if (ids.has(this.hazards[i]?.id ?? '')) this.hazards.splice(i, 1);
    }
    this.hazardLayers.get(segment.index)?.destroy();
    this.hazardLayers.delete(segment.index);
  }

  private acquireRock(spawn: AsteroidSpawn): void {
    const start = spawn.patrol ? patrolPosition(spawn.patrol, this.runSeconds) : spawn;
    let image = this.rockPool.pop();
    if (image) {
      image.enableBody(true, start.x, start.y, true, true);
      image.setTexture(ATLAS, obstacleFrame(spawn));
    } else {
      image = this.physics.add.image(start.x, start.y, ATLAS, obstacleFrame(spawn));
      this.rockGroup.add(image);
    }
    const scale = spawn.radius / OBSTACLE_PAINTED_RADIUS;
    image
      .setScale(scale)
      .setDepth(DEPTH.obstacle)
      .setAngle(spawn.x % 360);
    const frameRadius = (spawn.radius * tuning.asteroidHitboxScale) / scale;
    const offset = OBSTACLE_FRAME / 2 - frameRadius;
    image.body.setCircle(frameRadius, offset, offset);
    image.body.setAllowGravity(false);
    image.body.setImmovable(true);
    image.body.moves = false;
    const xs = (spawn.patrol?.points ?? [spawn]).map((p) => p.x);
    this.rocks.push({ spawn, image, maxX: Math.max(...xs) + spawn.radius });
  }

  private acquireCoin(x: number, y: number, zone: number): void {
    let image = this.coinPool.pop();
    if (image) {
      image.enableBody(true, x, y, true, true);
      image.setScale(1).setAlpha(1);
    } else {
      image = this.physics.add.image(x, y, ATLAS, 'coin-0');
      this.coinGroup.add(image);
      const r = COIN_RADIUS * tuning.coinHitboxScale;
      image.body.setCircle(r, COIN_FRAME / 2 - r, COIN_FRAME / 2 - r);
    }
    image.setDepth(DEPTH.coin);
    image.body.setAllowGravity(false);
    image.body.moves = false;
    this.coins.push({ image, zone });
  }

  private releaseCoin(image: DynamicImage): void {
    this.tweens.killTweensOf(image);
    image.disableBody(true, true);
    this.coinPool.push(image);
  }

  private moveRocks(dt: number): void {
    const moving = this.run.status === 'playing';
    for (const { spawn, image } of this.rocks) {
      if (spawn.patrol && moving) {
        const p = patrolPosition(spawn.patrol, this.runSeconds);
        image.setPosition(p.x, p.y);
      }
      if (spawn.spinDegPerSec !== 0) image.angle += spawn.spinDegPerSec * dt;
    }
    // Coins spin by hand (pooled images, no per-coin animation to restart).
    const frame = Math.floor(this.runSeconds * 14);
    for (const coin of this.coins) {
      const image = coin.image;
      // Staggered by position, like the levels' coins (startFrame = x mod 12).
      if (image.body.enable) image.setFrame(`coin-${(frame + Math.floor(image.x)) % 12}`);
    }
  }

  // ── Ship ───────────────────────────────────────────────────────────────────

  private createShip(): void {
    const x = this.scrollX + ENDLESS.startX;
    const y = ENDLESS.startY;
    this.flame = this.add
      .sprite(x, y, ATLAS, 'flame-0')
      .setOrigin(0.5, 0)
      .setVisible(false)
      .setScale(tuning.shipScale)
      .setDepth(DEPTH.flame)
      .play(ANIMS.flame);
    this.booster = this.add
      .sprite(x, y, ATLAS, 'booster-0')
      .setVisible(false)
      .setScale(tuning.shipScale)
      .setDepth(DEPTH.flame)
      .play(ANIMS.booster);
    this.ship = this.physics.add
      .image(x, y, ATLAS, FRAMES.ship)
      .setScale(tuning.shipScale)
      .setDepth(DEPTH.ship);
    const r = tuning.shipHitboxRadius / tuning.shipScale;
    this.ship.body.setCircle(r, SHIP_SIZE.width / 2 - r, SHIP_SIZE.height / 2 - r);
    this.ship.body.setAllowGravity(false);
    this.ship.body.setCollideWorldBounds(true);
    this.ship.body.setBounce(0, 0);
    this.shieldRing = this.add
      .circle(x, y, 34)
      .setStrokeStyle(3, 0x6ad1ff, 0.9)
      .setDepth(DEPTH.shield)
      .setVisible(false);
    this.shieldRing.isFilled = false;

    this.physics.add.overlap(this.ship, this.rockGroup, () => this.hit());
    this.physics.add.overlap(this.ship, this.coinGroup, (_ship, coin) =>
      this.collectCoin(coin as DynamicImage),
    );
  }

  private createBestMarker(): void {
    const x = bestMarkerX(this.launch.bestDistanceM());
    this.bestLineX = null;
    if (x === null || x < this.scrollX + ENDLESS.startX) return;
    this.bestLineX = x;
    this.add
      .rectangle(x, LEVEL_GROUND_Y / 2, 6, LEVEL_GROUND_Y, 0x7ef9ff, 0.16)
      .setDepth(DEPTH.marker);
    this.add
      .text(x, 196, 'Your best', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#7ef9ff',
      })
      .setOrigin(0.5)
      .setAlpha(0.7)
      .setDepth(DEPTH.marker);
  }

  private createControls(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error('Keyboard input is not available');
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.controls = {
      up: keyboard.addKey(K.UP),
      w: keyboard.addKey(K.W),
      space: keyboard.addKey(K.SPACE),
      left: keyboard.addKey(K.LEFT),
      a: keyboard.addKey(K.A),
      right: keyboard.addKey(K.RIGHT),
      d: keyboard.addKey(K.D),
    };
    // Same one-shot key handling as the levels (see FlightScene.createControls).
    const handled = new WeakSet<KeyboardEvent>();
    const onPress = (keyName: string, action: () => void) => {
      keyboard.on(`keydown-${keyName}`, (event: KeyboardEvent) => {
        if (event.repeat || handled.has(event)) return;
        handled.add(event);
        action();
      });
    };
    // R restarts mid-run; once the run has ended, the React results screen owns R / Enter / Esc.
    onPress('R', () => {
      if (this.run.status !== 'crashed') this.scene.restart();
    });
    onPress('P', () => this.pause.toggle());
    onPress('ESC', () => this.pause.toggle());
    if (import.meta.env.DEV) {
      onPress('G', () => this.devGodMode(!this.godMode));
    }
  }

  private readInput(): FlightInput {
    const c = this.controls;
    const thrust = c.up.isDown || c.w.isDown || c.space.isDown;
    const left = c.left.isDown || c.a.isDown;
    const right = c.right.isDown || c.d.isDown;
    return { thrust, horizontal: left === right ? 0 : right ? 1 : -1 };
  }

  private stepShip(input: FlightInput, dt: number): void {
    const result = stepFlight(this.velocity, input, this.gravity, dt, tuning, this.onGround);
    this.velocity = result.velocity;
    const push = windAt(this.hazards, this.ship.x, this.ship.y, this.runSeconds);
    const drift = stepDrift(this.drift, push, tuning.windDriftDamping, dt);
    this.drift = drift.drift;
    let vx = (result.displacement.x + drift.displacement.x) / dt;
    // The screen edges: eased forward near the left wall, eased back near the right limit.
    const adjusted = edgeAdjustedSpeed(
      vx,
      this.ship.x,
      this.scrollX,
      scrollSpeedAt(this.scrollX),
      GAME_WIDTH,
    );
    if (adjusted !== vx) {
      this.velocity.x += adjusted - vx;
      vx = adjusted;
    }
    this.ship.body.setVelocity(vx, (result.displacement.y + drift.displacement.y) / dt);
    if (input.horizontal !== 0) this.facing = input.horizontal;
  }

  private updateWorldBounds(): void {
    this.physics.world.setBounds(
      this.scrollX + EDGES.leftWall,
      0,
      GAME_WIDTH - EDGES.leftWall - EDGES.rightMargin,
      LEVEL_GROUND_Y,
    );
  }

  /** Zero the velocity pushing into a bound (ceiling, floor, the screen edges). */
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

  private pullCoins(dt: number): void {
    const ship = { x: this.ship.x, y: this.ship.y };
    for (const coin of this.coins) {
      const image = coin.image;
      if (!image.body.enable) continue;
      const next = magnetStep(image, ship, dt, tuning);
      if (next.x !== image.x || next.y !== image.y) image.setPosition(next.x, next.y);
    }
    for (const shield of this.shields) {
      if (!shield.image.active) continue;
      if (Math.hypot(shield.image.x - ship.x, shield.image.y - ship.y) < 40)
        this.takeShield(shield);
    }
  }

  private setThrustSound(on: boolean): void {
    if (on === this.thrustSounding) return;
    this.thrustSounding = on;
    audio.setThrust(on);
  }

  private updateShipVisuals(input: FlightInput, dt: number): void {
    const ship = this.ship;
    const flying = ship.visible;
    const vx = this.velocity.x + this.drift.x;
    const targetTilt = (vx / tuning.maxHorizontalSpeed) * tuning.maxTiltDegrees;
    this.tiltDeg += (targetTilt - this.tiltDeg) * (1 - Math.exp(-tuning.tiltResponsiveness * dt));
    ship.setAngle(this.tiltDeg);
    ship.setFlipX(this.facing < 0);
    const safe = this.runSeconds < this.safeUntil;
    ship.setAlpha(safe ? 0.45 + 0.4 * Math.sin(this.runSeconds * 30) : 1);
    const rot = ship.rotation;
    const sin = Math.sin(rot);
    const cos = Math.cos(rot);
    const thrusting = flying && input.thrust && this.run.status === 'playing';
    this.flame.setVisible(thrusting);
    if (thrusting) {
      const offset = 14 * tuning.shipScale;
      this.flame.setPosition(ship.x - sin * offset, ship.y + cos * offset).setRotation(rot);
    }
    const steering = flying && input.horizontal !== 0 && this.run.status === 'playing';
    this.booster.setVisible(steering);
    if (steering) {
      const rear = (SHIP_SIZE.width / 2 - 8) * tuning.shipScale;
      const lx = -rear * this.facing;
      const ly = 2 * tuning.shipScale;
      this.booster
        .setPosition(ship.x + lx * cos - ly * sin, ship.y + lx * sin + ly * cos)
        .setRotation(rot)
        .setFlipX(this.facing < 0)
        .setOrigin(this.facing > 0 ? 1 : 0, 0.5);
    }
    this.shieldRing.setVisible(flying && this.shieldHeld).setPosition(ship.x, ship.y);
  }

  // ── Zones ──────────────────────────────────────────────────────────────────

  private createZoneVisual(zone: number): ZoneVisual {
    const plan = zonePlan(zone);
    const planet = planetFor(plan.def.backdropPlanetId);
    const palette = getPlanetPalette(planet);
    const length = plan.endPx - plan.startPx;
    const backdrop = new BackdropLayers(
      this,
      plan.def.backdropPlanetId,
      length,
      hexToColour(palette.primary),
      {
        parallaxScale: Math.max(0.25, Math.min(1, PARALLAX_REFERENCE_PX / length)),
        // The camera's scroll when the ship crosses into the zone (about a third of a screen in).
        originScrollX: Math.max(0, plan.startPx - 500),
      },
    );
    const ground = new EndlessGround(this, plan.def.backdropPlanetId);
    return { zone, backdrop, ground, background: hexToColour(palette.background) };
  }

  private enterZone(zone: number): void {
    const banner = zoneBanner(zone);
    this.run.banner = banner;
    this.run.bannerUntilMs = this.run.elapsedMs + BANNER_MS;
    this.run.zoneIndex = zone;
    this.run.zoneName = zonePlan(zone).def.name;
    audio.play(banner.extra ? 'unlock' : 'checkpoint');
    if (banner.extra?.startsWith('Warp') && !gameSettings.get().reducedMotion) {
      this.cameras.main.flash(500, 180, 230, 255);
    }
    // Start the crossfade (build the next backdrop now if it isn't ready, e.g. at a high dev
    // time scale); a fade still running jumps to its end first.
    if (this.fading) this.finishFade();
    const next =
      this.nextVisual && this.nextVisual.zone === zone
        ? this.nextVisual
        : this.createZoneVisual(zone);
    if (this.nextVisual && this.nextVisual !== next) this.destroyVisual(this.nextVisual);
    this.nextVisual = null;
    next.backdrop.setVisible(true);
    next.ground.setVisible(true);
    next.backdrop.setAlpha(0);
    next.ground.setAlpha(0);
    this.fading = { from: this.visual, t: 0 };
    this.visual = next;
  }

  private finishFade(): void {
    if (!this.fading) return;
    this.destroyVisual(this.fading.from);
    this.fading = null;
    this.visual.backdrop.setAlpha(1);
    this.visual.ground.setAlpha(1);
    this.cameras.main.setBackgroundColor(this.visual.background);
    this.prepareAt = this.runSeconds + PREPARE_DELAY_SECONDS;
  }

  private destroyVisual(visual: ZoneVisual): void {
    visual.backdrop.destroy();
    visual.ground.destroy();
  }

  private updateVisuals(dt: number): void {
    const scrollDelta = this.scrollX - this.lastScrollX;
    this.lastScrollX = this.scrollX;
    if (this.fading) {
      this.fading.t = Math.min(1, this.fading.t + dt / CROSSFADE_SECONDS);
      const k = this.fading.t;
      this.fading.from.backdrop.setAlpha(1 - k);
      this.fading.from.ground.setAlpha(1 - k);
      this.visual.backdrop.setAlpha(k);
      this.visual.ground.setAlpha(k);
      const mix = Phaser.Display.Color.Interpolate.ColorWithColor(
        Phaser.Display.Color.ValueToColor(this.fading.from.background),
        Phaser.Display.Color.ValueToColor(this.visual.background),
        100,
        Math.round(k * 100),
      );
      this.cameras.main.setBackgroundColor(Phaser.Display.Color.GetColor(mix.r, mix.g, mix.b));
      this.fading.from.backdrop.update(scrollDelta, dt);
      this.fading.from.ground.update(this.scrollX);
      if (k >= 1) this.finishFade();
    }
    this.visual.backdrop.update(scrollDelta, dt);
    this.visual.ground.update(this.scrollX);
    for (const layer of this.hazardLayers.values()) {
      layer.update(this.runSeconds, dt, this.ship.x, this.ship.y);
    }
    this.updateDarkness();
  }

  private updateDarkness(): void {
    if (!this.hazards.some((h) => h.type === 'dark')) {
      this.darkness.update(this.ship.x, this.ship.y, [], [], []);
      return;
    }
    const obstacles = this.rocks.map(({ spawn, image }) => ({
      x: image.x,
      y: image.y,
      radius: spawn.radius * 0.9,
    }));
    const coins = this.coins
      .filter((c) => c.image.body.enable)
      .map((c) => ({ x: c.image.x, y: c.image.y, radius: 15 }));
    const wells = this.hazards.flatMap((zone) =>
      zone.type === 'well' ? [{ ...wellCentre(zone, this.runSeconds), radius: zone.radius }] : [],
    );
    this.darkness.update(this.ship.x, this.ship.y, obstacles, coins, wells);
  }

  // ── Events ─────────────────────────────────────────────────────────────────

  private collectCoin(image: DynamicImage): void {
    const coin = this.coins.find((c) => c.image === image);
    if (!coin || !image.body.enable || this.run.status !== 'playing') return;
    this.tracker.collect(coin.zone);
    audio.play('coin');
    image.body.enable = false;
    this.tweens.add({
      targets: image,
      scale: 1.8,
      alpha: 0,
      duration: 200,
      onComplete: () => {
        this.coins = this.coins.filter((c) => c !== coin);
        this.releaseCoin(image);
      },
    });
  }

  private takeShield(shield: LiveShield): void {
    if (this.shieldHeld || this.run.status !== 'playing') return;
    this.shieldHeld = true;
    shield.image.setActive(false).setVisible(false);
    this.tweens.killTweensOf(shield.image);
    audio.play('prompt');
    this.message('Shield! It absorbs one hit', 1600);
  }

  private hit(): void {
    if (this.run.status !== 'playing' || this.runSeconds < this.safeUntil) return;
    if (import.meta.env.DEV && this.godMode) return; // dev god mode: fly through anything
    if (this.shieldHeld) {
      this.shieldHeld = false;
      this.safeUntil = this.runSeconds + SHIELD_SAFE_SECONDS;
      audio.play('crash');
      const ring = this.add.circle(this.ship.x, this.ship.y, 34).setStrokeStyle(4, 0x6ad1ff);
      ring.isFilled = false;
      ring.setDepth(21);
      this.tweens.add({
        targets: ring,
        scale: 3,
        alpha: 0,
        duration: 380,
        onComplete: () => ring.destroy(),
      });
      this.message('Shield used', 1200);
      return;
    }
    this.crash();
  }

  private crash(): void {
    const { x, y } = this.ship;
    this.ship.disableBody(true, true);
    this.flame.setVisible(false);
    this.booster.setVisible(false);
    this.shieldRing.setVisible(false);
    this.setThrustSound(false);
    audio.play('crash');
    this.run.status = 'crashed';
    this.run.countdown = null;
    this.burst(x, y, 0xffa94d, 22, 170, 750, FRAMES.dot);
    this.burst(x, y, 0xffffff, 10, 90, 450, FRAMES.sparkle);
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
    this.time.delayedCall(tuning.crashOverlayDelayMs, () => this.report());
  }

  private report(): void {
    if (this.reported) return;
    this.reported = true;
    this.launch.onRunFinished({
      submission: this.tracker.submission(this.runSeconds * 1000),
      coins: this.tracker.coinsTotal,
      distanceM: this.tracker.distanceM,
      furthestZone: this.tracker.zone,
      devUsed: this.devUsed,
    });
  }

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
        duration: duration * (0.7 + Math.random() * 0.3),
        ease: 'Cubic.easeOut',
        onComplete: () => spark.destroy(),
      });
    }
  }

  private message(text: string, ms: number): void {
    this.run.message = text;
    this.run.messageUntilMs = this.run.elapsedMs + ms;
  }

  private publish(): void {
    const run = this.run;
    run.score = this.tracker.score;
    run.distanceM = this.tracker.distanceM;
    run.coins = this.tracker.coinsTotal;
    run.multiplier = this.tracker.multiplier;
    run.shield = this.shieldHeld;
    run.dust = dustDensityAt(this.hazards, this.ship.x);
    run.warning = hazardWarning(this.hazards, this.ship.x);
    if (run.message && run.elapsedMs >= run.messageUntilMs) run.message = null;
    if (run.banner && run.elapsedMs >= run.bannerUntilMs) run.banner = null;
    if (import.meta.env.DEV) {
      run.devLine =
        `seed ${this.seed} · zone ${this.tracker.zone} · ${Math.round(scrollSpeedAt(this.scrollX))} px/s` +
        (this.timeScale > 1 ? ` · ×${this.timeScale}` : '');
    }
  }

  // ── Dev tools ──────────────────────────────────────────────────────────────

  devGodMode(on: boolean): void {
    if (!import.meta.env.DEV) return; // dev tool: compiled out of production builds
    this.godMode = on;
    this.run.godMode = on;
    if (on) this.devUsed = true;
    this.message(on ? 'God mode on' : 'God mode off', 900);
  }

  private installDebugHook(): void {
    if (!import.meta.env.DEV) return;
    const hook = {
      ready: true as const,
      snapshot: () => this.devSnapshot(),
      godMode: (on: boolean) => this.devGodMode(on),
      rocks: () =>
        this.rocks
          .filter((r) => r.image.body.enable)
          .map(({ spawn, image }) => ({ x: image.x, y: image.y, radius: spawn.radius })),
      teleport: (x: number, y: number) => {
        this.velocity = { x: 0, y: 0 };
        this.drift = { x: 0, y: 0 };
        this.ship.body.reset(x, y);
      },
    };
    window.__SPACE_MISSION_ENDLESS__ = hook;
    onSceneEnd(this.events, () => {
      if (window.__SPACE_MISSION_ENDLESS__ === hook) delete window.__SPACE_MISSION_ENDLESS__;
    });
  }

  /** Dev and test hook: live numbers for the smoke and stress tests. */
  devSnapshot(): Record<string, unknown> {
    if (!import.meta.env.DEV) return {};
    return {
      status: this.run.status,
      seed: this.seed,
      x: this.ship.x,
      y: this.ship.y,
      scrollX: this.scrollX,
      runSeconds: this.runSeconds,
      zone: this.tracker.zone,
      score: this.tracker.score,
      distanceM: this.tracker.distanceM,
      coins: this.tracker.coinsTotal,
      banner: this.run.banner?.title ?? null,
      bestLineX: this.bestLineX,
      message: this.run.message,
      shield: this.shieldHeld,
      backdropZone: this.visual.zone,
      backdrops: 1 + (this.nextVisual ? 1 : 0) + (this.fading ? 1 : 0),
      fading: this.fading !== null,
      liveSegments: this.window.size,
      objects: {
        flight: this.children.length,
        hud: this.scene.get(ENDLESS_SCENES.hud).children?.length ?? 0,
        tweens: this.tweens.getTweens().length,
        timers: (this.time as unknown as { _active: unknown[] })._active.length,
        bodies: this.physics.world.bodies.size + this.physics.world.staticBodies.size,
        rocks: this.rocks.length,
        coins: this.coins.length,
        pooledRocks: this.rockPool.length,
        pooledCoins: this.coinPool.length,
        hazardLayers: this.hazardLayers.size,
        textures: this.textures.getTextureKeys().length,
      },
    };
  }
}

declare global {
  interface Window {
    /** Development builds only: Deep Space Run hooks for the smoke and stress tests. */
    __SPACE_MISSION_ENDLESS__?: {
      ready: true;
      snapshot: () => Record<string, unknown>;
      godMode: (on: boolean) => void;
      /** Live obstacles (for scripted crash tests). */
      rocks: () => { x: number; y: number; radius: number }[];
      teleport: (x: number, y: number) => void;
    };
  }
}

/** A round, glowing shield pickup (drawn in code). */
function paintShield(ctx: CanvasRenderingContext2D): void {
  const c = 28;
  const glow = ctx.createRadialGradient(c, c, 0, c, c, c);
  glow.addColorStop(0, 'rgba(120,210,255,0.9)');
  glow.addColorStop(0.55, 'rgba(70,160,255,0.45)');
  glow.addColorStop(1, 'rgba(70,160,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 56, 56);
  ctx.strokeStyle = 'rgba(230,248,255,0.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(c, 12);
  ctx.lineTo(c + 12, 17);
  ctx.lineTo(c + 10, 32);
  ctx.lineTo(c, 42);
  ctx.lineTo(c - 10, 32);
  ctx.lineTo(c - 12, 17);
  ctx.closePath();
  ctx.stroke();
}
