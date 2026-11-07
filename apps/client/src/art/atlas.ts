/** Packs many small painted sprites into one canvas (a runtime texture atlas). */

export interface AtlasFrame {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AtlasItem {
  name: string;
  w: number;
  h: number;
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
}

const PADDING = 2;

/** Shelf packing: sorted by height, filled row by row. Pure (returns positions only). */
export function packFrames(
  items: readonly { name: string; w: number; h: number }[],
  width: number,
) {
  const sorted = [...items].sort((a, b) => b.h - a.h || b.w - a.w);
  const frames: AtlasFrame[] = [];
  let x = PADDING;
  let y = PADDING;
  let rowHeight = 0;
  for (const item of sorted) {
    if (item.w + PADDING * 2 > width)
      throw new Error(`sprite ${item.name} is wider than the atlas`);
    if (x + item.w + PADDING > width) {
      x = PADDING;
      y += rowHeight + PADDING;
      rowHeight = 0;
    }
    frames.push({ name: item.name, x, y, w: item.w, h: item.h });
    x += item.w + PADDING;
    rowHeight = Math.max(rowHeight, item.h);
  }
  const height = y + rowHeight + PADDING;
  return { frames, height };
}

/** Paints every item into one canvas and returns it with its frame table. */
export function buildAtlas(items: readonly AtlasItem[], width = 1024) {
  const { frames, height } = packFrames(items, width);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.pow(2, Math.ceil(Math.log2(Math.max(64, height))));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas not available');
  const byName = new Map(items.map((item) => [item.name, item]));
  for (const frame of frames) {
    const item = byName.get(frame.name);
    if (!item) continue;
    ctx.save();
    ctx.translate(frame.x, frame.y);
    ctx.beginPath();
    ctx.rect(0, 0, frame.w, frame.h);
    ctx.clip();
    item.paint(ctx, frame.w, frame.h);
    ctx.restore();
  }
  return { canvas, frames };
}
