import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './constants';
import { EndlessHudScene } from './endless/EndlessHudScene';
import { ENDLESS_REGISTRY, type EndlessLaunch } from './endless/endlessLaunch';
import { ENDLESS_SCENES, EndlessScene } from './endless/EndlessScene';
import type { FlightLaunch } from './launch';
import { REGISTRY_KEYS } from './runState';
import { SCENES } from './sceneKeys';
import { FlightScene } from './scenes/FlightScene';
import { HudScene } from './scenes/HudScene';
import { StarfieldScene } from './scenes/StarfieldScene';

/**
 * "preview" = decorative starfield behind the menus; "flight" = a playable level;
 * "endless" = Deep Space Run.
 */
export type GameOptions =
  | { mode: 'preview' }
  | { mode: 'flight'; launch: FlightLaunch }
  | { mode: 'endless'; launch: EndlessLaunch };

/** Creates the Phaser game inside the given DOM element. Call `game.destroy(true)` to clean up. */
export function createGame(parent: HTMLElement, options: GameOptions): Phaser.Game {
  const flight = options.mode !== 'preview';
  const game = new Phaser.Game({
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
        if (options.mode === 'endless') game.registry.set(ENDLESS_REGISTRY.launch, options.launch);
      },
    },
    // Scene order = render order: the HUD draws on top of the flight scene.
    scene:
      options.mode === 'flight'
        ? [FlightScene, HudScene]
        : options.mode === 'endless'
          ? [EndlessScene, EndlessHudScene]
          : [StarfieldScene],
  });
  releaseWebGLOnExit(game);
  return game;
}

/**
 * Frees the game's WebGL context as soon as the game is destroyed or the page is left, instead
 * of waiting for garbage collection. Browsers cap live WebGL contexts (Chrome: 16), so a long
 * session of many levels, or a host page that reloads the game in an iframe, could otherwise hit
 * "Too many active WebGL contexts".
 */
function releaseWebGLOnExit(game: Phaser.Game): void {
  const loseContext = (gl: WebGLRenderingContext | null | undefined) =>
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  const webgl = () =>
    game.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer ? game.renderer : undefined;
  // Leaving the page: Phaser's handler would warn "WebGL Context lost", but this loss is
  // intentional, so detach it first.
  const onPageHide = () => {
    const renderer = webgl();
    if (!renderer?.gl) return;
    renderer.canvas.removeEventListener(
      'webglcontextlost',
      renderer.contextLostHandler as EventListener,
    );
    loseContext(renderer.gl);
  };
  window.addEventListener('pagehide', onPageHide);
  // Destroyed (screen change): DESTROY fires just before the renderer is torn down, so keep the
  // context and release it right after Phaser has finished with it.
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    window.removeEventListener('pagehide', onPageHide);
    const gl = webgl()?.gl;
    setTimeout(() => loseContext(gl), 0);
  });
}

/** Starts a new Deep Space Run (a new seed) from the countdown: the results' Run again. */
export function restartEndless(game: Phaser.Game): void {
  const scene = game.scene.getScene(ENDLESS_SCENES.play) as Phaser.Scene | null;
  scene?.scene.restart();
}

/** Starts the current level again from the countdown (used by the results screen's Retry). */
export function restartFlight(game: Phaser.Game): void {
  const scene = game.scene.getScene(SCENES.flight) as Phaser.Scene | null;
  scene?.scene.restart();
}
