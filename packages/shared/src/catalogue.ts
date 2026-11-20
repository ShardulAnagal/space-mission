/**
 * The full Milky Way content catalogue.
 *
 * - Planet order within each system: demos first, then levels from the star outwards.
 * - `inMvp` marks the playable stages (built levels): the Mercury + Venus demos, the Solar System,
 *   HR 8799, 55 Cancri, and the first planet of TRAPPIST-1 and Kepler-90 (the rest are "coming
 *   soon"; see docs/LEVELS-MILKY-WAY.md).
 * - The Milky Way has no combat (`combatEnabled: false` everywhere): flying, coins, dodging and
 *   hazards only. Combat (Phase 5) is parked as Andromeda drafts for the next galaxy.
 * - Star thresholds are computed, not hand-set: `floor(STAR_THRESHOLD_FACTOR × playable
 *   star-earning levels before the system)` (see withStarThresholds). A casual player who mostly
 *   earns 1–2 stars can keep going, and the numbers stay right as levels are added. To be
 *   revisited with playtest data. Unlocks are computed, never stored, so changing them is safe.
 * - Gravity multipliers for Solar System bodies are real surface gravity relative to Earth.
 *   Exoplanet values are rounded estimates or gameplay choices (see `gravitySource`).
 * - Facts for every playable stage, gravity and every system distance were checked against NASA
 *   sources (see docs/FACTS.md). `gravitySource: 'gameplay'` marks values that are
 *   chosen for play, not measured. Fact text for planets that are not in the MVP is still a draft.
 */
import type { Galaxy, Palette, Planet, StarSystem } from './types.js';

type PlanetInput = Omit<Planet, 'systemId' | 'order' | 'shortName' | 'isDemo' | 'inMvp'> & {
  shortName?: string;
  isDemo?: boolean;
  inMvp?: boolean;
};

/** Assigns systemId and 1-based order from array position, filling in defaults. */
function planetsFor(systemId: string, inputs: PlanetInput[]): Planet[] {
  return inputs.map(({ shortName, isDemo, inMvp, ...rest }, index) => ({
    ...rest,
    shortName: shortName ?? rest.name,
    systemId,
    order: index + 1,
    isDemo: isDemo ?? false,
    inMvp: inMvp ?? false,
  }));
}

/** Solar System planets share the system background and accent but get their own colours. */
function solPalette(primary: string, secondary: string): Palette {
  return { background: '#0b1026', primary, secondary, accent: '#ffd23f' };
}

