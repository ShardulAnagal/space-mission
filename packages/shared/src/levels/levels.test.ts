import { describe, expect, it } from 'vitest';
import { getMvpPlanets, getPlanetById, getStarSystems } from '../catalogueQueries.js';
import {
  boss,
  checkpoint,
  coins,
  dust,
  flare,
  geyser,
  patrol,
  powerUp,
  rock,
  wave,
  wind,
} from './builders.js';
import { difficultyReport } from './difficulty.js';
import { ANDROMEDA_DRAFTS, isDraftLevelId } from './drafts/andromeda/index.js';
import { flarePhase, geyserHeightAt, inGeyser, isShadowed } from './hazards.js';
import { DEFAULT_LEVEL_START, LEVEL_GROUND_Y, type LevelDefinition } from './levelTypes.js';
import { getAllLevels, getLevel, LEVELS } from './registry.js';
import { hazardSpan, validateLevel } from './validateLevel.js';

describe('level registry', () => {
  it('has a level for every MVP planet', () => {
    const missing = getMvpPlanets()
      .filter((planet) => !getLevel(planet.id))
      .map((p) => p.id);
    expect(missing).toEqual([]);
    expect(getAllLevels().length).toBeGreaterThanOrEqual(12);
  });

  it('only registers levels for MVP catalogue planets', () => {
    for (const level of getAllLevels()) {
      expect(getPlanetById(level.id)?.inMvp, level.id).toBe(true);
    }
  });

  it('keys every level by its own id, in catalogue play order', () => {
    for (const [id, level] of Object.entries(LEVELS)) expect(level.id).toBe(id);
    expect(getAllLevels().map((l) => l.id)).toEqual(getMvpPlanets().map((p) => p.id));
  });

  it('returns undefined for ids without a level', () => {
    expect(getLevel('sol-earth')?.id).toBe('sol-earth');
    expect(getLevel('kepler90-h')?.id).toBe('kepler90-h');
    expect(getLevel('kepler90-z')).toBeUndefined();
    expect(getLevel('toString')).toBeUndefined();
  });

  it.each(getAllLevels().map((level) => [level.id, level] as const))(
    '%s passes validation',
    (_id, level) => {
      expect(validateLevel(level)).toEqual([]);
    },
  );

  it('gives the training levels tutorial prompts, and Mercury no asteroids', () => {
    expect(getLevel('sol-mercury-demo')?.asteroids).toHaveLength(0);
    expect(getLevel('sol-mercury-demo')?.tutorialPrompts?.length).toBeGreaterThan(0);
    expect(getLevel('sol-venus-demo')?.tutorialPrompts?.length).toBeGreaterThan(0);
    expect(getLevel('sol-venus-demo')?.asteroids.length).toBeGreaterThan(0);
  });

  it('makes scored levels longer and busier as the Solar System goes on', () => {
    const ids = ['sol-earth', 'sol-uranus', 'sol-neptune'];
    const hazards = ids.map((id) => getLevel(id)?.asteroids.length ?? 0);
    const widths = [...ids, 'kepler90-b'].map((id) => getLevel(id)?.width ?? 0);
    expect([...hazards].sort((a, b) => a - b)).toEqual(hazards);
    expect([...widths].sort((a, b) => a - b)).toEqual(widths);
  });
});

const scored = getAllLevels().filter((l) => !getPlanetById(l.id)?.isDemo);

