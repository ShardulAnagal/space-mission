import Phaser from 'phaser';
import {
  ENEMY_STATS,
  flarePhase,
  geyserHeightAt,
  geyserPhase,
  inGeyser,
  isShadowed,
  LEVEL_GROUND_Y,
  SHADOW_WIDTH_FACTOR,
  type AsteroidSpawn,
  type EnemyWave,
  type FlareZone,
  type GeyserZone,
  type LevelDefinition,
  type Planet,
  type PowerUpType,
  type Vec2,
  type WaveEnemyType,
} from '@space-mission/shared';
import { audio } from '../../audio/audioManager';
import { gameSettings } from '../../settings/gameSettings';
import { GAME_WIDTH } from '../constants';
import { seededRandom } from '../logic/random';
import { ATLAS, COMBAT_FRAMES, FRAMES, OBSTACLE_FRAME, obstacleFrame } from '../textures';
import { tuning } from '../tuning';
import { COMBAT_TUNING } from './combatTuning';
import { BossBrain, ringAngles, spreadAngles, type BossAttack } from './logic/boss';
import { Defense, type HitResult } from './logic/defense';
import {
  aimAt,
  formationOffsets,
  kamikazeState,
  scoutPosition,
  shooterPosition,
  shooterState,
  swarmPosition,
} from './logic/enemyMotion';
import { rockHp, splitRock } from './logic/rocks';
import { dueWaves } from './logic/waves';
import { Weapon } from './logic/weapon';

const T = COMBAT_TUNING;
const ROCK_PAINTED_RADIUS = OBSTACLE_FRAME / 2 - 3;

/** Combat applies only to levels on combat planets (never the Solar System). */
export function isCombatLevel(planet: Planet | undefined): boolean {
  return planet?.combatEnabled === true;
}

export type TutorialEvent = 'fire' | 'destroy' | 'overheat' | 'split';

export interface CombatCallbacks {
  /** The ship took a hit from something at `from` (shield or hull); 'destroyed' = crash. */
  onShipHit: (result: HitResult, from: Vec2) => void;
  /** The boss has appeared: FlightScene locks the camera on the arena. */
  onBossStart: () => void;
  onBossDefeated: () => void;
  onTutorialEvent: (event: TutorialEvent) => void;
}

export interface CombatRock {
  spawn: AsteroidSpawn;
  image: Phaser.Types.Physics.Arcade.ImageWithDynamicBody;
}

interface RockState extends CombatRock {
  hp: number;
  maxHp: number;
  alive: boolean;
  crack: Phaser.GameObjects.Image;
}

interface Projectile {
  image: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
  radius: number;
}

interface FragmentState extends Projectile {
  spin: number;
}

interface Particle {
  image: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  scale: number;
}

interface Enemy {
  /** Level enemy id; null for boss minions (not part of the level data, worth nothing). */
  id: string | null;
  type: WaveEnemyType;
  wave: EnemyWave | null;
  image: Phaser.GameObjects.Image;
  hp: number;
  age: number;
  start: Vec2;
  offset: Vec2;
  index: number;
  /** Kamikaze: dash velocity once locked. */
  dash?: Vec2;
  reticle?: Phaser.GameObjects.Image | undefined;
  charge?: Phaser.GameObjects.Image | undefined;
}

interface PowerUp {
  type: PowerUpType;
  image: Phaser.GameObjects.Image;
  baseY: number;
  age: number;
}

interface GeyserVisual {
  zone: GeyserZone;
  bubble: Phaser.GameObjects.Image;
  column: Phaser.GameObjects.Image;
  warned: number;
  hitCycle: number;
}

interface BossState {
  hull: Phaser.GameObjects.Image;
  core: Phaser.GameObjects.Image;
  brain: BossBrain;
  hp: number;
  age: number;
  entering: boolean;
  ringIndicator: Phaser.GameObjects.Graphics;
}

/** Snapshot of combat state for the HUD (published into RunState each frame). */
export interface CombatHud {
  hull: number;
  maxHull: number;
  shield: boolean;
  shieldRechargeIn: number;
  heat: number;
  overheated: boolean;
  rapidLeft: number;
  invulnerable: boolean;
  bossActive: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: 1 | 2;
  gateLocked: boolean;
  /** Seconds until a flare hits (shown when the ship is near a flare zone), else null. */
  flareWarning: number | null;
  flareActive: boolean;
}

/**
 * Everything combat on a level, driven by FlightScene each frame. Bullets, enemy bullets,
 * fragments and particles are pooled (Phaser groups: `get` reuses hidden images). Collisions are
 * simple circle tests, so behaviour is easy to reason about and test.
 */
export class CombatSystem {
  readonly weapon = new Weapon();
  readonly defense = new Defense();
  readonly destroyedEnemyIds: string[] = [];
  shotsFired = 0;
  rocksDestroyed = 0;
  gateLocked: boolean;

