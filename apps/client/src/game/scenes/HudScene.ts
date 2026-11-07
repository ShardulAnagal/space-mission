import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { formatRunTime } from '../../lib/format';
import { getSolarPlanet, planetLabel } from '../planets';
import { REGISTRY_KEYS, type RunState } from '../runState';
import { SCENES } from '../sceneKeys';
import type { DevHud } from './devHud';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/**
 * HUD drawn in Phaser in its own scene, so camera shake and scrolling in FlightScene never move it.
 * Reads the shared RunState from the registry each frame (FlightScene is the only writer).
 */
export class HudScene extends Phaser.Scene {
  private coinText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private planetText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private overlay!: Phaser.GameObjects.Container;
  private overlayTitle!: Phaser.GameObjects.Text;
  private overlayBody!: Phaser.GameObjects.Text;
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
    const shadow = { offsetX: 0, offsetY: 2, color: '#000000', blur: 6, fill: true };
    const style = (size: number, color: string): Phaser.Types.GameObjects.Text.TextStyle => ({
      fontFamily: FONT,
      fontSize: `${size}px`,
      fontStyle: 'bold',
      color,
      shadow,
    });

    this.coinText = this.add.text(32, 24, '', style(34, '#ffd23f'));
    this.timerText = this.add.text(GAME_WIDTH / 2, 24, '', style(34, '#ffffff')).setOrigin(0.5, 0);
    this.planetText = this.add.text(GAME_WIDTH - 32, 24, '', style(30, '#9fb8d9')).setOrigin(1, 0);
    this.hintText = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT - 28,
        'Hold ↑ / W / Space to thrust  ·  ← → / A D to steer  ·  P / Esc pause  ·  R restart',
        { ...style(24, '#e8ecf8'), fontStyle: 'normal' },
      )
      .setOrigin(0.5, 1);

    this.createOverlay();
    if (import.meta.env.DEV) {
      // Dynamic import behind a compile-time flag: production builds drop the dev HUD entirely.
      void import('./devHud').then(({ DevHud }) => {
        if (this.sys.isActive()) this.devHud = new DevHud(this);
      });
    }
  }

  override update(time: number): void {
    const run = this.registry.get(REGISTRY_KEYS.run) as RunState | undefined;
    if (!run) return;
    const planet = getSolarPlanet(run.planetId);

    this.setText(this.coinText, `● ${run.coinsCollected} / ${run.coinsTotal}`);
    this.setText(this.timerText, formatRunTime(run.elapsedMs));
    this.setText(this.planetText, planetLabel(planet));
    this.hintText.setVisible(run.status === 'ready');

    this.updateOverlay(run);
    this.devHud?.update(run, planet.gravityMultiplier, time);
  }

  private setText(text: Phaser.GameObjects.Text, value: string): void {
    if (this.shown.get(text) === value) return;
    this.shown.set(text, value);
    text.setText(value);
  }

  private createOverlay(): void {
    const dim = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.55).setOrigin(0);
    const panel = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 760, 300, 0x0e1124, 0.95)
      .setStrokeStyle(3, 0x3a7bd5);
    this.overlayTitle = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 70, '', {
        fontFamily: FONT,
        fontSize: '64px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    this.overlayBody = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 50, '', {
        fontFamily: FONT,
        fontSize: '30px',
        color: '#9fb8d9',
        align: 'center',
        lineSpacing: 10,
      })
      .setOrigin(0.5);
    this.overlay = this.add
      .container(0, 0, [dim, panel, this.overlayTitle, this.overlayBody])
      .setVisible(false)
      .setDepth(10);
  }

  private updateOverlay(run: RunState): void {
    let title = '';
    let body = '';
    let colour = '#ffffff';
    if (run.status === 'paused') {
      title = 'Paused';
      body = 'Press P or Esc to resume\nR to restart';
    } else if (run.status === 'crashed' && run.overlayVisible) {
      title = 'Crashed';
      body = 'Press R to retry';
      colour = '#ff7d6b';
    } else if (run.status === 'complete' && run.overlayVisible) {
      title = 'Level complete';
      body = `Coins ${run.coinsCollected} / ${run.coinsTotal}   ·   Time ${formatRunTime(run.elapsedMs, 2)}\nPress R to replay`;
      colour = '#7dffa8';
    }
    this.overlay.setVisible(title !== '');
    if (title) {
      this.setText(this.overlayTitle, title);
      this.overlayTitle.setColor(colour);
      this.setText(this.overlayBody, body);
    }
  }
}