describe('Milky Way levels', () => {
  it.each(scored.map((level) => [level.id, level] as const))(
    '%s has 2–4 checkpoints, left to right, each before the gate',
    (_id, level) => {
      const cps = level.checkpoints ?? [];
      expect(cps.length).toBeGreaterThanOrEqual(2);
      expect(cps.length).toBeLessThanOrEqual(4);
      // Safety (clear of rock paths and hazards) is enforced by validateLevel, run above.
    },
  );

  it('keeps every level about as long as the Solar System levels', () => {
    for (const level of scored) {
      expect(level.width, level.id).toBeGreaterThanOrEqual(5800);
      expect(level.width, level.id).toBeLessThanOrEqual(9500);
    }
  });

  it('puts obstacles or hazards near the ground in every level (no free low route)', () => {
    for (const level of scored) {
      const low = level.asteroids.some((a) => {
        const lowest = Math.max(a.y, ...(a.patrol?.points.map((p) => p.y) ?? []));
        return lowest + a.radius > LEVEL_GROUND_Y - 150;
      });
      const geysers = (level.hazards ?? []).some((h) => h.type === 'geyser');
      expect(low || geysers, level.id).toBe(true);
    }
  });

  it('builds each new exoplanet level around its signature hazard, with no weapons', () => {
    const kinds = (id: string) => new Set((getLevel(id)?.hazards ?? []).map((h) => h.type));
    const hr = getLevel('hr8799-e');
    expect(hr?.asteroids.filter((a) => a.patrol).length).toBeGreaterThanOrEqual(20);
    expect(kinds('hr8799-e').size).toBe(0);
    expect([...kinds('55cnc-e')]).toEqual(['geyser']);
    expect([...kinds('trappist1-b')]).toEqual(['flare']);
    expect(kinds('kepler90-b')).toEqual(new Set(['geyser', 'flare', 'wind']));
    // TRAPPIST-1 b's shelters are the distinct metal kind.
    expect(getLevel('trappist1-b')?.asteroids.filter((a) => a.kind === 'metal').length).toBe(8);
  });

  it('gives every flare zone shelter that actually shades the ground below it', () => {
    for (const level of scored) {
      for (const zone of level.hazards ?? []) {
        if (zone.type !== 'flare') continue;
        // Shelters: static obstacles hanging well above the ground (the validator's rule).
        const shelters = level.asteroids.filter(
          (a) =>
            !a.patrol &&
            a.x >= zone.fromX &&
            a.x <= zone.toX &&
            a.y + a.radius < LEVEL_GROUND_Y - 60,
        );
        expect(shelters.length, zone.id).toBeGreaterThan(0);
        for (const s of shelters) {
          expect(isShadowed(s.x, LEVEL_GROUND_Y - 100, [s]), s.id).toBe(true);
        }
        // No flare is already burning when a run starts.
        expect(flarePhase(zone, 0).state, zone.id).not.toBe('active');
      }
    }
  });

  it('teaches flares with long warnings first, then shorter ones', () => {
    const warnings = (getLevel('trappist1-b')?.hazards ?? []).map((h) =>
      h.type === 'flare' ? h.warnSeconds : 0,
    );
    expect(warnings[0]).toBeGreaterThanOrEqual(4);
    expect([...warnings].sort((a, b) => b - a)).toEqual(warnings);
  });

  it('never erupts a geyser at the start of its level (hazards begin calm)', () => {
    for (const level of scored) {
      for (const zone of level.hazards ?? []) {
        if (zone.type !== 'geyser') continue;
        expect(geyserHeightAt(zone, 0), zone.id).toBe(0);
        // A coin is never inside an eruption, at any time in a cycle.
        for (const coin of level.coins) {
          for (let t = 0; t < zone.periodSeconds; t += 0.1) {
            expect(inGeyser(zone, t, coin.x, coin.y, 1), `${zone.id} ${coin.id}`).toBe(false);
          }
        }
      }
    }
  });
});

/**
 * The rising sawtooth from docs/LEVELS-MILKY-WAY.md, for every built, star-earning level. Rules
 * that need a system's last level or average apply only once the system is complete.
 */
