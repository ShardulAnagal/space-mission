import { describe, expect, it } from 'vitest';
import {
  getPlanetPalette,
  getSystemById,
  getAllPlanets,
  getMvpPlanets,
  getStarSystems,
  GALAXIES,
  maxStarsFor,
  MILKY_WAY,
} from './index.js';

describe('content catalogue', () => {
  it('has the Milky Way as the only in-scope galaxy', () => {
    expect(GALAXIES.filter((g) => g.inScope).map((g) => g.id)).toEqual(['milky-way']);
  });

  it('has 5 star systems in the right order', () => {
    const systems = getStarSystems();
    expect(systems.map((s) => s.name)).toEqual([
      'Our Solar System',
      'HR 8799',
      '55 Cancri',
      'TRAPPIST-1',
      'Kepler-90',
    ]);
    expect(systems.map((s) => s.order)).toEqual([1, 2, 3, 4, 5]);
  });

  it('lists every planet in play order', () => {
    const shortNames = Object.fromEntries(
      getStarSystems().map((s) => [s.id, s.planets.map((p) => p.shortName)]),
    );
    expect(shortNames).toEqual({
      sol: ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'],
      hr8799: ['e', 'd', 'c', 'b'],
      '55cnc': ['e', 'b', 'c', 'f', 'd'],
      trappist1: ['b', 'c', 'd', 'e', 'f', 'g', 'h'],
      kepler90: ['b', 'c', 'i', 'd', 'e', 'f', 'g', 'h'],
    });
  });

  it('puts the Mercury and Venus demos before Earth', () => {
    const sol = getStarSystems()[0]!;
    const ids = sol.planets.map((p) => p.id);
    expect(ids.slice(0, 3)).toEqual(['sol-mercury-demo', 'sol-venus-demo', 'sol-earth']);
    expect(sol.planets.filter((p) => p.isDemo).map((p) => p.id)).toEqual([
      'sol-mercury-demo',
      'sol-venus-demo',
    ]);
  });

  it('makes planets playable in play order: the whole Solar System, then a prefix of each system', () => {
    const mvp = getMvpPlanets();
    expect(mvp.length).toBeGreaterThanOrEqual(12);
    expect(mvp.filter((p) => p.isDemo)).toHaveLength(2);
    expect(getStarSystems()[0]!.planets.every((p) => p.inMvp)).toBe(true);
    for (const system of getStarSystems().slice(1)) {
      const orders = system.planets.filter((p) => p.inMvp).map((p) => p.order);
      // Always at least the first planet, and never a gap ("coming soon" only at the end).
      expect(orders, system.id).toEqual(orders.map((_, i) => i + 1));
      expect(orders.length, system.id).toBeGreaterThanOrEqual(1);
    }
  });

  it('uses unique ids and sequential order within each system', () => {
    const ids = getAllPlanets().map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const system of MILKY_WAY.systems) {
      expect(system.planets.map((p) => p.order)).toEqual(system.planets.map((_, i) => i + 1));
      expect(system.planets.every((p) => p.systemId === system.id)).toBe(true);
    }
  });

  // NASA Planetary Fact Sheet gravity ÷ 9.8 m/s² (see docs/FACTS.md).
  it('uses NASA relative surface gravity in the Solar System', () => {
    const gravity = Object.fromEntries(
      getStarSystems()[0]!.planets.map((p) => [p.name, p.gravityMultiplier]),
    );
    expect(gravity).toEqual({
      Mercury: 0.38,
      Venus: 0.91,
      Earth: 1.0,
      Mars: 0.38,
      Jupiter: 2.36,
      Saturn: 0.92,
      Uranus: 0.89,
      Neptune: 1.12,
    });
  });

  it('has no combat anywhere in the Milky Way (combat is saved for Andromeda)', () => {
    for (const system of getStarSystems()) {
      expect(system.combatEnabled, system.id).toBe(false);
      expect(system.enemyTypes, system.id).toEqual([]);
      expect(
        system.planets.some((p) => p.combatEnabled),
        system.id,
      ).toBe(false);
    }
  });

  it('has star thresholds that increase and are reachable with MVP content alone', () => {
    const systems = getStarSystems();
    expect(systems[0]!.starsRequiredToUnlock).toBe(0);
    for (let i = 1; i < systems.length; i++) {
      const previousMvpPlanets = systems
        .slice(0, i)
        .flatMap((s) => s.planets.filter((p) => p.inMvp));
      const threshold = systems[i]!.starsRequiredToUnlock;
      expect(threshold).toBeGreaterThan(systems[i - 1]!.starsRequiredToUnlock);
      expect(threshold).toBeLessThanOrEqual(maxStarsFor(previousMvpPlanets));
    }
  });

  it('gives every system a distance from Earth (Solar System = 0)', () => {
    expect(getSystemById('sol')?.distanceLightYears).toBe(0);
    for (const system of getStarSystems().slice(1)) {
      expect(system.distanceLightYears).toBeGreaterThan(0);
    }
  });

  it('resolves palettes: Solar planets have their own, exoplanets use the system palette', () => {
    const mars = getAllPlanets().find((p) => p.id === 'sol-mars');
    const hr = getAllPlanets().find((p) => p.id === 'hr8799-e');
    if (!mars || !hr) throw new Error('missing planets');
    expect(getPlanetPalette(mars).primary).not.toBe(getSystemById('sol')?.palette.primary);
    expect(getPlanetPalette(hr)).toEqual(getSystemById('hr8799')?.palette);
  });
});