const solarSystem: StarSystem = {
  id: 'sol',
  name: 'Our Solar System',
  galaxyId: 'milky-way',
  order: 1,
  description: 'Home. Learn to fly, collect coins and dodge asteroids.',
  distanceLightYears: 0,
  starsRequiredToUnlock: 0,
  combatEnabled: false,
  enemyTypes: [],
  palette: { background: '#0b1026', primary: '#3a7bd5', secondary: '#9fb8d9', accent: '#ffd23f' },
  planets: planetsFor('sol', [
    {
      id: 'sol-mercury-demo',
      palette: solPalette('#9c948f', '#8a837e'),
      name: 'Mercury',
      isDemo: true,
      inMvp: true,
      gravityMultiplier: 0.38,
      gravitySource: 'measured',
      combatEnabled: false,
      hazard: 'None. Tutorial: collecting coins.',
      fact: 'Mercury is the smallest planet and the nearest to the Sun, racing around it every 88 Earth days. With no air to hold in heat, days reach about 430 °C and nights drop to about −180 °C.',
    },
    {
      id: 'sol-venus-demo',
      palette: solPalette('#e6c37a', '#c9a25a'),
      name: 'Venus',
      isDemo: true,
      inMvp: true,
      gravityMultiplier: 0.91,
      gravitySource: 'measured',
      combatEnabled: false,
      hazard: 'Slow asteroids. Tutorial: dodging.',
      fact: 'Venus is the hottest planet, about 467 °C at the surface (hotter even than Mercury) under thick clouds of sulfuric acid. It spins backwards, and one Venus day (243 Earth days) lasts longer than its year (225 Earth days).',
    },
    {
      id: 'sol-earth',
      palette: solPalette('#3a7bd5', '#4f9a5c'),
      name: 'Earth',
      inMvp: true,
      gravityMultiplier: 1.0,
      gravitySource: 'measured',
      combatEnabled: false,
      hazard: 'Gentle first level: sparse asteroids.',
      fact: 'Earth is the only place we know of with living things. An ocean covers about 71% of its surface, and the air is 78% nitrogen and 21% oxygen. It is the only planet with exactly one moon.',
    },
    {
      id: 'sol-mars',
      palette: solPalette('#c1440e', '#b5532f'),
      name: 'Mars',
      inMvp: true,
      gravityMultiplier: 0.38,
      gravitySource: 'measured',
      combatEnabled: false,
      hazard: 'Dust storms that reduce visibility.',
      fact: 'Mars looks red because the iron in its rocks and dust has rusted. It has the largest volcano in the solar system, Olympus Mons, more than 40 km tall, and its winds can whip up dust storms that cover much of the planet.',
    },
    {
      id: 'sol-jupiter',
      palette: solPalette('#d8b48a', '#b08a5e'),
      name: 'Jupiter',
      inMvp: true,
      gravityMultiplier: 2.36,
      gravitySource: 'measured',
      combatEnabled: false,
      hazard: 'Storm bands that push the ship sideways.',
      fact: 'Jupiter is the largest planet: 1,000 Earths could fit inside it. Its Great Red Spot is a storm bigger than Earth that has raged for hundreds of years, and it spins so fast that a day lasts just 9.9 hours.',
    },
    {
      id: 'sol-saturn',
      palette: solPalette('#e3cf8f', '#c9ac6a'),
      name: 'Saturn',
      inMvp: true,
      gravityMultiplier: 0.92,
      gravitySource: 'measured',
      combatEnabled: false,
      hazard: 'Ring debris fields.',
      fact: "Saturn's rings are made of billions of chunks of ice and rock. It is the only planet less dense than water, so it could float in a bathtub if one were big enough. A day there lasts only 10.7 hours.",
    },
    {
      id: 'sol-uranus',
      palette: solPalette('#9be3e8', '#6fc0c6'),
      name: 'Uranus',
      inMvp: true,
      gravityMultiplier: 0.89,
      gravitySource: 'measured',
      combatEnabled: false,
      hazard: 'Tilted, icy hazard lanes.',
      fact: 'Uranus spins tipped on its side, tilted about 98 degrees. It was the first planet found with a telescope, by William Herschel in 1781, and one trip around the Sun takes about 84 Earth years.',
    },
    {
      id: 'sol-neptune',
      palette: solPalette('#4b70dd', '#3d62c4'),
      name: 'Neptune',
      inMvp: true,
      gravityMultiplier: 1.12,
      gravitySource: 'measured',
      combatEnabled: false,
      hazard: 'Strong winds.',
      fact: 'Neptune is the windiest world in our solar system, with winds faster than 2,000 km/h. It was the first planet found by mathematical prediction rather than by looking (in 1846), and one orbit takes about 165 Earth years.',
    },
  ]),
};

const hr8799: StarSystem = {
  id: 'hr8799',
  name: 'HR 8799',
  galaxyId: 'milky-way',
  order: 2,
  description: 'A bright young star circled by four giant planets and two debris belts.',
  distanceLightYears: 135,
  starsRequiredToUnlock: 0, // computed below (withStarThresholds)
  combatEnabled: false,
  enemyTypes: [],
  palette: { background: '#120a24', primary: '#b65cff', secondary: '#ff8a5c', accent: '#7ef9ff' },
  planets: planetsFor('hr8799', [
    {
      id: 'hr8799-e',
      name: 'HR 8799 e',
      shortName: 'e',
      inMvp: true,
      gravityMultiplier: 1.6,
      gravitySource: 'gameplay',
      combatEnabled: false,
      hazard: 'Debris belts: streams of drifting rocks with clear lanes.',
      fact: 'HR 8799 e is a gas giant about 10 times the mass of Jupiter. It was found in 2010 by taking pictures of the star, and it needs 57 years to circle it once, about 16 times farther out than Earth is from the Sun.',
    },
    {
      id: 'hr8799-d',
      name: 'HR 8799 d',
      shortName: 'd',
      inMvp: true,
      gravityMultiplier: 1.6,
      gravitySource: 'gameplay',
      combatEnabled: false,
      hazard: 'The dense inner belt: debris streams at mixed speeds.',
      fact: 'HR 8799 d is a gas giant about 10 times the mass of Jupiter. It was found in 2008 by taking pictures of its star, and it takes about 101 years to circle it, 24 times farther out than Earth is from the Sun.',
    },
    {
      id: 'hr8799-c',
      name: 'HR 8799 c',
      shortName: 'c',
      inMvp: true,
      gravityMultiplier: 1.5,
      gravitySource: 'gameplay',
      combatEnabled: false,
      hazard: 'The calm gap between the belts: huge slow chunks.',
      fact: 'HR 8799 c is a gas giant about 10 times the mass of Jupiter, also photographed in 2008. It orbits 38 times farther from its star than Earth does from the Sun, so one of its years lasts about 189 of ours.',
    },
    {
      id: 'hr8799-b',
      name: 'HR 8799 b',
      shortName: 'b',
      inMvp: true,
      gravityMultiplier: 1.4,
      gravitySource: 'gameplay',
      combatEnabled: false,
      hazard: 'The outer belt: big ice chunks and fast streams.',
      fact: 'HR 8799 b is the outermost of the four giants and about 7 times the mass of Jupiter. It orbits 68 times farther from its star than Earth is from the Sun, so one orbit takes about 466 years.',
    },
  ]),
};

