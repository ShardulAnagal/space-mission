import { describe, expect, it } from 'vitest';
import { COMBAT_REFERENCE, wave } from '@space-mission/shared';
import { seededRandom } from '../../logic/random';
import { COMBAT_TUNING } from '../combatTuning';
import { BossBrain, ringAngles, spreadAngles, type BossEvent } from './boss';
import { Defense } from './defense';
import {
  aimAt,
  formationOffsets,
  kamikazeState,
  scoutPosition,
  shooterState,
  swarmPosition,
} from './enemyMotion';
import { rockHp, splitRock } from './rocks';
import { dueWaves } from './waves';
import { Weapon } from './weapon';

const T = COMBAT_TUNING;

describe('tuning stays within what the server validates against', () => {
  it('rapid fire is no faster than COMBAT_REFERENCE.maxPlayerDps', () => {
    expect(T.bulletDamage / T.rapidFireIntervalSeconds).toBeLessThanOrEqual(
      COMBAT_REFERENCE.maxPlayerDps + 1e-9,
    );
    expect(T.bulletDamage / T.fireIntervalSeconds).toBeLessThanOrEqual(
      COMBAT_REFERENCE.maxPlayerDps,
    );
  });

  it('the boss phase change lasts at least the reference time', () => {
    expect(T.boss.transitionSeconds).toBeGreaterThanOrEqual(
      COMBAT_REFERENCE.bossPhaseTransitionSeconds,
    );
  });
});

describe('Weapon', () => {
  const run = (weapon: Weapon, seconds: number, held: boolean, dt = 1 / 60) => {
    let shots = 0;
    let overheats = 0;
    for (let t = 0; t < seconds - 1e-9; t += dt) {
      const step = weapon.update(dt, held);
      shots += step.shots;
      if (step.overheated) overheats += 1;
    }
    return { shots, overheats };
  };

  it('fires at the set rate while held', () => {
    expect(run(new Weapon(), 1, true).shots).toBe(7);
    expect(run(new Weapon(), 1, false).shots).toBe(0);
  });

  it('is frame-rate independent', () => {
    expect(run(new Weapon(), 2, true, 1 / 144).shots).toBe(
      run(new Weapon(), 2, true, 1 / 30).shots,
    );
  });

  it('heats up, overheats, locks, then recovers after cooling', () => {
    const w = new Weapon();
    const { overheats } = run(w, 8, true);
    expect(overheats).toBeGreaterThanOrEqual(1);
    w.update(0.01, true);
    // Locked right after overheating even with the trigger held.
    const locked = new Weapon();
    run(locked, 6, true);
    expect(locked.overheated || locked.heatFraction < 1).toBe(true);
    const fresh = new Weapon();
    let firstOverheat = 0;
    for (let t = 0; t < 10; t += 1 / 60) {
      if (fresh.update(1 / 60, true).overheated) {
        firstOverheat = t;
        break;
      }
    }
    expect(firstOverheat).toBeGreaterThan(3);
    expect(fresh.update(0.5, true).shots).toBe(0); // locked
    run(fresh, 2, false);
    expect(fresh.overheated).toBe(false);
    expect(fresh.update(1 / 60, true).shots).toBe(1);
  });

  it('cools when the trigger is released', () => {
    const w = new Weapon();
    run(w, 1, true);
    const hot = w.heat;
    run(w, 1, false);
    expect(w.heat).toBeLessThan(hot);
  });

  it('rapid fire is faster and builds no heat', () => {
    const w = new Weapon();
    w.startRapidFire();
    const { shots } = run(w, 1, true);
    expect(shots).toBe(10);
    expect(w.heat).toBe(0);
    run(w, T.rapidFireSeconds, false);
    expect(w.rapid).toBe(false);
  });
});

