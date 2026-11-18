import Phaser from 'phaser';
import {
  flarePhase,
  geyserHeightAt,
  geyserPhase,
  inGeyser,
  isShadowed,
  LEVEL_GROUND_Y,
  SHADOW_WIDTH_FACTOR,
  type FlareZone,
  type GeyserZone,
  type LevelDefinition,
  type Vec2,
} from '@space-mission/shared';
import { audio } from '../../audio/audioManager';
import { GAME_WIDTH } from '../constants';
import { tuning } from '../tuning';
import { ATLAS, COMBAT_FRAMES, ensureCanvasTexture, FRAMES } from '../textures';

/** Something that casts a flare shadow (an obstacle, at its current position). */
export interface ShadowCaster {
  x: number;
  y: number;
  radius: number;
}

/** What the HUD needs to show about flares this frame. */
export interface FlareHud {
  /** Seconds until a flare hits (while the ship is near a flare zone), else null. */
  warning: number | null;
  /** A flare is burning near the ship right now. */
  active: boolean;
}

interface GeyserVisual {
  zone: GeyserZone;
  vent: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  bubbles: Phaser.GameObjects.Image[];
  column: Phaser.GameObjects.Image;
  warned: number;
  hitCycle: number;
}

interface FlareState {
  zone: FlareZone;
  hitCycle: number;
  warnedCycle: number;
}

/** Index of the cycle a timed hazard is in at time t (warnings and hits happen once per cycle). */
function cycleIndex(t: number, period: number, offset = 0): number {
  return Math.floor((t - offset) / period);
}

/**
 * Timed hazards: lava geysers and star flares. Used by every level that has them, with or
 * without combat. Each eruption or flare is announced first (geysers bubble and glow at the vent
 * with a warning sound; flares tint the screen and count down in the HUD), and hits once per
 * cycle through `onHit`: a crash in the Milky Way, damage in the combat drafts.
 *
 * Flare light comes straight down, so obstacles cast shadows to the ground below them; the
 * shadows are drawn all the time and darken as a flare approaches.
 */
export class TimedHazards {
  private readonly geysers: GeyserVisual[] = [];
  private readonly flares: FlareState[] = [];
  private readonly shadows: Phaser.GameObjects.Graphics | undefined;
  private flare: FlareHud = { warning: null, active: false };

