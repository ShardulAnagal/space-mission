import type Phaser from 'phaser';
import { BACKDROPS, type Backdrop, type BodyPlacement } from '../../art/backdrops';
import { drawPlanet, drawStar, PLANET_ART, STAR_COLOURS } from '../../art/planets';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { seededRandom } from '../logic/random';
import { hexToColour } from '../colours';
import { ATLAS, ensureCanvasTexture, FRAMES } from '../textures';

/**
 * How much the whole background (sky, stars, sun, planets, far particles) is dimmed, so coins
 * and obstacles stand out: a dark, slightly blue veil between the backdrop and the play layer
 * that both darkens and desaturates. Bright gas giants fill the most sky, so they get more.
 */
const BACKDROP_DIM = 0.32;
const BACKDROP_DIM_BY_PLANET: Readonly<Record<string, number>> = {
  'sol-jupiter': 0.4,
  'sol-saturn': 0.4,
  'sol-uranus': 0.4,
  'sol-neptune': 0.36,
};

/** Texture radius planets and stars are painted at (then scaled): soft, and quick to generate. */
const PLANET_TEXTURE_R = 400;
const STAR_TEXTURE_R = 96;

interface Particle {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  parallax: number;
}

/**
 * Builds a level's layered background and animates its near layer. Solar System levels get the
 * full treatment (sky, stars, Sun, moons, planet, near effects); other levels get stars and glow.
 */
export class BackdropLayers {
  private readonly particles: Particle[] = [];
  private readonly spec: Backdrop | undefined;

