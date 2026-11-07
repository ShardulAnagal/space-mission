import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './constants';
import type { FlightLaunch } from './launch';
import { REGISTRY_KEYS } from './runState';
import { SCENES } from './sceneKeys';
import { FlightScene } from './scenes/FlightScene';
import { HudScene } from './scenes/HudScene';
import { StarfieldScene } from './scenes/StarfieldScene';

/** "preview" = decorative starfield behind the menus; "flight" = a playable level. */
export type GameOptions = { mode: 'preview' } | { mode: 'flight'; launch: FlightLaunch };

/** Creates the Phaser game inside the given DOM element. Call `game.destroy(true)` to clean up. */
export function createGame(parent: HTMLElement, options: GameOptions): Phaser.Game {
  const flight = options.mode === 'flight';
  return new Phaser.Game({
    // AUTO picks WebGL (the Canvas renderer is deprecated in Phaser 4 and only a fallback).
    type: Phaser.AUTO,
    parent,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#05060f',
    banner: false,
    // All sound goes through the shared AudioManager (src/audio), so music survives screen
    // changes; Phaser's own sound system is not used.
    audio: { noAudio: true },
    scale: {
      // The preview fills its box edge to edge (cropping); gameplay always shows the whole view.
      mode: flight ? Phaser.Scale.FIT : Phaser.Scale.ENVELOP,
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
    callbacks: {
      // Runs before any scene boots, so FlightScene.init() can read the launch from the registry.
      preBoot: (game) => {
        if (options.mode === 'flight') game.registry.set(REGISTRY_KEYS.launch, options.launch);
      },
    },
    // Scene order = render order: the HUD draws on top of the flight scene.
    scene: flight ? [FlightScene, HudScene] : [StarfieldScene],
  });
}

/** Starts the current level again from the countdown (used by the results screen's Retry). */
export function restartFlight(game: Phaser.Game): void {
  const scene = game.scene.getScene(SCENES.flight) as Phaser.Scene | null;
  scene?.scene.restart();
}