describe('difficulty curve (rising sawtooth)', () => {
  const score = (id: string) => difficultyReport(getLevel(id)!).score;
  const systems = getStarSystems().map((system) => {
    const starLevels = system.planets.filter((p) => !p.isDemo);
    const built = starLevels.filter((p) => getLevel(p.id)).map((p) => p.id);
    return { id: system.id, built, complete: built.length === starLevels.length };
  });
  const avg = (ids: string[]) => ids.reduce((sum, id) => sum + score(id), 0) / ids.length;

  it.each(systems.filter((s) => s.built.length > 0).map((s) => [s.id, s] as const))(
    '%s: first level easiest, last hardest, rising with at most one breather (5+ levels)',
    (_id, system) => {
      const scores = system.built.map(score);
      const first = scores[0]!;
      expect(Math.min(...scores), `${system.id} first`).toBe(first);
      const dips = scores
        .map((value, i) => (i > 0 && value < scores[i - 1]! ? i : -1))
        .filter((i) => i >= 0);
      if (system.complete) {
        expect(Math.max(...scores), `${system.id} last`).toBe(scores.at(-1));
        const allowed = system.built.length >= 5 ? 1 : 0;
        expect(dips.length, `${system.id} breathers at ${dips}`).toBeLessThanOrEqual(allowed);
        // A breather is never the first or the last step.
        for (const i of dips) {
          expect(i, system.id).toBeGreaterThan(1);
          expect(i, system.id).toBeLessThan(system.built.length - 1);
        }
      } else {
        expect(dips.length, `${system.id} (partly built) breathers`).toBeLessThanOrEqual(1);
      }
    },
  );

  it.each(systems.slice(1).map((s, i) => [s.id, systems[i]!, s] as const))(
    '%s starts harder than the previous system starts, and easier than it ends',
    (_id, previous, system) => {
      if (system.built.length === 0 || previous.built.length === 0) return;
      const first = score(system.built[0]!);
      expect(first).toBeGreaterThan(score(previous.built[0]!));
      if (previous.complete) expect(first).toBeLessThan(score(previous.built.at(-1)!));
    },
  );

  it.each(systems.slice(1).map((s, i) => [s.id, systems[i]!, s] as const))(
    '%s has a higher average than the previous system (when both are complete)',
    (_id, previous, system) => {
      if (!previous.complete || !system.complete) return;
      expect(avg(system.built)).toBeGreaterThan(avg(previous.built));
    },
  );

  it('keeps Earth the easiest level, and Kepler-90 h the hardest once it exists', () => {
    const all = scored.map((l) => difficultyReport(l).score);
    expect(Math.min(...all)).toBe(score('sol-earth'));
    if (getLevel('kepler90-h')) expect(Math.max(...all)).toBe(score('kepler90-h'));
  });

  it('keeps the Solar System curve: Saturn a breather after Jupiter, Neptune its finale', () => {
    expect(score('sol-earth')).toBeLessThan(score('sol-mars'));
    expect(score('sol-mars')).toBeLessThan(score('sol-jupiter'));
    expect(score('sol-saturn')).toBeLessThan(score('sol-jupiter'));
    expect(score('sol-saturn')).toBeLessThan(score('sol-uranus'));
    expect(score('sol-uranus')).toBeLessThan(score('sol-neptune'));
  });

  it('reports the numbers the table needs', () => {
    const report = difficultyReport(getLevel('sol-earth')!);
    expect(report).toMatchObject({ id: 'sol-earth', checkpoints: 2, coins: 15, parSeconds: 24 });
    expect(report.narrowestGap).toBeGreaterThan(0);
    expect(difficultyReport(getLevel('55cnc-d')!).wells).toBe(6);
  });
});

describe('55 Cancri gravity wells', () => {
  const wellsOf = (id: string) => (getLevel(id)?.hazards ?? []).filter((z) => z.type === 'well');

  it('gives every 55 Cancri giant gravity wells (e keeps its lava geysers)', () => {
    for (const id of ['55cnc-b', '55cnc-c', '55cnc-f', '55cnc-d']) {
      expect(wellsOf(id).length, id).toBeGreaterThanOrEqual(3);
    }
    expect(wellsOf('55cnc-e')).toHaveLength(0);
  });

  it('introduces wells gently on b: one still well first, a one-time hint before it', () => {
    const level = getLevel('55cnc-b')!;
    const [first, second] = wellsOf('55cnc-b');
    expect(first?.type === 'well' && !first.move && !first.gust).toBe(true);
    expect(second?.type === 'well' && !second.move && !second.gust).toBe(true);
    expect(wellsOf('55cnc-b').some((z) => z.type === 'well' && z.move)).toBe(true);
    const hint = level.tutorialPrompts?.find((p) => p.once);
    expect(hint?.text).toMatch(/gravity well/i);
    expect(hint!.fromX).toBeLessThan(hazardSpan(first!)[0]);
  });

  it('saves pulsing wells for the finale, d', () => {
    const pulsing = (id: string) => wellsOf(id).filter((z) => z.type === 'well' && z.gust);
    for (const id of ['55cnc-b', '55cnc-c', '55cnc-f']) expect(pulsing(id), id).toHaveLength(0);
    expect(pulsing('55cnc-d').length).toBeGreaterThanOrEqual(3);
    expect(getLevel('55cnc-d')!.checkpoints).toHaveLength(4);
  });
});

