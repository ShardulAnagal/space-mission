/**
 * Procedural planets, Sun and moons in one stylised look: soft gradients, gentle noise detail,
 * a lit limb and a glowing atmosphere rim. Plain Canvas 2D, so both Phaser (level backgrounds)
 * and React (map icons) use exactly the same art.
 */
import { getPlanetPalette, type Planet } from '@space-mission/shared';
import { seedFromString } from '../game/logic/random';
import { css, hexToRgb, mix, ramp, type Rgb } from './colour';
import { fbm, valueNoise } from './noise';

export interface PlanetArt {
  /** Surface colour gradient sampled by the noise/band value (dark → light). */
  stops: readonly string[];
  /**
   * "bands": gas giant stripes; "patches": rocky/continental noise; "clouds": soft swirls;
   * "lava": dark crust with glowing cracks.
   */
  pattern: 'bands' | 'patches' | 'clouds' | 'lava';
  /** Noise scale (bigger = finer detail). */
  detail: number;
  /** Band count for "bands". */
  bands?: number;
  /** Atmosphere rim colour (and strength 0–1). */
  atmosphere?: { colour: string; strength: number };
  /** Ocean threshold for "patches": values below are drawn with `ocean`. */
  ocean?: { level: number; colour: string };
  /** Polar caps / cloud cover tint for Earth and Mars. */
  caps?: string;
  /** Large storms: [x, y] relative to the disc (−1…1), radius relative to r, colour. */
  storms?: readonly { x: number; y: number; r: number; colour: string; squash?: number }[];
  /** Rings: inner and outer radius relative to r, tilt (radians), colour. */
  rings?: { inner: number; outer: number; tilt: number; colour: string; opacity: number };
  /** Number of craters (rocky airless worlds). */
  craters?: number;
  seed: number;
}

