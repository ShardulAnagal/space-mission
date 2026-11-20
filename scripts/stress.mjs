// Stress check against a running `npm run dev` (dev build: needs the debug hook). Three parts:
//   1. restart a level with R many times in a row;
//   2. quit to the map and re-enter the level many times (a new Phaser game each time);
//   3. leave a level running for several minutes, flying and crashing.
// After each part it forces a garbage collection and records the JS heap and the number of live
// WebGL contexts (Chrome allows 16). It fails if contexts pile up, the heap grows past a margin,
// object counts grow during the long run, the frame time degrades, or anything is logged to the
// console as an error or warning.
//
// Usage: node scripts/stress.mjs [--url http://localhost:5173] [--restarts 50] [--reentries 20]
//                                [--minutes 10] [--level kepler90-h]
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const url = option('--url', 'http://localhost:5173').replace(/\/$/, '');
const restarts = Number(option('--restarts', '50'));
const reentries = Number(option('--reentries', '20'));
const minutes = Number(option('--minutes', '10'));
const levelId = option('--level', 'kepler90-h');

/** Heap may grow this much (MB) over a part before it counts as a leak. */
const HEAP_MARGIN_MB = 15;

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-precise-memory-info'],
});
const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
// Count WebGL contexts: every one ever created, and those still live (not lost or collected).
await context.addInitScript(() => {
  const refs = [];
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const ctx = original.call(this, type, ...rest);
    if (ctx && /webgl/.test(type) && !refs.some((r) => r.deref() === ctx))
      refs.push(new WeakRef(ctx));
    return ctx;
  };
  window.__webgl = () => ({
    created: refs.length,
    live: refs.filter((r) => {
      const gl = r.deref();
      return gl && !gl.isContextLost();
    }).length,
  });
});
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
const problems = [];
page.on('console', (msg) => {
  if (msg.type() === 'error' || msg.type() === 'warning')
    problems.push(`[console.${msg.type()}] ${msg.text()}`);
});
page.on('pageerror', (err) => problems.push(`[pageerror] ${err.message}`));

const snap = () => page.evaluate(() => window.__SPACE_MISSION_DEBUG__.snapshot());
const waitPlaying = () =>
  page.waitForFunction(
    () => window.__SPACE_MISSION_DEBUG__?.snapshot().status === 'playing',
    null,
    { timeout: 15000 },
  );
async function measure() {
  await cdp.send('HeapProfiler.collectGarbage');
  await page.waitForTimeout(300);
  await cdp.send('HeapProfiler.collectGarbage');
  const { usedSize } = await cdp.send('Runtime.getHeapUsage');
  const webgl = await page.evaluate(() => window.__webgl());
  return { heapMb: usedSize / 1048576, ...webgl };
}
/** Average frame interval (ms) and the worst one over `ms` of wall time. */
const frameTime = (ms) =>
  page.evaluate(
    (ms) =>
      new Promise((resolve) => {
        const times = [];
        const start = performance.now();
        const tick = (t) => {
          times.push(t);
          if (t - start < ms) requestAnimationFrame(tick);
          else {
            const gaps = times.slice(1).map((v, i) => v - times[i]);
            resolve({
              avg: gaps.reduce((a, b) => a + b, 0) / gaps.length,
              worst: Math.max(...gaps),
            });
          }
        };
        requestAnimationFrame(tick);
      }),
    ms,
  );
const fmt = (m) => `heap ${m.heapMb.toFixed(1)} MB, WebGL live ${m.live} / created ${m.created}`;
const report = [];

// ── Part 1: R restarts ──
await page.goto(`${url}/play/${levelId}?dev=1`, { waitUntil: 'networkidle' });
await waitPlaying();
await page.click('canvas');
const r0 = await measure();
const t1 = Date.now();
for (let i = 0; i < restarts; i++) {
  await page.keyboard.press('KeyR');
  await page.waitForFunction(
    () => window.__SPACE_MISSION_DEBUG__?.snapshot().status === 'countdown',
  );
  // Fast repeated restarts: most during the countdown, every 5th after "GO".
  if (i % 5 === 4) await waitPlaying();
}
await waitPlaying();
const r1 = await measure();
const restartObjects = (await snap()).objects;
report.push(
  `1. ${restarts} restarts (${((Date.now() - t1) / 1000).toFixed(0)} s): before ${fmt(r0)}; after ${fmt(r1)}; objects ${JSON.stringify(restartObjects)}`,
);
if (r1.live > 2) problems.push(`restarts: ${r1.live} live WebGL contexts`);
if (r1.created !== r0.created)
  problems.push(`restarts created ${r1.created - r0.created} new WebGL contexts`);
if (r1.heapMb - r0.heapMb > HEAP_MARGIN_MB)
  problems.push(`restarts: heap grew ${(r1.heapMb - r0.heapMb).toFixed(1)} MB`);

