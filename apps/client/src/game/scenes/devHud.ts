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
 * Development-only HUD additions: the planet gravity selector list, the dev key help and the
 * debug stats panel. All of it is hidden until the debug overlay is toggled (backtick), so it
 * never covers the play area. Loaded with a dynamic import from HudScene only when
 * `import.meta.env.DEV` is true.
 */
export class DevHud {
  private readonly planetList: Phaser.GameObjects.Text[] = [];
  /** Everything on the left: gravity list, key help, spawn buttons (shown with the overlay). */
  private readonly panel: Phaser.GameObjects.Text[] = [];
  private readonly debugText: Phaser.GameObjects.Text;
  private lastDebugUpdate = 0;
  private shownDebug = '';

  constructor(private readonly scene: Phaser.Scene) {
    const top = 104;
    this.panel.push(
      scene.add.text(32, top, 'DEV · gravity override (keys 1–8 or click · 0 = level’s own)', {
        fontFamily: FONT,
        fontSize: '18px',
        color: '#7d8bab',
        backgroundColor: '#000000b3',
      }),
    );
    SOLAR_PLANETS.forEach((planet, i) => {
      const text = scene.add
        .text(32, top + 28 + i * 26, `${i + 1}  ${planetLabel(planet)}`, {
          fontFamily: MONO,
          fontSize: '18px',
          color: '#9fb8d9',
          backgroundColor: '#000000b3',
        })
        .setInteractive({ useHandCursor: true });
      text.on('pointerdown', () => {
        (scene.scene.get(SCENES.flight) as FlightScene).selectGravity(planet.id);
      });
      this.planetList.push(text);
      this.panel.push(text);
    });
    const help = (y: number, text: string, color = '#7d8bab') =>
      scene.add.text(32, y, text, {
        fontFamily: MONO,
        fontSize: '18px',
        color,
        backgroundColor: '#000000b3',
      });
    const below = top + 28 + SOLAR_PLANETS.length * 26 + 8;
    this.panel.push(help(below, '`  hide this panel and the debug overlay'));
    const run = scene.registry.get(REGISTRY_KEYS.run) as RunState | undefined;
    if (!run?.combat) {
      this.panel.push(help(below + 28, 'G  god mode (no crashes, not saved)'));
    } else {
      // Combat dev keys exist only in the Andromeda drafts.
      this.panel.push(help(below + 28, 'G god mode (not saved) · H refill · K skip to boss'));
      (['scout', 'shooter', 'kamikaze', 'swarm'] as const).forEach((type, i) => {
        this.panel.push(
          help(below + 56, `+${type}`, '#ff9ae8')
            .setX(32 + i * 110)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () =>
              (scene.scene.get(SCENES.flight) as FlightScene).devSpawn(type),
            ),
        );
      });
    }
    for (const text of this.panel) text.setVisible(false).setDepth(6);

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
    for (const text of this.panel) text.setVisible(debugOn);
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