  private readonly rocks: RockState[];
  private readonly bullets: Projectile[] = [];
  private readonly enemyBullets: Projectile[] = [];
  private readonly fragments: FragmentState[] = [];
  private readonly particles: Particle[] = [];
  private readonly enemies: Enemy[] = [];
  private readonly powerUps: PowerUp[] = [];
  private readonly geysers: GeyserVisual[] = [];
  private readonly flares: { zone: FlareZone; hitCycle: number; warnedCycle: number }[] = [];
  private readonly spawnedWaves = new Set<string>();
  private readonly waveRemaining = new Map<string, number>();
  private readonly bulletPool: Phaser.GameObjects.Group;
  private readonly enemyBulletPool: Phaser.GameObjects.Group;
  private readonly fragmentPool: Phaser.GameObjects.Group;
  private readonly particlePool: Phaser.GameObjects.Group;
  private readonly shadows: Phaser.GameObjects.Graphics;
  private readonly aimLines: Phaser.GameObjects.Graphics;
  private readonly rand = seededRandom(9001);
  private boss: BossState | undefined;
  private bossDone = false;
  private levelSeconds = 0;
  private flareWarning: number | null = null;
  private flareActive = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly level: LevelDefinition,
    private readonly ship: Phaser.Types.Physics.Arcade.ImageWithDynamicBody,
    rocks: readonly CombatRock[],
    private readonly callbacks: CombatCallbacks,
  ) {
    const pool = (max: number) =>
      scene.add.group({ classType: Phaser.GameObjects.Image, maxSize: max, runChildUpdate: false });
    this.bulletPool = pool(48);
    this.enemyBulletPool = pool(80);
    this.fragmentPool = pool(40);
    this.particlePool = pool(160);
    this.shadows = scene.add.graphics().setDepth(3);
    this.aimLines = scene.add.graphics().setDepth(7);

    this.rocks = rocks.map((rock) => {
      const hp = rockHp(rock.spawn.radius, rock.spawn.kind);
      const crack = scene.add
        .image(rock.image.x, rock.image.y, ATLAS, 'crack-1')
        .setScale(rock.image.scale)
        .setDepth(5.5)
        .setVisible(false);
      return { ...rock, hp, maxHp: hp, alive: true, crack };
    });
    for (const p of level.powerUps ?? []) this.addPowerUp(p.type, p.x, p.y);
    for (const zone of level.hazards ?? []) {
      if (zone.type === 'geyser') {
        const bubble = scene.add
          .image(zone.x, LEVEL_GROUND_Y - 6, ATLAS, FRAMES.dot)
          .setTint(0xff7a2a)
          .setDepth(4)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setVisible(false);
        const column = scene.add
          .image(zone.x, LEVEL_GROUND_Y, ATLAS, COMBAT_FRAMES.lava)
          .setOrigin(0.5, 1)
          .setDepth(4)
          .setVisible(false);
        this.geysers.push({ zone, bubble, column, warned: -1, hitCycle: -1 });
      } else if (zone.type === 'flare') {
        this.flares.push({ zone, hitCycle: -1, warnedCycle: -1 });
      }
    }
    this.gateLocked = level.boss !== undefined;
  }

  // ── Per frame ──────────────────────────────────────────────────────────────

  update(dt: number, levelSeconds: number, fireHeld: boolean, playing: boolean): void {
    this.levelSeconds = levelSeconds;
    const cam = this.scene.cameras.main;
    const cameraLeft = cam.scrollX;
    const cameraRight = cam.scrollX + GAME_WIDTH;

    if (this.defense.update(dt)) audio.play('shieldRecharge');
    if (playing) {
      const trigger = fireHeld || (gameSettings.get().autoFire && this.hasTargetAhead(cameraRight));
      const step = this.weapon.update(dt, trigger);
      for (let i = 0; i < step.shots; i++) this.fire();
      if (step.shots > 0) this.callbacks.onTutorialEvent('fire');
      if (step.overheated) {
        audio.play('overheat');
        this.callbacks.onTutorialEvent('overheat');
      }
      for (const wave of dueWaves(this.level.enemyWaves, this.spawnedWaves, cameraRight)) {
        this.spawnWave(wave, cameraRight);
      }
      this.maybeStartBoss(cameraRight);
    }

    this.updateRocks();
    this.updateProjectiles(this.bullets, this.bulletPool, dt, cameraLeft, cameraRight);
    this.updateProjectiles(this.enemyBullets, this.enemyBulletPool, dt, cameraLeft, cameraRight);
    this.updateFragments(dt, cameraLeft, cameraRight);
    this.updateEnemies(dt, cameraLeft, cameraRight, playing);
    this.updateBoss(dt, playing);
    this.updatePowerUps(dt, playing);
    this.updateGeysers(playing);
    this.updateFlares(playing);
    this.updateParticles(dt);
    if (playing) this.collide();
  }

  hud(): CombatHud {
    return {
      hull: this.defense.hull,
      maxHull: T.maxHull,
      shield: this.defense.shield,
      shieldRechargeIn: this.defense.shieldRechargeIn,
      heat: this.weapon.heatFraction,
      overheated: this.weapon.overheated,
      rapidLeft: this.weapon.rapidFireLeft,
      invulnerable: this.defense.invulnerable,
      bossActive: this.boss !== undefined,
      bossHp: this.boss?.hp ?? 0,
      bossMaxHp: ENEMY_STATS.boss.hp,
      bossPhase: this.boss?.brain.phase ?? 1,
      gateLocked: this.gateLocked,
      flareWarning: this.flareWarning,
      flareActive: this.flareActive,
    };
  }

  /** FlightScene's ship/asteroid overlap: damage instead of an instant crash. */
  shipTouchedRock(image: Phaser.GameObjects.GameObject): void {
    const rock = this.rocks.find((r) => r.image === image);
    if (!rock?.alive) return;
    this.hitShip({ x: rock.image.x, y: rock.image.y });
  }

  // ── Weapon and bullets ─────────────────────────────────────────────────────

  private fire(): void {
    const nose = { x: this.ship.x + 34, y: this.ship.y + 2 };
    const image = this.bulletPool.get(
      nose.x,
      nose.y,
      ATLAS,
      COMBAT_FRAMES.bolt,
    ) as Phaser.GameObjects.Image | null;
    if (!image) return;
    image.setActive(true).setVisible(true).setDepth(8).setAlpha(1).setScale(1);
    this.bullets.push({
      image,
      vx: T.bulletSpeed,
      vy: 0,
      life: T.bulletLifetimeSeconds,
      radius: 6,
    });
    this.shotsFired += 1;
    audio.play('shot');
  }

  private fireEnemyBullet(from: Vec2, velocity: Vec2, big = false): void {
    const image = this.enemyBulletPool.get(
      from.x,
      from.y,
      ATLAS,
      COMBAT_FRAMES.enemyBullet,
    ) as Phaser.GameObjects.Image | null;
    if (!image) return;
    image
      .setActive(true)
      .setVisible(true)
      .setDepth(8)
      .setScale(big ? 1.4 : 1)
      .setAlpha(1);
    this.enemyBullets.push({
      image,
      vx: velocity.x,
      vy: velocity.y,
      life: T.enemyBulletLifetimeSeconds,
      radius: big ? 13 : 9,
    });
  }

  private updateProjectiles(
    list: Projectile[],
    pool: Phaser.GameObjects.Group,
    dt: number,
    left: number,
    right: number,
  ): void {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (!p) continue;
      p.life -= dt;
      p.image.x += p.vx * dt;
      p.image.y += p.vy * dt;
      const off =
        p.image.x < left - 80 ||
        p.image.x > right + 80 ||
        p.image.y < -40 ||
        p.image.y > LEVEL_GROUND_Y;
      if (p.life <= 0 || off) this.release(list, i, pool);
    }
  }

  private release(list: Projectile[], index: number, pool: Phaser.GameObjects.Group): void {
    const p = list[index];
    if (!p) return;
    pool.killAndHide(p.image);
    list.splice(index, 1);
  }

  private hasTargetAhead(cameraRight: number): boolean {
    const ahead = (x: number, y: number) =>
      x > this.ship.x &&
      x - this.ship.x < T.autoFireRange &&
      x < cameraRight &&
      Math.abs(y - this.ship.y) < 140;
    return (
      this.enemies.some((e) => ahead(e.image.x, e.image.y)) ||
      (this.boss !== undefined && ahead(this.boss.hull.x, this.boss.hull.y)) ||
      this.rocks.some((r) => r.alive && Number.isFinite(r.hp) && ahead(r.image.x, r.image.y)) ||
      this.fragments.some((f) => ahead(f.image.x, f.image.y))
    );
  }

  // ── Rocks and fragments ────────────────────────────────────────────────────

  private updateRocks(): void {
    for (const rock of this.rocks) {
      if (!rock.alive || !rock.crack.visible) continue;
      rock.crack.setPosition(rock.image.x, rock.image.y).setAngle(rock.image.angle);
    }
  }

  private damageRock(rock: RockState, at: Vec2): void {
    if (!Number.isFinite(rock.hp)) {
      this.burst(at.x, at.y, 0xcfe0ff, 4, 60, 0.25, FRAMES.sparkle); // metal: a harmless ping
      audio.play('bulletHit');
      return;
    }
    rock.hp -= T.bulletDamage;
    this.flash(rock.image);
    audio.play('bulletHit');
    if (rock.hp > 0) {
      const damage = 1 - rock.hp / rock.maxHp;
      const stage = damage > 0.66 ? 3 : damage > 0.33 ? 2 : 1;
      rock.crack.setFrame(`crack-${stage}`).setVisible(true).setAlpha(0.85);
      return;
    }
    rock.alive = false;
    rock.crack.setVisible(false);
    rock.image.disableBody(true, true);
    this.rocksDestroyed += 1;
    const { x, y } = rock.image;
    const fragments = splitRock({ x, y, radius: rock.spawn.radius }, this.rand);
    for (const f of fragments) this.addFragment(f.x, f.y, f.radius, f.vx, f.vy, f.spin, rock.spawn);
    this.burst(
      x,
      y,
      0xd8b090,
      fragments.length ? 16 : 10,
      rock.spawn.radius * 1.4,
      0.6,
      FRAMES.dot,
    );
    audio.play('rockBreak');
    this.callbacks.onTutorialEvent('destroy');
    if (fragments.length > 0) {
      this.callbacks.onTutorialEvent('split');
      if (!gameSettings.get().reducedMotion) {
        this.scene.cameras.main.shake(T.bigBreakShake.durationMs, T.bigBreakShake.intensity);
      }
    }
  }

  private addFragment(
    x: number,
    y: number,
    radius: number,
    vx: number,
    vy: number,
    spin: number,
    parent: AsteroidSpawn,
  ): void {
    const image = this.fragmentPool.get(
      x,
      y,
      ATLAS,
      obstacleFrame({ ...parent, id: `${parent.id}-${x}` }),
    ) as Phaser.GameObjects.Image | null;
    if (!image) return;
    image
      .setActive(true)
      .setVisible(true)
      .setDepth(5)
      .setScale(radius / ROCK_PAINTED_RADIUS)
      .setAlpha(1)
      .setAngle(this.rand() * 360);
    this.fragments.push({ image, vx, vy, life: 30, radius, spin });
  }

  private updateFragments(dt: number, left: number, right: number): void {
    for (let i = this.fragments.length - 1; i >= 0; i--) {
      const f = this.fragments[i];
      if (!f) continue;
      f.image.x += f.vx * dt;
      f.image.y += f.vy * dt;
      f.image.angle += f.spin * dt;
      // Fragments bounce off the ceiling and the ground so they stay in play.
      if (f.image.y < f.radius || f.image.y > LEVEL_GROUND_Y - f.radius) f.vy = -f.vy;
      f.vx *= Math.exp(-0.2 * dt);
      if (f.image.x < left - 200 || f.image.x > right + 400)
        this.release(this.fragments, i, this.fragmentPool);
    }
  }

  // ── Enemies ────────────────────────────────────────────────────────────────

  private spawnWave(wave: EnemyWave, cameraRight: number): void {
    this.spawnedWaves.add(wave.id);
    this.waveRemaining.set(wave.id, wave.count);
    const spacing = wave.type === 'swarm' ? T.swarm.spacing : 70;
    const offsets = formationOffsets(
      wave.formation ?? (wave.type === 'swarm' ? 'line' : 'single'),
      wave.count,
      spacing,
    );
    offsets.forEach((offset, i) => {
      const startX =
        wave.type === 'kamikaze'
          ? cameraRight - 160 + offset.x * 0.3
          : cameraRight + T.spawnMarginPx + offset.x;
      const start = { x: startX, y: wave.y + offset.y };
      this.addEnemy(`${wave.id}-${i + 1}`, wave.type, wave, start, offset, i);
    });
  }

  private addEnemy(
    id: string | null,
    type: WaveEnemyType,
    wave: EnemyWave | null,
    start: Vec2,
    offset: Vec2,
    index: number,
  ): void {
    const frame = {
      scout: COMBAT_FRAMES.scout,
      shooter: COMBAT_FRAMES.shooter,
      kamikaze: COMBAT_FRAMES.kamikaze,
      swarm: COMBAT_FRAMES.swarm,
    }[type];
    const image = this.scene.add.image(start.x, start.y, ATLAS, frame).setDepth(6);
    const enemy: Enemy = {
      id,
      type,
      wave,
      image,
      hp: ENEMY_STATS[type].hp,
      age: 0,
      start,
      offset,
      index,
    };
    if (type === 'kamikaze') {
      // Warning marker: a reticle on the target while it locks on.
      enemy.reticle = this.scene.add
        .image(this.ship.x, this.ship.y, ATLAS, COMBAT_FRAMES.reticle)
        .setTint(0xff4d3a)
        .setDepth(9);
      audio.play('lockOn');
    }
    if (type === 'shooter') {
      enemy.charge = this.scene.add
        .image(start.x, start.y, ATLAS, FRAMES.dot)
        .setTint(0xff4d6a)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(7)
        .setVisible(false);
    }
    this.enemies.push(enemy);
  }

  private updateEnemies(dt: number, left: number, right: number, playing: boolean): void {
    this.aimLines.clear();
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e) continue;
      const prevAge = e.age;
      if (playing) e.age += dt;
      let pos: Vec2;
      switch (e.type) {
        case 'scout':
          pos = scoutPosition(e.start, e.age, e.wave?.path ?? 'sine');
          break;
        case 'swarm':
          pos = swarmPosition(
            { x: e.start.x - e.offset.x, y: e.start.y - e.offset.y },
            e.offset,
            e.index,
            e.age,
          );
          break;
        case 'kamikaze': {
          if (kamikazeState(e.age) === 'lock') {
            pos = e.start;
            e.reticle
              ?.setPosition(this.ship.x, this.ship.y)
              .setScale(1.4 - 0.6 * (e.age / T.kamikaze.lockSeconds));
            this.aimLines
              .lineStyle(2, 0xff4d3a, 0.5)
              .lineBetween(pos.x, pos.y, this.ship.x, this.ship.y);
          } else {
            e.dash ??= aimAt(e.image, this.ship, T.kamikaze.dashSpeed);
            e.reticle?.destroy();
            e.reticle = undefined;
            pos = { x: e.image.x + e.dash.x * dt, y: e.image.y + e.dash.y * dt };
            e.image.setRotation(Math.atan2(e.dash.y, e.dash.x) + Math.PI);
          }
          break;
        }
        case 'shooter': {
          const state = shooterState(e.age, prevAge);
          pos = shooterPosition(e.start.y, right, e.age, state.state);
          const cannon = { x: pos.x - 34, y: pos.y + 2 };
          e.charge
            ?.setVisible(state.state === 'charge')
            .setPosition(cannon.x, cannon.y)
            .setScale(0.6 + state.charge * 1.6);
          if (state.state === 'charge') {
            // Telegraph: the cannon glows and a faint line shows where it will shoot.
            this.aimLines
              .lineStyle(2, 0xff4d6a, 0.25 + 0.4 * state.charge)
              .lineBetween(cannon.x, cannon.y, this.ship.x, this.ship.y);
          }
          // Only fire while fully on screen (never from off-screen without warning).
          if (state.fire && playing && cannon.x < right - 20) {
            this.fireEnemyBullet(cannon, aimAt(cannon, this.ship, T.shooter.bulletSpeed));
            audio.play('enemyShot');
          }
          break;
        }
      }
      e.image.setPosition(pos.x, pos.y);
      const offScreen =
        pos.y < -120 ||
        pos.y > LEVEL_GROUND_Y + 120 ||
        pos.x < left - 150 ||
        (e.age > 2 && pos.x > right + 450);
      if (offScreen) this.removeEnemy(i, false);
    }
  }

  private damageEnemy(index: number, at: Vec2): void {
    const e = this.enemies[index];
    if (!e) return;
    e.hp -= T.bulletDamage;
    this.flash(e.image);
    audio.play('bulletHit');
    this.burst(at.x, at.y, 0xffffff, 3, 40, 0.2, FRAMES.sparkle);
    if (e.hp <= 0) this.removeEnemy(index, true);
  }

  /** Removes an enemy; `killed` = destroyed by the player (counts, may drop a power-up). */
  private removeEnemy(index: number, killed: boolean, rammed = false): void {
    const e = this.enemies[index];
    if (!e) return;
    this.enemies.splice(index, 1);
    e.reticle?.destroy();
    e.charge?.destroy();
    if (killed || rammed) {
      this.burst(e.image.x, e.image.y, 0xff8ad8, 14, 90, 0.5, FRAMES.dot);
      audio.play('enemyExplode');
    }
    if (killed && e.id) this.destroyedEnemyIds.push(e.id);
    if (e.wave) {
      const left = (this.waveRemaining.get(e.wave.id) ?? 1) - 1;
      this.waveRemaining.set(e.wave.id, left);
      if (left === 0 && killed && e.wave.drop) this.addPowerUp(e.wave.drop, e.image.x, e.image.y);
    }
    e.image.destroy();
  }

  // ── Boss ───────────────────────────────────────────────────────────────────

  private maybeStartBoss(cameraRight: number): void {
    const spawn = this.level.boss;
    if (!spawn || this.boss || this.bossDone || cameraRight < spawn.x + 350) return;
    this.startBoss(spawn.x + 500);
  }

  private startBoss(fromX: number): void {
    const spawn = this.level.boss;
    if (!spawn || this.boss) return;
    const hull = this.scene.add.image(fromX, spawn.y, ATLAS, COMBAT_FRAMES.boss).setDepth(6);
    const core = this.scene.add
      .image(fromX, spawn.y, ATLAS, COMBAT_FRAMES.core)
      .setTint(0xff5ad1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(6.5);
    const ringIndicator = this.scene.add.graphics().setDepth(7);
    this.boss = {
      hull,
      core,
      brain: new BossBrain(),
      hp: ENEMY_STATS.boss.hp,
      age: 0,
      entering: true,
      ringIndicator,
    };
    audio.play('bossWarning');
    audio.setMusic('boss');
    this.callbacks.onBossStart();
  }

  private updateBoss(dt: number, playing: boolean): void {
    const boss = this.boss;
    const spawn = this.level.boss;
    if (!boss || !spawn) return;
    if (playing) boss.age += dt;
    const hover =
      spawn.y +
      T.boss.hoverAmplitude * Math.sin((2 * Math.PI * boss.age) / T.boss.hoverPeriodSeconds);
    if (boss.entering) {
      boss.hull.x = Math.max(spawn.x, boss.hull.x - 260 * dt);
      if (boss.hull.x <= spawn.x) boss.entering = false;
    }
    boss.hull.y = boss.entering ? spawn.y : hover;
    const coreX = boss.hull.x + 14;
    boss.core.setPosition(coreX, boss.hull.y);
    boss.ringIndicator.clear();
    if (boss.entering || !playing) return;

    for (const event of boss.brain.update(dt, boss.hp / ENEMY_STATS.boss.hp)) {
      if (event.type === 'phase2') {
        audio.play('bossWarning');
        boss.core.setTint(0xff3a3a);
        this.burst(coreX, boss.hull.y, 0xff5ad1, 26, 160, 0.7, FRAMES.sparkle);
        if (!gameSettings.get().reducedMotion) this.scene.cameras.main.shake(300, 0.01);
      } else if (event.type === 'telegraph') {
        audio.play('bossCharge');
      } else {
        this.bossAttack(event.attack, { x: coreX, y: boss.hull.y });
      }
    }
    // Telegraph visuals: the core swells and changes colour; ring attacks show their ring.
    const pending = boss.brain.pending;
    const colour =
      pending === 'minions'
        ? 0x7dff9a
        : pending === 'ring'
          ? 0xffb03a
          : boss.brain.phase === 2
            ? 0xff3a3a
            : 0xff5ad1;
    boss.core.setTint(colour).setScale(pending ? 1.6 + 0.4 * Math.sin(boss.age * 18) : 1);
    if (pending === 'ring') {
      boss.ringIndicator
        .lineStyle(3, 0xffb03a, 0.6)
        .strokeCircle(coreX, boss.hull.y, 140 + 20 * Math.sin(boss.age * 10));
    }
    boss.hull.setAlpha(boss.brain.invulnerable ? 0.6 + 0.4 * Math.sin(boss.age * 30) : 1);
  }

  private bossAttack(attack: BossAttack, from: Vec2): void {
    const B = T.boss;
    const aim = Math.atan2(this.ship.y - from.y, this.ship.x - from.x);
    const shoot = (angles: number[], speed: number) => {
      for (const a of angles)
        this.fireEnemyBullet(from, { x: Math.cos(a) * speed, y: Math.sin(a) * speed }, true);
    };
    if (attack === 'aimed3') shoot(spreadAngles(aim, 3), B.aimedSpeed);
    else if (attack === 'aimed5') shoot(spreadAngles(aim, 5), B.aimedSpeed * 1.1);
    else if (attack === 'ring') shoot(ringAngles(B.ringBullets, aim + 0.5), B.ringSpeed);
    else {
      for (let i = 0; i < B.minions; i++) {
        const offset = { x: 0, y: (i - 1) * 70 };
        this.addEnemy(null, 'swarm', null, { x: from.x - 60, y: from.y + offset.y }, offset, i);
      }
    }
    audio.play('enemyShot');
  }

  private damageBoss(amount: number, at: Vec2): void {
    const boss = this.boss;
    if (!boss) return;
    if (boss.entering || boss.brain.invulnerable) {
      this.burst(at.x, at.y, 0xcfe0ff, 3, 50, 0.2, FRAMES.sparkle);
      return;
    }
    boss.hp = Math.max(0, boss.hp - amount);
    this.flash(boss.hull);
    audio.play('bulletHit');
    if (boss.hp <= 0) this.defeatBoss();
  }

  private defeatBoss(): void {
    const boss = this.boss;
    const spawn = this.level.boss;
    if (!boss || !spawn) return;
    const { x, y } = boss.hull;
    for (let i = 0; i < 4; i++) {
      this.scene.time.delayedCall(i * 140, () => {
        this.burst(
          x + (this.rand() - 0.5) * 160,
          y + (this.rand() - 0.5) * 140,
          0xffb03a,
          20,
          160,
          0.8,
          FRAMES.dot,
        );
        audio.play('enemyExplode');
      });
    }
    if (!gameSettings.get().reducedMotion) this.scene.cameras.main.shake(500, 0.012);
    boss.hull.destroy();
    boss.core.destroy();
    boss.ringIndicator.destroy();
    this.boss = undefined;
    this.bossDone = true;
    this.destroyedEnemyIds.push(spawn.id);
    // Minions vanish with their mothership.
    for (let i = this.enemies.length - 1; i >= 0; i--)
      if (this.enemies[i]?.id === null) this.removeEnemy(i, false, true);
    for (let i = this.enemyBullets.length - 1; i >= 0; i--)
      this.release(this.enemyBullets, i, this.enemyBulletPool);
    this.gateLocked = false;
    this.callbacks.onBossDefeated();
  }

  // ── Power-ups ──────────────────────────────────────────────────────────────

  private addPowerUp(type: PowerUpType, x: number, y: number): void {
    const image = this.scene.add.image(x, y, ATLAS, `power-${type}`).setDepth(6);
    this.powerUps.push({ type, image, baseY: y, age: 0 });
  }

  private updatePowerUps(dt: number, playing: boolean): void {
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const p = this.powerUps[i];
      if (!p) continue;
      p.age += dt;
      p.image.y = p.baseY + Math.sin(p.age * 3) * 6;
      p.image.setScale(1 + 0.06 * Math.sin(p.age * 5));
      if (!playing) continue;
      if (
        Math.hypot(p.image.x - this.ship.x, p.image.y - this.ship.y) <
        T.powerUpRadius + tuning.shipHitboxRadius
      ) {
        this.collect(p);
        this.powerUps.splice(i, 1);
      }
    }
  }

  private collect(p: PowerUp): void {
    if (p.type === 'repair') this.defense.repair();
    else if (p.type === 'shield') this.defense.rechargeShield();
    else this.weapon.startRapidFire();
    const colour = { repair: 0x3fdc7a, shield: 0x4aa8ff, rapid: 0xffd23f }[p.type];
    this.burst(p.image.x, p.image.y, colour, 12, 70, 0.5, FRAMES.sparkle);
    audio.play('powerUp');
    p.image.destroy();
  }

  // ── Geysers and flares ─────────────────────────────────────────────────────

  private updateGeysers(playing: boolean): void {
    const t = this.levelSeconds;
    for (const g of this.geysers) {
      const phase = geyserPhase(g.zone, t);
      // Warning bubble: grows and pulses while the eruption builds.
      g.bubble.setVisible(phase.state === 'warning');
      if (phase.state === 'warning') {
        g.bubble
          .setScale(1.2 + phase.progress * 2.2 + 0.3 * Math.sin(t * 20))
          .setAlpha(0.5 + 0.5 * phase.progress);
        const cycle = Math.floor(t / g.zone.periodSeconds);
        if (playing && g.warned !== cycle && Math.abs(g.zone.x - this.ship.x) < GAME_WIDTH) {
          g.warned = cycle;
          audio.play('geyserWarning');
        }
      }
      const height = geyserHeightAt(g.zone, t);
      g.column.setVisible(height > 0);
      if (height > 0) g.column.setDisplaySize(g.zone.width, height);
      if (playing && inGeyser(g.zone, t, this.ship.x, this.ship.y, tuning.shipHitboxRadius)) {
        const cycle = Math.floor((t - (g.zone.offsetSeconds ?? 0)) / g.zone.periodSeconds);
        if (g.hitCycle !== cycle) {
          g.hitCycle = cycle;
          this.hitShip({ x: g.zone.x, y: LEVEL_GROUND_Y });
        }
      }
    }
  }

  /** Obstacles that cast flare shadows right now (alive rocks, at their current positions). */
  private shadowCasters(): { x: number; y: number; radius: number }[] {
    return this.rocks
      .filter((r) => r.alive)
      .map((r) => ({ x: r.image.x, y: r.image.y, radius: r.spawn.radius }));
  }

  private updateFlares(playing: boolean): void {
    this.shadows.clear();
    this.flareWarning = null;
    this.flareActive = false;
    if (this.flares.length === 0) return;
    const t = this.levelSeconds;
    const casters = this.shadowCasters();
    for (const f of this.flares) {
      const phase = flarePhase(f.zone, t);
      const near = this.ship.x > f.zone.fromX - 700 && this.ship.x < f.zone.toX;
      const strength = phase.state === 'active' ? 0.55 : phase.state === 'warning' ? 0.35 : 0.16;
      // Shadows are always drawn under obstacles in the zone, darker as a flare approaches.
      for (const c of casters) {
        if (c.x < f.zone.fromX - c.radius || c.x > f.zone.toX + c.radius) continue;
        const w = c.radius * SHADOW_WIDTH_FACTOR;
        this.shadows
          .fillStyle(0x000000, strength)
          .fillRect(c.x - w, c.y, w * 2, LEVEL_GROUND_Y - c.y);
      }
      if (!near) continue;
      if (phase.state === 'warning') {
        this.flareWarning = phase.remaining;
        const cycle = Math.floor((t - (f.zone.offsetSeconds ?? 0)) / f.zone.periodSeconds);
        if (playing && f.warnedCycle !== cycle) {
          f.warnedCycle = cycle;
          audio.play('flareWarning');
        }
      }
      if (phase.state === 'active') {
        this.flareActive = true;
        const inZone = this.ship.x >= f.zone.fromX && this.ship.x < f.zone.toX;
        const cycle = Math.floor((t - (f.zone.offsetSeconds ?? 0)) / f.zone.periodSeconds);
        if (
          playing &&
          inZone &&
          f.hitCycle !== cycle &&
          !isShadowed(this.ship.x, this.ship.y, casters)
        ) {
          f.hitCycle = cycle;
          this.hitShip({ x: this.ship.x, y: 0 });
        }
      }
    }
  }

  // ── Collisions ─────────────────────────────────────────────────────────────

  private collide(): void {
    const shipR = tuning.shipHitboxRadius;
    const hit = (a: Vec2, ar: number, b: Vec2, br: number) =>
      Math.hypot(a.x - b.x, a.y - b.y) < ar + br;

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (!b) continue;
      const at = { x: b.image.x, y: b.image.y };
      let used = false;
      for (const rock of this.rocks) {
        if (
          rock.alive &&
          hit(at, b.radius, rock.image, rock.spawn.radius * tuning.asteroidHitboxScale)
        ) {
          this.damageRock(rock, at);
          used = true;
          break;
        }
      }
      if (!used) {
        for (let f = this.fragments.length - 1; f >= 0; f--) {
          const frag = this.fragments[f];
          if (frag && hit(at, b.radius, frag.image, frag.radius)) {
            this.burst(frag.image.x, frag.image.y, 0xd8b090, 8, frag.radius * 1.5, 0.4, FRAMES.dot);
            this.release(this.fragments, f, this.fragmentPool);
            audio.play('rockBreak');
            used = true;
            break;
          }
        }
      }
      if (!used) {
        for (let e = this.enemies.length - 1; e >= 0; e--) {
          const enemy = this.enemies[e];
          if (enemy && hit(at, b.radius, enemy.image, T.radius[enemy.type])) {
            this.damageEnemy(e, at);
            used = true;
            break;
          }
        }
      }
      if (!used && this.boss && hit(at, b.radius, this.boss.hull, T.radius.boss)) {
        this.damageBoss(T.bulletDamage, at);
        used = true;
      }
      if (used) this.release(this.bullets, i, this.bulletPool);
    }

    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      if (b && hit(b.image, b.radius, this.ship, shipR)) {
        this.release(this.enemyBullets, i, this.enemyBulletPool);
        this.hitShip({ x: b.image.x, y: b.image.y });
      }
    }
    for (let i = this.fragments.length - 1; i >= 0; i--) {
      const f = this.fragments[i];
      if (f && hit(f.image, f.radius * 0.8, this.ship, shipR)) {
        this.hitShip({ x: f.image.x, y: f.image.y });
        this.release(this.fragments, i, this.fragmentPool);
      }
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e && hit(e.image, T.radius[e.type], this.ship, shipR)) {
        const from = { x: e.image.x, y: e.image.y };
        // Ramming destroys small enemies, but they don't count as shot down.
        if (e.type !== 'shooter') this.removeEnemy(i, false, true);
        this.hitShip(from);
      }
    }
    if (this.boss && hit(this.boss.hull, T.radius.boss * 0.8, this.ship, shipR)) {
      this.hitShip({ x: this.boss.hull.x, y: this.boss.hull.y });
    }
  }

  private hitShip(from: Vec2): void {
    const result = this.defense.hit();
    if (result === 'ignored') return;
    audio.play(result === 'shield' ? 'shieldBreak' : 'playerHit');
    this.callbacks.onShipHit(result, from);
  }

  // ── Effects ────────────────────────────────────────────────────────────────

  private flash(image: Phaser.GameObjects.Image): void {
    image.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(60, () => {
      if (image.active) image.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    });
  }

  /** Pooled particle burst (half as many with reduced motion). */
  burst(
    x: number,
    y: number,
    colour: number,
    count: number,
    distance: number,
    seconds: number,
    frame: string,
  ): void {
    const n = gameSettings.get().reducedMotion ? Math.ceil(count / 2) : count;
    for (let i = 0; i < n; i++) {
      const image = this.particlePool.get(x, y, ATLAS, frame) as Phaser.GameObjects.Image | null;
      if (!image) return;
      const angle = this.rand() * Math.PI * 2;
      const speed = (distance / seconds) * (0.4 + this.rand() * 0.6);
      const scale = 0.25 + this.rand() * 0.55;
      image
        .setActive(true)
        .setVisible(true)
        .setFrame(frame)
        .setTint(colour)
        .setTintMode(Phaser.TintModes.MULTIPLY)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(21)
        .setScale(scale)
        .setAlpha(1);
      this.particles.push({
        image,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: seconds,
        maxLife: seconds,
        scale,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (!p) continue;
      p.life -= dt;
      p.image.x += p.vx * dt;
      p.image.y += p.vy * dt;
      p.vx *= Math.exp(-3 * dt);
      p.vy *= Math.exp(-3 * dt);
      const k = Math.max(0, p.life / p.maxLife);
      p.image.setAlpha(k).setScale(p.scale * (0.3 + 0.7 * k));
      if (p.life <= 0) {
        this.particlePool.killAndHide(p.image);
        this.particles.splice(i, 1);
      }
    }
  }

  // ── Dev tools (called only from development builds) ────────────────────────

  setGodMode(on: boolean): void {
    if (!import.meta.env.DEV) return; // dev tool: compiled out of production builds
    this.defense.godMode = on;
  }

  refill(): void {
    if (!import.meta.env.DEV) return; // dev tool: compiled out of production builds
    this.defense.refill();
  }

  /** Starts the boss fight immediately (for testing the ending). */
  forceBoss(): void {
    if (!import.meta.env.DEV) return; // dev tool: compiled out of production builds
    const spawn = this.level.boss;
    if (!spawn || this.boss || this.bossDone) return;
    this.startBoss(spawn.x + 200);
  }

  devDamageBoss(amount: number): void {
    if (!import.meta.env.DEV) return; // dev tool: compiled out of production builds
    const boss = this.boss;
    if (!boss) return;
    boss.entering = false;
    // Skip the phase-change pause so testing is quick.
    for (let left = amount; left > 0 && this.boss; left -= 1) {
      if (this.boss.brain.invulnerable)
        this.boss.brain.update(T.boss.transitionSeconds + 0.01, this.boss.hp / ENEMY_STATS.boss.hp);
      this.damageBoss(1, { x: this.boss.hull.x, y: this.boss.hull.y });
      if (
        this.boss &&
        this.boss.hp / ENEMY_STATS.boss.hp <= T.boss.phase2Fraction &&
        this.boss.brain.phase === 1
      ) {
        this.boss.brain.update(0, this.boss.hp / ENEMY_STATS.boss.hp);
      }
    }
  }

  devSpawn(type: WaveEnemyType): void {
    if (!import.meta.env.DEV) return; // dev tool: compiled out of production builds
    const cam = this.scene.cameras.main;
    const right = cam.scrollX + GAME_WIDTH;
    const y = 200 + this.rand() * 400;
    const fake: EnemyWave = {
      id: `dev${this.enemies.length}`,
      triggerX: 0,
      type,
      count: type === 'swarm' ? 5 : 1,
      y,
    };
    const offsets = formationOffsets(
      type === 'swarm' ? 'v' : 'single',
      fake.count,
      T.swarm.spacing,
    );
    offsets.forEach((offset, i) => {
      const x = type === 'kamikaze' ? right - 160 : right + T.spawnMarginPx + offset.x;
      this.addEnemy(null, type, null, { x, y: y + offset.y }, offset, i);
    });
  }

  /** Marks waves before `x` as already spawned (used when skipping ahead). */
  skipWavesBefore(x: number): void {
    if (!import.meta.env.DEV) return; // dev tool: compiled out of production builds
    for (const wave of this.level.enemyWaves ?? [])
      if (wave.triggerX < x) this.spawnedWaves.add(wave.id);
  }

  /** Counts for the debug hook. */
  stats() {
    return {
      enemiesAlive: this.enemies.length,
      bulletsActive: this.bullets.length,
      fragments: this.fragments.length,
      bossAlive: this.boss !== undefined,
    };
  }
}
