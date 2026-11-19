import type Phaser from 'phaser';
import {
  DARKNESS_LIMITS,
  darknessAt,
  darkOutlineAlpha,
  HAZARD_LIMITS,
  type Hazard,
} from '@space-mission/shared';
import { ensureCanvasTexture } from '../textures';

/** Something the outline layer can trace: a circle at (x, y). */
export interface Outlined {
  x: number;
  y: number;
  radius: number;
}

/** Above obstacles and coins (9) and the engine flame (9.5), below the ship (10). */
const DARK_DEPTH = 9.7;
const OUTLINE_DEPTH = 9.8;
/** The darkness image is centred on the ship and must cover the whole view from any position. */
const FOG_DISPLAY = 3600;
const FOG_TEXTURE = 512;

/**
 * Night-side darkness (TRAPPIST-1 e–h, Kepler-90): a dark fog centred on the ship with a soft
 * light around it, plus outlines drawn above the dark, so obstacles, coins and gravity wells are
 * never hidden until it is too late (they fade in from DARKNESS_LIMITS.outlineRangePx). Steady:
 * nothing flickers or pulses, so it needs no reduced-motion variant.
 */
export class DarknessLayer {
  private readonly fog: Phaser.GameObjects.Image;
  private readonly outlines: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    private readonly hazards: readonly Hazard[],
  ) {
    const key = ensureCanvasTexture(scene, 'night-fog', FOG_TEXTURE, FOG_TEXTURE, (ctx) => {
      const c = FOG_TEXTURE / 2;
      const k = FOG_TEXTURE / FOG_DISPLAY;
      const g = ctx.createRadialGradient(
        c,
        c,
        DARKNESS_LIMITS.lightRadiusPx * k,
        c,
        c,
        DARKNESS_LIMITS.lightFadePx * k,
      );
      g.addColorStop(0, 'rgba(2,3,10,0)');
      g.addColorStop(0.5, 'rgba(2,3,10,0.7)');
      g.addColorStop(1, 'rgba(2,3,10,1)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, FOG_TEXTURE, FOG_TEXTURE);
    });
    this.fog = scene.add
      .image(0, 0, key)
      .setDisplaySize(FOG_DISPLAY, FOG_DISPLAY)
      .setAlpha(0)
      .setDepth(DARK_DEPTH);
    this.outlines = scene.add.graphics().setDepth(OUTLINE_DEPTH);
  }

  /** Darkness at the ship's x, 0…maxDarkness (also the fog's opacity). */
  darknessAt(x: number): number {
    return darknessAt(this.hazards, x);
  }

  update(
    shipX: number,
    shipY: number,
    obstacles: readonly Outlined[],
    coins: readonly Outlined[],
    wells: readonly Outlined[],
  ): void {
    const darkness = darknessAt(this.hazards, shipX);
    this.fog.setPosition(shipX, shipY).setAlpha(darkness);
    this.outlines.clear();
    if (darkness < 0.02) return;
    // Outlines matter as much as the darkness hides: none in the light dusk at a zone's edge.
    const strength = Math.min(1, darkness / HAZARD_LIMITS.maxDarkness);
    const trace = (items: readonly Outlined[], width: number, colour: number, max: number) => {
      for (const item of items) {
        const gap = Math.hypot(item.x - shipX, item.y - shipY) - item.radius;
        const alpha = darkOutlineAlpha(Math.max(0, gap)) * strength * max;
        if (alpha <= 0.01) continue;
        this.outlines.lineStyle(width, colour, alpha).strokeCircle(item.x, item.y, item.radius);
      }
    };
    trace(wells, 2.5, 0xc9b8ff, 0.7);
    trace(obstacles, 3.5, 0xdfeeff, 0.95);
    trace(coins, 2.5, 0xffd23f, 0.9);
  }
}
