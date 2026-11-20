// Level smoke check: opens every Milky Way stage and every Andromeda draft in the dev build, flies
// each for a few seconds, and fails on ANY browser console error or warning, page error, failed
// network request or HTTP error response. In each draft it also turns the ship left and fires,
// and checks the shot flies left (the missile-direction regression). On the first level it checks
// auto-pause: a window blur pauses the countdown and the run, and only P / Resume resumes it.
//
// Needs `npm run dev` running (dev build: the debug hook, ?dev=1 and the drafts). No account is
// created. Uses the locally installed Google Chrome (playwright-core).
//
// Usage: node scripts/smoke-levels.mjs [--url http://localhost:5173] [--seconds 4] [--only id,id]
import { chromium } from 'playwright-core';
import { ANDROMEDA_DRAFTS, getMvpPlanets } from '../packages/shared/dist/index.js';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const url = option('--url', 'http://localhost:5173').replace(/\/$/, '');
const seconds = Number(option('--seconds', '4'));
const only = option('--only', '').split(',').filter(Boolean);

const MILKY_WAY = getMvpPlanets().map((p) => p.id);
const DRAFTS = ANDROMEDA_DRAFTS.map((d) => d.id);
const ALL = [...MILKY_WAY, ...DRAFTS].filter((id) => only.length === 0 || only.includes(id));

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
const page = await context.newPage();
let current = '(start)';
const problems = [];
page.on('console', (msg) => {
  if (msg.type() === 'error' || msg.type() === 'warning') {
    problems.push(`${current}: [console.${msg.type()}] ${msg.text()}`);
  }
});
page.on('pageerror', (err) => problems.push(`${current}: [pageerror] ${err.message}`));
page.on('requestfailed', (req) => {
  // Navigating away aborts in-flight requests on purpose (net::ERR_ABORTED): not a bug.
  const failure = req.failure()?.errorText ?? '';
  if (!failure.includes('ERR_ABORTED')) {
    problems.push(`${current}: [request failed] ${req.method()} ${req.url()} ${failure}`);
  }
});
page.on('response', (res) => {
  if (res.status() >= 400) problems.push(`${current}: [HTTP ${res.status()}] ${res.url()}`);
});

const snap = () => page.evaluate(() => window.__SPACE_MISSION_DEBUG__.snapshot());

/** Clicks a point given in game coordinates (1600 × 900) on the scaled canvas. */
async function clickGame(x, y) {
  const box = await page.locator('canvas').first().boundingBox();
  await page.mouse.click(box.x + (x / 1600) * box.width, box.y + (y / 900) * box.height);
}

/** Auto-pause: blur pauses (countdown and play), nothing resumes by itself, P / Resume do. */
async function checkAutoPause(id) {
  const blur = () => page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const status = async () => (await snap()).status;
  await blur();
  if ((await status()) !== 'paused') problems.push(`${id}: blur in the countdown did not pause`);
  await page.waitForTimeout(800);
  if ((await status()) !== 'paused') problems.push(`${id}: the countdown resumed by itself`);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.keyboard.press('KeyP');
  if ((await status()) !== 'countdown') problems.push(`${id}: P did not resume the countdown`);
  await page.waitForFunction(() => window.__SPACE_MISSION_DEBUG__.snapshot().status === 'playing');
  await blur();
  const before = await snap();
  await page.waitForTimeout(800);
  const after = await snap();
  if (after.status !== 'paused' || after.elapsedMs !== before.elapsedMs) {
    problems.push(
      `${id}: blur while playing: ${after.status}, timer ${before.elapsedMs} → ${after.elapsedMs}`,
    );
  }
  await clickGame(800, 454); // the overlay's Resume button
  if ((await status()) !== 'playing') problems.push(`${id}: Resume did not resume the run`);
  return 'auto-pause OK, ';
}
const results = [];
const started = Date.now();

for (const id of ALL) {
  current = id;
  const t0 = Date.now();
  const draft = DRAFTS.includes(id);
  try {
    await page.goto(`${url}/play/${id}${draft ? '' : '?dev=1'}`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__SPACE_MISSION_DEBUG__?.ready === true, null, {
      timeout: 15000,
    });
    const pauseNote = id === ALL[0] ? await checkAutoPause(id) : '';
    await page.waitForFunction(
      () => window.__SPACE_MISSION_DEBUG__?.snapshot().status === 'playing',
      null,
      { timeout: 15000 },
    );
    // God mode: a crash would only pause the flight for the respawn; we want the whole stretch.
    await page.evaluate(() => window.__SPACE_MISSION_DEBUG__.godMode(true));
    await page.keyboard.down('ArrowRight');
    const end = Date.now() + seconds * 1000;
    while (Date.now() < end) {
      await page.keyboard.down('ArrowUp');
      await page.waitForTimeout(160);
      await page.keyboard.up('ArrowUp');
      await page.waitForTimeout(240);
    }
    await page.keyboard.up('ArrowRight');
    const s = await snap();
    if (s.status !== 'playing') problems.push(`${id}: status ${s.status} after flying`);
    if (!(s.x > 0)) problems.push(`${id}: ship did not move (x = ${s.x})`);
    if (draft !== (s.combat !== null)) problems.push(`${id}: combat ${s.combat !== null}`);
    let shot = '';
    if (draft) {
      // Turn around (face left), then fire: the shot must fly left, faster than the ship.
      await page.keyboard.down('ArrowLeft');
      await page.waitForTimeout(250);
      await page.keyboard.down('KeyX');
      await page.waitForTimeout(300);
      const left = await snap();
      await page.keyboard.up('KeyX');
      await page.keyboard.up('ArrowLeft');
      const v = left.combat?.lastShotVelocity;
      if (!v || !(v.x < 0) || !(v.x < left.vx)) {
        problems.push(
          `${id}: facing left, the shot flew ${JSON.stringify(v)} (ship vx ${left.vx})`,
        );
      }
      // Face right again and fire: the shot flies right.
      await page.keyboard.down('ArrowRight');
      await page.waitForTimeout(250);
      await page.keyboard.down('KeyX');
      await page.waitForTimeout(300);
      const right = await snap();
      await page.keyboard.up('KeyX');
      await page.keyboard.up('ArrowRight');
      const w = right.combat?.lastShotVelocity;
      if (!w || !(w.x > 0) || !(w.x > right.vx)) {
        problems.push(`${id}: facing right, the shot flew ${JSON.stringify(w)}`);
      }
      shot = `, shots left ${v ? Math.round(v.x) : '?'} / right ${w ? Math.round(w.x) : '?'} px/s`;
    }
    const ms = Date.now() - t0;
    results.push(
      `${id}: ${pauseNote}flew to x=${Math.round(s.x)} in ${seconds}s${shot} (${ms} ms)`,
    );
  } catch (error) {
    problems.push(`${id}: [smoke] ${error instanceof Error ? error.message : String(error)}`);
    await page.keyboard.up('ArrowRight').catch(() => undefined);
  }
}

await browser.close();
for (const line of results) console.log(`  ${line}`);
const total = ((Date.now() - started) / 1000).toFixed(1);
console.log(
  `${ALL.length} levels (${MILKY_WAY.filter((id) => ALL.includes(id)).length} Milky Way, ` +
    `${DRAFTS.filter((id) => ALL.includes(id)).length} drafts) in ${total} s`,
);
if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s):\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('Level smoke OK: no console errors or warnings, no failed requests.');
