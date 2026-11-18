import type Phaser from 'phaser';
import type { AsteroidSpawn } from '@space-mission/shared';
import { buildAtlas, type AtlasItem } from '../art/atlas';
import {
  paintBeacon,
  paintBooster,
  paintCoin,
  paintDebris,
  paintDot,
  paintFlame,
  paintGatePylon,
  paintIce,
  paintRock,
  paintSatellite,
  paintShip,
  paintSparkle,
  paintStreak,
  withOutline,
} from '../art/sprites';
import {
  paintBarrier,
  paintBolt,
  paintBoss,
  paintCore,
  paintCrack,
  paintDrone,
  paintEnemyBullet,
  paintKamikaze,
  paintLava,
  paintMetal,
  paintPowerUp,
  paintReticle,
  paintScout,
  paintShooter,
} from '../art/combatSprites';
import { seedFromString } from './logic/random';

/**
 * All small sprites are painted in code (src/art) and packed into ONE runtime texture atlas,
 * so the whole game shares a single texture (no image files to download, one GPU texture).
 */
export const ATLAS = 'sprites';

export const FRAMES = {
  ship: 'ship',
  sparkle: 'sparkle',
  dot: 'dot',
  streak: 'streak',
  beacon: 'beacon',
  pylon: 'pylon',
} as const;

/** Combat frames (also in the one atlas). */
export const COMBAT_FRAMES = {
  bolt: 'bolt',
  enemyBullet: 'enemy-bullet',
  scout: 'enemy-scout',
  shooter: 'enemy-shooter',
  kamikaze: 'enemy-kamikaze',
  swarm: 'enemy-swarm',
  boss: 'boss',
  core: 'boss-core',
  reticle: 'reticle',
  barrier: 'barrier',
  lava: 'lava',
} as const;

export const ANIMS = {
  flame: 'flame',
  booster: 'booster',
  coin: 'coin-spin',
} as const;

export const SHIP_SIZE = { width: 72, height: 40 } as const;
/** Coin sprite size; the visual radius is COIN_RADIUS (16) inside a 40 px frame with glow. */
export const COIN_FRAME = 40;

const FLAME_FRAMES = 6;
const BOOSTER_FRAMES = 3;
const COIN_FRAMES = 12;
const ROCK_VARIANTS = 5;
const ICE_VARIANTS = 3;
const DEBRIS_VARIANTS = 2;
const METAL_VARIANTS = 3;
/** Obstacle frames are painted at this size and scaled to each obstacle's radius. */
export const OBSTACLE_FRAME = 160;