describe('Defense', () => {
  it('shield takes the first hit, then the hull', () => {
    const d = new Defense();
    expect(d.hit()).toBe('shield');
    expect(d.hit()).toBe('ignored'); // invulnerable
    d.update(T.invulnerableSeconds + 0.01);
    expect(d.hit()).toBe('hull');
    expect(d.hull).toBe(2);
    expect(d.hitsTaken).toBe(2);
  });

  it('is destroyed at 0 hull', () => {
    const d = new Defense();
    d.shield = false;
    for (let i = 0; i < 2; i++) {
      d.hit();
      d.update(T.invulnerableSeconds + 0.01);
    }
    d.shield = false;
    expect(d.hit()).toBe('destroyed');
    expect(d.destroyed).toBe(true);
  });

  it('recharges the shield only after a quiet period', () => {
    const d = new Defense();
    d.hit();
    expect(d.update(T.shieldRechargeDelaySeconds - 0.5)).toBe(false);
    expect(d.shield).toBe(false);
    expect(d.update(0.6)).toBe(true);
    expect(d.shield).toBe(true);
  });

  it('a new hit restarts the recharge timer', () => {
    const d = new Defense();
    d.hit();
    d.update(2);
    d.hit(); // hull hit restarts the timer
    expect(d.update(T.shieldRechargeDelaySeconds - 1)).toBe(false);
  });

  it('god mode ignores hits; repair and refill restore', () => {
    const d = new Defense();
    d.godMode = true;
    expect(d.hit()).toBe('ignored');
    d.godMode = false;
    d.shield = false;
    d.hit();
    d.repair();
    expect(d.hull).toBe(3);
    d.shield = false;
    d.refill();
    expect(d.shield).toBe(true);
  });
});

describe('rocks', () => {
  it('have health by size; metal and satellites are indestructible', () => {
    expect(rockHp(30)).toBe(2);
    expect(rockHp(95)).toBe(5);
    expect(rockHp(10)).toBe(1);
    expect(rockHp(80, 'metal')).toBe(Infinity);
    expect(rockHp(60, 'satellite')).toBe(Infinity);
  });

  it('big rocks split into 2 or 3 smaller fragments; small ones shatter', () => {
    const rand = seededRandom(1);
    expect(splitRock({ x: 0, y: 0, radius: 40 }, rand)).toEqual([]);
    const two = splitRock({ x: 100, y: 200, radius: 60 }, rand);
    expect(two).toHaveLength(2);
    expect(two.every((f) => f.radius < 60 && f.radius >= T.fragmentMinRadius)).toBe(true);
    const three = splitRock({ x: 100, y: 200, radius: 95 }, rand);
    expect(three).toHaveLength(3);
    // Fragments fly apart.
    const angles = three.map((f) => Math.atan2(f.vy, f.vx));
    expect(new Set(angles.map((a) => a.toFixed(2))).size).toBe(3);
  });
});

describe('enemy movement', () => {
  it('scouts fly left on a sine wave or swoop and come back', () => {
    const start = { x: 2000, y: 300 };
    const a = scoutPosition(start, 0, 'sine');
    const b = scoutPosition(start, T.scout.periodSeconds / 4, 'sine');
    expect(a).toEqual(start);
    expect(b.x).toBeLessThan(start.x);
    expect(b.y).toBeCloseTo(start.y + T.scout.amplitude);
    const dive = scoutPosition(start, T.scout.swoopSeconds / 2, 'swoop');
    expect(dive.y).toBeCloseTo(start.y + T.scout.swoopDepth);
    expect(scoutPosition(start, T.scout.swoopSeconds, 'swoop').y).toBeCloseTo(start.y);
  });

  it('builds formations with distinct positions', () => {
    for (const formation of ['line', 'column', 'v', 'single'] as const) {
      const offsets = formationOffsets(formation, 6, 48);
      expect(new Set(offsets.map((o) => `${o.x},${o.y}`)).size).toBe(6);
    }
  });

  it('swarm drones move together and weave out of step', () => {
    const p0 = swarmPosition({ x: 3000, y: 400 }, { x: 0, y: 0 }, 0, 1);
    const p1 = swarmPosition({ x: 3000, y: 400 }, { x: 0, y: 0 }, 1, 1);
    expect(p0.x).toBe(p1.x);
    expect(p0.y).not.toBe(p1.y);
  });

  it('shooters enter, charge visibly before each shot, then leave after their shots', () => {
    const s = T.shooter;
    expect(shooterState(0.5, 0.49).state).toBe('enter');
    expect(shooterState(s.enterSeconds + 0.5, s.enterSeconds + 0.49).state).toBe('hover');
    const charging = shooterState(
      s.enterSeconds + s.fireEverySeconds - 0.1,
      s.enterSeconds + s.fireEverySeconds - 0.11,
    );
    expect(charging.state).toBe('charge');
    expect(charging.charge).toBeGreaterThan(0.8);
    let fires = 0;
    const dt = 1 / 60;
    for (let t = dt; t < 20; t += dt) if (shooterState(t, t - dt).fire) fires += 1;
    expect(fires).toBe(s.shots);
    expect(shooterState(19, 18.99).state).toBe('leave');
  });

  it('kamikazes lock on before dashing, and aim straight at the target', () => {
    expect(kamikazeState(0.5)).toBe('lock');
    expect(kamikazeState(T.kamikaze.lockSeconds + 0.01)).toBe('dash');
    const v = aimAt({ x: 0, y: 0 }, { x: 300, y: 400 }, 500);
    expect(v.x).toBeCloseTo(300);
    expect(v.y).toBeCloseTo(400);
  });
});