const cancri55: StarSystem = {
  id: '55cnc',
  name: '55 Cancri',
  galaxyId: 'milky-way',
  order: 3,
  description: 'An orange star with a lava world and a distant red-dwarf companion.',
  distanceLightYears: 41,
  starsRequiredToUnlock: 0, // computed below (withStarThresholds)
  combatEnabled: false,
  enemyTypes: [],
  palette: { background: '#1f0a12', primary: '#ff6b35', secondary: '#ff4d8d', accent: '#ffe66d' },
  planets: planetsFor('55cnc', [
    {
      id: '55cnc-e',
      name: '55 Cancri e (Janssen)',
      shortName: 'e',
      inMvp: true,
      gravityMultiplier: 2.27,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'Lava geysers that bubble and glow before they erupt.',
      fact: "55 Cancri e is a super-Earth about 8 times Earth's mass and nearly twice as wide. It races around its star in just 0.7 Earth days, and NASA describes it as a super-hot world covered in a global ocean of lava.",
    },
    {
      id: '55cnc-b',
      name: '55 Cancri b (Galileo)',
      shortName: 'b',
      inMvp: true,
      gravityMultiplier: 1.37,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'Gravity wells pull you towards their centre: steer away from it.',
      fact: 'Galileo (55 Cancri b) is a gas giant a little lighter than Jupiter. Announced in 1996, it was the first planet found around this star, spotted by the tiny wobble its pull gives the star. It races around in just 14.7 days.',
    },
    {
      id: '55cnc-c',
      name: '55 Cancri c (Brahe)',
      shortName: 'c',
      inMvp: true,
      gravityMultiplier: 0.75,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'Gravity wells that pull you towards debris streams.',
      fact: 'Brahe (55 Cancri c) is a gas giant only about a sixth of the mass of Jupiter, roughly 54 times the mass of Earth. It circles its star in about 44 days, and its discovery was announced in 2004.',
    },
    {
      id: '55cnc-f',
      name: '55 Cancri f (Harriot)',
      shortName: 'f',
      inMvp: true,
      gravityMultiplier: 0.78,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'Gravity wells in the wind, under a wide open sky.',
      fact: 'Harriot (55 Cancri f) is a gas giant about half the mass of Saturn. One of its years lasts about 260 Earth days, and it was announced in 2007, the fifth planet found in the system.',
    },
    {
      id: '55cnc-d',
      name: '55 Cancri d (Lipperhey)',
      shortName: 'd',
      inMvp: true,
      gravityMultiplier: 2.0,
      gravitySource: 'gameplay',
      combatEnabled: false,
      hazard: 'Pulsing gravity wells, moving rocks and wind under heavy gravity.',
      fact: "Lipperhey (55 Cancri d) is the system's heavyweight, almost 4 times the mass of Jupiter. It is the farthest known planet from its star, about 6 times farther out than Earth is from the Sun, and one orbit takes well over a decade.",
    },
  ]),
};