describe('Andromeda drafts', () => {
  it.each(ANDROMEDA_DRAFTS.map((d) => [d.id, d] as const))(
    '%s stays valid while parked',
    (_id, draft) => {
      expect(validateLevel(draft.level)).toEqual([]);
    },
  );

  it('are not playable catalogue levels and never clash with planet ids', () => {
    for (const draft of ANDROMEDA_DRAFTS) {
      expect(isDraftLevelId(draft.id)).toBe(true);
      expect(draft.level.id).toBe(draft.id);
      expect(getLevel(draft.id)).toBeUndefined();
      expect(getPlanetById(draft.id)).toBeUndefined();
      expect(getPlanetById(draft.basePlanetId)?.inMvp).toBe(true);
    }
    expect(getAllLevels().some((l) => isDraftLevelId(l.id))).toBe(false);
  });
});

describe('validateLevel', () => {
  const base: LevelDefinition = {
    id: 'test',
    width: 3200,
    start: DEFAULT_LEVEL_START,
    finish: { x: 2950, width: 60 },
    coins: coins([
      [800, 400],
      [1600, 400],
    ]),
    asteroids: [rock('a1', 1200, 400, 60)],
    parTimeSeconds: 10,
    minPlausibleTimeSeconds: 4,
  };
  const check = (changes: Partial<LevelDefinition>) => validateLevel({ ...base, ...changes });

  it('accepts a sensible level', () => {
    expect(check({})).toEqual([]);
  });

  it('rejects duplicate ids', () => {
    const extra = { id: 'c01', x: 2000, y: 300 };
    expect(check({ coins: [...base.coins, extra] })).toContain('duplicate id "c01"');
    expect(check({ asteroids: [rock('c02', 2200, 200, 40)] })).toContain('duplicate id "c02"');
  });

  it('rejects coins outside the level or beyond the finish', () => {
    expect(check({ coins: coins([[800, 900]]) })).toContain('coin c01 is outside the level');
    expect(check({ coins: coins([[800, 10]]) })).toContain('coin c01 is outside the level');
    expect(check({ coins: coins([[3000, 400]]) })).toContain('coin c01 is beyond the finish gate');
  });

  it('rejects asteroids outside the level, near the start or in front of the gate', () => {
    expect(check({ asteroids: [rock('a1', 4000, 400, 50)] })).toContain(
      'asteroid a1 goes outside the level',
    );
    expect(check({ asteroids: [rock('a1', 300, 700, 50)] })).toContain(
      'asteroid a1 is too close to the start',
    );
    expect(check({ asteroids: [rock('a1', 2900, 400, 50)] })).toContain(
      'asteroid a1 is too close to the finish gate',
    );
  });

  it('checks the whole patrol path, not just the start point', () => {
    const sweeper = patrol(
      'p1',
      40,
      [
        [1000, 200],
        [250, 700],
      ],
      100,
    );
    expect(check({ asteroids: [sweeper] })).toContain('asteroid p1 is too close to the start');
    const outside = patrol(
      'p2',
      40,
      [
        [1000, 200],
        [1000, 1000],
      ],
      100,
    );
    expect(check({ asteroids: [outside] })).toContain('asteroid p2 goes outside the level');
  });

  it('rejects broken patrols', () => {
    const single = patrol('p1', 40, [[1000, 200]], 100);
    expect(check({ asteroids: [single] })).toContain('asteroid p1 patrol needs at least 2 points');
    const stopped = patrol(
      'p1',
      40,
      [
        [1000, 200],
        [1000, 600],
      ],
      0,
    );
    expect(check({ asteroids: [stopped] })).toContain('asteroid p1 patrol speed must be positive');
    const moved = {
      ...patrol(
        'p1',
        40,
        [
          [1000, 200],
          [1000, 600],
        ],
        100,
      ),
      x: 1100,
    };
    expect(check({ asteroids: [moved] })).toContain(
      'asteroid p1 position must equal its first patrol point',
    );
  });

  it('rejects coins that cannot be collected safely next to a static rock', () => {
    const tight = coins([[1200, 480]]);
    expect(check({ coins: tight })).toContain('coin c01 is too close to static asteroid a1');
  });

  it('requires the finish gate at the far end and after the start', () => {
    expect(check({ finish: { x: 1500, width: 60 } })).toContain(
      'finish gate must be within the last 800px of the level',
    );
    expect(check({ finish: { x: 3180, width: 60 } })).toContain(
      'finish gate extends past the level',
    );
    expect(check({ finish: { x: 2950, width: 0 } })).toContain(
      'finish gate width must be positive',
    );
  });

  it('rejects static rocks that seal off the way to the gate', () => {
    const wall = [rock('w1', 1200, 200, 220), rock('w2', 1200, 640, 210)];
    const errors = check({ asteroids: wall });
    expect(errors.some((e) => e.startsWith('static asteroids leave less than 100px'))).toBe(true);
    // Moving rocks never count as walls.
    const moving = [
      patrol(
        'm1',
        200,
        [
          [1200, 200],
          [1300, 200],
        ],
        50,
      ),
      rock('w2', 1200, 640, 210),
    ];
    expect(check({ asteroids: moving }).some((e) => e.startsWith('static asteroids'))).toBe(false);
  });

  it('checks par and plausible times', () => {
    expect(check({ minPlausibleTimeSeconds: 0 })).toContain(
      'minPlausibleTimeSeconds must be positive',
    );
    // 2750 px at 560 px/s ≈ 4.9 s is the fastest possible run.
    expect(check({ minPlausibleTimeSeconds: 6 }).join()).toContain(
      'exceeds the fastest possible time',
    );
    expect(check({ parTimeSeconds: 3 })).toContain(
      'parTimeSeconds must be greater than minPlausibleTimeSeconds',
    );
  });

  it('checks tutorial prompts', () => {
    const prompts = [
      { id: 'p', text: 'Hi', fromX: 0, toX: 500 },
      { id: 'p', text: ' ', fromX: 600, toX: 500 },
    ];
    const errors = check({ tutorialPrompts: prompts });
    expect(errors).toContain('duplicate prompt id "p"');
    expect(errors).toContain('prompt p has no text');
    expect(errors).toContain('prompt p range must satisfy 0 <= fromX < toX <= width');
  });

  it('rejects widths out of range', () => {
    expect(check({ width: 1000 }).join()).toContain('width 1000 must be between');
  });
});