// ── Part 2: quit to the map and re-enter ──
const t2 = Date.now();
const e0 = await measure();
let maxLive = e0.live;
for (let i = 0; i < reentries; i++) {
  await page.click('.play-bar .button--ghost'); // "← <system>": back to the map
  await page.waitForSelector(`[data-testid="planet-${levelId}"]`);
  await page.click(`[data-testid="planet-${levelId}"]`);
  await page.waitForSelector('[data-testid="launch"]');
  await page.click('[data-testid="launch"]');
  await waitPlaying();
  maxLive = Math.max(maxLive, (await page.evaluate(() => window.__webgl())).live);
}
const e1 = await measure();
report.push(
  `2. ${reentries} quit / re-enter (${((Date.now() - t2) / 1000).toFixed(0)} s): before ${fmt(e0)}; after ${fmt(e1)}; most live at once ${maxLive}`,
);
if (e1.live > 2) problems.push(`re-entries: ${e1.live} live WebGL contexts (released: no)`);
if (e1.heapMb - e0.heapMb > HEAP_MARGIN_MB)
  problems.push(`re-entries: heap grew ${(e1.heapMb - e0.heapMb).toFixed(1)} MB`);

// ── Part 3: a long run ──
const t3 = Date.now();
await page.click('canvas');
const samples = [];
const end = Date.now() + minutes * 60_000;
let lastCheckpoint = 0;
let finishes = 0;
while (Date.now() < end) {
  // A finished run shows the results: R (Retry) starts the level again.
  const status = (await snap()).status;
  if (status === 'complete' || status === 'crashed') {
    // Kepler-90 h's first finish shows the "Milky Way complete" celebration before the results.
    await page.waitForSelector('[data-testid="results"], [data-testid="milky-way-complete"]', {
      timeout: 15000,
    });
    if (await page.$('[data-testid="milky-way-complete"]')) {
      await page.click('[data-testid="milky-way-continue"]');
      await page.waitForSelector('[data-testid="results"]');
    }
    await page.keyboard.press('KeyR');
    await waitPlaying();
    await page.click('canvas');
    finishes += 1;
  }
  // Fly right with thrust taps; every ~10 s go back to a checkpoint and fly again.
  if (Date.now() - lastCheckpoint > 10_000) {
    lastCheckpoint = Date.now();
    await page.evaluate(() => {
      const hook = window.__SPACE_MISSION_DEBUG__;
      const cps = hook.layout().checkpoints;
      const cp = cps[Math.floor(Math.random() * cps.length)];
      if (cp && !hook.snapshot().respawning) hook.teleport(cp.x, cp.y);
    });
  }
  await page.keyboard.down('ArrowRight');
  for (let i = 0; i < 25; i++) {
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(150);
    await page.keyboard.up('ArrowUp');
    await page.waitForTimeout(250);
  }
  await page.keyboard.up('ArrowRight');
  const s = await snap();
  const frame = await frameTime(2000);
  const m = await measure();
  samples.push({
    t: (Date.now() - t3) / 1000,
    ...s.objects,
    crashes: s.crashes,
    status: s.status,
    frame,
    heapMb: m.heapMb,
  });
}
const first = samples[1] ?? samples[0];
const last = samples[samples.length - 1];
report.push(
  `3. ${minutes} min in ${levelId}: ${samples.length} samples, ${finishes} finishes + retries, ${last.crashes} crashes in the last attempt`,
);
for (const s of [samples[0], first, samples[Math.floor(samples.length / 2)], last]) {
  report.push(
    `   t=${s.t.toFixed(0)}s objects flight ${s.flight} hud ${s.hud} tweens ${s.tweens} timers ${s.timers} bodies ${s.bodies}; frame avg ${s.frame.avg.toFixed(1)} ms worst ${s.frame.worst.toFixed(0)} ms; heap ${s.heapMb.toFixed(1)} MB`,
  );
}
for (const key of ['flight', 'hud', 'tweens', 'timers', 'bodies']) {
  const max = Math.max(...samples.slice(1).map((s) => s[key]));
  // Bursts (explosions, sparkles) come and go; a leak keeps climbing past the early maximum.
  const earlyMax = Math.max(...samples.slice(1, 4).map((s) => s[key]));
  if (max > earlyMax * 1.5 + 20)
    problems.push(`long run: ${key} grew from ≤ ${earlyMax} to ${max}`);
}
if (last.heapMb - first.heapMb > HEAP_MARGIN_MB)
  problems.push(`long run: heap grew ${(last.heapMb - first.heapMb).toFixed(1)} MB`);
const frameEarly = first.frame.avg;
const frameLate = last.frame.avg;
if (frameLate > frameEarly * 1.5 + 4)
  problems.push(`long run: frame time ${frameEarly.toFixed(1)} → ${frameLate.toFixed(1)} ms`);

await browser.close();
console.log(report.join('\n'));
if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s):\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('Stress OK: WebGL contexts released, memory and object counts flat.');
