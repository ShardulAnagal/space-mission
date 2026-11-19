/**
 * Layered backgrounds for the Solar System levels (data only). Positions are screen
 * coordinates at camera scroll 0; `scroll` is the parallax factor (0 = fixed, 1 = moves with
 * the world). Far layers barely move, which reads as distance.
 */
export type NearEffect =
  'none' | 'dust' | 'clouds' | 'ringParticles' | 'ice' | 'streaks' | 'heat' | 'embers';

export interface BodyPlacement {
  x: number;
  y: number;
  /** Radius on screen, px. */
  r: number;
  scroll: number;
}

export interface Backdrop {
  /** Sky gradient: top and bottom colours with opacities, over the base space colour. */
  sky: { top: string; bottom: string; topAlpha: number; bottomAlpha: number };
  /** Starfield brightness (0 hides it: a bright, hazy sky). */
  stars: number;
  sun: BodyPlacement;
  /** The system's star colours (key into STAR_COLOURS; default: the Sun). */
  star?: string;
  /** More stars (e.g. 55 Cancri's distant red-dwarf companion). */
  extraStars?: readonly (BodyPlacement & { star: string })[];
  /**
   * The level's planet, large in the background. Key into PLANET_ART. `horizon` planets rise
   * from the bottom (their view is tilted so mid-latitudes show); others hang in the sky.
   */
  planet?: BodyPlacement & { art: string; horizon: boolean };
  moons?: readonly (BodyPlacement & { art: string })[];
  near: NearEffect;
  /** Colour used by the near effect (dust, cloud tint, ice). */
  nearColour: string;
  /** Optional full-screen tint (e.g. Uranus's cold haze). */
  tint?: { colour: string; alpha: number };
}