export const PLANET_ART: Readonly<Record<string, PlanetArt>> = {
  mercury: {
    stops: ['#4a4644', '#7d7672', '#a49c97', '#c9c1bb'],
    pattern: 'patches',
    detail: 3,
    craters: 26,
    seed: 11,
  },
  venus: {
    stops: ['#b07a2e', '#d9a650', '#ecc77a', '#f6e2a8'],
    pattern: 'clouds',
    detail: 2.2,
    atmosphere: { colour: '#ffe6a3', strength: 0.55 },
    seed: 22,
  },
  earth: {
    stops: ['#3d6b35', '#5d8f45', '#a39a62', '#d8cfa0'],
    pattern: 'patches',
    detail: 2.4,
    ocean: { level: 0.53, colour: '#1f5fae' },
    caps: '#f4f8ff',
    atmosphere: { colour: '#7fbfff', strength: 0.7 },
    seed: 33,
  },
  moon: {
    stops: ['#5d5b59', '#8d8a86', '#b5b1ac', '#d8d4cf'],
    pattern: 'patches',
    detail: 2.6,
    craters: 14,
    seed: 34,
  },
  mars: {
    stops: ['#6e2a14', '#a3441f', '#c96a3b', '#e39a6a'],
    pattern: 'patches',
    detail: 2.6,
    caps: '#f6ece2',
    craters: 8,
    atmosphere: { colour: '#ffb38a', strength: 0.3 },
    seed: 44,
  },
  phobos: {
    stops: ['#4c403a', '#6e5d54', '#8c7a6e', '#a8978a'],
    pattern: 'patches',
    detail: 3.5,
    craters: 9,
    seed: 45,
  },
  jupiter: {
    stops: ['#8a5a3c', '#c49a74', '#e8d3b3', '#f5ebdb'],
    pattern: 'bands',
    bands: 13,
    detail: 1.6,
    storms: [{ x: 0.18, y: -0.8, r: 0.15, colour: '#c4553a', squash: 0.55 }],
    atmosphere: { colour: '#ffe2c2', strength: 0.35 },
    seed: 55,
  },
  saturn: {
    stops: ['#9c7a45', '#c9a96c', '#e5cf98', '#f3e6c2'],
    pattern: 'bands',
    bands: 9,
    detail: 1.2,
    rings: { inner: 1.25, outer: 2.25, tilt: -0.32, colour: '#e8d8b0', opacity: 0.85 },
    atmosphere: { colour: '#fff1cc', strength: 0.3 },
    seed: 66,
  },
  uranus: {
    stops: ['#5fb7bd', '#7fd0d4', '#a3e3e5', '#c8f1f2'],
    pattern: 'bands',
    bands: 5,
    detail: 0.8,
    rings: { inner: 1.45, outer: 1.62, tilt: 1.35, colour: '#cfeff2', opacity: 0.45 },
    atmosphere: { colour: '#bff7ff', strength: 0.55 },
    seed: 77,
  },
  neptune: {
    stops: ['#1c2f86', '#2e4fc0', '#4a72dd', '#86a6f0'],
    pattern: 'bands',
    bands: 7,
    detail: 1.4,
    storms: [{ x: -0.15, y: -0.8, r: 0.11, colour: '#142266', squash: 0.6 }],
    atmosphere: { colour: '#8fb4ff', strength: 0.55 },
    seed: 88,
  },
  // ── Exoplanets (Phase 5) ──
  hrGiant: {
    stops: ['#3a1a4a', '#7a3a8a', '#c86aa8', '#ffb38a'],
    pattern: 'bands',
    bands: 10,
    detail: 1.5,
    atmosphere: { colour: '#ff8ad8', strength: 0.9 },
    seed: 101,
  },
  hrGiantB: {
    stops: ['#4a1a2a', '#9a3a4a', '#e07a6a', '#ffd0a0'],
    pattern: 'bands',
    bands: 8,
    detail: 1.2,
    atmosphere: { colour: '#ff9a7a', strength: 0.9 },
    seed: 102,
  },
  hrGiantC: {
    stops: ['#2a1a5a', '#5a3aa8', '#a07ae0', '#e0c8ff'],
    pattern: 'bands',
    bands: 12,
    detail: 1.6,
    atmosphere: { colour: '#b48cff', strength: 0.9 },
    seed: 103,
  },
  /** HR 8799 b: the outermost giant, cold and pale next to the outer debris belt. */
  hrGiantOuter: {
    stops: ['#2a2a5a', '#5a6aa8', '#a8b8e8', '#e8eeff'],
    pattern: 'bands',
    bands: 9,
    detail: 1.3,
    atmosphere: { colour: '#b8c8ff', strength: 0.8 },
    seed: 104,
  },
  lava: {
    stops: ['#1a0d0a', '#3a1d14', '#ff9a2a'],
    pattern: 'lava',
    detail: 3,
    atmosphere: { colour: '#ff6a2a', strength: 0.8 },
    seed: 111,
  },
  /** 55 Cancri b: a hot Jupiter close to its orange star, banded in amber and rust. */
  cancriB: {
    stops: ['#4a1e0e', '#9a4a1e', '#e08a3a', '#ffd89a'],
    pattern: 'bands',
    bands: 9,
    detail: 1.4,
    storms: [{ x: 0.3, y: 0.35, r: 0.09, colour: '#7a2a10', squash: 0.6 }],
    atmosphere: { colour: '#ffb060', strength: 0.85 },
    seed: 112,
  },
  /** 55 Cancri c: a light, Saturn-mass giant with soft rose-coloured bands. */
  cancriC: {
    stops: ['#4a1a2a', '#8a3a52', '#d07a8a', '#ffd0c8'],
    pattern: 'bands',
    bands: 12,
    detail: 1.7,
    atmosphere: { colour: '#ff9ab0', strength: 0.7 },
    seed: 113,
  },
  /** 55 Cancri f: a giant in the habitable zone, cooler, with creamy swirling clouds. */
  cancriF: {
    stops: ['#5a3a1a', '#a8784a', '#e0c08a', '#fff0d0'],
    pattern: 'clouds',
    detail: 1.8,
    atmosphere: { colour: '#ffe0a0', strength: 0.6 },
    seed: 114,
  },
  /** 55 Cancri d: the far, massive giant: cool mauve-bronze bands and a big dark storm. */
  cancriD: {
    stops: ['#1c1218', '#4a2c38', '#8e6058', '#d8b09a'],
    pattern: 'bands',
    bands: 8,
    detail: 1.2,
    storms: [{ x: -0.25, y: -0.5, r: 0.14, colour: '#3a1a10', squash: 0.55 }],
    atmosphere: { colour: '#d8a0a0', strength: 0.6 },
    seed: 115,
  },
  trappistB: {
    stops: ['#2a1410', '#5a2a1e', '#8a4a32', '#b87a5a'],
    pattern: 'patches',
    detail: 2.8,
    craters: 12,
    seed: 121,
  },
  trappistC: {
    stops: ['#3a2a24', '#6a4a3a', '#9a7a5a', '#c8a888'],
    pattern: 'patches',
    detail: 2.5,
    craters: 6,
    seed: 122,
  },
  trappistE: {
    stops: ['#1a3a5a', '#3a6a8a', '#a0b8c8', '#e8f0f4'],
    pattern: 'clouds',
    detail: 2,
    atmosphere: { colour: '#9ad0ff', strength: 0.5 },
    seed: 123,
  },
  trappistF: {
    stops: ['#8aa8c0', '#b8d0e0', '#dde8f0', '#ffffff'],
    pattern: 'patches',
    detail: 2.2,
    seed: 124,
  },
  /** TRAPPIST-1 d: small and light, a rusty, cratered world. */
  trappistD: {
    stops: ['#3a1a14', '#6a3426', '#9a5a40', '#c88a66'],
    pattern: 'patches',
    detail: 2.6,
    craters: 9,
    seed: 125,
  },
  /** TRAPPIST-1 g: the largest of the seven, cold blue-grey with icy patches. */
  trappistG: {
    stops: ['#2a3a52', '#4a6a8a', '#8aa8c4', '#dce8f4'],
    pattern: 'patches',
    detail: 2.1,
    atmosphere: { colour: '#a8c8ff', strength: 0.35 },
    seed: 126,
  },
  /** TRAPPIST-1 h: the outermost, smallest and coldest: almost white ice. */
  trappistH: {
    stops: ['#6a7a90', '#9ab0c8', '#d0dcea', '#ffffff'],
    pattern: 'patches',
    detail: 2.4,
    craters: 5,
    seed: 127,
  },
  keplerB: {
    stops: ['#4a3a30', '#7a5a42', '#a88a62', '#d8c0a0'],
    pattern: 'patches',
    detail: 2.6,
    craters: 10,
    atmosphere: { colour: '#ffd8a0', strength: 0.25 },
    seed: 131,
  },
  /** Kepler-90 c: a dusty super-Earth, tan and ochre. */
  keplerC: {
    stops: ['#4a3624', '#7a5a3a', '#b08a5a', '#e0c49a'],
    pattern: 'patches',
    detail: 2.5,
    craters: 6,
    atmosphere: { colour: '#ffd8a0', strength: 0.3 },
    seed: 134,
  },
  /** Kepler-90 i: sizzling hot and rocky, scorched dark with a glowing day side. */
  keplerI: {
    stops: ['#2a1a14', '#5a3424', '#9a5a32', '#e09a52'],
    pattern: 'patches',
    detail: 2.8,
    craters: 12,
    atmosphere: { colour: '#ffb060', strength: 0.35 },
    seed: 135,
  },
  /** Kepler-90 d: Neptune-like, teal bands. */
  keplerD: {
    stops: ['#123a4a', '#1f6a7a', '#4aa0a8', '#9ad8d8'],
    pattern: 'bands',
    bands: 7,
    detail: 1.3,
    atmosphere: { colour: '#8ae0e8', strength: 0.6 },
    seed: 136,
  },
  /** Kepler-90 e: Neptune-like, deep blue. */
  keplerE: {
    stops: ['#14224a', '#24408a', '#4a72c0', '#9ab8ec'],
    pattern: 'bands',
    bands: 6,
    detail: 1.2,
    storms: [{ x: 0.2, y: 0.4, r: 0.1, colour: '#101a3a', squash: 0.6 }],
    atmosphere: { colour: '#8ab0ff', strength: 0.6 },
    seed: 137,
  },
  /** Kepler-90 f: Neptune-like, sea-green with soft cloud swirls. */
  keplerF: {
    stops: ['#123a32', '#22705a', '#52a88a', '#a8e0c8'],
    pattern: 'clouds',
    detail: 1.6,
    atmosphere: { colour: '#9ae8c8', strength: 0.55 },
    seed: 138,
  },
  /** Kepler-90 g: a big, pale, puffy giant. */
  keplerG: {
    stops: ['#5a5a4a', '#9a9a7a', '#d0ccaa', '#f4f0dc'],
    pattern: 'bands',
    bands: 9,
    detail: 1.1,
    atmosphere: { colour: '#f0ecc8', strength: 0.7 },
    seed: 139,
  },
  /** Kepler-90 h: Jupiter-sized, warm bands and a big storm. */
  keplerH: {
    stops: ['#5a3a22', '#9a6a3e', '#d4a670', '#f4e0c0'],
    pattern: 'bands',
    bands: 12,
    detail: 1.5,
    storms: [{ x: -0.3, y: 0.35, r: 0.13, colour: '#a0462a', squash: 0.55 }],
    atmosphere: { colour: '#ffdcb0', strength: 0.5 },
    seed: 140,
  },
  keplerGiant: {
    stops: ['#6a4a2a', '#a8805a', '#d8c09a', '#f4ead8'],
    pattern: 'bands',
    bands: 11,
    detail: 1.4,
    atmosphere: { colour: '#ffe8c0', strength: 0.35 },
    seed: 132,
  },
  keplerIce: {
    stops: ['#2a5a8a', '#4a8ac0', '#8ac0e0', '#d0ecff'],
    pattern: 'bands',
    bands: 6,
    detail: 1,
    atmosphere: { colour: '#a8d8ff', strength: 0.5 },
    seed: 133,
  },
};

