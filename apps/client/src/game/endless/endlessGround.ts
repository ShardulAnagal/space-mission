import type Phaser from 'phaser';
import {
  getPlanetById,
  getPlanetPalette,
  LEVEL_GROUND_Y,
  LEVEL_HEIGHT,
} from '@space-mission/shared';
import { hexToColour, lightenColour, shadeColour } from '../colours';
import { GAME_WIDTH } from '../constants';
import { GAS_GIANTS } from '../gasGiants';
import { seededRandom } from '../logic/random';
import { ensureCanvasTexture } from '../textures';

const TILE = 1024;
/** Gas giants get a soft glow rising above the cloud deck. */
const GLOW = 52;

const rgba = (colour: number, alpha: number) =>
  `rgba(${(colour >> 16) & 255},${(colour >> 8) & 255},${colour & 255},${alpha})`;

/**
 * The floor of a Deep Space Run zone, the same look as the levels' (solid ground, or a cloud deck
 * on gas giants), painted once into a tile that scrolls with the camera: the run never ends, so
 * it can't be one long drawing like a level's. Fades with its zone's backdrop.
 */
export class EndlessGround {
  private readonly sprite: Phaser.GameObjects.TileSprite;
  private readonly key: string;

  constructor(
    private readonly scene: Phaser.Scene,
    planetId: string,
  ) {
    const planet = getPlanetById(planetId);
    const colour = hexToColour(planet ? getPlanetPalette(planet).secondary : '#888888');
    const gas = GAS_GIANTS.has(planetId);
    const height = LEVEL_HEIGHT - LEVEL_GROUND_Y + GLOW;
    this.key = `endless-ground-${planetId}`;
    ensureCanvasTexture(scene, this.key, TILE, height, (ctx) =>
      gas ? paintCloudDeck(ctx, colour, height) : paintGround(ctx, colour, height),
    );
    this.sprite = scene.add
      .tileSprite(0, LEVEL_GROUND_Y - GLOW, GAME_WIDTH, height, this.key)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(2);
  }

  update(scrollX: number): void {
    this.sprite.tilePositionX = scrollX;
  }

  setAlpha(alpha: number): void {
    this.sprite.setAlpha(alpha);
  }

  setVisible(visible: boolean): void {
    this.sprite.setVisible(visible);
  }

  destroy(): void {
    this.sprite.destroy();
    try {
      if (this.scene.textures.exists(this.key)) this.scene.textures.remove(this.key);
    } catch {
      // The game is being torn down: its textures go with it.
    }
  }
}

/** Ellipses drawn three times (−TILE, 0, +TILE) so the tile wraps without a seam. */
function wrapEllipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  for (const dx of [-TILE, 0, TILE]) {
    ctx.beginPath();
    ctx.ellipse(x + dx, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintGround(ctx: CanvasRenderingContext2D, surface: number, height: number): void {
  const top = GLOW;
  const g = ctx.createLinearGradient(0, top, 0, height);
  g.addColorStop(0, rgba(shadeColour(surface, 0.62), 1));
  g.addColorStop(1, rgba(shadeColour(surface, 0.3), 1));
  ctx.fillStyle = g;
  ctx.fillRect(0, top, TILE, height - top);
  ctx.fillStyle = rgba(surface, 0.9);
  ctx.fillRect(0, top, TILE, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(0, top, TILE, 1);
  const rand = seededRandom(99);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let x = 40; x < TILE; x += 90 + rand() * 120) {
    wrapEllipse(ctx, x, top + 22 + rand() * 40, (20 + rand() * 50) / 2, (6 + rand() * 8) / 2);
  }
}

function paintCloudDeck(ctx: CanvasRenderingContext2D, cloud: number, height: number): void {
  const top = GLOW;
  const light = lightenColour(cloud, 0.35);
  const glow = ctx.createLinearGradient(0, 0, 0, top);
  glow.addColorStop(0, rgba(light, 0));
  glow.addColorStop(1, rgba(light, 0.18));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, TILE, top);
  const g = ctx.createLinearGradient(0, top + 8, 0, height);
  g.addColorStop(0, rgba(shadeColour(cloud, 0.75), 1));
  g.addColorStop(1, rgba(shadeColour(cloud, 0.32), 1));
  ctx.fillStyle = g;
  ctx.fillRect(0, top + 8, TILE, height - top - 8);
  const rand = seededRandom(77);
  for (let y = top + 26; y < height; y += 14 + rand() * 10) {
    ctx.fillStyle = rgba(light, 0.05 + rand() * 0.07);
    for (let x = rand() * 200; x < TILE; x += 240 + rand() * 260) {
      wrapEllipse(ctx, x, y, (180 + rand() * 280) / 2, (5 + rand() * 6) / 2);
    }
  }
  for (let x = -60; x < TILE; x += 50 + rand() * 60) {
    ctx.fillStyle = rgba(shadeColour(cloud, 0.8), 0.9);
    wrapEllipse(ctx, x, top + 14 + rand() * 6, (110 + rand() * 90) / 2, (26 + rand() * 12) / 2);
  }
  for (let x = -40; x < TILE; x += 70 + rand() * 90) {
    ctx.fillStyle = rgba(lightenColour(cloud, 0.12), 0.55);
    wrapEllipse(ctx, x, top + 6 + rand() * 5, (70 + rand() * 80) / 2, (14 + rand() * 8) / 2);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, top, TILE, 1);
}
