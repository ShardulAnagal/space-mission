import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';

interface Star {
  shape: Phaser.GameObjects.Arc;
  speed: number;
}

/**
 * Placeholder scene proving Phaser runs inside React: a parallax starfield and a
 * rectangle "ship" bobbing in the middle. No assets are loaded; everything is drawn with shapes.
 */
export class StarfieldScene extends Phaser.Scene {
  private stars: Star[] = [];

  constructor() {
    super('StarfieldScene');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#05060f');

    for (let i = 0; i < 220; i++) {
      const depth = Phaser.Math.FloatBetween(0.2, 1);
      const shape = this.add.circle(
        Phaser.Math.Between(0, GAME_WIDTH),
        Phaser.Math.Between(0, GAME_HEIGHT),
        depth * 2.2,
        0xffffff,
        0.3 + depth * 0.7,
      );
      this.stars.push({ shape, speed: 40 + depth * 260 });
    }

    const ship = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 120, 48, 0x3a7bd5);
    ship.setStrokeStyle(4, 0xffd23f);
    this.tweens.add({
      targets: ship,
      y: GAME_HEIGHT / 2 - 40,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 80, 'Phaser placeholder scene · 1600×900', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '32px',
        color: '#9fb8d9',
      })
      .setOrigin(0.5);
  }

  override update(_time: number, delta: number): void {
    const dt = delta / 1000;
    for (const star of this.stars) {
      star.shape.x -= star.speed * dt;
      if (star.shape.x < -4) {
        star.shape.x = GAME_WIDTH + 4;
        star.shape.y = Phaser.Math.Between(0, GAME_HEIGHT);
      }
    }
  }
}
