import type Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { RESUME_REQUEST } from '../pause';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/**
 * The pause screen shared by the level HUD and the Deep Space Run HUD: "Paused", a Resume
 * button (the running flight scene listens for RESUME_REQUEST) and the key help. Hidden at first.
 */
export function createPauseOverlay(scene: Phaser.Scene): {
  container: Phaser.GameObjects.Container;
  resume: Phaser.GameObjects.Text;
} {
  const dim = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.55).setOrigin(0);
  const panel = scene.add
    .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 760, 340, 0x0e1124, 0.95)
    .setStrokeStyle(3, 0x3a7bd5);
  const title = scene.add
    .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 100, 'Paused', {
      fontFamily: FONT,
      fontSize: '64px',
      fontStyle: 'bold',
      color: '#ffffff',
    })
    .setOrigin(0.5);
  const resume = scene.add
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
  resume.on('pointerover', () => resume.setBackgroundColor('#c8fcff'));
  resume.on('pointerout', () => resume.setBackgroundColor('#7ef9ff'));
  resume.on('pointerup', () => scene.game.events.emit(RESUME_REQUEST));
  const body = scene.add
    .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 100, 'or press P / Esc  ·  R to restart', {
      fontFamily: FONT,
      fontSize: '28px',
      color: '#9fb8d9',
      align: 'center',
    })
    .setOrigin(0.5);
  const container = scene.add
    .container(0, 0, [dim, panel, title, resume, body])
    .setVisible(false)
    .setDepth(10);
  return { container, resume };
}