const trappist1: StarSystem = {
  id: 'trappist1',
  name: 'TRAPPIST-1',
  galaxyId: 'milky-way',
  order: 4,
  description: 'A dim, flaring red dwarf with seven Earth-sized worlds packed close together.',
  distanceLightYears: 40,
  starsRequiredToUnlock: 0, // computed below (withStarThresholds)
  combatEnabled: false,
  enemyTypes: [],
  palette: { background: '#160606', primary: '#c0392b', secondary: '#e67e22', accent: '#f9e79f' },
  planets: planetsFor('trappist1', [
    {
      id: 'trappist1-b',
      name: 'TRAPPIST-1 b',
      shortName: 'b',
      inMvp: true,
      gravityMultiplier: 1.1,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'Star flares: shelter in the shadow of metal rocks.',
      fact: "TRAPPIST-1 b is a little bigger than Earth and orbits its red dwarf star in about 1.5 days. All seven TRAPPIST-1 planets could easily fit inside Mercury's orbit. In 2023 the Webb telescope measured b's dayside temperature and found little evidence of an atmosphere.",
    },
    {
      id: 'trappist1-c',
      name: 'TRAPPIST-1 c',
      shortName: 'c',
      inMvp: true,
      gravityMultiplier: 1.09,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'Star flares with shorter warnings, smaller and moving shelters.',
      fact: 'TRAPPIST-1 c is a rocky world just a little bigger and heavier than Earth, about 1.3 Earth masses. It races around its star in about 2.4 days, and its discovery was announced in 2016.',
    },
    {
      id: 'trappist1-d',
      name: 'TRAPPIST-1 d',
      shortName: 'd',
      inMvp: true,
      gravityMultiplier: 0.62,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'Flares and debris streams, in light gravity.',
      fact: "TRAPPIST-1 d is a small rocky world with about 40% of Earth's mass, a little over three-quarters as wide. One of its years lasts just 4 Earth days.",
    },
    {
      id: 'trappist1-e',
      name: 'TRAPPIST-1 e',
      shortName: 'e',
      inMvp: true,
      gravityMultiplier: 0.82,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: "Darkness: fly by the outlines in the ship's light.",
      fact: "TRAPPIST-1 e is a rocky world a little smaller than Earth, with about 70% of its mass. Its year lasts about 6 days, and it is one of three TRAPPIST-1 planets in the star's habitable zone.",
    },
    {
      id: 'trappist1-f',
      name: 'TRAPPIST-1 f',
      shortName: 'f',
      inMvp: true,
      gravityMultiplier: 0.95,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'Gentle gravity wells in the dark.',
      fact: "TRAPPIST-1 f has almost exactly Earth's mass and size. It circles its star in about 9.2 days, inside the habitable zone, and was announced in 2017.",
    },
    {
      id: 'trappist1-g',
      name: 'TRAPPIST-1 g',
      shortName: 'g',
      inMvp: true,
      gravityMultiplier: 1.04,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'Flares and darkness taking turns, with gravity wells.',
      fact: "TRAPPIST-1 g is the largest of the seven planets, about 13% wider than Earth. Its year lasts about 12.4 days, and it also lies in the star's habitable zone.",
    },
    {
      id: 'trappist1-h',
      name: 'TRAPPIST-1 h',
      shortName: 'h',
      inMvp: true,
      gravityMultiplier: 0.57,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'The icy finale: darkness, wells, ice streams and flares.',
      fact: "TRAPPIST-1 h is the outermost and lightest of the seven, about a third of Earth's mass, and takes about 18.8 days to circle its star. All seven orbits would fit inside Mercury's.",
    },
  ]),
};

