import Phaser from 'phaser';
import { getPlanetById } from '@space-mission/shared';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { formatRunTime } from '../../lib/format';
import { planetLabel } from '../planets';
import { RESUME_REQUEST } from '../pause';
import { REGISTRY_KEYS, type RunState } from '../runState';
import { SCENES } from '../sceneKeys';
import type { DevHud } from './devHud';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const SHADOW = { offsetX: 0, offsetY: 2, color: '#000000', blur: 6, fill: true };

function textStyle(
  size: number,
  color: string,
  bold = true,
): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: FONT,
    fontSize: `${size}px`,
    fontStyle: bold ? 'bold' : 'normal',
    color,
    shadow: SHADOW,
  };
}

/**
 * HUD drawn in Phaser in its own scene, so camera shake and scrolling in FlightScene never move it.
 * Reads the shared RunState from the registry each frame (FlightScene is the only writer).
 * Shows coins, timer, par, planet, the 3-2-1-GO countdown, tutorial prompts and the pause screen.
 * Crash and completion screens are React (they need buttons and saving).
 */
export class HudScene extends Phaser.Scene {
  private coinText!: Phaser.GameObjects.Text;
  /** Small crash counter under the coins (3 stars need zero crashes). */
  private crashText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private parText!: Phaser.GameObjects.Text;
  private planetText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;
  private countdownText!: Phaser.GameObjects.Text;
  private niceText!: Phaser.GameObjects.Text;
  private messageText!: Phaser.GameObjects.Text;
  private warningText!: Phaser.GameObjects.Text;
  private pauseOverlay!: Phaser.GameObjects.Container;
  private resumeButton!: Phaser.GameObjects.Text;
  /** Combat HUD (hull pips, shield, heat bar, boss bar, flare warning), redrawn each frame. */
  private combatGfx!: Phaser.GameObjects.Graphics;
  private heatLabel!: Phaser.GameObjects.Text;
  private bossLabel!: Phaser.GameObjects.Text;
  private flareTint!: Phaser.GameObjects.Rectangle;
  private flareText!: Phaser.GameObjects.Text;
  private shownCountdown: number | null = null;
  /** Dev planet list + debug panel; loaded only in development builds. */
  private devHud: DevHud | undefined;
  /** Cache so Text objects only re-render when their content changes. */
  private shown = new Map<Phaser.GameObjects.Text, string>();

  constructor() {
    super(SCENES.hud);
  }

