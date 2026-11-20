import Phaser from 'phaser';
import {
  dustDensityAt,
  gustFactor,
  LEVEL_GROUND_Y,
  rampWeight,
  wellCentre,
  type DustZone,
  type Hazard,
  type WellZone,
  type WindZone,
} from '@space-mission/shared';
import { gameSettings } from '../../settings/gameSettings';
import { paintFog } from '../../art/sprites';
import { hexToColour } from '../colours';
import { seededRandom } from '../logic/random';
import { ATLAS, ensureCanvasTexture, FRAMES } from '../textures';
import { moteVelocity } from '../logic/dustMotes';
import { speckSpin, swirlArmPoint, swirlSpin } from '../logic/wellSwirl';

interface Streak {
  image: Phaser.GameObjects.Image;
  zone: WindZone;
  x: number;
  y: number;
}

interface DustMote {
  image: Phaser.GameObjects.Image;
  zone: DustZone;
  x: number;
  y: number;
  speed: number;
}

interface WellVisual {
  zone: WellZone;
  ring: Phaser.GameObjects.Graphics;
  swirl: Phaser.GameObjects.Image;
  specks: { image: Phaser.GameObjects.Image; angle: number; t: number; speed: number }[];
}

/** Gravity-well swirl turn rate per 100 px/s² of pull, radians per second. */
const WELL_SPIN_PER_100 = 0.35;

/** Wind streaks move this fraction of the wind's acceleration value, in px/s (looks right). */
const STREAK_SPEED = 0.7;
/** Streaks are kept faint so they never compete with coins and obstacles. */
const STREAK_MAX_ALPHA = 0.28;
/** The HUD (coins, crashes, timer, warnings) owns the top of the screen: no arrows above this. */
const HUD_BAND_BOTTOM = 170;
const FOG_SIZE = 2400;
const FOG_CLEAR_RADIUS = 230;

/**
 * Makes hazards readable: wind zones show streaks moving with the wind (speed and opacity follow
 * gusts) plus chevrons at the edges that come into view before the push starts; dust storms show
 * a visible wall of dust ahead, drifting motes, and, inside, a fog that closes in around the ship.
 */