const kepler90: StarSystem = {
  id: 'kepler90',
  name: 'Kepler-90',
  galaxyId: 'milky-way',
  order: 5,
  description:
    'A Sun-like star with eight planets: a mirror of our Solar System, and the Milky Way finale.',
  distanceLightYears: 2770,
  starsRequiredToUnlock: 0, // computed below (withStarThresholds)
  combatEnabled: false,
  enemyTypes: [],
  palette: { background: '#05121a', primary: '#1abc9c', secondary: '#f1c40f', accent: '#ecf0f1' },
  planets: planetsFor('kepler90', [
    {
      id: 'kepler90-b',
      name: 'Kepler-90 b',
      shortName: 'b',
      inMvp: true,
      gravityMultiplier: 1.32,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'A gentle remix: debris streams, geysers, flares and wind.',
      fact: 'Kepler-90 has eight confirmed planets, as many as our Solar System, with small worlds close to the star and bigger ones farther out. Kepler-90 b, about 1.3 times as wide as Earth, circles its star in about 7 days. The eighth planet, Kepler-90i, was found in 2017 with the help of machine learning.',
    },
    {
      id: 'kepler90-c',
      name: 'Kepler-90 c',
      shortName: 'c',
      inMvp: true,
      gravityMultiplier: 1.28,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'A Solar System remix: dust storms, wind and diagonal movers.',
      fact: 'Kepler-90 c is a super-Earth about 1.2 times as wide as Earth. It circles its Sun-like star in about 8.7 days, and its discovery was announced in 2013.',
    },
    {
      id: 'kepler90-i',
      name: 'Kepler-90 i',
      shortName: 'i',
      inMvp: true,
      gravityMultiplier: 1.32,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'Heat close to the star: flares and dust storms.',
      fact: 'Kepler-90 i was found in 2017 using machine learning from Google, making Kepler-90 the first system known to tie our Solar System with eight planets. It is a sizzling hot, rocky world that circles its star every 14.4 days.',
    },
    {
      id: 'kepler90-d',
      name: 'Kepler-90 d',
      shortName: 'd',
      inMvp: true,
      gravityMultiplier: 1.04,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'Gravity wells on debris streams.',
      fact: 'Kepler-90 d is a Neptune-like planet nearly three times as wide as Earth. One of its years lasts about 60 days.',
    },
    {
      id: 'kepler90-e',
      name: 'Kepler-90 e',
      shortName: 'e',
      inMvp: true,
      gravityMultiplier: 1.07,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'Darkness, moving rocks and wind.',
      fact: 'Kepler-90 e is another Neptune-like world, about 2.7 times as wide as Earth, with a year of about 92 days.',
    },
    {
      id: 'kepler90-f',
      name: 'Kepler-90 f',
      shortName: 'f',
      inMvp: true,
      gravityMultiplier: 1.04,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'Wide gravity wells in the wind.',
      fact: 'Kepler-90 f is Neptune-like and nearly three times as wide as Earth. It takes about 125 days to orbit its star, a little farther out than Mercury is from the Sun.',
    },
    {
      id: 'kepler90-g',
      name: 'Kepler-90 g',
      shortName: 'g',
      inMvp: true,
      gravityMultiplier: 0.38,
      gravitySource: 'gameplay',
      combatEnabled: false,
      hazard: 'A floaty giant: huge wells, dust and debris streams.',
      fact: 'Kepler-90 g is a big planet about two-thirds as wide as Jupiter. It circles its star in about 210 days, at roughly the distance Venus is from the Sun.',
    },
    {
      id: 'kepler90-h',
      name: 'Kepler-90 h',
      shortName: 'h',
      inMvp: true,
      gravityMultiplier: 1.6,
      gravitySource: 'estimated',
      combatEnabled: false,
      hazard: 'The Milky Way finale: everything you have learned.',
      fact: 'Kepler-90 h is a gas giant about as wide as Jupiter and the outermost of the eight planets. It takes about 332 days to orbit, at a similar distance from its star as Earth is from the Sun.',
    },
  ]),
};

/**
 * Stars needed to enter a system, per playable star-earning level before it (1.25: an average of
 * a little over one star per level). The previous system must also be completed.
 */
export const STAR_THRESHOLD_FACTOR = 1.25;

/**
 * Sets every system's `starsRequiredToUnlock` from the catalogue: floor(1.25 × the number of
 * playable (`inMvp`), star-earning (non-demo) levels in all earlier systems). The first system
 * needs none. With every Milky Way level built: 0, 7, 12, 18, 27.
 */
export function withStarThresholds(systems: readonly StarSystem[]): StarSystem[] {
  let levelsBefore = 0;
  return systems.map((system) => {
    const starsRequiredToUnlock = Math.floor(STAR_THRESHOLD_FACTOR * levelsBefore);
    levelsBefore += system.planets.filter((p) => p.inMvp && !p.isDemo).length;
    return { ...system, starsRequiredToUnlock };
  });
}

/** The Milky Way: the only galaxy in scope. */
export const MILKY_WAY: Galaxy = {
  id: 'milky-way',
  name: 'Milky Way',
  order: 1,
  inScope: true,
  systems: withStarThresholds([solarSystem, hr8799, cancri55, trappist1, kepler90]),
};

/**
 * Galaxies listed for future expansion only (no content yet). Andromeda is the planned combat
 * galaxy; its star systems will be fictional (almost no confirmed planets are known there).
 */
export const FUTURE_GALAXIES: readonly Galaxy[] = [
  { id: 'andromeda', name: 'Andromeda', order: 2, inScope: false, systems: [] },
];

/** All galaxies, in-scope first. */
export const GALAXIES: readonly Galaxy[] = [MILKY_WAY, ...FUTURE_GALAXIES];
