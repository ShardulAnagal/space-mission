/**
 * Layered backgrounds for the Solar System levels (data only). Positions are screen
 * coordinates at camera scroll 0; `scroll` is the parallax factor (0 = fixed, 1 = moves with
 * the world). Far layers barely move, which reads as distance.
 */
export type NearEffect = 'none' | 'dust' | 'clouds' | 'ringParticles' | 'ice' | 'streaks' | 'heat';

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
};