export const BACKDROPS: Readonly<Record<string, Backdrop>> = {
  'sol-mercury-demo': {
    sky: { top: '#2a1406', bottom: '#5a2a0c', topAlpha: 0.55, bottomAlpha: 0.35 },
    stars: 0.35,
    // The Sun looks about 3× bigger from Mercury than from Earth: make it dominate.
    sun: { x: 1260, y: 230, r: 210, scroll: 0.015 },
    planet: { art: 'mercury', horizon: true, x: 520, y: 1720, r: 1050, scroll: 0.03 },
    near: 'heat',
    nearColour: '#ffcf8a',
  },
  'sol-venus-demo': {
    sky: { top: '#5a3a10', bottom: '#c99a45', topAlpha: 0.65, bottomAlpha: 0.55 },
    stars: 0.08,
    sun: { x: 1320, y: 150, r: 85, scroll: 0.015 },
    planet: { art: 'venus', horizon: true, x: 900, y: 1760, r: 1150, scroll: 0.03 },
    near: 'clouds',
    nearColour: '#f0d38a',
  },
  'sol-earth': {
    sky: { top: '#020614', bottom: '#0b2a5c', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    sun: { x: 1460, y: 120, r: 50, scroll: 0.015 },
    planet: { art: 'earth', horizon: true, x: 760, y: 1780, r: 1180, scroll: 0.03 },
    moons: [{ art: 'moon', x: 300, y: 210, r: 62, scroll: 0.05 }],
    near: 'none',
    nearColour: '#bfe3ff',
  },
  'sol-mars': {
    sky: { top: '#140806', bottom: '#5c2410', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 0.8,
    sun: { x: 1420, y: 150, r: 36, scroll: 0.015 },
    planet: { art: 'mars', horizon: true, x: 1000, y: 1730, r: 1120, scroll: 0.03 },
    moons: [{ art: 'phobos', x: 380, y: 230, r: 30, scroll: 0.06 }],
    near: 'dust',
    nearColour: '#d98a5a',
  },
  'sol-jupiter': {
    sky: { top: '#0a0806', bottom: '#4a3020', topAlpha: 0.55, bottomAlpha: 0.45 },
    stars: 0.9,
    sun: { x: 1480, y: 110, r: 16, scroll: 0.015 },
    planet: { art: 'jupiter', horizon: true, x: 820, y: 1560, r: 1150, scroll: 0.03 },
    near: 'none',
    nearColour: '#f5e2c8',
  },
  'sol-saturn': {
    sky: { top: '#0a0906', bottom: '#463a22', topAlpha: 0.55, bottomAlpha: 0.45 },
    stars: 0.9,
    sun: { x: 180, y: 120, r: 12, scroll: 0.015 },
    // Rings dominate: a full Saturn hangs in the sky.
    planet: { art: 'saturn', horizon: false, x: 1080, y: 360, r: 210, scroll: 0.04 },
    near: 'ringParticles',
    nearColour: '#f2e6c8',
  },
  'sol-uranus': {
    sky: { top: '#03121a', bottom: '#1d5560', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 0.8,
    sun: { x: 1450, y: 140, r: 7, scroll: 0.015 },
    // Seen whole, so its sideways rings show the 98° tilt.
    planet: { art: 'uranus', horizon: false, x: 1180, y: 330, r: 150, scroll: 0.04 },
    near: 'ice',
    nearColour: '#c8f6ff',
    tint: { colour: '#5fd6c8', alpha: 0.08 },
  },
  'sol-neptune': {
    sky: { top: '#020418', bottom: '#122a7a', topAlpha: 0.65, bottomAlpha: 0.55 },
    stars: 1,
    sun: { x: 1500, y: 130, r: 5, scroll: 0.015 },
    planet: { art: 'neptune', horizon: true, x: 1000, y: 1660, r: 1120, scroll: 0.03 },
    // No ambient streaks: on Neptune, streaks always mean a wind zone (readability).
    near: 'none',
    nearColour: '#cfe0ff',
  },

  // ── Exoplanets (Phase 5) ──
  'hr8799-e': {
    sky: { top: '#0a0618', bottom: '#3a1a4a', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    // A bright white young star, with its other huge glowing giants in the sky.
    star: 'hr8799',
    sun: { x: 1380, y: 150, r: 70, scroll: 0.015 },
    planet: { art: 'hrGiant', horizon: true, x: 800, y: 1680, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'hrGiantB', x: 300, y: 230, r: 120, scroll: 0.04 },
      { art: 'hrGiantC', x: 900, y: 140, r: 70, scroll: 0.05 },
    ],
    near: 'dust',
    nearColour: '#d8c8ff',
  },
  'hr8799-d': {
    sky: { top: '#0a0618', bottom: '#4a1a32', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    star: 'hr8799',
    sun: { x: 1400, y: 140, r: 58, scroll: 0.015 },
    planet: { art: 'hrGiantB', horizon: true, x: 820, y: 1690, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'hrGiant', x: 320, y: 220, r: 110, scroll: 0.04 },
      { art: 'hrGiantC', x: 960, y: 150, r: 60, scroll: 0.05 },
    ],
    near: 'dust',
    nearColour: '#ffc8b8',
  },
  'hr8799-c': {
    sky: { top: '#08061c', bottom: '#2a1a5a', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    star: 'hr8799',
    sun: { x: 1420, y: 150, r: 46, scroll: 0.015 },
    planet: { art: 'hrGiantC', horizon: true, x: 780, y: 1700, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'hrGiantB', x: 1080, y: 190, r: 90, scroll: 0.045 },
      { art: 'hrGiantOuter', x: 300, y: 150, r: 50, scroll: 0.05 },
    ],
    near: 'none',
    nearColour: '#d8c8ff',
  },
  'hr8799-b': {
    sky: { top: '#060818', bottom: '#1a2a4a', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    // The farthest giant: the white star is small, and the outer belt glitters as ice.
    star: 'hr8799',
    sun: { x: 1440, y: 130, r: 34, scroll: 0.015 },
    planet: { art: 'hrGiantOuter', horizon: true, x: 820, y: 1700, r: 1150, scroll: 0.03 },
    moons: [{ art: 'hrGiantC', x: 1060, y: 210, r: 70, scroll: 0.045 }],
    near: 'ice',
    nearColour: '#d8e4ff',
  },
  '55cnc-e': {
    sky: { top: '#1a0606', bottom: '#5a1a0a', topAlpha: 0.65, bottomAlpha: 0.6 },
    stars: 0.5,
    // Two suns: the orange main star (huge: the planet orbits very close) and a distant red dwarf.
    star: '55cnc',
    sun: { x: 1250, y: 210, r: 170, scroll: 0.015 },
    extraStars: [{ x: 260, y: 140, r: 10, scroll: 0.02, star: 'trappist1' }],
    planet: { art: 'lava', horizon: true, x: 900, y: 1700, r: 1150, scroll: 0.03 },
    near: 'embers',
    nearColour: '#ff9a4a',
  },
  // 55 Cancri's four giants: the orange star shrinks with distance (b 0.11 AU … d 5.96 AU), and
  // the red-dwarf companion stays a small red point. Gas giants: cloud-deck floors.
  '55cnc-b': {
    sky: { top: '#180606', bottom: '#5a2410', topAlpha: 0.62, bottomAlpha: 0.55 },
    stars: 0.6,
    star: '55cnc',
    sun: { x: 1290, y: 190, r: 120, scroll: 0.015 },
    extraStars: [{ x: 240, y: 130, r: 9, scroll: 0.02, star: 'trappist1' }],
    planet: { art: 'cancriB', horizon: true, x: 820, y: 1690, r: 1150, scroll: 0.03 },
    moons: [{ art: 'cancriC', x: 560, y: 210, r: 46, scroll: 0.045 }],
    near: 'none',
    nearColour: '#ffc08a',
  },
  '55cnc-c': {
    sky: { top: '#140612', bottom: '#4a1a30', topAlpha: 0.6, bottomAlpha: 0.52 },
    stars: 0.8,
    star: '55cnc',
    sun: { x: 1340, y: 170, r: 80, scroll: 0.015 },
    extraStars: [{ x: 230, y: 150, r: 9, scroll: 0.02, star: 'trappist1' }],
    planet: { art: 'cancriC', horizon: true, x: 780, y: 1700, r: 1150, scroll: 0.03 },
    moons: [{ art: 'cancriB', x: 1050, y: 260, r: 38, scroll: 0.045 }],
    near: 'dust',
    nearColour: '#ffc8d0',
  },
  '55cnc-f': {
    sky: { top: '#100810', bottom: '#4a2a1a', topAlpha: 0.55, bottomAlpha: 0.5 },
    stars: 0.9,
    star: '55cnc',
    sun: { x: 1380, y: 160, r: 46, scroll: 0.015 },
    extraStars: [{ x: 260, y: 140, r: 9, scroll: 0.02, star: 'trappist1' }],
    planet: { art: 'cancriF', horizon: true, x: 840, y: 1700, r: 1150, scroll: 0.03 },
    moons: [{ art: 'cancriD', x: 420, y: 240, r: 34, scroll: 0.045 }],
    // No ambient clouds: in this windy level, haze would read as a dust storm and hide the
    // wind streaks (as on Neptune, streaks always mean a wind zone).
    near: 'none',
    nearColour: '#ffe8c0',
  },
  '55cnc-d': {
    sky: { top: '#08060c', bottom: '#2a1a14', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    // The farthest giant: the orange star is small, the red companion a little easier to see.
    star: '55cnc',
    sun: { x: 1430, y: 140, r: 24, scroll: 0.015 },
    extraStars: [{ x: 300, y: 130, r: 11, scroll: 0.02, star: 'trappist1' }],
    planet: { art: 'cancriD', horizon: true, x: 800, y: 1700, r: 1150, scroll: 0.03 },
    moons: [{ art: 'cancriF', x: 1080, y: 230, r: 30, scroll: 0.045 }],
    near: 'none',
    nearColour: '#e8b890',
  },
  'trappist1-b': {
    sky: { top: '#0e0404', bottom: '#3a0e0a', topAlpha: 0.6, bottomAlpha: 0.55 },
    stars: 0.9,
    // A dim red star, with the other TRAPPIST-1 planets close by in the sky.
    star: 'trappist1',
    sun: { x: 1380, y: 200, r: 150, scroll: 0.015 },
    planet: { art: 'trappistB', horizon: true, x: 800, y: 1720, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'trappistC', x: 260, y: 200, r: 60, scroll: 0.04 },
      { art: 'trappistE', x: 620, y: 120, r: 42, scroll: 0.045 },
      { art: 'trappistF', x: 900, y: 260, r: 34, scroll: 0.05 },
    ],
    near: 'none',
    nearColour: '#ffb8a0',
  },
  // TRAPPIST-1 c–h: the red star shrinks with distance and the neighbours stay huge (all seven
  // orbits would fit inside Mercury's). The outer worlds (e–h) are flown over their dark sides.
  'trappist1-c': {
    sky: { top: '#0e0404', bottom: '#3a120a', topAlpha: 0.6, bottomAlpha: 0.55 },
    stars: 0.9,
    star: 'trappist1',
    sun: { x: 1400, y: 190, r: 125, scroll: 0.015 },
    planet: { art: 'trappistC', horizon: true, x: 820, y: 1720, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'trappistB', x: 300, y: 190, r: 80, scroll: 0.04 },
      { art: 'trappistD', x: 680, y: 130, r: 44, scroll: 0.045 },
      { art: 'trappistE', x: 960, y: 250, r: 36, scroll: 0.05 },
    ],
    near: 'none',
    nearColour: '#ffb8a0',
  },
  'trappist1-d': {
    sky: { top: '#0c0406', bottom: '#341010', topAlpha: 0.6, bottomAlpha: 0.55 },
    stars: 0.95,
    star: 'trappist1',
    sun: { x: 1410, y: 180, r: 105, scroll: 0.015 },
    planet: { art: 'trappistD', horizon: true, x: 800, y: 1720, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'trappistC', x: 280, y: 200, r: 90, scroll: 0.04 },
      { art: 'trappistE', x: 700, y: 150, r: 60, scroll: 0.045 },
      { art: 'trappistF', x: 1000, y: 240, r: 40, scroll: 0.05 },
    ],
    near: 'dust',
    nearColour: '#ffc0a8',
  },
  'trappist1-e': {
    sky: { top: '#06030a', bottom: '#20101a', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    star: 'trappist1',
    sun: { x: 1430, y: 170, r: 90, scroll: 0.015 },
    planet: { art: 'trappistE', horizon: true, x: 820, y: 1720, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'trappistD', x: 300, y: 210, r: 70, scroll: 0.04 },
      { art: 'trappistF', x: 700, y: 140, r: 85, scroll: 0.045 },
      { art: 'trappistG', x: 1050, y: 260, r: 50, scroll: 0.05 },
    ],
    near: 'none',
    nearColour: '#c8d8ff',
  },
  'trappist1-f': {
    sky: { top: '#040410', bottom: '#141a30', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    star: 'trappist1',
    sun: { x: 1440, y: 160, r: 78, scroll: 0.015 },
    planet: { art: 'trappistF', horizon: true, x: 800, y: 1720, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'trappistE', x: 320, y: 200, r: 80, scroll: 0.04 },
      { art: 'trappistG', x: 760, y: 150, r: 95, scroll: 0.045 },
      { art: 'trappistH', x: 1080, y: 250, r: 34, scroll: 0.05 },
    ],
    near: 'none',
    nearColour: '#d8e8ff',
  },
  'trappist1-g': {
    sky: { top: '#030410', bottom: '#101830', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    star: 'trappist1',
    sun: { x: 1450, y: 150, r: 66, scroll: 0.015 },
    planet: { art: 'trappistG', horizon: true, x: 820, y: 1720, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'trappistF', x: 300, y: 190, r: 100, scroll: 0.04 },
      { art: 'trappistH', x: 720, y: 140, r: 60, scroll: 0.045 },
      { art: 'trappistE', x: 1040, y: 250, r: 44, scroll: 0.05 },
    ],
    near: 'none',
    nearColour: '#d0e0ff',
  },
  'trappist1-h': {
    sky: { top: '#02030c', bottom: '#0c1428', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    // The outermost world: the red star is smallest here, and the inner planets line up.
    star: 'trappist1',
    sun: { x: 1460, y: 140, r: 52, scroll: 0.015 },
    planet: { art: 'trappistH', horizon: true, x: 800, y: 1720, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'trappistG', x: 320, y: 200, r: 110, scroll: 0.04 },
      { art: 'trappistF', x: 700, y: 150, r: 64, scroll: 0.045 },
      { art: 'trappistE', x: 960, y: 230, r: 40, scroll: 0.05 },
      { art: 'trappistD', x: 1140, y: 300, r: 24, scroll: 0.05 },
    ],
    near: 'ice',
    nearColour: '#e8f0ff',
  },
  'kepler90-b': {
    sky: { top: '#040a12', bottom: '#14304a', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    // A warm Sun-like star and a line-up of planets: the "mirror of our Solar System".
    star: 'kepler90',
    sun: { x: 1450, y: 140, r: 55, scroll: 0.015 },
    planet: { art: 'keplerB', horizon: true, x: 800, y: 1720, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'keplerIce', x: 1180, y: 250, r: 22, scroll: 0.05 },
      { art: 'keplerIce', x: 930, y: 200, r: 30, scroll: 0.05 },
      { art: 'keplerGiant', x: 640, y: 170, r: 48, scroll: 0.045 },
      { art: 'keplerGiant', x: 300, y: 150, r: 75, scroll: 0.04 },
    ],
    near: 'none',
    nearColour: '#ffe8c0',
  },
  // Kepler-90 c–h: the Sun-like star shrinks as the planets get farther out, and the siblings
  // line up in the sky (the mirror of our Solar System: small worlds in, giants out).
  'kepler90-c': {
    sky: { top: '#060a12', bottom: '#24304a', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    star: 'kepler90',
    sun: { x: 1440, y: 150, r: 60, scroll: 0.015 },
    planet: { art: 'keplerC', horizon: true, x: 800, y: 1720, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'keplerB', x: 300, y: 190, r: 40, scroll: 0.045 },
      { art: 'keplerI', x: 640, y: 140, r: 34, scroll: 0.05 },
      { art: 'keplerD', x: 980, y: 240, r: 60, scroll: 0.04 },
    ],
    near: 'none',
    nearColour: '#ffe8c0',
  },
  'kepler90-i': {
    sky: { top: '#100806', bottom: '#3a2014', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    star: 'kepler90',
    sun: { x: 1440, y: 150, r: 66, scroll: 0.015 },
    planet: { art: 'keplerI', horizon: true, x: 800, y: 1720, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'keplerC', x: 320, y: 200, r: 40, scroll: 0.045 },
      { art: 'keplerD', x: 700, y: 150, r: 66, scroll: 0.04 },
      { art: 'keplerE', x: 1060, y: 250, r: 52, scroll: 0.04 },
    ],
    near: 'none',
    nearColour: '#ffe8c0',
  },
  'kepler90-d': {
    sky: { top: '#040c14', bottom: '#103040', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    star: 'kepler90',
    sun: { x: 1440, y: 150, r: 48, scroll: 0.015 },
    planet: { art: 'keplerD', horizon: true, x: 800, y: 1720, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'keplerI', x: 300, y: 190, r: 26, scroll: 0.05 },
      { art: 'keplerE', x: 660, y: 140, r: 80, scroll: 0.04 },
      { art: 'keplerF', x: 1020, y: 250, r: 64, scroll: 0.04 },
    ],
    near: 'none',
    nearColour: '#ffe8c0',
  },
  'kepler90-e': {
    sky: { top: '#040814', bottom: '#10204a', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    star: 'kepler90',
    sun: { x: 1440, y: 150, r: 42, scroll: 0.015 },
    planet: { art: 'keplerE', horizon: true, x: 800, y: 1720, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'keplerD', x: 300, y: 200, r: 70, scroll: 0.04 },
      { art: 'keplerF', x: 700, y: 140, r: 74, scroll: 0.04 },
      { art: 'keplerG', x: 1040, y: 250, r: 90, scroll: 0.04 },
    ],
    near: 'none',
    nearColour: '#ffe8c0',
  },
  'kepler90-f': {
    sky: { top: '#04100e', bottom: '#10382e', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    star: 'kepler90',
    sun: { x: 1440, y: 150, r: 38, scroll: 0.015 },
    planet: { art: 'keplerF', horizon: true, x: 800, y: 1720, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'keplerE', x: 300, y: 190, r: 64, scroll: 0.04 },
      { art: 'keplerG', x: 700, y: 150, r: 110, scroll: 0.04 },
      { art: 'keplerH', x: 1060, y: 240, r: 60, scroll: 0.045 },
    ],
    near: 'none',
    nearColour: '#ffe8c0',
  },
  'kepler90-g': {
    sky: { top: '#0a0a08', bottom: '#2a2a1e', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    star: 'kepler90',
    sun: { x: 1440, y: 150, r: 32, scroll: 0.015 },
    planet: { art: 'keplerG', horizon: true, x: 800, y: 1720, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'keplerF', x: 320, y: 200, r: 60, scroll: 0.04 },
      { art: 'keplerH', x: 720, y: 140, r: 120, scroll: 0.04 },
      { art: 'keplerE', x: 1060, y: 260, r: 36, scroll: 0.05 },
    ],
    near: 'dust',
    nearColour: '#f0ecc8',
  },
  'kepler90-h': {
    sky: { top: '#08060a', bottom: '#2a1e18', topAlpha: 0.6, bottomAlpha: 0.5 },
    stars: 1,
    star: 'kepler90',
    sun: { x: 1440, y: 150, r: 28, scroll: 0.015 },
    planet: { art: 'keplerH', horizon: true, x: 800, y: 1720, r: 1150, scroll: 0.03 },
    moons: [
      { art: 'keplerG', x: 320, y: 190, r: 120, scroll: 0.04 },
      { art: 'keplerF', x: 720, y: 150, r: 54, scroll: 0.045 },
      { art: 'keplerD', x: 1000, y: 230, r: 36, scroll: 0.05 },
      { art: 'keplerB', x: 1180, y: 280, r: 14, scroll: 0.05 },
    ],
    near: 'none',
    nearColour: '#ffe8c0',
  },
};