function atlasItems(): AtlasItem[] {
  const items: AtlasItem[] = [
    // Dark outline: the ship stays readable against blue skies (Earth, Neptune, Uranus).
    {
      name: FRAMES.ship,
      w: SHIP_SIZE.width,
      h: SHIP_SIZE.height,
      paint: withOutline(paintShip, 1.6, 'rgba(6,8,20,0.95)'),
    },
    { name: FRAMES.sparkle, w: 32, h: 32, paint: paintSparkle },
    { name: FRAMES.dot, w: 16, h: 16, paint: paintDot },
    { name: FRAMES.streak, w: 96, h: 6, paint: paintStreak },
    { name: FRAMES.beacon, w: 40, h: 80, paint: paintBeacon },
    { name: FRAMES.pylon, w: 28, h: 256, paint: paintGatePylon },
  ];
  for (let i = 0; i < FLAME_FRAMES; i++) {
    items.push({
      name: `flame-${i}`,
      w: 26,
      h: 52,
      paint: (c, w, h) => paintFlame(c, w, h, i, FLAME_FRAMES),
    });
  }
  for (let i = 0; i < BOOSTER_FRAMES; i++) {
    items.push({
      name: `booster-${i}`,
      w: 32,
      h: 14,
      paint: (c, w, h) => paintBooster(c, w, h, i),
    });
  }
  for (let i = 0; i < COIN_FRAMES; i++) {
    items.push({
      name: `coin-${i}`,
      w: COIN_FRAME,
      h: COIN_FRAME,
      paint: withOutline((c, w, h) => paintCoin(c, w, h, i, COIN_FRAMES), 1.5),
    });
  }
  // Obstacles get a subtle dark outline so they stand out from backdrops and inside dust storms
  // (frames are painted at 160 px and scaled down, so 3 px is about 1 px on screen).
  const square = (name: string, paint: (c: CanvasRenderingContext2D, size: number) => void) =>
    items.push({
      name,
      w: OBSTACLE_FRAME,
      h: OBSTACLE_FRAME,
      paint: withOutline((c, w) => paint(c, w), 3),
    });
  for (let v = 0; v < ROCK_VARIANTS; v++) square(`rock-${v}`, (c, s) => paintRock(c, s, v));
  for (let v = 0; v < ICE_VARIANTS; v++) square(`ice-${v}`, (c, s) => paintIce(c, s, v));
  for (let v = 0; v < DEBRIS_VARIANTS; v++) square(`debris-${v}`, (c, s) => paintDebris(c, s, v));
  square('satellite', (c, s) => paintSatellite(c, s));
  for (let v = 0; v < METAL_VARIANTS; v++) square(`metal-${v}`, (c, s) => paintMetal(c, s, v));
  // Crack overlays (combat drafts) are drawn on top of rocks: no outline.
  for (let stage = 1; stage <= 3; stage++) {
    items.push({
      name: `crack-${stage}`,
      w: OBSTACLE_FRAME,
      h: OBSTACLE_FRAME,
      paint: (c, w) => paintCrack(c, w, stage),
    });
  }
  const F = COMBAT_FRAMES;
  items.push(
    { name: F.bolt, w: 34, h: 10, paint: paintBolt },
    { name: F.enemyBullet, w: 22, h: 22, paint: paintEnemyBullet },
    { name: F.scout, w: 56, h: 32, paint: paintScout },
    { name: F.shooter, w: 72, h: 52, paint: paintShooter },
    { name: F.kamikaze, w: 44, h: 44, paint: paintKamikaze },
    { name: F.swarm, w: 30, h: 30, paint: paintDrone },
    { name: F.boss, w: 240, h: 200, paint: paintBoss },
    { name: F.core, w: 64, h: 64, paint: paintCore },
    { name: F.reticle, w: 64, h: 64, paint: paintReticle },
    { name: F.barrier, w: 64, h: 256, paint: paintBarrier },
    { name: F.lava, w: 64, h: 256, paint: paintLava },
  );
  for (const type of ['repair', 'shield', 'rapid'] as const) {
    items.push({ name: `power-${type}`, w: 46, h: 46, paint: (c, w) => paintPowerUp(c, w, type) });
  }
  return items;
}

/** Atlas frame for an obstacle: its kind, with a variant chosen from its id (stable per level). */
export function obstacleFrame(spawn: AsteroidSpawn): string {
  const hash = seedFromString(spawn.id);
  switch (spawn.kind ?? 'rock') {
    case 'ice':
      return `ice-${hash % ICE_VARIANTS}`;
    case 'debris':
      return `debris-${hash % DEBRIS_VARIANTS}`;
    case 'satellite':
      return 'satellite';
    case 'metal':
      return `metal-${hash % METAL_VARIANTS}`;
    default:
      return `rock-${hash % ROCK_VARIANTS}`;
  }
}

/** Builds the sprite atlas and animations once per game (idempotent across scene restarts). */
export function ensureTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists(ATLAS)) {
    const { canvas, frames } = buildAtlas(atlasItems(), 2048);
    const texture = scene.textures.addCanvas(ATLAS, canvas);
    if (!texture) throw new Error('Could not create the sprite atlas');
    for (const f of frames) texture.add(f.name, 0, f.x, f.y, f.w, f.h);
  }
  const anim = (key: string, prefix: string, count: number, frameRate: number) => {
    if (scene.anims.exists(key)) return;
    scene.anims.create({
      key,
      frames: Array.from({ length: count }, (_, i) => ({ key: ATLAS, frame: `${prefix}-${i}` })),
      frameRate,
      repeat: -1,
    });
  };
  anim(ANIMS.flame, 'flame', FLAME_FRAMES, 24);
  anim(ANIMS.booster, 'booster', BOOSTER_FRAMES, 20);
  anim(ANIMS.coin, 'coin', COIN_FRAMES, 14);
}

/** Adds a texture painted by `paint` to the texture manager (once). */
export function ensureCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
): string {
  if (scene.textures.exists(key)) return key;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas not available');
  paint(ctx);
  scene.textures.addCanvas(key, canvas);
  return key;
}