/** Which art a catalogue planet uses. */
export const PLANET_ART_BY_ID: Readonly<Record<string, keyof typeof PLANET_ART>> = {
  'sol-mercury-demo': 'mercury',
  'sol-venus-demo': 'venus',
  'sol-earth': 'earth',
  'sol-mars': 'mars',
  'sol-jupiter': 'jupiter',
  'sol-saturn': 'saturn',
  'sol-uranus': 'uranus',
  'sol-neptune': 'neptune',
  'hr8799-e': 'hrGiant',
  'hr8799-d': 'hrGiantB',
  'hr8799-c': 'hrGiantC',
  'hr8799-b': 'hrGiantOuter',
  '55cnc-e': 'lava',
  '55cnc-b': 'cancriB',
  '55cnc-c': 'cancriC',
  '55cnc-f': 'cancriF',
  '55cnc-d': 'cancriD',
  'trappist1-b': 'trappistB',
  'trappist1-c': 'trappistC',
  'trappist1-d': 'trappistD',
  'trappist1-e': 'trappistE',
  'trappist1-f': 'trappistF',
  'trappist1-g': 'trappistG',
  'trappist1-h': 'trappistH',
  'kepler90-b': 'keplerB',
  'kepler90-c': 'keplerC',
  'kepler90-i': 'keplerI',
  'kepler90-d': 'keplerD',
  'kepler90-e': 'keplerE',
  'kepler90-f': 'keplerF',
  'kepler90-g': 'keplerG',
  'kepler90-h': 'keplerH',
};