describe('validateLevel: hazards, checkpoints and prompts', () => {
  const base: LevelDefinition = {
    id: 'test',
    width: 4000,
    start: DEFAULT_LEVEL_START,
    finish: { x: 3750, width: 60 },
    coins: coins([[800, 400]]),
    asteroids: [rock('a1', 2600, 300, 60)],
    parTimeSeconds: 12,
    minPlausibleTimeSeconds: 5,
  };
  const check = (changes: Partial<LevelDefinition>) => validateLevel({ ...base, ...changes });

  it('accepts sensible hazards and checkpoints', () => {
    expect(
      check({
        hazards: [
          wind('w1', 1500, 2200, 400, 0, { gust: { periodSeconds: 4, minFactor: 0.3 } }),
          dust('d1', 2300, 2900, 0.6, { push: { x: -200, y: 0 } }),
        ],
        checkpoints: [checkpoint('cp1', 1200, 700), checkpoint('cp2', 3200, 700)],
      }),
    ).toEqual([]);
  });

  it('rejects hazards that start on top of the player or run past the gate', () => {
    expect(check({ hazards: [wind('w1', 400, 1200, 300)] }).join()).toContain(
      'starts too close to the start',
    );
    expect(check({ hazards: [wind('w1', 1000, 3900, 300)] }).join()).toContain(
      'extends past the finish gate',
    );
  });

  it('rejects winds the ship cannot fight', () => {
    expect(check({ hazards: [wind('w1', 1000, 1800, 2000)] }).join()).toContain('stronger than');
    expect(check({ hazards: [wind('w1', 1000, 1800, 0, -900)] }).join()).toContain('stronger than');
  });

  it('checks gusts, bands and dust density', () => {
    const fast = wind('w1', 1000, 1800, 300, 0, { gust: { periodSeconds: 0.5, minFactor: 0 } });
    expect(check({ hazards: [fast] }).join()).toContain('gust period');
    expect(
      check({ hazards: [wind('w1', 1000, 1800, 300, 0, { top: 500, bottom: 400 })] }).join(),
    ).toContain('band');
    expect(check({ hazards: [dust('d1', 1000, 1800, 1.2)] }).join()).toContain('density');
  });

  it('rejects checkpoints near asteroid paths, out of order, or past the gate', () => {
    expect(check({ checkpoints: [checkpoint('cp1', 2600, 450)] }).join()).toContain(
      'too close to asteroid a1',
    );
    expect(
      check({ checkpoints: [checkpoint('cp1', 1500, 700), checkpoint('cp2', 1200, 700)] }).join(),
    ).toContain('right of the previous');
    expect(check({ checkpoints: [checkpoint('cp1', 3800, 700)] }).join()).toContain(
      'beyond the finish',
    );
  });

  it('rejects checkpoints inside or right next to a hazard (respawns must be safe)', () => {
    const inWind = check({
      hazards: [wind('w1', 1000, 1800, 300)],
      checkpoints: [checkpoint('cp1', 1200, 700)],
    });
    expect(inWind.join()).toContain('checkpoint cp1 is too close to wind zone w1');
    const nextToGeyser = check({
      hazards: [geyser('g1', 1500, 300)],
      checkpoints: [checkpoint('cp1', 1300, 700)],
    });
    expect(nextToGeyser.join()).toContain('too close to geyser zone g1');
    const clear = check({
      hazards: [geyser('g1', 1500, 300)],
      checkpoints: [checkpoint('cp1', 1200, 700)],
    });
    expect(clear).toEqual([]);
  });

  it('rejects coins inside a geyser eruption column', () => {
    const lava = check({ hazards: [geyser('g1', 1500, 300)], coins: coins([[1500, 700]]) });
    expect(lava.join()).toContain('inside geyser g1');
    const above = check({ hazards: [geyser('g1', 1500, 300)], coins: coins([[1500, 450]]) });
    expect(above).toEqual([]);
  });

  it('rejects unknown prompt actions and duplicate hazard ids', () => {
    const bad = [{ id: 'p', text: 'Go', fromX: 0, toX: 100, completeOn: 'dance' as never }];
    expect(check({ tutorialPrompts: bad }).join()).toContain('unknown completeOn');
    expect(check({ hazards: [wind('a1', 1000, 1800, 300)] })).toContain('duplicate id "a1"');
  });
});

