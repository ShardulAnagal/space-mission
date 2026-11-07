import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { SCENES } from '../sceneKeys';

interface Star {
  shape: Phaser.GameObjects.Arc;
  speed: number;
}

/**
 * Decorative backdrop behind the title screen: a drifting parallax starfield drawn with shapes.
 */
export class StarfieldScene extends Phaser.Scene {
  private stars: Star[] = [];

  constructor() {
    super(SCENES.starfield);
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