  create(): void {
    this.devHud = undefined;
    this.shown.clear();
    this.shownCountdown = null;

    this.coinText = this.add.text(32, 24, '', textStyle(34, '#ffd23f'));
    this.crashText = this.add.text(34, 66, '', textStyle(20, '#9fb8d9', false));
    this.timerText = this.add
      .text(GAME_WIDTH / 2, 24, '', textStyle(34, '#ffffff'))
      .setOrigin(0.5, 0);
    this.parText = this.add
      .text(GAME_WIDTH / 2, 66, '', textStyle(20, '#9fb8d9', false))
      .setOrigin(0.5, 0);
    this.planetText = this.add
      .text(GAME_WIDTH - 32, 24, '', textStyle(30, '#9fb8d9'))
      .setOrigin(1, 0);
    this.hintText = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT - 28,
        'Hold ↑ / W / Space to thrust  ·  ← → / A D to steer  ·  P / Esc pause  ·  R restart',
        textStyle(24, '#e8ecf8', false),
      )
      .setOrigin(0.5, 1);
    this.promptText = this.add
      .text(GAME_WIDTH / 2, 150, '', {
        ...textStyle(34, '#ffffff'),
        backgroundColor: '#0e1124cc',
        padding: { x: 24, y: 12 },
        align: 'center',
      })
      .setOrigin(0.5, 0)
      .setVisible(false);
    this.niceText = this.add
      .text(GAME_WIDTH / 2, 120, '✓ Nice!', textStyle(30, '#7dffa8'))
      .setOrigin(0.5, 0)
      .setVisible(false);
    this.messageText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 160, '', {
        ...textStyle(40, '#7dffa8'),
        backgroundColor: '#0e1124cc',
        padding: { x: 22, y: 10 },
      })
      .setOrigin(0.5)
      .setVisible(false);
    this.warningText = this.add
      .text(GAME_WIDTH - 32, 70, '', {
        ...textStyle(24, '#ffcf7d'),
        backgroundColor: '#3a2414cc',
        padding: { x: 12, y: 6 },
      })
      .setOrigin(1, 0)
      .setVisible(false);
    this.countdownText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 40, '', {
        ...textStyle(180, '#ffffff'),
        stroke: '#0b1026',
        strokeThickness: 10,
      })
      .setOrigin(0.5)
      .setVisible(false);

    this.combatGfx = this.add.graphics().setDepth(4);
    this.heatLabel = this.add.text(32, 118, '', textStyle(18, '#ffcf7d')).setDepth(4);
    this.bossLabel = this.add
      .text(GAME_WIDTH / 2, 98, '', textStyle(20, '#ff9ad8'))
      .setOrigin(0.5, 0)
      .setDepth(4);
    this.flareTint = this.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0xff6a2a, 0)
      .setOrigin(0)
      .setDepth(1);
    this.flareText = this.add
      .text(GAME_WIDTH / 2, 230, '', {
        ...textStyle(44, '#ffe0a0'),
        stroke: '#5a1a0a',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(5)
      .setVisible(false);
    this.createPauseOverlay();
    // `?clean` hides the dev HUD (for screenshots); production builds never include it.
    const clean = new URLSearchParams(window.location.search).has('clean');
    if (import.meta.env.DEV && !clean) {
      // Dynamic import behind a compile-time flag: production builds drop the dev HUD entirely.
      void import('./devHud').then(({ DevHud }) => {
        if (this.sys.isActive()) this.devHud = new DevHud(this);
      });
    }
  }

  override update(time: number): void {
    const run = this.registry.get(REGISTRY_KEYS.run) as RunState | undefined;
    if (!run) return;
    const planet = getPlanetById(run.gravityPlanetId);

    this.setText(this.coinText, `● ${run.coinsCollected} / ${run.coinsTotal}`);
    // Crash counter: scored Milky Way levels only (training has no stars; combat drafts end the
    // run on a crash and show their hull instead).
    this.crashText.setVisible(!run.isTraining && run.combat === null);
    this.setText(
      this.crashText,
      run.crashes === 0 ? 'No crashes' : `${run.crashes} crash${run.crashes === 1 ? '' : 'es'}`,
    );
    this.crashText.setColor(run.crashes === 0 ? '#9fb8d9' : '#ffb27d');
    this.setText(this.timerText, formatRunTime(run.elapsedMs));
    this.parText.setVisible(!run.isTraining);
    this.setText(this.parText, `par ${formatRunTime(run.parTimeSeconds * 1000)}`);
    if (planet) {
      const dev = `${run.gravityOverridden ? '  (dev)' : ''}${import.meta.env.DEV && run.godMode ? '  (god mode)' : ''}`;
      this.setText(this.planetText, planetLabel(planet) + dev);
      this.planetText.setColor(dev ? '#ff9b7d' : '#9fb8d9');
    }
    this.hintText.setVisible(run.status === 'countdown' && !run.prompt);

    const live = run.status !== 'crashed' && run.status !== 'complete';
    this.niceText.setVisible(live && run.elapsedMs < run.promptDoneUntilMs);
    this.messageText.setVisible(live && run.message !== null);
    if (run.message) this.setText(this.messageText, run.message);
    this.warningText.setVisible(live && run.warning !== null);
    if (run.warning) this.setText(this.warningText, `⚠ ${run.warning}`);
    this.warningText.setAlpha(0.7 + 0.3 * Math.sin(time / 120));
    const showPrompt = run.prompt !== null && live;
    this.promptText.setVisible(showPrompt);
    if (run.prompt) this.setText(this.promptText, run.prompt);

    this.updateCombat(run, time);
    this.updateFlare(run, time);
    this.updateCountdown(run.countdown);
    const paused = run.status === 'paused';
    this.pauseOverlay.setVisible(paused);
    // A hidden container still hit-tests its children: only take clicks while paused.
    if (this.resumeButton.input) this.resumeButton.input.enabled = paused;
    this.devHud?.update(run, planet?.gravityMultiplier ?? 1, time);
  }

  private updateCombat(run: RunState, time: number): void {
    const g = this.combatGfx.clear();
    const c = run.combat;
    this.heatLabel.setVisible(c !== null);
    this.bossLabel.setVisible(c?.bossActive === true);
    if (!c) return;

    // Hull pips (hexagons) with the shield as a ring around them.
    const x0 = 34;
    const y0 = 86;
    for (let i = 0; i < c.maxHull; i++) {
      const cx = x0 + 14 + i * 34;
      const full = i < c.hull;
      g.fillStyle(full ? 0x7dffa8 : 0x2a3150, 1);
      g.lineStyle(2, full ? 0xd8ffe6 : 0x4a5478, 1);
      const pts = Array.from({ length: 6 }, (_, k) => {
        const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
        return new Phaser.Math.Vector2(cx + Math.cos(a) * 12, y0 + Math.sin(a) * 12);
      });
      g.fillPoints(pts, true);
      g.strokePoints(pts, true, true);
    }
    const shieldX = x0 + 14 + c.maxHull * 34 + 10;
    if (c.shield) {
      g.lineStyle(4, 0x4aa8ff, 1).strokeCircle(shieldX, y0, 13);
      g.fillStyle(0x4aa8ff, 0.3).fillCircle(shieldX, y0, 11);
    } else {
      // Recharging: an arc filling up.
      const k = 1 - c.shieldRechargeIn / 4;
      g.lineStyle(3, 0x2a4a78, 1).strokeCircle(shieldX, y0, 13);
      g.lineStyle(3, 0x4aa8ff, 0.7).beginPath();
      g.arc(
        shieldX,
        y0,
        13,
        -Math.PI / 2,
        -Math.PI / 2 + Math.max(0, Math.min(1, k)) * Math.PI * 2,
      );
      g.strokePath();
    }

    // Heat bar.
    const barX = 34;
    const barY = 108;
    const barW = 150;
    const hot = c.overheated;
    g.fillStyle(0x0e1124, 0.85).fillRect(barX, barY, barW, 8);
    const heatColour =
      c.rapidLeft > 0 ? 0xffd23f : hot ? 0xff3a3a : c.heat > 0.7 ? 0xff8a3a : 0x7ef9ff;
    g.fillStyle(heatColour, hot ? 0.6 + 0.4 * Math.sin(time / 60) : 1).fillRect(
      barX,
      barY,
      barW * c.heat,
      8,
    );
    this.heatLabel.setY(barY + 10);
    this.setText(
      this.heatLabel,
      c.rapidLeft > 0 ? `RAPID FIRE ${c.rapidLeft.toFixed(1)}s` : hot ? 'OVERHEATED' : '',
    );
    this.heatLabel.setColor(c.rapidLeft > 0 ? '#ffd23f' : '#ff7d6b');

    // Boss health bar.
    if (c.bossActive) {
      const w = 620;
      const bx = GAME_WIDTH / 2 - w / 2;
      g.fillStyle(0x0e1124, 0.9).fillRect(bx - 3, 128, w + 6, 18);
      g.fillStyle(c.bossPhase === 2 ? 0xff3a3a : 0xff5ad1, 1).fillRect(
        bx,
        131,
        w * (c.bossHp / c.bossMaxHp),
        12,
      );
      g.lineStyle(2, 0xffffff, 0.6).lineBetween(GAME_WIDTH / 2, 128, GAME_WIDTH / 2, 146);
      this.setText(this.bossLabel, c.bossPhase === 2 ? 'MOTHERSHIP · ENRAGED' : 'MOTHERSHIP');
    }
  }

  /** Flares (any level): a pulsing tint and a countdown, then a bright flash while it burns. */
  private updateFlare(run: RunState, time: number): void {
    const live = run.status === 'playing' || run.status === 'countdown';
    this.flareText.setVisible(live && run.flareWarning !== null);
    this.flareTint.setFillStyle(0xff6a2a, 0);
    if (!live) return;
    if (run.flareWarning !== null) {
      const pulse = 0.08 + 0.08 * Math.sin(time / 90);
      this.flareTint.setFillStyle(0xff6a2a, pulse);
      this.setText(
        this.flareText,
        `☀ Flare incoming! ${Math.ceil(run.flareWarning)}  ·  get into a shadow`,
      );
    }
    if (run.flareActive) this.flareTint.setFillStyle(0xfff0c0, 0.35);
  }

  private setText(text: Phaser.GameObjects.Text, value: string): void {
    if (this.shown.get(text) === value) return;
    this.shown.set(text, value);
    text.setText(value);
  }

  private updateCountdown(value: number | null): void {
    if (value === this.shownCountdown) return;
    this.shownCountdown = value;
    this.tweens.killTweensOf(this.countdownText);
    if (value === null) {
      // Fade "GO!" out rather than cutting it.
      this.tweens.add({
        targets: this.countdownText,
        alpha: 0,
        scale: 1.3,
        duration: 200,
        onComplete: () => this.countdownText.setVisible(false),
      });
      return;
    }
    const go = value === 0;
    this.countdownText
      .setText(go ? 'GO!' : String(value))
      .setColor(go ? '#7dffa8' : '#ffffff')
      .setVisible(true)
      .setAlpha(1)
      .setScale(1.6);
    this.tweens.add({ targets: this.countdownText, scale: 1, duration: 260, ease: 'Back.easeOut' });
  }

  private createPauseOverlay(): void {
    const dim = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.55).setOrigin(0);
    const panel = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 760, 340, 0x0e1124, 0.95)
      .setStrokeStyle(3, 0x3a7bd5);
    const title = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 100, 'Paused', {
        fontFamily: FONT,
        fontSize: '64px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    const resume = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 4, '▶  Resume', {
        fontFamily: FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#0b1026',
        backgroundColor: '#7ef9ff',
        padding: { x: 28, y: 10 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .setName('pause-resume');
    this.resumeButton = resume;
    resume.on('pointerover', () => resume.setBackgroundColor('#c8fcff'));
    resume.on('pointerout', () => resume.setBackgroundColor('#7ef9ff'));
    // The running flight scene listens for this (see watchPauseEvents).
    resume.on('pointerup', () => this.game.events.emit(RESUME_REQUEST));
    const body = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 100, 'or press P / Esc  ·  R to restart', {
        fontFamily: FONT,
        fontSize: '28px',
        color: '#9fb8d9',
        align: 'center',
      })
      .setOrigin(0.5);
    this.pauseOverlay = this.add
      .container(0, 0, [dim, panel, title, resume, body])
      .setVisible(false)
      .setDepth(10);
  }
}
