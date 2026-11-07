import { useMemo } from 'react';
import type { Planet } from '@space-mission/shared';
import { drawPlanet, drawStar, planetArtFor, STAR_COLOURS } from '../art/planets';

/** Painted icons are cached as data URLs (painting once per size is plenty). */
const cache = new Map<string, string>();

function paint(key: string, pixels: number, draw: (ctx: CanvasRenderingContext2D) => void): string {
  const cached = cache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = pixels;
  canvas.height = pixels;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  draw(ctx);
  const url = canvas.toDataURL('image/png');
  cache.set(key, url);
  return url;
}

/** A planet drawn with the same painter as the level backgrounds. */
export function PlanetIcon({
  planet,
  size,
  dimmed = false,
}: {
  planet: Planet;
  size: number;
  dimmed?: boolean;
}) {
  const art = planetArtFor(planet);
  // Ringed planets need room for their rings.
  const extent = Math.max(1.18, art.rings?.outer ?? 0);
  const box = Math.round(size * (extent / 1.18));
  const url = useMemo(() => {
    const pixels = Math.min(512, box * 2); // 2× for sharp icons on high-DPI screens
    return paint(`planet:${planet.id}:${pixels}`, pixels, (ctx) =>
      drawPlanet(ctx, art, pixels / 2, pixels / 2, pixels / 2 / extent, { maxDetailPx: 256 }),
    );
  }, [planet.id, art, box, extent]);
  return (
    <img
      className={`planet-icon${dimmed ? ' planet-icon--dimmed' : ''}`}
      src={url}
      width={box}
      height={box}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}

/** A system's star, glowing. */
export function StarIcon({
  systemId,
  size,
  dimmed = false,
}: {
  systemId: string;
  size: number;
  dimmed?: boolean;
}) {
  const url = useMemo(() => {
    const pixels = Math.min(512, size * 2);
    const colours = STAR_COLOURS[systemId] ?? STAR_COLOURS.sol;
    return paint(`star:${systemId}:${pixels}`, pixels, (ctx) =>
      drawStar(ctx, pixels / 2, pixels / 2, pixels / 2 / 3.2, colours),
    );
  }, [systemId, size]);
  return (
    <img
      className={`planet-icon${dimmed ? ' planet-icon--dimmed' : ''}`}
      src={url}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}