/** Generic art for planets without a hand-made look (exoplanets), from their palette colours. */
export function artFromPalette(primary: string, secondary: string, seed: number): PlanetArt {
  const a = hexToRgb(primary);
  const b = hexToRgb(secondary);
  const shade = (c: Rgb, k: number) => `rgb(${c.map((v) => Math.round(v * k)).join(',')})`;
  return {
    stops: [shade(b, 0.45), shade(b, 0.8), shade(a, 0.9), shade(mix(a, [255, 255, 255], 0.4), 1)],
    pattern: seed % 2 === 0 ? 'bands' : 'patches',
    bands: 8,
    detail: 2,
    atmosphere: { colour: primary, strength: 0.45 },
    seed,
  };
}

/** The art for any catalogue planet (hand-made for the Solar System, palette-based otherwise). */
export function planetArtFor(planet: Planet): PlanetArt {
  const key = PLANET_ART_BY_ID[planet.id];
  const art = key ? PLANET_ART[key] : undefined;
  if (art) return art;
  const palette = getPlanetPalette(planet);
  return artFromPalette(palette.primary, palette.secondary, seedFromString(planet.id));
}

type Ctx = CanvasRenderingContext2D;

function drawRingHalf(ctx: Ctx, art: PlanetArt, cx: number, cy: number, r: number, front: boolean) {
  const rings = art.rings;
  if (!rings) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rings.tilt);
  ctx.beginPath();
  // Front half = the lower half of the ellipse (in the rotated frame).
  ctx.rect(-r * 3, front ? 0 : -r * 3, r * 6, r * 3);
  ctx.clip();
  const colour = hexToRgb(rings.colour);
  const bandsCount = 7;
  for (let i = 0; i < bandsCount; i++) {
    const t0 = i / bandsCount;
    const radius = r * (rings.inner + (rings.outer - rings.inner) * (t0 + 0.5 / bandsCount));
    const width = (r * (rings.outer - rings.inner)) / bandsCount;
    const alpha = rings.opacity * (0.45 + 0.55 * Math.abs(Math.sin(i * 1.9 + art.seed)));
    ctx.strokeStyle = css(mix(colour, [90, 80, 60], (i % 3) * 0.12), alpha);
    ctx.lineWidth = width * (i === 4 ? 0.35 : 0.9); // a visible gap (a "Cassini division")
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Paints a planet centred at (cx, cy) with radius r. `light` is the direction the light comes
 * from (radians; default upper-left). Pixel detail is rendered at up to `maxDetailPx` and scaled,
 * which keeps big backgrounds fast and gives the soft look.
 */
export function drawPlanet(
  ctx: Ctx,
  art: PlanetArt,
  cx: number,
  cy: number,
  r: number,
  options: { light?: number; maxDetailPx?: number; viewTilt?: number } = {},
): void {
  const light = options.light ?? -Math.PI * 0.75;
  // Tilting the view towards the viewer brings mid-latitudes onto the upper part of the disc,
  // which is the part a level's horizon shows.
  const tiltCos = Math.cos(options.viewTilt ?? 0);
  const tiltSin = Math.sin(options.viewTilt ?? 0);
  drawRingHalf(ctx, art, cx, cy, r, false);

  // Surface pixels on a small offscreen canvas.
  const size = Math.max(16, Math.min(options.maxDetailPx ?? 384, Math.ceil(r * 2)));
  const surface = document.createElement('canvas');
  surface.width = size;
  surface.height = size;
  const sctx = surface.getContext('2d');
  if (!sctx) return;
  const image = sctx.createImageData(size, size);
  const stops = art.stops.map(hexToRgb);
  const noise = fbm(valueNoise(art.seed), 5);
  const ocean = art.ocean ? hexToRgb(art.ocean.colour) : undefined;
  const caps = art.caps ? hexToRgb(art.caps) : undefined;
  const half = size / 2;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const nx = (px - half) / half;
      const ny0 = (py - half) / half;
      // Fill the whole square (the clip path draws a smooth edge later).
      const d2 = Math.min(1, nx * nx + ny0 * ny0);
      // Sphere-ish mapping so features bunch up towards the limb.
      const z0 = Math.sqrt(1 - d2);
      // Rotate the sphere so its equator rises towards the top of the disc.
      const ny = ny0 * tiltCos + z0 * tiltSin;
      const z = Math.max(0, z0 * tiltCos - ny0 * tiltSin);
      const u = nx / (z + 0.6);
      const v = ny;
      let colour: Rgb;
      if (art.pattern === 'bands') {
        const turbulence = noise(u * art.detail * 3 + 5, v * art.detail * 6) - 0.5;
        const band = Math.sin((v + turbulence * 0.12) * (art.bands ?? 8) * Math.PI) * 0.5 + 0.5;
        colour = ramp(stops, band * 0.75 + noise(u * 2, v * 9) * 0.25);
      } else if (art.pattern === 'lava') {
        // Dark crust; bright lava where the noise crosses a narrow band (smooth edges).
        const n = noise(u * art.detail + 3, v * art.detail + 7);
        const crust = ramp(stops.slice(0, 2), noise(u * 6, v * 6));
        const crack = Math.max(0, 1 - Math.abs(n - 0.5) / 0.035);
        colour = mix(crust, stops[stops.length - 1] ?? [255, 200, 80], crack);
      } else if (art.pattern === 'clouds') {
        const swirl = noise(u * art.detail + noise(v * 3, u * 3) * 1.5, v * art.detail * 1.8);
        colour = ramp(stops, swirl);
      } else {
        const n = noise(u * art.detail + 3, v * art.detail + 7);
        const seaLevel = art.ocean?.level ?? 0.25;
        const land = ramp(stops, (n - seaLevel) * 1.6 + 0.1);
        if (ocean) {
          // Blend across the coastline instead of a hard threshold (stays smooth when scaled).
          const sea = mix(ocean, [10, 30, 70], Math.max(0, seaLevel - n) * 2);
          colour = mix(sea, land, Math.max(0, Math.min(1, (n - seaLevel) / 0.025 + 0.5)));
        } else {
          colour = land;
        }
        if (caps) {
          // Soft-edged polar caps (a hard threshold looks stepped when scaled up).
          const edge = Math.abs(ny) + noise(u * 4, 1) * 0.08 - 0.8;
          if (edge > -0.03) colour = mix(colour, caps, Math.min(1, (edge + 0.03) / 0.06));
        }
        if (ocean && caps) {
          // Earth's clouds, with soft edges.
          const cloud = noise(u * 4 + 40, v * 5) - 0.6;
          if (cloud > 0) colour = mix(colour, caps, Math.min(0.8, cloud / 0.06));
        }
      }
      const i = (py * size + px) * 4;
      image.data[i] = colour[0];
      image.data[i + 1] = colour[1];
      image.data[i + 2] = colour[2];
      image.data[i + 3] = 255;
    }
  }
  sctx.putImageData(image, 0, 0);

  // Craters and storms on the small canvas (cheap, soft when scaled).
  const rand = valueNoise(art.seed + 1, 64);
  for (let i = 0; i < (art.craters ?? 0); i++) {
    const a = rand(i * 3.1, 1.7) * Math.PI * 2;
    const dist = Math.sqrt(rand(i * 5.3, 9.1)) * half * 0.85;
    const cr = half * (0.03 + rand(i * 7.7, 3.3) * 0.09);
    const x = half + Math.cos(a) * dist;
    const y = half + Math.sin(a) * dist;
    const g = sctx.createRadialGradient(x - cr * 0.3, y - cr * 0.3, cr * 0.1, x, y, cr);
    g.addColorStop(0, 'rgba(0,0,0,0.28)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.12)');
    g.addColorStop(1, 'rgba(255,255,255,0.12)');
    sctx.fillStyle = g;
    sctx.beginPath();
    sctx.arc(x, y, cr, 0, Math.PI * 2);
    sctx.fill();
  }
  for (const storm of art.storms ?? []) {
    const x = half + storm.x * half;
    const y = half + storm.y * half;
    const sr = storm.r * half;
    const g = sctx.createRadialGradient(x, y, 0, x, y, sr);
    g.addColorStop(0, css(hexToRgb(storm.colour), 0.95));
    g.addColorStop(0.7, css(hexToRgb(storm.colour), 0.7));
    g.addColorStop(1, css(hexToRgb(storm.colour), 0));
    sctx.save();
    sctx.translate(x, y);
    sctx.scale(1, storm.squash ?? 1);
    sctx.translate(-x, -y);
    sctx.fillStyle = g;
    sctx.beginPath();
    sctx.arc(x, y, sr, 0, Math.PI * 2);
    sctx.fill();
    sctx.restore();
  }

  // Compose the lit disc on its own canvas, then cut it to a circle with an anti-aliased fill
  // ("destination-in"): smoother than clip(), which can leave a stepped rim when scaled up.
  const discSize = Math.ceil(r * 2) + 2;
  const disc = document.createElement('canvas');
  disc.width = discSize;
  disc.height = discSize;
  const dctx = disc.getContext('2d');
  if (!dctx) return;
  const dc = discSize / 2;
  dctx.imageSmoothingEnabled = true;
  dctx.imageSmoothingQuality = 'high';
  dctx.drawImage(surface, dc - r, dc - r, r * 2, r * 2);
  // Day/night shading: lit from `light`, soft terminator.
  const lx = dc + Math.cos(light) * r * 0.55;
  const ly = dc + Math.sin(light) * r * 0.55;
  const shade = dctx.createRadialGradient(lx, ly, r * 0.1, lx, ly, r * 1.9);
  shade.addColorStop(0, 'rgba(255,255,255,0.18)');
  shade.addColorStop(0.45, 'rgba(0,0,0,0)');
  shade.addColorStop(0.8, 'rgba(0,0,10,0.55)');
  shade.addColorStop(1, 'rgba(0,0,10,0.85)');
  dctx.fillStyle = shade;
  dctx.fillRect(0, 0, discSize, discSize);
  dctx.globalCompositeOperation = 'destination-in';
  dctx.fillStyle = '#000'; // opaque mask (only its alpha matters)
  dctx.beginPath();
  dctx.arc(dc, dc, r, 0, Math.PI * 2);
  dctx.fill();
  ctx.drawImage(disc, cx - dc, cy - dc);

  if (art.atmosphere) {
    const glow = ctx.createRadialGradient(cx, cy, r * 0.9, cx, cy, r * 1.12);
    const c = hexToRgb(art.atmosphere.colour);
    glow.addColorStop(0, css(c, 0));
    glow.addColorStop(0.45, css(c, 0.55 * art.atmosphere.strength));
    glow.addColorStop(1, css(c, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.12, 0, Math.PI * 2);
    ctx.fill();
  }
  drawRingHalf(ctx, art, cx, cy, r, true);
}

