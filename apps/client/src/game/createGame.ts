import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './constants';
import { FlightScene } from './scenes/FlightScene';
import { HudScene } from './scenes/HudScene';
import { StarfieldScene } from './scenes/StarfieldScene';

/** "preview" = decorative starfield on the title screen; "flight" = the playable test level. */
export type GameMode = 'preview' | 'flight';

/** Creates the Phaser game inside the given DOM element. Call `game.destroy(true)` to clean up. */
export function createGame(parent: HTMLElement, mode: GameMode): Phaser.Game {
  return new Phaser.Game({
    // AUTO picks WebGL (the Canvas renderer is deprecated in Phaser 4 and only a fallback).
    type: Phaser.AUTO,
    parent,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#05060f',
    banner: false,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 0 }, // gravity comes from the flight model (per planet)
        fixedStep: false, // one step per frame using the frame's delta
        customUpdate: true, // FlightScene steps the world itself, after the flight model
        debug: false,
      },
    },
    // Scene order = render order: the HUD draws on top of the flight scene.
    scene: mode === 'flight' ? [FlightScene, HudScene] : [StarfieldScene],
  });
}
