import Phaser from 'phaser';
import { COIN_RADIUS, type AsteroidSpawn } from '@space-mission/shared';
import { seedFromString, seededRandom } from './logic/random';

/**
 * Placeholder art generated at runtime from Graphics (no image files).
 * Phaser 4 removed `Create.GenerateTexture`; `Graphics#generateTexture` is the supported route.
 */
export const TEXTURES = {
  ship: 'ship',
  flame: 'flame',
  booster: 'booster',
  coin: 'coin',
  spark: 'spark',
} as const;

export const SHIP_SIZE = { width: 72, height: 40 } as const;

export function asteroidTextureKey(asteroid: AsteroidSpawn): string {
  return `asteroid-${asteroid.id}-${asteroid.radius}`;
}

function bake(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (g: Phaser.GameObjects.Graphics) => void,
) {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  draw(g);
  g.generateTexture(key, width, height);
  g.destroy();
}

const v = (x: number, y: number) => new Phaser.Math.Vector2(x, y);

/** Creates every texture the flight prototype needs (idempotent across scene restarts). */
export function ensureTextures(scene: Phaser.Scene, asteroids: readonly AsteroidSpawn[]): void {
  // Ship: side-view hull pointing right, cockpit bubble, and an engine nozzle underneath.
  bake(scene, TEXTURES.ship, SHIP_SIZE.width, SHIP_SIZE.height, (g) => {
    g.fillStyle(0x9aa7b8);
    g.fillRect(29, 27, 14, 9); // nozzle
    g.fillStyle(0x3a7bd5);
    g.fillPoints([v(2, 22), v(14, 10), v(50, 8), v(70, 20), v(52, 30), v(12, 30)], true);
    g.lineStyle(2, 0xffd23f);
    g.strokePoints([v(2, 22), v(14, 10), v(50, 8), v(70, 20), v(52, 30), v(12, 30)], true);
    g.fillStyle(0xbfe6ff);
    g.fillEllipse(46, 16, 16, 9);
    g.fillStyle(0x1e3f73);
    g.fillRect(6, 19, 30, 3); // stripe
  });

  // Main thrust flame (points down, drawn below the nozzle).
  bake(scene, TEXTURES.flame, 24, 48, (g) => {
    g.fillStyle(0xff7a1a);
    g.fillTriangle(1, 0, 23, 0, 12, 48);
    g.fillStyle(0xffd23f);
    g.fillTriangle(5, 0, 19, 0, 12, 32);
    g.fillStyle(0xffffff);
    g.fillTriangle(9, 0, 15, 0, 12, 14);
  });

  // Rear booster flame (points left) shown while steering.
  bake(scene, TEXTURES.booster, 30, 14, (g) => {
    g.fillStyle(0xff7a1a);
    g.fillTriangle(30, 0, 30, 14, 0, 7);
    g.fillStyle(0xffd23f);
    g.fillTriangle(30, 3, 30, 11, 12, 7);
  });

  // Coin: gold disc with a lighter centre.
  const d = COIN_RADIUS * 2 + 4;
  bake(scene, TEXTURES.coin, d, d, (g) => {
    const c = d / 2;
    g.fillStyle(0xb8860b);
    g.fillCircle(c, c, COIN_RADIUS);
    g.fillStyle(0xffd23f);
    g.fillCircle(c, c, COIN_RADIUS - 3);
    g.fillStyle(0xfff3b0);
    g.fillCircle(c - 3, c - 3, COIN_RADIUS - 10);
  });

  // Small white dot used for explosions and pickup sparkles.
  bake(scene, TEXTURES.spark, 8, 8, (g) => {
    g.fillStyle(0xffffff);
    g.fillCircle(4, 4, 4);
  });

  // One irregular rock per asteroid, seeded from its id so it looks the same every run.
  for (const asteroid of asteroids) {
    const r = asteroid.radius;
    const size = Math.ceil(r * 2 + 8);
    bake(scene, asteroidTextureKey(asteroid), size, size, (g) => {
      const rand = seededRandom(seedFromString(asteroid.id));
      const c = size / 2;
      const outline: Phaser.Math.Vector2[] = [];
      const corners = 14;
      for (let i = 0; i < corners; i++) {
        const angle = (i / corners) * Math.PI * 2;
        const radius = r * (0.86 + rand() * 0.14);
        outline.push(v(c + Math.cos(angle) * radius, c + Math.sin(angle) * radius));
      }
      g.fillStyle(0x6b5d52);
      g.fillPoints(outline, true);
      g.lineStyle(3, 0x3f362f);
      g.strokePoints(outline, true);
      g.fillStyle(0x857566);
      g.fillCircle(c - r * 0.25, c - r * 0.3, r * 0.35);
      g.fillStyle(0x4f443b);
      for (let i = 0; i < 4; i++) {
        const angle = rand() * Math.PI * 2;
        const dist = rand() * r * 0.55;
        g.fillCircle(
          c + Math.cos(angle) * dist,
          c + Math.sin(angle) * dist,
          r * (0.08 + rand() * 0.12),
        );
      }
    });
  }
}