  constructor(
    private readonly scene: Phaser.Scene,
    level: LevelDefinition,
    private readonly ship: Phaser.GameObjects.Image,
    private readonly casters: () => readonly ShadowCaster[],
    private readonly onHit: (from: Vec2) => void,
  ) {
    const glowKey = ensureCanvasTexture(scene, 'geyser-glow', 128, 64, (ctx) => {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 58);
      g.addColorStop(0, 'rgba(255,190,90,0.95)');
      g.addColorStop(0.45, 'rgba(255,110,40,0.55)');
      g.addColorStop(1, 'rgba(255,60,20,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 64);
    });
    const ventKey = ensureCanvasTexture(scene, 'geyser-vent', 96, 24, (ctx) => {
      ctx.fillStyle = '#2a0f08';
      ctx.beginPath();
      ctx.ellipse(48, 14, 44, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,50,0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
    for (const zone of level.hazards ?? []) {
      if (zone.type === 'geyser') {
        // The vent is always visible, so the player knows where lava can come from.
        const vent = scene.add
          .image(zone.x, LEVEL_GROUND_Y + 2, ventKey)
          .setDisplaySize(zone.width + 16, 22)
          .setDepth(4);
        const glow = scene.add
          .image(zone.x, LEVEL_GROUND_Y, glowKey)
          .setOrigin(0.5, 1)
          .setDisplaySize(zone.width * 2.2, 90)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0.15)
          .setDepth(4);
        const bubbles = Array.from({ length: 5 }, () =>
          scene.add
            .image(zone.x, LEVEL_GROUND_Y - 6, ATLAS, FRAMES.dot)
            .setTint(0xff9a3a)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(4)
            .setVisible(false),
        );
        const column = scene.add
          .image(zone.x, LEVEL_GROUND_Y, ATLAS, COMBAT_FRAMES.lava)
          .setOrigin(0.5, 1)
          .setDepth(4)
          .setVisible(false);
        this.geysers.push({ zone, vent, glow, bubbles, column, warned: -1, hitCycle: -1 });
      } else if (zone.type === 'flare') {
        this.flares.push({ zone, hitCycle: -1, warnedCycle: -1 });
      }
    }
    if (this.flares.length > 0) this.shadows = scene.add.graphics().setDepth(3);
  }

  /** `t` is the level clock (frozen during the countdown); hits only happen while `playing`. */
  update(t: number, playing: boolean): void {
    this.updateGeysers(t, playing);
    this.updateFlares(t, playing);
  }

  hud(): FlareHud {
    return this.flare;
  }

  private updateGeysers(t: number, playing: boolean): void {
    for (const g of this.geysers) {
      const { zone } = g;
      const phase = geyserPhase(zone, t);
      const warning = phase.state === 'warning';
      // Warning: the vent glows brighter and bubbles rise faster as the eruption builds.
      g.glow.setAlpha(
        warning
          ? 0.35 + 0.55 * phase.progress + 0.1 * Math.sin(t * 22)
          : phase.state === 'active'
            ? 0.9
            : 0.15,
      );
      g.bubbles.forEach((bubble, i) => {
        bubble.setVisible(warning);
        if (!warning) return;
        const k = (phase.progress * (2 + phase.progress * 3) + i / g.bubbles.length) % 1;
        bubble
          .setPosition(
            zone.x + Math.sin(i * 2.4 + t * 3) * zone.width * 0.3,
            LEVEL_GROUND_Y - 6 - k * 60,
          )
          .setScale(0.5 + phase.progress * 0.9)
          .setAlpha(0.9 * (1 - k));
      });
      if (warning) {
        const cycle = cycleIndex(t, zone.periodSeconds, zone.offsetSeconds);
        if (playing && g.warned !== cycle && Math.abs(zone.x - this.ship.x) < GAME_WIDTH) {
          g.warned = cycle;
          audio.play('geyserWarning');
        }
      }
      const height = geyserHeightAt(zone, t);
      g.column.setVisible(height > 0);
      if (height > 0) g.column.setDisplaySize(zone.width, height);
      if (
        playing &&
        this.ship.visible &&
        inGeyser(zone, t, this.ship.x, this.ship.y, tuning.shipHitboxRadius)
      ) {
        const cycle = cycleIndex(t, zone.periodSeconds, zone.offsetSeconds);
        if (g.hitCycle !== cycle) {
          g.hitCycle = cycle;
          this.onHit({ x: zone.x, y: LEVEL_GROUND_Y });
        }
      }
    }
  }

  private updateFlares(t: number, playing: boolean): void {
    this.flare = { warning: null, active: false };
    if (!this.shadows) return;
    this.shadows.clear();
    const casters = this.casters();
    for (const f of this.flares) {
      const { zone } = f;
      const phase = flarePhase(zone, t);
      const near = this.ship.x > zone.fromX - 700 && this.ship.x < zone.toX;
      const strength = phase.state === 'active' ? 0.55 : phase.state === 'warning' ? 0.38 : 0.2;
      for (const c of casters) {
        if (c.x < zone.fromX - c.radius || c.x > zone.toX + c.radius) continue;
        const w = c.radius * SHADOW_WIDTH_FACTOR;
        this.shadows
          .fillStyle(0x000000, strength)
          .fillRect(c.x - w, c.y, w * 2, LEVEL_GROUND_Y - c.y);
        // A bright edge on the ground marks the safe shade clearly.
        this.shadows
          .fillStyle(0x7ef9ff, 0.25 + strength * 0.4)
          .fillRect(c.x - w, LEVEL_GROUND_Y - 4, w * 2, 4);
      }
      if (!near) continue;
      const cycle = cycleIndex(t, zone.periodSeconds, zone.offsetSeconds);
      if (phase.state === 'warning') {
        this.flare.warning = phase.remaining;
        if (playing && f.warnedCycle !== cycle) {
          f.warnedCycle = cycle;
          audio.play('flareWarning');
        }
      }
      if (phase.state === 'active') {
        this.flare.active = true;
        const inZone = this.ship.x >= zone.fromX && this.ship.x < zone.toX;
        if (
          playing &&
          this.ship.visible &&
          inZone &&
          f.hitCycle !== cycle &&
          !isShadowed(this.ship.x, this.ship.y, casters)
        ) {
          f.hitCycle = cycle;
          this.onHit({ x: this.ship.x, y: 0 });
        }
      }
    }
  }
}