/** A glowing star (the Sun by default): bright core, warm corona, wide soft glow. */
export function drawStar(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  colours: { core: string; mid: string; glow: string } = {
    core: '#fffbe8',
    mid: '#ffd36b',
    glow: '#ff9a3c',
  },
): void {
  const glow = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 3.2);
  glow.addColorStop(0, css(hexToRgb(colours.glow), 0.55));
  glow.addColorStop(0.35, css(hexToRgb(colours.glow), 0.18));
  glow.addColorStop(1, css(hexToRgb(colours.glow), 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.05, cx, cy, r);
  body.addColorStop(0, colours.core);
  body.addColorStop(0.6, colours.mid);
  body.addColorStop(1, css(hexToRgb(colours.glow), 0.95));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Star colours for each system's sun (map icons and level backdrops). */
export const STAR_COLOURS: Readonly<Record<string, { core: string; mid: string; glow: string }>> = {
  sol: { core: '#fffbe8', mid: '#ffd36b', glow: '#ff9a3c' },
  hr8799: { core: '#ffffff', mid: '#e9f1ff', glow: '#a9c4ff' }, // F-type: white
  '55cnc': { core: '#fff3df', mid: '#ffc27a', glow: '#ff7a3c' }, // K-type: orange
  trappist1: { core: '#ffd9c4', mid: '#ff7a52', glow: '#c0392b' }, // ultra-cool red dwarf
  kepler90: { core: '#fffbe8', mid: '#ffe08a', glow: '#ffb347' }, // Sun-like
};
