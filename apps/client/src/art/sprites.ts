/**
 * Sprite painters (plain Canvas 2D). Every sprite shares the look: smooth gradients, a light
 * from the upper left, and a soft coloured glow. Each painter draws into a box of the given size.
 */
import { seededRandom } from '../game/logic/random';
import { css, hexToRgb, mix, type Rgb } from './colour';

type Ctx = CanvasRenderingContext2D;

const GLOW_CYAN = '#7ef9ff';

/** Player ship, side view facing right, 72×40. */
export function paintShip(ctx: Ctx, w: number, _h: number): void {
  const s = w / 72;
  ctx.save();
  ctx.scale(s, s);
  // Engine pod underneath.
  const pod = ctx.createLinearGradient(0, 26, 0, 36);
  pod.addColorStop(0, '#c9d3e2');
  pod.addColorStop(1, '#5c6a80');
  ctx.fillStyle = pod;
  ctx.beginPath();
  ctx.roundRect(28, 26, 16, 9, 3);
  ctx.fill();
  // Hull.
  const hull = ctx.createLinearGradient(0, 6, 0, 32);
  hull.addColorStop(0, '#e9f2ff');
  hull.addColorStop(0.45, '#7fa8e8');
  hull.addColorStop(1, '#2c4f96');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(3, 22);
  ctx.quadraticCurveTo(8, 9, 22, 8);
  ctx.lineTo(48, 7);
  ctx.quadraticCurveTo(66, 10, 70, 20);
  ctx.quadraticCurveTo(64, 29, 50, 30);
  ctx.lineTo(12, 30);
  ctx.quadraticCurveTo(4, 29, 3, 22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Tail fin.
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.moveTo(6, 14);
  ctx.lineTo(16, 4);
  ctx.lineTo(22, 9);
  ctx.lineTo(13, 18);
  ctx.closePath();
  ctx.fill();
  // Accent stripe.
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(10, 21, 30, 2.5);
  // Cockpit with glow.
  ctx.shadowColor = GLOW_CYAN;
  ctx.shadowBlur = 6;
  const glass = ctx.createLinearGradient(40, 10, 54, 22);
  glass.addColorStop(0, '#e8ffff');
  glass.addColorStop(1, '#3fb6d9');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(48, 15.5, 9, 5, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Thrust flame frame `i` of `n` (points down), w×h. Frames flicker in length and width. */
export function paintFlame(ctx: Ctx, w: number, h: number, i: number, n: number): void {
  const wobble = [1, 0.86, 0.95, 0.8, 0.92, 0.84][i % 6] ?? 1;
  const len = h * wobble;
  const cx = w / 2;
  ctx.save();
  ctx.shadowColor = '#ff8a3c';
  ctx.shadowBlur = 10;
  const outer = ctx.createLinearGradient(0, 0, 0, len);
  outer.addColorStop(0, 'rgba(255,200,90,0.95)');
  outer.addColorStop(0.5, 'rgba(255,110,40,0.75)');
  outer.addColorStop(1, 'rgba(255,60,30,0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.42, 0);
  ctx.quadraticCurveTo(cx - w * 0.3 * (1 + (i % 2) * 0.1), len * 0.55, cx, len);
  ctx.quadraticCurveTo(cx + w * 0.3, len * 0.55, cx + w * 0.42, 0);
  ctx.closePath();
  ctx.fill();
  const inner = ctx.createLinearGradient(0, 0, 0, len * 0.6);
  inner.addColorStop(0, 'rgba(255,255,255,1)');
  inner.addColorStop(1, 'rgba(160,230,255,0)');
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.ellipse(cx, len * 0.12, w * 0.18, len * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  void n;
}

/** Rear booster frame (points left), w×h. */
export function paintBooster(ctx: Ctx, w: number, h: number, i: number): void {
  const len = w * ([1, 0.85, 0.93][i % 3] ?? 1);
  const g = ctx.createLinearGradient(w, 0, w - len, 0);
  g.addColorStop(0, 'rgba(255,240,200,1)');
  g.addColorStop(0.4, 'rgba(255,140,60,0.8)');
  g.addColorStop(1, 'rgba(255,80,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(w, 1);
  ctx.quadraticCurveTo(w - len * 0.5, h * 0.15, w - len, h / 2);
  ctx.quadraticCurveTo(w - len * 0.5, h * 0.85, w, h - 1);
  ctx.closePath();
  ctx.fill();
}

/** Spinning coin frame `i` of `n`: a gold disc seen at an angle. */
export function paintCoin(ctx: Ctx, w: number, h: number, i: number, n: number): void {
  const angle = (i / n) * Math.PI * 2;
  const squash = Math.max(0.12, Math.abs(Math.cos(angle)));
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 2 - 3;
  ctx.save();
  ctx.shadowColor = 'rgba(255,210,63,0.9)';
  ctx.shadowBlur = 6;
  ctx.translate(cx, cy);
  ctx.scale(squash, 1);
  // Edge (thickness), visible when turned.
  ctx.fillStyle = '#9a6a0a';
  ctx.beginPath();
  ctx.arc(1.5, 0, r, 0, Math.PI * 2);
  ctx.fill();
  const face = ctx.createLinearGradient(-r, -r, r, r);
  face.addColorStop(0, '#fff6b8');
  face.addColorStop(0.45, '#ffd23f');
  face.addColorStop(1, '#c48a12');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(150,100,10,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  // Embossed star.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 === 0 ? r * 0.45 : r * 0.2;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Four-pointed sparkle with glow (white; tint it in Phaser). */
export function paintSparkle(ctx: Ctx, w: number, h: number): void {
  const cx = w / 2;
  const cy = h / 2;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, w / 2);
  glow.addColorStop(0, 'rgba(255,255,255,0.9)');
  glow.addColorStop(0.3, 'rgba(255,255,255,0.35)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx, 0);
  ctx.quadraticCurveTo(cx + w * 0.06, cy - h * 0.06, w, cy);
  ctx.quadraticCurveTo(cx + w * 0.06, cy + h * 0.06, cx, h);
  ctx.quadraticCurveTo(cx - w * 0.06, cy + h * 0.06, 0, cy);
  ctx.quadraticCurveTo(cx - w * 0.06, cy - h * 0.06, cx, 0);
  ctx.fill();
}

/** Soft round dot (particles, stars, dust motes). */
export function paintDot(ctx: Ctx, w: number, h: number): void {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** A lumpy rock, shaded, with craters. `variant` changes the shape and tint. Fills w×w. */
export function paintRock(ctx: Ctx, size: number, variant: number): void {
  const rand = seededRandom(1000 + variant * 77);
  const c = size / 2;
  const r = size / 2 - 3;
  const tints: Rgb[] = [
    [120, 104, 92],
    [104, 98, 96],
    [132, 108, 86],
    [96, 90, 104],
    [118, 96, 84],
  ];
  const base = tints[variant % tints.length] ?? [120, 104, 92];
  const points: [number, number][] = [];
  const corners = 16;
  for (let i = 0; i < corners; i++) {
    const a = (i / corners) * Math.PI * 2;
    const rr = r * (0.84 + rand() * 0.16);
    points.push([c + Math.cos(a) * rr, c + Math.sin(a) * rr]);
  }
  const path = new Path2D();
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length] ?? [x, y];
    if (i === 0) path.moveTo((x + nx) / 2, (y + ny) / 2);
    path.quadraticCurveTo(
      nx,
      ny,
      (nx + (points[(i + 2) % points.length]?.[0] ?? nx)) / 2,
      (ny + (points[(i + 2) % points.length]?.[1] ?? ny)) / 2,
    );
  });
  path.closePath();
  const body = ctx.createRadialGradient(c - r * 0.4, c - r * 0.45, r * 0.1, c, c, r * 1.1);
  body.addColorStop(0, css(mix(base, [255, 240, 220], 0.35)));
  body.addColorStop(0.55, css(base));
  body.addColorStop(1, css(mix(base, [10, 8, 12], 0.7)));
  ctx.fillStyle = body;
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  for (let i = 0; i < 6; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * r * 0.6;
    const cr = r * (0.08 + rand() * 0.14);
    const x = c + Math.cos(a) * d;
    const y = c + Math.sin(a) * d;
    const g = ctx.createRadialGradient(x - cr * 0.3, y - cr * 0.3, 0, x, y, cr);
    g.addColorStop(0, 'rgba(0,0,0,0.35)');
    g.addColorStop(0.8, 'rgba(0,0,0,0.15)');
    g.addColorStop(1, 'rgba(255,240,220,0.18)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, cr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,230,200,0.18)';
  ctx.lineWidth = 2;
  ctx.stroke(path);
}

/** An angular ice fragment with a cold glow. Fills size×size. */
export function paintIce(ctx: Ctx, size: number, variant: number): void {
  const rand = seededRandom(2000 + variant * 31);
  const c = size / 2;
  const r = size / 2 - 4;
  ctx.save();
  ctx.shadowColor = 'rgba(160,230,255,0.8)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  const corners = 6 + (variant % 3);
  for (let i = 0; i < corners; i++) {
    const a = (i / corners) * Math.PI * 2 + rand() * 0.4;
    const rr = r * (0.7 + rand() * 0.3);
    ctx.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, 'rgba(240,252,255,0.95)');
  g.addColorStop(0.5, 'rgba(160,215,240,0.85)');
  g.addColorStop(1, 'rgba(80,140,190,0.9)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(c - r * 0.4, c - r * 0.2);
  ctx.lineTo(c + r * 0.3, c + r * 0.35);
  ctx.stroke();
  ctx.restore();
}

/** A satellite: gold-foil body, two solar panels, dish. Fills size×size (round-ish footprint). */
export function paintSatellite(ctx: Ctx, size: number): void {
  const c = size / 2;
  const u = size / 100;
  ctx.save();
  // Panels.
  const panel = ctx.createLinearGradient(0, c - 12 * u, 0, c + 12 * u);
  panel.addColorStop(0, '#2d4f9e');
  panel.addColorStop(1, '#16285c');
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#9aa7b8';
    ctx.fillRect(c + side * 12 * u - (side < 0 ? 6 * u : 0), c - 2 * u, 6 * u, 4 * u);
    const x0 = side < 0 ? c - 48 * u : c + 18 * u;
    ctx.fillStyle = panel;
    ctx.fillRect(x0, c - 12 * u, 30 * u, 24 * u);
    ctx.strokeStyle = 'rgba(160,200,255,0.6)';
    ctx.lineWidth = 1;
    for (let k = 1; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(x0 + k * 7.5 * u, c - 12 * u);
      ctx.lineTo(x0 + k * 7.5 * u, c + 12 * u);
      ctx.stroke();
    }
  }
  // Body (gold foil).
  const body = ctx.createLinearGradient(c - 12 * u, c - 14 * u, c + 12 * u, c + 14 * u);
  body.addColorStop(0, '#fff0a8');
  body.addColorStop(0.5, '#d9a43a');
  body.addColorStop(1, '#8a5a12');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(c - 12 * u, c - 14 * u, 24 * u, 28 * u, 3 * u);
  ctx.fill();
  // Dish.
  ctx.fillStyle = '#e6edf5';
  ctx.beginPath();
  ctx.ellipse(c, c - 20 * u, 10 * u, 5 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5a4a';
  ctx.shadowColor = '#ff5a4a';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.arc(c, c + 18 * u, 2.5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Space debris: a bent metal panel with exposed struts. */
export function paintDebris(ctx: Ctx, size: number, variant: number): void {
  const rand = seededRandom(3000 + variant * 13);
  const c = size / 2;
  const r = size / 2 - 4;
  ctx.save();
  ctx.translate(c, c);
  ctx.rotate(rand() * Math.PI);
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#e6eaf0');
  g.addColorStop(0.5, '#8c96a6');
  g.addColorStop(1, '#3d4552');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-r * 0.9, -r * 0.3);
  ctx.lineTo(r * 0.2, -r * 0.6);
  ctx.lineTo(r * 0.9, -r * 0.1);
  ctx.lineTo(r * 0.5, r * 0.5);
  ctx.lineTo(-r * 0.4, r * 0.7);
  ctx.lineTo(-r * 0.7, r * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = '#d9a43a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r * 0.5, -r * 0.1);
  ctx.lineTo(r * 0.6, r * 0.25);
  ctx.stroke();
  ctx.restore();
}

/** Warp-gate pylon (tall, glowing cyan rail), w×h. */
export function paintGatePylon(ctx: Ctx, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#2a3a66');
  g.addColorStop(0.5, '#c9e8ff');
  g.addColorStop(1, '#2a3a66');
  ctx.fillStyle = g;
  ctx.fillRect(w * 0.3, 0, w * 0.4, h);
  ctx.save();
  ctx.shadowColor = GLOW_CYAN;
  ctx.shadowBlur = 14;
  ctx.fillStyle = GLOW_CYAN;
  for (let y = 24; y < h; y += 48) ctx.fillRect(w * 0.35, y, w * 0.3, 10);
  ctx.restore();
}

/** Checkpoint beacon (lamp colour set by tint): a small mast with a bright light. 40×80. */
export function paintBeacon(ctx: Ctx, w: number, h: number): void {
  ctx.fillStyle = '#9aa7b8';
  ctx.fillRect(w / 2 - 2, h * 0.3, 4, h * 0.7);
  ctx.fillStyle = '#5c6a80';
  ctx.fillRect(w / 2 - 10, h - 6, 20, 6);
  const g = ctx.createRadialGradient(w / 2, h * 0.22, 0, w / 2, h * 0.22, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.22, w / 2, 0, Math.PI * 2);
  ctx.fill();
}

/** A soft horizontal streak (wind), white, fading at both ends. */
export function paintStreak(ctx: Ctx, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Dust-storm fog: opaque dust colour with a clear circle in the middle (around the ship). */
export function paintFog(ctx: Ctx, size: number, colour: string, clearRadius: number): void {
  const c = size / 2;
  const tint = hexToRgb(colour);
  const g = ctx.createRadialGradient(c, c, clearRadius * 0.55, c, c, clearRadius * 2.1);
  g.addColorStop(0, css(tint, 0));
  g.addColorStop(0.45, css(tint, 0.55));
  g.addColorStop(1, css(tint, 1));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
}

/**
 * Wraps a painter so the sprite gets a thin dark outline (a dilated silhouette drawn behind it).
 * Keeps obstacles, coins and the ship readable on bright or busy backgrounds and inside dust.
 * `width` is in frame pixels (obstacle frames are scaled down in game, so keep it small).
 */
export function withOutline(
  paint: (ctx: Ctx, w: number, h: number) => void,
  width: number,
  colour = 'rgba(4,6,16,0.85)',
): (ctx: Ctx, w: number, h: number) => void {
  return (ctx, w, h) => {
    const sprite = document.createElement('canvas');
    sprite.width = w;
    sprite.height = h;
    const sctx = sprite.getContext('2d');
    if (!sctx) {
      paint(ctx, w, h);
      return;
    }
    paint(sctx, w, h);
    const silhouette = document.createElement('canvas');
    silhouette.width = w;
    silhouette.height = h;
    const kctx = silhouette.getContext('2d');
    if (kctx) {
      kctx.drawImage(sprite, 0, 0);
      kctx.globalCompositeOperation = 'source-in';
      kctx.fillStyle = colour;
      kctx.fillRect(0, 0, w, h);
      const steps = 12;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        ctx.drawImage(silhouette, Math.cos(a) * width, Math.sin(a) * width);
      }
    }
    ctx.drawImage(sprite, 0, 0);
  };
}