export class HazardLayer {
  private readonly streaks: Streak[] = [];
  private readonly motes: DustMote[] = [];
  private readonly walls: { image: Phaser.GameObjects.Image; zone: DustZone; x: number }[] = [];
  private readonly chevrons: { graphics: Phaser.GameObjects.Graphics; zone: WindZone }[] = [];
  private readonly fog: Phaser.GameObjects.Image | undefined;
  private readonly wells: WellVisual[] = [];
  /** Everything this layer added to the scene (Deep Space Run removes layers as it scrolls). */
  private readonly created: Phaser.GameObjects.GameObject[];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hazards: readonly Hazard[],
    dustColour: string,
    windColour: string,
  ) {
    const before = new Set(scene.children.list);
    const rand = seededRandom(4242);
    const windTint = hexToColour(windColour);
    const dustTint = hexToColour(dustColour);

    for (const zone of hazards) {
      if (zone.type === 'wind') {
        const top = zone.top ?? 0;
        const bottom = zone.bottom ?? LEVEL_GROUND_Y;
        const area = (zone.toX - zone.fromX) * (bottom - top);
        const count = Math.max(12, Math.min(55, Math.round(area / 24000)));
        for (let i = 0; i < count; i++) {
          // Streaks live strictly inside the zone (they wrap around within it).
          const x = zone.fromX + rand() * (zone.toX - zone.fromX);
          const y = top + 20 + rand() * (bottom - top - 40);
          const image = scene.add
            .image(x, y, ATLAS, FRAMES.streak)
            .setTint(windTint)
            .setScale(0.8 + rand() * 1.4, 0.6 + rand() * 0.8)
            .setDepth(4);
          this.streaks.push({ image, zone, x, y });
        }
        // Faint band + chevrons at the entry edge (visible on screen before the wind bites).
        scene.add
          .rectangle(zone.fromX, top, zone.toX - zone.fromX, bottom - top, windTint, 0.02)
          .setOrigin(0)
          .setDepth(3);
        const graphics = scene.add.graphics().setDepth(4);
        // Chevrons point the way the wind pushes (sideways, or down/up for a downdraft or an
        // updraft), at the zone's upwind edge for sideways wind and its left (entry) edge for
        // vertical wind, so they come into view before the push starts.
        const length = Math.hypot(zone.force.x, zone.force.y) || 1;
        const ux = zone.force.x / length;
        const uy = zone.force.y / length;
        const sideways = Math.abs(zone.force.x) >= Math.abs(zone.force.y);
        const edgeX = sideways && ux < 0 ? zone.toX + 34 : zone.fromX - 34;
        // Below the HUD band, so the arrows never cover the coin counter.
        for (let y = Math.max(top + 50, HUD_BAND_BOTTOM); y < bottom - 30; y += 110) {
          for (let k = 0; k < 2; k++) {
            const x = edgeX + k * 16 * ux;
            const cy = y + k * 16 * uy;
            graphics.fillStyle(windTint, 1);
            graphics.fillTriangle(
              x - 9 * ux - 14 * uy,
              cy - 9 * uy + 14 * ux,
              x - 9 * ux + 14 * uy,
              cy - 9 * uy - 14 * ux,
              x + 9 * ux,
              cy + 9 * uy,
            );
          }
        }
        this.chevrons.push({ graphics, zone });
      } else if (zone.type === 'well') {
        this.wells.push(this.createWell(scene, zone, rand));
      } else if (zone.type === 'dust') {
        const wallKey = ensureCanvasTexture(scene, 'dust-wall', 256, 900, (ctx) => {
          const wallRand = seededRandom(31);
          for (let i = 0; i < 60; i++) {
            const x = wallRand() * 256;
            const y = wallRand() * 900;
            const r = 60 + wallRand() * 110;
            const g = ctx.createRadialGradient(x, y, 0, x, y, r);
            g.addColorStop(0, 'rgba(255,255,255,0.28)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 256, 900);
          }
          // Fade the left and right edges so overlapping tiles blend into one cloud.
          ctx.globalCompositeOperation = 'destination-in';
          const fade = ctx.createLinearGradient(0, 0, 256, 0);
          fade.addColorStop(0, 'rgba(0,0,0,0)');
          fade.addColorStop(0.35, 'rgba(0,0,0,1)');
          fade.addColorStop(0.65, 'rgba(0,0,0,1)');
          fade.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = fade;
          ctx.fillRect(0, 0, 256, 900);
        });
        for (let x = zone.fromX; x < zone.toX; x += 160) {
          const image = scene.add
            .image(x + 100, LEVEL_GROUND_Y / 2, wallKey)
            .setTint(dustTint)
            .setScale(1.6, 1)
            .setDepth(6);
          this.walls.push({ image, zone, x: x + 100 });
        }
        const count = Math.round((zone.toX - zone.fromX) / 25);
        for (let i = 0; i < count; i++) {
          const x = zone.fromX + rand() * (zone.toX - zone.fromX);
          const y = 40 + rand() * (LEVEL_GROUND_Y - 60);
          const image = scene.add
            .image(x, y, ATLAS, FRAMES.dot)
            .setTint(dustTint)
            .setScale(0.4 + rand() * 0.8)
            .setDepth(6);
          this.motes.push({ image, zone, x, y, speed: 0.6 + rand() * 0.8 });
        }
      }
    }

    if (hazards.some((h) => h.type === 'dust')) {
      const fogKey = ensureCanvasTexture(scene, `fog-${dustColour}`, 512, 512, (ctx) =>
        paintFog(ctx, 512, dustColour, (FOG_CLEAR_RADIUS * 512) / FOG_SIZE),
      );
      this.fog = scene.add
        .image(0, 0, fogKey)
        .setDisplaySize(FOG_SIZE, FOG_SIZE)
        .setAlpha(0)
        .setDepth(8);
    }
    this.created = scene.children.list.filter((object) => !before.has(object));
  }

  /** Removes the layer's visuals (levels keep theirs for the whole run). */
  destroy(): void {
    for (const object of this.created) {
      this.scene.tweens.killTweensOf(object);
      object.destroy();
    }
    this.created.length = 0;
    this.streaks.length = 0;
    this.motes.length = 0;
    this.walls.length = 0;
    this.chevrons.length = 0;
    this.wells.length = 0;
  }

  /**
   * A gravity well: a soft glow, a swirl of spiral arms turning towards the centre, a dashed
   * ring at the edge (the pull starts there), and specks spiralling inwards. Readable at a
   * glance; with reduced motion the swirl and specks stay still.
   */
  private createWell(scene: Phaser.Scene, zone: WellZone, rand: () => number): WellVisual {
    const swirlKey = ensureCanvasTexture(scene, 'well-swirl', 256, 256, (ctx) => {
      const c = 128;
      const glow = ctx.createRadialGradient(c, c, 0, c, c, c);
      glow.addColorStop(0, 'rgba(200,170,255,0.35)');
      glow.addColorStop(0.6, 'rgba(140,110,255,0.12)');
      glow.addColorStop(1, 'rgba(120,90,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(220,205,255,0.55)';
      ctx.lineCap = 'round';
      for (let arm = 0; arm < 4; arm++) {
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const p = swirlArmPoint(arm, i / 60);
          const x = c + p.x;
          const y = c + p.y;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    });
    const swirl = scene.add
      .image(zone.x, zone.y, swirlKey)
      .setDisplaySize(zone.radius * 2, zone.radius * 2)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.7)
      .setDepth(3);
    // Drawn around (0, 0) and positioned each frame, so a moving well's ring glides with it.
    const ring = scene.add.graphics().setDepth(3).setPosition(zone.x, zone.y);
    // Dashed ring: the edge of the pull.
    const dashes = Math.max(24, Math.round(zone.radius / 9));
    for (let i = 0; i < dashes; i += 1) {
      const a0 = (i / dashes) * Math.PI * 2;
      const a1 = a0 + (Math.PI * 2) / dashes / 2;
      ring.lineStyle(3, 0xc9b8ff, 0.8).beginPath();
      ring.arc(0, 0, zone.radius, a0, a1);
      ring.strokePath();
    }
    ring.fillStyle(0xffffff, 0.8).fillCircle(0, 0, 4);
    const specks = Array.from({ length: Math.round(zone.radius / 16) }, () => ({
      image: scene.add
        .image(zone.x, zone.y, ATLAS, FRAMES.dot)
        .setTint(0xd8c8ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(3),
      angle: rand() * Math.PI * 2,
      t: rand(),
      speed: 0.18 + rand() * 0.2,
    }));
    return { zone, ring, swirl, specks };
  }

  update(t: number, dt: number, shipX: number, shipY: number): void {
    const still = gameSettings.get().reducedMotion;
    for (const w of this.wells) {
      // A moving well's position is gameplay (its pull moves with it), so it glides even with
      // reduced motion; only the decorative spin and specks stop.
      const centre = wellCentre(w.zone, t);
      w.ring.setPosition(centre.x, centre.y);
      w.swirl.setPosition(centre.x, centre.y);
      const pulse = gustFactor(w.zone.gust, t);
      w.ring.setAlpha(0.55 + 0.45 * pulse);
      w.swirl.setAlpha(0.35 + 0.45 * pulse);
      // Clockwise, so the arms flow inwards with the pull and turn the same way as the specks.
      if (!still) w.swirl.rotation += swirlSpin(w.zone.strength, WELL_SPIN_PER_100, pulse, dt);
      for (const s of w.specks) {
        s.image.setVisible(!still);
        if (still) continue;
        // Spiral in from the ring to the core, then start again at the ring.
        s.t -= s.speed * (0.4 + 0.6 * pulse) * dt;
        if (s.t <= 0.08) s.t += 0.92;
        s.angle += speckSpin(s.t, dt);
        const rr = s.t * w.zone.radius;
        s.image
          .setPosition(centre.x + Math.cos(s.angle) * rr, centre.y + Math.sin(s.angle) * rr)
          .setScale(0.35 + 0.4 * (1 - s.t))
          .setAlpha(0.8 * Math.min(1, (1 - s.t) * 3));
      }
    }
    for (const s of this.streaks) {
      const { zone } = s;
      const factor = gustFactor(zone.gust, t);
      const vx = zone.force.x * STREAK_SPEED * factor;
      const vy = zone.force.y * STREAK_SPEED * factor;
      s.x += vx * dt;
      s.y += vy * dt;
      const span = zone.toX - zone.fromX;
      if (s.x > zone.toX) s.x -= span;
      if (s.x < zone.fromX) s.x += span;
      const top = zone.top ?? 0;
      const bottom = zone.bottom ?? LEVEL_GROUND_Y;
      if (s.y > bottom) s.y -= bottom - top;
      if (s.y < top) s.y += bottom - top;
      const strength = Math.min(1, Math.hypot(zone.force.x, zone.force.y) / 600);
      s.image
        .setPosition(s.x, s.y)
        .setRotation(Math.atan2(vy, vx || 1e-6))
        .setAlpha(
          STREAK_MAX_ALPHA *
            (0.25 + 0.75 * Math.abs(factor)) *
            strength *
            rampWeight(s.x, zone.fromX, zone.toX, 220),
        );
    }
    const pulse = 0.3 + 0.2 * Math.sin(t * 4);
    for (const c of this.chevrons) c.graphics.setAlpha(pulse);

    for (const w of this.walls) {
      w.image.setAlpha(w.zone.density * 0.75 * rampWeight(w.x, w.zone.fromX, w.zone.toX, 300));
    }
    for (const m of this.motes) {
      const v = moteVelocity(m.zone.push, gustFactor(m.zone.gust, t), m.speed);
      m.x += v.x * dt;
      m.y += v.y * dt;
      const span = m.zone.toX - m.zone.fromX;
      if (m.x < m.zone.fromX) m.x += span;
      if (m.x > m.zone.toX) m.x -= span;
      if (m.y > LEVEL_GROUND_Y) m.y -= LEVEL_GROUND_Y - 40;
      if (m.y < 40) m.y += LEVEL_GROUND_Y - 40;
      m.image.setPosition(m.x, m.y).setAlpha(0.6 * rampWeight(m.x, m.zone.fromX, m.zone.toX));
    }
    if (this.fog) {
      this.fog.setPosition(shipX, shipY).setAlpha(dustDensityAt(this.hazards, shipX));
    }
  }
}
