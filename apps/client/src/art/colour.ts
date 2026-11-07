/** Small colour helpers for procedural art. Colours are [r, g, b] in 0–255. */
export type Rgb = readonly [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.replace('#', ''), 16) || 0;
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

/** Picks a colour from a gradient of evenly spaced stops, t in [0, 1]. */
export function ramp(stops: readonly Rgb[], t: number): Rgb {
  const first = stops[0] ?? [0, 0, 0];
  if (stops.length < 2) return first;
  const scaled = Math.max(0, Math.min(0.9999, t)) * (stops.length - 1);
  const i = Math.floor(scaled);
  return mix(stops[i] ?? first, stops[i + 1] ?? first, scaled - i);
}

export function css(c: Rgb, alpha = 1): string {
  return `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${alpha})`;
}
