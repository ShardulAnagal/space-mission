import Phaser from 'phaser';
import { grouped } from '../../lib/format';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { createPauseOverlay } from '../scenes/pauseOverlay';
import { ENDLESS_REGISTRY, type EndlessRunState } from './endlessLaunch';
import { ENDLESS_SCENES } from './EndlessScene';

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
 * Deep Space Run HUD (its own scene, so camera shake never moves it): score and coins on the left,
 * distance in the middle, zone and multiplier on the right, the zone banner, short messages,
 * hazard warnings, the countdown and the shared pause screen. Reads the registry's run state.
 */
export class EndlessHudScene extends Phaser.Scene {
  private scoreText!: Phaser.GameObjects.Text;
  private coinText!: Phaser.GameObjects.Text;
  private distanceText!: Phaser.GameObjects.Text;
  private zoneText!: Phaser.GameObjects.Text;
  private multiplierText!: Phaser.GameObjects.Text;
  private shieldText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private bannerTitle!: Phaser.GameObjects.Text;
  private bannerLine!: Phaser.GameObjects.Text;
  private bannerExtra!: Phaser.GameObjects.Text;
  private messageText!: Phaser.GameObjects.Text;
  private warningText!: Phaser.GameObjects.Text;
  private countdownText!: Phaser.GameObjects.Text;
  private devText: Phaser.GameObjects.Text | undefined;
  /** Dev builds without `?clean` (screenshots): the dev line and the god mode label. */
  private devHud = false;
  private pauseOverlay!: Phaser.GameObjects.Container;
  private resumeButton!: Phaser.GameObjects.Text;
  private shownCountdown: number | null = null;
  private shown = new Map<Phaser.GameObjects.Text, string>();

  constructor() {
    super(ENDLESS_SCENES.hud);
  }

  create(): void {
    this.shown.clear();
    this.shownCountdown = null;
    this.devHud = import.meta.env.DEV && !new URLSearchParams(window.location.search).has('clean');
    this.scoreText = this.add.text(32, 20, '', textStyle(40, '#ffffff'));
    this.coinText = this.add.text(34, 70, '', textStyle(24, '#ffd23f'));
    this.shieldText = this.add
      .text(34, 102, '🛡 Shield', textStyle(22, '#6ad1ff'))
      .setVisible(false);
    this.distanceText = this.add
      .text(GAME_WIDTH / 2, 24, '', textStyle(34, '#ffffff'))
      .setOrigin(0.5, 0);
    this.zoneText = this.add
      .text(GAME_WIDTH - 32, 24, '', textStyle(30, '#9fb8d9'))
      .setOrigin(1, 0);
    this.multiplierText = this.add
      .text(GAME_WIDTH - 32, 64, '', textStyle(24, '#ffd23f'))
      .setOrigin(1, 0);
    this.hintText = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT - 28,
        'Hold ↑ / W / Space to thrust  ·  ← → / A D to steer  ·  P / Esc pause  ·  R restart',
        textStyle(24, '#e8ecf8', false),
      )
      .setOrigin(0.5, 1);
    const bannerStyle = { ...textStyle(46, '#7ef9ff'), align: 'center' };
    this.bannerTitle = this.add
      .text(GAME_WIDTH / 2, 200, '', bannerStyle)
      .setOrigin(0.5)
      .setVisible(false);
    this.bannerLine = this.add
      .text(GAME_WIDTH / 2, 252, '', {
        ...textStyle(24, '#e8ecf8', false),
        align: 'center',
        wordWrap: { width: 1100 },
      })
      .setOrigin(0.5, 0)
      .setVisible(false);
    this.bannerExtra = this.add
      .text(GAME_WIDTH / 2, 150, '', textStyle(28, '#ffd23f'))
      .setOrigin(0.5)
      .setVisible(false);
    this.messageText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 120, '', {
        ...textStyle(40, '#7dffa8'),
        backgroundColor: '#0e1124cc',
        padding: { x: 22, y: 10 },
      })
      .setOrigin(0.5)
      .setVisible(false);
    this.warningText = this.add
      .text(GAME_WIDTH - 32, 104, '', {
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
    if (import.meta.env.DEV && this.devHud) {
      this.devText = this.add.text(32, GAME_HEIGHT - 70, '', textStyle(18, '#ff9b7d', false));
    }
    const overlay = createPauseOverlay(this);
    this.pauseOverlay = overlay.container;
    this.resumeButton = overlay.resume;
  }

  override update(time: number): void {
    const run = this.registry.get(ENDLESS_REGISTRY.run) as EndlessRunState | undefined;
    if (!run) return;
    this.setText(this.scoreText, grouped(run.score));
    this.setText(this.coinText, `● ${run.coins}`);
    this.shieldText.setVisible(run.shield);
    this.setText(this.distanceText, `${grouped(run.distanceM)} m`);
    this.setText(
      this.zoneText,
      run.zoneName + (import.meta.env.DEV && this.devHud && run.godMode ? '  (god mode)' : ''),
    );
    this.zoneText.setColor(
      import.meta.env.DEV && this.devHud && run.godMode ? '#ff9b7d' : '#9fb8d9',
    );
    this.setText(this.multiplierText, `coins ×${run.multiplier.toFixed(2).replace(/\.?0+$/, '')}`);
    this.hintText.setVisible(run.status === 'countdown');

    const live = run.status !== 'crashed';
    const banner = live ? run.banner : null;
    this.bannerTitle.setVisible(banner !== null);
    this.bannerLine.setVisible(banner !== null);
    this.bannerExtra.setVisible(banner?.extra !== undefined);
    if (banner) {
      this.setText(this.bannerTitle, banner.title);
      this.setText(this.bannerLine, banner.line);
      if (banner.extra) this.setText(this.bannerExtra, banner.extra);
      // Fade in and out over the banner's last and first half second.
      const left = run.bannerUntilMs - run.elapsedMs;
      const alpha = Math.max(0, Math.min(1, left / 500));
      for (const t of [this.bannerTitle, this.bannerLine, this.bannerExtra]) t.setAlpha(alpha);
    }
    this.messageText.setVisible(live && run.message !== null);
    if (run.message) this.setText(this.messageText, run.message);
    this.warningText.setVisible(live && run.warning !== null && banner === null);
    if (run.warning) this.setText(this.warningText, `⚠ ${run.warning}`);
    this.warningText.setAlpha(0.7 + 0.3 * Math.sin(time / 120));
    this.updateCountdown(run.countdown);
    const paused = run.status === 'paused';
    this.pauseOverlay.setVisible(paused);
    if (this.resumeButton.input) this.resumeButton.input.enabled = paused;
    if (this.devText && run.devLine) this.setText(this.devText, run.devLine);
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
}
