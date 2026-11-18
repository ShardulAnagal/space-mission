import type Phaser from 'phaser';
import {
  dustDensityAt,
  gustFactor,
  LEVEL_GROUND_Y,
  rampWeight,
  type DustZone,
  type Hazard,
  type WindZone,
} from '@space-mission/shared';
import { paintFog } from '../../art/sprites';
import { hexToColour } from '../colours';
import { seededRandom } from '../logic/random';
import { ATLAS, ensureCanvasTexture, FRAMES } from '../textures';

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

  constructor(
    scene: Phaser.Scene,
    private readonly hazards: readonly Hazard[],
    dustColour: string,
    windColour: string,
  ) {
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
        const dir = Math.sign(zone.force.x) || 1;
        const edgeX = dir > 0 ? zone.fromX - 34 : zone.toX + 34;
        // Below the HUD band, so the arrows never cover the coin counter.
        for (let y = Math.max(top + 50, HUD_BAND_BOTTOM); y < bottom - 30; y += 110) {
          for (let k = 0; k < 2; k++) {
            const x = edgeX + k * 16 * dir;
            graphics.fillStyle(windTint, 1);
            graphics.fillTriangle(x - 9 * dir, y - 14, x - 9 * dir, y + 14, x + 9 * dir, y);
          }
        }
        this.chevrons.push({ graphics, zone });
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
  }

  update(t: number, dt: number, shipX: number, shipY: number): void {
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
      const push = m.zone.push ?? { x: -120, y: 0 };
      const factor = gustFactor(m.zone.gust, t);
      m.x += (push.x * 0.8 * factor - 30) * m.speed * dt;
      m.y += push.y * 0.4 * factor * m.speed * dt;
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
