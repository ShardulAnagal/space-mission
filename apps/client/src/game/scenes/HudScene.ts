import Phaser from 'phaser';
import { getPlanetById } from '@space-mission/shared';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { formatRunTime } from '../../lib/format';
import { planetLabel } from '../planets';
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
    this.setText(this.timerText, formatRunTime(run.elapsedMs));
    this.parText.setVisible(!run.isTraining);
    this.setText(this.parText, `par ${formatRunTime(run.parTimeSeconds * 1000)}`);
    if (planet) {
      this.setText(this.planetText, planetLabel(planet) + (run.gravityOverridden ? '  (dev)' : ''));
      this.planetText.setColor(run.gravityOverridden ? '#ff9b7d' : '#9fb8d9');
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

    this.updateCountdown(run.countdown);
    this.pauseOverlay.setVisible(run.status === 'paused');
    this.devHud?.update(run, planet?.gravityMultiplier ?? 1, time);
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
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 760, 300, 0x0e1124, 0.95)
      .setStrokeStyle(3, 0x3a7bd5);
    const title = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 70, 'Paused', {
        fontFamily: FONT,
        fontSize: '64px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    const body = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 50, 'Press P or Esc to resume\nR to restart', {
        fontFamily: FONT,
        fontSize: '30px',
        color: '#9fb8d9',
        align: 'center',
        lineSpacing: 10,
      })
      .setOrigin(0.5);
    this.pauseOverlay = this.add
      .container(0, 0, [dim, panel, title, body])
      .setVisible(false)
      .setDepth(10);
  }
}