describe('validateLevel: combat content', () => {
  const base: LevelDefinition = {
    id: 'test',
    width: 6000,
    start: DEFAULT_LEVEL_START,
    finish: { x: 5750, width: 60 },
    coins: coins([[800, 400]]),
    asteroids: [rock('m1', 2000, 300, 80), rock('m2', 2800, 300, 80)],
    parTimeSeconds: 40,
    minPlausibleTimeSeconds: 5,
  };
  const check = (changes: Partial<LevelDefinition>) =>
    validateLevel({ ...base, ...changes }).join(' | ');

  it('accepts sensible waves, power-ups, geysers, flares and a boss', () => {
    expect(
      check({
        enemyWaves: [wave('w1', 2500, 'scout', 3, 300, { path: 'sine' })],
        powerUps: [powerUp('p1', 'repair', 1500, 400)],
        hazards: [geyser('g1', 3500, 400), flare('f1', 1900, 2900)],
        boss: boss('boss', 5300, 420),
        minPlausibleTimeSeconds: 12,
      }),
    ).toBe('');
  });

  it('checks waves', () => {
    expect(check({ enemyWaves: [wave('w1', 1000, 'scout', 3, 300)] })).toContain('trigger');
    expect(check({ enemyWaves: [wave('w1', 2500, 'scout', 0, 300)] })).toContain('count');
    expect(check({ enemyWaves: [wave('w1', 2500, 'swarm', 2, 300)] })).toContain(
      'at least 3 drones',
    );
    expect(check({ enemyWaves: [wave('w1', 2500, 'shooter', 1, 20)] })).toContain('inside the sky');
    expect(
      check({ enemyWaves: [wave('w1', 2500, 'shooter', 1, 300, { path: 'sine' })] }),
    ).toContain('only for scouts');
    expect(check({ enemyWaves: [wave('w1', 2500, 'dragon' as never, 1, 300)] })).toContain(
      'unknown enemy type',
    );
    expect(
      check({ enemyWaves: [wave('w1', 2500, 'scout', 1, 300, { drop: 'laser' as never })] }),
    ).toContain('unknown power-up');
  });

  it('checks power-ups', () => {
    expect(check({ powerUps: [powerUp('p1', 'repair', 2000, 320)] })).toContain(
      'too close to static asteroid',
    );
    expect(check({ powerUps: [powerUp('p1', 'repair', 5900, 320)] })).toContain(
      'outside the playable level',
    );
  });

  it('checks geysers', () => {
    expect(check({ hazards: [geyser('g1', 3500, 400, { warn: 0.3 })] })).toContain('warning');
    expect(check({ hazards: [geyser('g1', 3500, 900)] })).toContain('height');
    expect(check({ hazards: [geyser('g1', 3500, 400, { period: 2 })] })).toContain('calm');
  });

  it('checks flares, including shelter spacing', () => {
    expect(check({ hazards: [flare('f1', 1900, 2900, { warn: 1 })] })).toContain('warning');
    expect(check({ hazards: [flare('f1', 3000, 4500)] })).toContain('without shelter');
    expect(check({ hazards: [flare('f1', 1900, 2900, { period: 4 })] })).toContain(
      'between flares',
    );
  });

  it('checks the boss arena', () => {
    expect(check({ boss: boss('boss', 3000, 420), minPlausibleTimeSeconds: 12 })).toContain(
      'last 900px',
    );
    const crowded = {
      asteroids: [...base.asteroids, rock('a9', 5300, 300, 50)],
      boss: boss('boss', 5300, 420),
    };
    expect(check({ ...crowded, minPlausibleTimeSeconds: 12 })).toContain('inside the boss arena');
  });

  it('includes the boss fight in the plausible-time limit', () => {
    // Without the boss fight the fastest run is about 9.9 s; with it, about 17.4 s.
    expect(check({ boss: boss('boss', 5300, 420), minPlausibleTimeSeconds: 15 })).toBe('');
    expect(check({ minPlausibleTimeSeconds: 15 })).toContain('exceeds the fastest possible time');
  });
});

