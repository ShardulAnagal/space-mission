import type Phaser from 'phaser';
import { GAME_WIDTH } from '../constants';
import { effectiveGravity } from '../logic/flightModel';
import { SOLAR_PLANETS, planetLabel } from '../planets';
import { REGISTRY_KEYS, type RunState } from '../runState';
import { SCENES } from '../sceneKeys';
import { DEFAULT_TUNING, tuning } from '../tuning';
import type { FlightScene } from './FlightScene';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

/**
 * Development-only HUD additions: the planet gravity selector list and the debug stats panel.
 * Loaded with a dynamic import from HudScene only when `import.meta.env.DEV` is true.
 */
export class DevHud {
  private readonly planetList: Phaser.GameObjects.Text[] = [];
  private readonly debugText: Phaser.GameObjects.Text;
  private lastDebugUpdate = 0;
  private shownDebug = '';

  constructor(private readonly scene: Phaser.Scene) {
    scene.add.text(32, 100, 'DEV · gravity override (keys 1–8 or click · 0 = level’s own)', {
      fontFamily: FONT,
      fontSize: '18px',
      color: '#7d8bab',
    });
    SOLAR_PLANETS.forEach((planet, i) => {
      const text = scene.add
        .text(32, 128 + i * 26, `${i + 1}  ${planetLabel(planet)}`, {
          fontFamily: MONO,
          fontSize: '18px',
          color: '#9fb8d9',
        })
        .setInteractive({ useHandCursor: true });
      text.on('pointerdown', () => {
        (scene.scene.get(SCENES.flight) as FlightScene).selectGravity(planet.id);
      });
      this.planetList.push(text);
    });
    scene.add.text(32, 128 + SOLAR_PLANETS.length * 26 + 8, '`  toggle debug overlay', {
      fontFamily: MONO,
      fontSize: '18px',
      color: '#7d8bab',
    });
    const run = scene.registry.get(REGISTRY_KEYS.run) as RunState | undefined;
    if (!run?.combat) {
      scene.add.text(
        32,
        128 + SOLAR_PLANETS.length * 26 + 36,
        'G  god mode (no crashes, not saved)',
        {
          fontFamily: MONO,
          fontSize: '18px',
          color: '#7d8bab',
        },
      );
    }
    if (run?.combat) {
      const top = 128 + SOLAR_PLANETS.length * 26 + 36;
      scene.add.text(32, top, 'G god mode (not saved) · H refill · K skip to boss', {
        fontFamily: MONO,
        fontSize: '18px',
        color: '#7d8bab',
      });
      (['scout', 'shooter', 'kamikaze', 'swarm'] as const).forEach((type, i) => {
        scene.add
          .text(32 + i * 110, top + 26, `+${type}`, {
            fontFamily: MONO,
            fontSize: '18px',
            color: '#ff9ae8',
          })
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', () => (scene.scene.get(SCENES.flight) as FlightScene).devSpawn(type));
      });
    }

    this.debugText = scene.add
      .text(GAME_WIDTH - 32, 110, '', {
        fontFamily: MONO,
        fontSize: '17px',
        color: '#c8f7d4',
        backgroundColor: '#000000b3',
        padding: { x: 12, y: 10 },
        lineSpacing: 3,
      })
      .setOrigin(1, 0)
      .setVisible(false)
      .setDepth(5);
  }

  update(run: RunState, gravityMultiplier: number, time: number): void {
    this.planetList.forEach((text, i) => {
      text.setColor(SOLAR_PLANETS[i]?.id === run.gravityPlanetId ? '#ffd23f' : '#9fb8d9');
    });

    const debugOn = Boolean(this.scene.registry.get(REGISTRY_KEYS.debug));
    this.debugText.setVisible(debugOn);
    // Throttled to 10 Hz: Text objects re-render their canvas on every change.
    if (debugOn && time - this.lastDebugUpdate > 100) {
      this.lastDebugUpdate = time;
      const lines = this.debugLines(run, gravityMultiplier);
      if (lines !== this.shownDebug) {
        this.shownDebug = lines;
        this.debugText.setText(lines);
      }
    }
  }

  private debugLines(run: RunState, gravityMultiplier: number): string {
    const s = run.ship;
    const keys = Object.keys(tuning) as (keyof typeof tuning)[];
    const changed = (key: keyof typeof tuning) => (tuning[key] !== DEFAULT_TUNING[key] ? ' *' : '');
    return [
      `FPS        ${this.scene.game.loop.actualFps.toFixed(0)}`,
      `status     ${run.status}`,
      `pos        ${s.x.toFixed(0)}, ${s.y.toFixed(0)}`,
      `velocity   ${s.vx.toFixed(0)}, ${s.vy.toFixed(0)} px/s`,
      `on ground  ${s.onGround ? 'yes' : 'no'}   thrust ${s.thrusting ? 'on' : 'off'}`,
      `gravity    ${effectiveGravity(tuning, gravityMultiplier).toFixed(0)} px/s²`,
      `camera x   ${run.cameraScrollX.toFixed(0)}`,
      '── tuning (* = changed) ──',
      ...keys.map((key) => `${key.padEnd(30)} ${Number(tuning[key].toFixed(3))}${changed(key)}`),
    ].join('\n');
  }
}