describe('wave triggers', () => {
  const waves = [wave('w1', 2000, 'scout', 2, 300), wave('w2', 3000, 'swarm', 5, 400)];
  it('fires each wave once, when the camera reaches its trigger', () => {
    expect(dueWaves(waves, new Set(), 1999)).toEqual([]);
    expect(dueWaves(waves, new Set(), 2000).map((w) => w.id)).toEqual(['w1']);
    expect(dueWaves(waves, new Set(['w1']), 3500).map((w) => w.id)).toEqual(['w2']);
    expect(dueWaves(waves, new Set(['w1', 'w2']), 9000)).toEqual([]);
  });
});

describe('BossBrain', () => {
  const runBrain = (brain: BossBrain, seconds: number, hp: () => number) => {
    const events: BossEvent[] = [];
    for (let t = 0; t < seconds; t += 1 / 60) events.push(...brain.update(1 / 60, hp()));
    return events;
  };

  it('telegraphs every attack before making it', () => {
    const events = runBrain(new BossBrain(), 20, () => 1);
    let pending: string | null = null;
    for (const e of events) {
      if (e.type === 'telegraph') pending = e.attack;
      if (e.type === 'attack') {
        expect(e.attack).toBe(pending);
        pending = null;
      }
    }
    expect(events.filter((e) => e.type === 'attack').length).toBeGreaterThan(5);
  });

  it('uses phase 1 attacks until half health, then changes phase (invulnerable) and adds new attacks', () => {
    let hp = 1;
    const brain = new BossBrain();
    const early = runBrain(brain, 10, () => hp);
    const attacks1 = new Set(early.flatMap((e) => (e.type === 'attack' ? [e.attack] : [])));
    expect([...attacks1].sort()).toEqual(['aimed3', 'minions']);
    hp = 0.5;
    const change = brain.update(1 / 60, hp);
    expect(change).toEqual([{ type: 'phase2' }]);
    expect(brain.invulnerable).toBe(true);
    const late = runBrain(brain, 20, () => hp);
    expect(brain.invulnerable).toBe(false);
    const attacks2 = new Set(late.flatMap((e) => (e.type === 'attack' ? [e.attack] : [])));
    expect(attacks2.has('ring')).toBe(true);
    expect(attacks2.has('aimed5')).toBe(true);
  });

  it('leaves a gap in ring bursts and spreads aimed shots evenly', () => {
    const angles = ringAngles(12, Math.PI);
    expect(angles.length).toBeLessThan(14);
    expect(
      angles.every((a) => Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) > 0.3),
    ).toBe(true);
    const spread = spreadAngles(0, 5, 0.2);
    expect(spread).toHaveLength(5);
    expect(spread[2]).toBeCloseTo(0);
  });
});