  constructor(
    private readonly scene: Phaser.Scene,
    planetId: string,
    private readonly levelWidth: number,
    fallbackGlow: number,
  ) {
    this.spec = BACKDROPS[planetId];
    this.createStars(this.spec?.stars ?? 1);
    if (!this.spec) {
      this.createHorizonGlow(fallbackGlow, 0.28);
      return;
    }
    const spec = this.spec;
    this.createSky(spec);
    this.createSun(spec.sun, planetId, spec.star);
    for (const extra of spec.extraStars ?? []) this.createSun(extra, planetId, extra.star);
    for (const moon of spec.moons ?? []) this.createBody(moon.art, moon, -12, false);
    if (spec.planet) this.createBody(spec.planet.art, spec.planet, -10, spec.planet.horizon);
    this.createHorizonGlow(hexToColour(spec.sky.bottom), 0.35);
    if (spec.tint) {
      scene.add
        .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, hexToColour(spec.tint.colour), spec.tint.alpha)
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(30);
    }
    this.createNear(spec);
    this.createDimmer(BACKDROP_DIM_BY_PLANET[planetId] ?? BACKDROP_DIM);
  }

  /** The veil sits above every background layer (depth < −1) and below the play layer. */
  private createDimmer(alpha: number): void {
    this.scene.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x05060f, alpha)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(-1);
  }

  private createStars(brightness: number): void {
    if (brightness <= 0) return;
    const rand = seededRandom(1234);
    const layers = [
      { factor: 0.04, count: 170, size: [0.6, 1.3], alpha: [0.25, 0.55] },
      { factor: 0.12, count: 110, size: [1.0, 1.8], alpha: [0.35, 0.7] },
      { factor: 0.3, count: 50, size: [1.4, 2.4], alpha: [0.5, 0.95] },
    ] as const;
    for (const layer of layers) {
      const width = GAME_WIDTH + (this.levelWidth - GAME_WIDTH) * layer.factor + 200;
      const g = this.scene.add.graphics().setScrollFactor(layer.factor, 0).setDepth(-20);
      for (let i = 0; i < layer.count; i++) {
        const size = layer.size[0] + rand() * (layer.size[1] - layer.size[0]);
        const alpha = (layer.alpha[0] + rand() * (layer.alpha[1] - layer.alpha[0])) * brightness;
        g.fillStyle(0xffffff, alpha);
        g.fillCircle(rand() * width, rand() * 760, size);
      }
    }
  }

  private createSky(spec: Backdrop): void {
    const key = `sky-${spec.sky.top}-${spec.sky.bottom}`;
    ensureCanvasTexture(this.scene, key, 4, 256, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      const rgba = (hex: string, a: number) => {
        const v = Number.parseInt(hex.slice(1), 16);
        return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
      };
      g.addColorStop(0, rgba(spec.sky.top, spec.sky.topAlpha));
      g.addColorStop(1, rgba(spec.sky.bottom, spec.sky.bottomAlpha));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 4, 256);
    });
    this.scene.add
      .image(0, 0, key)
      .setOrigin(0)
      .setDisplaySize(GAME_WIDTH, GAME_HEIGHT)
      .setScrollFactor(0)
      .setDepth(-21);
  }

  private createSun(sun: BodyPlacement, planetId: string, starKey = 'sol'): void {
    const size = Math.ceil(STAR_TEXTURE_R * 6.6);
    const key = ensureCanvasTexture(this.scene, `star-${starKey}`, size, size, (ctx) =>
      drawStar(ctx, size / 2, size / 2, STAR_TEXTURE_R, STAR_COLOURS[starKey] ?? STAR_COLOURS.sol),
    );
    const image = this.scene.add
      .image(sun.x, sun.y, key)
      .setScale(sun.r / STAR_TEXTURE_R)
      .setScrollFactor(sun.scroll, 0)
      .setDepth(-15);
    // The Sun on Mercury pulses very gently (a living star, and it reads as heat).
    if (planetId === 'sol-mercury-demo') {
      this.scene.tweens.add({
        targets: image,
        scale: image.scale * 1.03,
        duration: 2200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private createBody(artKey: string, place: BodyPlacement, depth: number, horizon: boolean): void {
    const art = PLANET_ART[artKey];
    if (!art) return;
    const extent = Math.max(1.15, art.rings?.outer ?? 0);
    const size = Math.ceil(PLANET_TEXTURE_R * extent * 2 + 16);
    const key = ensureCanvasTexture(
      this.scene,
      `planet-${artKey}-${horizon ? 'h' : 's'}`,
      size,
      size,
      (ctx) =>
        drawPlanet(ctx, art, size / 2, size / 2, PLANET_TEXTURE_R, {
          maxDetailPx: 560,
          viewTilt: horizon ? 0.75 : 0,
        }),
    );
    this.scene.add
      .image(place.x, place.y, key)
      .setScale(place.r / PLANET_TEXTURE_R)
      .setScrollFactor(place.scroll, 0)
      .setDepth(depth);
  }

  private createHorizonGlow(colour: number, alpha: number): void {
    const glow = this.scene.add.graphics().setScrollFactor(0, 0).setDepth(-5);
    glow.fillGradientStyle(colour, colour, colour, colour, 0, 0, alpha, alpha);
    glow.fillRect(0, 830 - 260, GAME_WIDTH, 260);
  }

  private createNear(spec: Backdrop): void {
    if (spec.near === 'none') return;
    const rand = seededRandom(77);
    const tint = hexToColour(spec.nearColour);
    const add = (
      count: number,
      make: () => Omit<Particle, 'image'> & {
        frame: string;
        scale: number;
        alpha: number;
        scaleY?: number;
      },
    ) => {
      for (let i = 0; i < count; i++) {
        const p = make();
        const image = this.scene.add
          .image(p.x, p.y, ATLAS, p.frame)
          .setScrollFactor(0)
          .setTint(tint)
          .setScale(p.scale, p.scaleY ?? p.scale)
          .setAlpha(p.alpha)
          .setDepth(p.parallax > 1 ? 25 : -4);
        this.particles.push({ image, x: p.x, y: p.y, vx: p.vx, vy: p.vy, parallax: p.parallax });
      }
    };
    const anyX = () => rand() * (GAME_WIDTH + 200) - 100;
    switch (spec.near) {
      case 'dust':
        add(70, () => ({
          frame: FRAMES.dot,
          x: anyX(),
          y: 200 + rand() * 650,
          vx: -30 - rand() * 50,
          vy: 4 + rand() * 8,
          parallax: 0.8 + rand() * 0.5,
          scale: 0.3 + rand() * 0.5,
          alpha: 0.25 + rand() * 0.35,
        }));
        break;
      case 'ringParticles':
        add(90, () => ({
          frame: FRAMES.dot,
          x: anyX(),
          y: rand() * 820,
          vx: -12 - rand() * 18,
          vy: 0,
          parallax: 0.5 + rand() * 0.9,
          scale: 0.15 + rand() * 0.35,
          alpha: 0.35 + rand() * 0.45,
        }));
        break;
      case 'ice':
        add(60, () => ({
          frame: FRAMES.sparkle,
          x: anyX(),
          y: rand() * 820,
          vx: -8 - rand() * 14,
          vy: 6 + rand() * 10,
          parallax: 0.6 + rand() * 0.7,
          scale: 0.2 + rand() * 0.3,
          alpha: 0.3 + rand() * 0.4,
        }));
        break;
      case 'streaks':
        add(40, () => ({
          frame: FRAMES.streak,
          x: anyX(),
          y: 120 + rand() * 650,
          vx: -260 - rand() * 220,
          vy: 0,
          parallax: 0.7 + rand() * 0.5,
          scale: 1 + rand() * 1.5,
          scaleY: 1,
          alpha: 0.12 + rand() * 0.18,
        }));
        break;
      case 'embers':
        add(45, () => ({
          frame: FRAMES.dot,
          x: anyX(),
          y: 300 + rand() * 520,
          vx: -20 - rand() * 20,
          vy: -30 - rand() * 40,
          parallax: 0.8 + rand() * 0.4,
          scale: 0.2 + rand() * 0.35,
          alpha: 0.5 + rand() * 0.4,
        }));
        break;
      case 'heat':
        add(30, () => ({
          frame: FRAMES.dot,
          x: anyX(),
          y: 600 + rand() * 220,
          vx: -6,
          vy: -18 - rand() * 18,
          parallax: 0.9,
          scale: 0.6 + rand() * 0.8,
          alpha: 0.08 + rand() * 0.1,
        }));
        break;
      case 'clouds': {
        const key = ensureCanvasTexture(this.scene, 'cloud', 512, 160, (ctx) => {
          const cloudRand = seededRandom(9);
          for (let i = 0; i < 14; i++) {
            const x = 60 + cloudRand() * 392;
            const y = 50 + cloudRand() * 60;
            const r = 30 + cloudRand() * 50;
            const g = ctx.createRadialGradient(x, y, 0, x, y, r);
            g.addColorStop(0, 'rgba(255,255,255,0.55)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 512, 160);
          }
        });
        for (let i = 0; i < 14; i++) {
          const far = i < 8;
          const x = anyX();
          const y = far ? 120 + rand() * 300 : 520 + rand() * 300;
          const image = this.scene.add
            .image(x, y, key)
            .setScrollFactor(0)
            .setTint(tint)
            .setScale(far ? 1.2 + rand() : 1.6 + rand())
            .setAlpha(far ? 0.35 : 0.45)
            .setDepth(far ? -4 : 24);
          this.particles.push({
            image,
            x,
            y,
            vx: far ? -8 : -20,
            vy: 0,
            parallax: far ? 0.3 : 1.15,
          });
        }
        break;
      }
    }
  }

  /** Moves near-layer particles: their own drift plus parallax with the camera, wrapping around. */
  update(scrollDelta: number, dt: number): void {
    const span = GAME_WIDTH + 400;
    for (const p of this.particles) {
      p.x += p.vx * dt - scrollDelta * p.parallax;
      p.y += p.vy * dt;
      if (p.x < -200) p.x += span;
      if (p.x > GAME_WIDTH + 200) p.x -= span;
      if (p.y > 840) p.y -= 760;
      if (p.y < 60) p.y += 760;
      p.image.setPosition(p.x, p.y);
    }
  }
}
