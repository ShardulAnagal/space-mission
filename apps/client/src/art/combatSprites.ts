/**
 * Combat sprites (plain Canvas 2D, same style as sprites.ts): metal rocks, cracks, bullets,
 * enemies, the boss, power-ups, the gate barrier, lava geysers and the lock-on reticle.
 * Enemies use warm alien colours (magenta, violet, red, green) so they never read as friendly.
 */
import { seededRandom } from '../game/logic/random';

type Ctx = CanvasRenderingContext2D;

function glow(ctx: Ctx, colour: string, blur: number) {
  ctx.shadowColor = colour;
  ctx.shadowBlur = blur;
}

/** Indestructible metal rock: steel sheen, bright highlight, riveted bands. Clearly not a rock. */
export function paintMetal(ctx: Ctx, size: number, variant: number): void {
  const rand = seededRandom(4000 + variant * 17);
  const c = size / 2;
  const r = size / 2 - 4;
  const sides = 8;
  const points: [number, number][] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + rand() * 0.2;
    const rr = r * (0.88 + rand() * 0.12);
    points.push([c + Math.cos(a) * rr, c + Math.sin(a) * rr]);
  }
  const path = new Path2D();
  points.forEach(([x, y], i) => (i === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
  path.closePath();
  const body = ctx.createLinearGradient(c - r, c - r, c + r, c + r);
  body.addColorStop(0, '#f2f6fb');
  body.addColorStop(0.35, '#9fb0c6');
  body.addColorStop(0.6, '#5d6b80');
  body.addColorStop(1, '#2a3140');
  ctx.fillStyle = body;
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  ctx.strokeStyle = 'rgba(30,36,48,0.55)';
  ctx.lineWidth = r * 0.12;
  for (const k of [-0.35, 0.35]) {
    ctx.beginPath();
    ctx.moveTo(c - r, c + k * r);
    ctx.lineTo(c + r, c + k * r * 0.6);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(220,230,245,0.85)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(c - r * 0.7 + i * r * 0.28, c - 0.35 * r + i * 0.02 * r, r * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  const shine = ctx.createLinearGradient(c - r, c - r, c, c);
  shine.addColorStop(0, 'rgba(255,255,255,0.65)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  ctx.fillRect(c - r, c - r, r, r);
  ctx.restore();
  ctx.strokeStyle = '#d8e4f2';
  ctx.lineWidth = 2.5;
  ctx.stroke(path);
}

/** Crack overlay (stage 1–3), drawn on top of damaged rocks. */
export function paintCrack(ctx: Ctx, size: number, stage: number): void {
  const rand = seededRandom(5000 + stage);
  const c = size / 2;
  ctx.strokeStyle = 'rgba(20,12,8,0.85)';
  ctx.lineCap = 'round';
  const branches = 2 + stage * 2;
  for (let i = 0; i < branches; i++) {
    let x = c + (rand() - 0.5) * size * 0.15;
    let y = c + (rand() - 0.5) * size * 0.15;
    let a = rand() * Math.PI * 2;
    ctx.lineWidth = 2.5 + stage * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      a += (rand() - 0.5) * 1.1;
      x += Math.cos(a) * size * 0.1;
      y += Math.sin(a) * size * 0.1;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,200,140,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** Player shot: a cyan bolt pointing right. */
export function paintBolt(ctx: Ctx, w: number, h: number): void {
  ctx.save();
  glow(ctx, '#7ef9ff', 8);
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(126,249,255,0)');
  g.addColorStop(0.5, 'rgba(126,249,255,0.9)');
  g.addColorStop(1, '#ffffff');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2, w / 2 - 2, h / 2 - 1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Enemy shot: a slow, readable pink-orange orb. */
export function paintEnemyBullet(ctx: Ctx, w: number, h: number): void {
  const c = w / 2;
  ctx.save();
  glow(ctx, '#ff5a8a', 10);
  const g = ctx.createRadialGradient(c, c, 0, c, c, c - 3);
  g.addColorStop(0, '#fff3e0');
  g.addColorStop(0.45, '#ff9a5a');
  g.addColorStop(1, '#ff3d7a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c, h / 2, c - 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Scout: a magenta dart facing left with a glowing eye. */
export function paintScout(ctx: Ctx, w: number, h: number): void {
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#ff9ae8');
  g.addColorStop(1, '#8a1e7a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(2, h / 2);
  ctx.lineTo(w * 0.65, 3);
  ctx.lineTo(w - 2, h * 0.3);
  ctx.lineTo(w * 0.8, h / 2);
  ctx.lineTo(w - 2, h * 0.7);
  ctx.lineTo(w * 0.65, h - 3);
  ctx.closePath();
  ctx.fill();
  glow(ctx, '#ffe066', 8);
  ctx.fillStyle = '#ffe066';
  ctx.beginPath();
  ctx.arc(w * 0.38, h / 2, h * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Shooter: a violet saucer with a cannon facing left. */
export function paintShooter(ctx: Ctx, w: number, h: number): void {
  ctx.save();
  ctx.fillStyle = '#4a2a7a';
  ctx.fillRect(2, h / 2 - 5, w * 0.35, 10); // cannon
  const g = ctx.createLinearGradient(0, h * 0.2, 0, h * 0.85);
  g.addColorStop(0, '#d7b8ff');
  g.addColorStop(1, '#5b2aa8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(w * 0.58, h * 0.55, w * 0.4, h * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  glow(ctx, '#b48cff', 10);
  ctx.fillStyle = 'rgba(230,210,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(w * 0.6, h * 0.38, w * 0.2, h * 0.18, 0, Math.PI, 0);
  ctx.fill();
  ctx.restore();
}

/** Kamikaze: a spiky red diamond with a hot core. */
export function paintKamikaze(ctx: Ctx, w: number, h: number): void {
  const c = w / 2;
  ctx.save();
  glow(ctx, '#ff4d3a', 10);
  ctx.fillStyle = '#d9322a';
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = i % 2 === 0 ? c - 2 : c * 0.55;
    ctx.lineTo(c + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  const core = ctx.createRadialGradient(c, h / 2, 0, c, h / 2, c * 0.45);
  core.addColorStop(0, '#fff6c0');
  core.addColorStop(1, '#ff8a2a');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(c, h / 2, c * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Swarm drone: a small green orb with fins. */
export function paintDrone(ctx: Ctx, w: number, h: number): void {
  const c = w / 2;
  ctx.save();
  ctx.fillStyle = '#2f8a4a';
  ctx.beginPath();
  ctx.moveTo(c, 1);
  ctx.lineTo(c + 5, c);
  ctx.lineTo(c, h - 1);
  ctx.lineTo(c - 5, c);
  ctx.closePath();
  ctx.fill();
  glow(ctx, '#7dff9a', 8);
  const g = ctx.createRadialGradient(c - 2, c - 2, 0, c, c, c * 0.6);
  g.addColorStop(0, '#e6ffe9');
  g.addColorStop(1, '#3fcf6a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c, c, c * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The mini-boss hull: a dark armoured ring ship (the glowing core is a separate sprite). */
export function paintBoss(ctx: Ctx, w: number, h: number): void {
  const cx = w / 2;
  const cy = h / 2;
  ctx.save();
  // Side pods / turrets.
  ctx.fillStyle = '#3a2440';
  for (const dy of [-0.36, 0.36]) {
    ctx.beginPath();
    ctx.roundRect(4, cy + dy * h - 12, w * 0.32, 24, 10);
    ctx.fill();
  }
  const hull = ctx.createRadialGradient(cx - w * 0.1, cy - h * 0.15, w * 0.05, cx, cy, w * 0.48);
  hull.addColorStop(0, '#9a7aa8');
  hull.addColorStop(0.6, '#4a2f5a');
  hull.addColorStop(1, '#1d1226');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.ellipse(cx + w * 0.06, cy, w * 0.42, h * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ff5ad1';
  ctx.lineWidth = 3;
  glow(ctx, '#ff5ad1', 10);
  ctx.beginPath();
  ctx.ellipse(cx + w * 0.06, cy, w * 0.3, h * 0.31, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Boss core (white; tinted per state): a bright eye that glows before each attack. */
export function paintCore(ctx: Ctx, w: number, h: number): void {
  const c = w / 2;
  const g = ctx.createRadialGradient(c, h / 2, 0, c, h / 2, c);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

const POWER_COLOURS = { repair: '#3fdc7a', shield: '#4aa8ff', rapid: '#ffd23f' } as const;

/** Power-up capsule with an icon: repair (+), shield (ring), rapid fire (bolt). */
export function paintPowerUp(ctx: Ctx, size: number, type: keyof typeof POWER_COLOURS): void {
  const c = size / 2;
  const colour = POWER_COLOURS[type];
  ctx.save();
  glow(ctx, colour, 10);
  const g = ctx.createRadialGradient(c - 4, c - 4, 2, c, c, c - 3);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, colour);
  g.addColorStop(1, 'rgba(20,24,40,0.9)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c, c, c - 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = size * 0.09;
  if (type === 'repair') {
    ctx.fillRect(c - size * 0.06, c - size * 0.22, size * 0.12, size * 0.44);
    ctx.fillRect(c - size * 0.22, c - size * 0.06, size * 0.44, size * 0.12);
  } else if (type === 'shield') {
    ctx.beginPath();
    ctx.arc(c, c, size * 0.2, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(c + size * 0.05, c - size * 0.26);
    ctx.lineTo(c - size * 0.12, c + size * 0.03);
    ctx.lineTo(c + size * 0.02, c + size * 0.03);
    ctx.lineTo(c - size * 0.05, c + size * 0.26);
    ctx.lineTo(c + size * 0.14, c - size * 0.05);
    ctx.lineTo(c, c - size * 0.05);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Red energy barrier shown on a locked warp gate. */
export function paintBarrier(ctx: Ctx, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(255,60,90,0)');
  g.addColorStop(0.5, 'rgba(255,60,90,0.75)');
  g.addColorStop(1, 'rgba(255,60,90,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255,200,210,0.8)';
  ctx.lineWidth = 2;
  for (let y = 8; y < h; y += 22) {
    ctx.beginPath();
    ctx.moveTo(w * 0.2, y);
    ctx.lineTo(w * 0.8, y + 11);
    ctx.stroke();
  }
}

/** Lava column for an erupting geyser (stretched vertically). */
export function paintLava(ctx: Ctx, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(255,80,20,0)');
  g.addColorStop(0.25, 'rgba(255,110,30,0.9)');
  g.addColorStop(0.5, 'rgba(255,230,140,1)');
  g.addColorStop(0.75, 'rgba(255,110,30,0.9)');
  g.addColorStop(1, 'rgba(255,80,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const rand = seededRandom(77);
  ctx.fillStyle = 'rgba(120,30,10,0.35)';
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.ellipse(w * (0.3 + rand() * 0.4), rand() * h, w * 0.08, h * 0.04, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Lock-on reticle (white; tinted red in game). */
export function paintReticle(ctx: Ctx, w: number, h: number): void {
  const c = w / 2;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, h / 2, c - 6, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * (c - 14), h / 2 + Math.sin(a) * (c - 14));
    ctx.lineTo(c + Math.cos(a) * (c - 1), h / 2 + Math.sin(a) * (c - 1));
    ctx.stroke();
  }
}