describe('TRAPPIST-1 darkness', () => {
  const darkOf = (id: string) => (getLevel(id)?.hazards ?? []).filter((z) => z.type === 'dark');

  it('keeps the inner worlds (b, c, d) to flares and takes the outer ones (e–h) into the dark', () => {
    for (const id of ['trappist1-b', 'trappist1-c', 'trappist1-d']) {
      expect(darkOf(id), id).toHaveLength(0);
    }
    for (const id of ['trappist1-e', 'trappist1-f', 'trappist1-g', 'trappist1-h']) {
      expect(darkOf(id).length, id).toBeGreaterThanOrEqual(2);
    }
  });

  it('introduces darkness on its own on e, with a one-time hint before the first dark zone', () => {
    const level = getLevel('trappist1-e')!;
    expect((level.hazards ?? []).every((z) => z.type === 'dark')).toBe(true);
    const hint = level.tutorialPrompts?.find((p) => p.once);
    expect(hint?.text).toMatch(/light|outline/i);
    expect(hint!.fromX).toBeLessThan(hazardSpan(darkOf('trappist1-e')[0]!)[0]);
    // Each dark zone a little darker than the one before.
    const levels = darkOf('trappist1-e').map((z) => (z.type === 'dark' ? z.darkness : 0));
    expect([...levels].sort((a, b) => a - b)).toEqual(levels);
  });
});
