/** "#rrggbb" → 0xrrggbb. Falls back to grey for malformed input. */
export function hexToColour(hex: string): number {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  return Number.isFinite(value) ? value : 0x777777;
}

/** Multiplies each channel by `factor` (0 = black, 1 = unchanged). */
export function shadeColour(colour: number, factor: number): number {
  const channel = (shift: number) =>
    Math.max(0, Math.min(255, Math.round(((colour >> shift) & 0xff) * factor)));
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

/** Mixes each channel towards white by `amount` (0 = unchanged, 1 = white). */
export function lightenColour(colour: number, amount: number): number {
  const channel = (shift: number) => {
    const c = (colour >> shift) & 0xff;
    return Math.max(0, Math.min(255, Math.round(c + (255 - c) * amount)));
  };
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}
