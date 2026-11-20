// Deep Space Run smoke check against `npm run dev` (dev build: the test hook and the dev URL
// options). As a fresh guest:
//   1. title → Deep Space Run → the how-to card (skipped with a key) → countdown → playing;
//   2. a dev run with god mode and time scale through at least 4 zone changes: each shows its
//      banner, the backdrop follows the zone (never more than two alive), the score rises;
//   3. a normal run: the ship is steered into a rock → crash → results (score, furthest zone,
//      coins banked, "My best"); Run again restarts at once with a new course and the
//      "Your best" line; Esc goes to the title, which shows "My best";
// and fails on ANY console error or warning, page error, failed request or HTTP error.
//
// Usage: node scripts/smoke-endless.mjs [--url http://localhost:5173] [--zones 4]
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const url = option('--url', 'http://localhost:5173').replace(/\/$/, '');
const zones = Number(option('--zones', '4'));

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
const page = await context.newPage();
const problems = [];
let step = '(start)';
page.on('console', (msg) => {
  if (msg.type() === 'error' || msg.type() === 'warning') {
    problems.push(`${step}: [console.${msg.type()}] ${msg.text()}`);
  }
});
page.on('pageerror', (err) => problems.push(`${step}: [pageerror] ${err.message}`));
page.on('requestfailed', (req) => {
  const failure = req.failure()?.errorText ?? '';
  if (!failure.includes('ERR_ABORTED')) {
    problems.push(`${step}: [request failed] ${req.method()} ${req.url()} ${failure}`);
  }
});
page.on('response', (res) => {
  if (res.status() >= 400) problems.push(`${step}: [HTTP ${res.status()}] ${res.url()}`);
});

const fail = (message) => {
  throw new Error(`${step}: ${message}`);
};
const snap = () => page.evaluate(() => window.__SPACE_MISSION_ENDLESS__.snapshot());
const waitFor = (fn, arg, timeout = 20000) => page.waitForFunction(fn, arg, { timeout });
const waitForHook = () => waitFor(() => window.__SPACE_MISSION_ENDLESS__?.ready === true);
const waitForStatus = (status, timeout = 20000) =>
  waitFor((s) => window.__SPACE_MISSION_ENDLESS__?.snapshot().status === s, status, timeout);
const log = (line) => console.log(`  ${line}`);
const started = Date.now();

try {
  // ── 1. Title → how-to → play ──
  step = 'title';
  await page.goto(url, { waitUntil: 'networkidle' });
  const button = page.getByTestId('endless');
  if (!(await button.isEnabled())) fail('the Deep Space Run button is disabled in a dev build');
  await button.click();
  step = 'how-to';
  await page.getByTestId('endless-howto').waitFor({ timeout: 10000 });
  const howToText = await page.getByTestId('endless-howto').innerText();
  if (
    !howToText.includes('Fly as far as you can. One hit ends the run. Collect coins and shields.')
  ) {
    fail(`how-to card text: ${howToText}`);
  }
  await page.keyboard.press('Space');
  await waitForHook();
  await waitForStatus('playing');
  log('title → how-to card (skipped) → countdown → playing');

  // ── 2. Dev run: god mode + time scale through several zones ──
  step = 'zones';
  await page.goto(`${url}/endless?god=1&speed=8`, { waitUntil: 'networkidle' });
  if ((await page.getByTestId('endless-howto').count()) > 0) fail('the how-to card showed twice');
  await waitForHook();
  await waitForStatus('playing');
  const seen = new Map();
  let lastScore = -1;
  let maxBackdrops = 0;
  const deadline = Date.now() + 150_000;
  while (Date.now() < deadline) {
    const s = await snap();
    if (s.status !== 'playing') fail(`status ${s.status} during a god-mode run`);
    if (s.score < lastScore) fail(`score went down ${lastScore} → ${s.score}`);
    lastScore = s.score;
    maxBackdrops = Math.max(maxBackdrops, s.backdrops);
    if (s.banner && !seen.has(s.zone))
      seen.set(s.zone, { banner: s.banner, backdrop: s.backdropZone });
    if (seen.size >= zones && !s.fading) break;
    await page.waitForTimeout(250);
  }
  if (seen.size < zones) fail(`only ${seen.size} zone changes seen in time`);
  for (const [zone, info] of seen) {
    if (!info.banner.startsWith('Now passing') && !info.banner.startsWith('Deep Space')) {
      fail(`zone ${zone} banner "${info.banner}"`);
    }
    if (info.backdrop !== zone) fail(`zone ${zone} showed backdrop ${info.backdrop}`);
  }
  if (maxBackdrops > 2) fail(`${maxBackdrops} backdrops alive at once`);
  const end = await snap();
  if (!(end.score > 0)) fail('score did not rise');
  log(
    `god mode ×8: ${[...seen.values()].map((v) => v.banner.replace('Now passing ', '')).join(', ')}; ` +
      `score ${end.score}; at most ${maxBackdrops} backdrops; objects ${JSON.stringify(end.objects)}`,
  );

  // ── 3. A normal run: crash into a rock → results → Run again → Title ──
  step = 'crash';
  await page.goto(`${url}/endless`, { waitUntil: 'networkidle' });
  await waitForHook();
  await waitForStatus('playing');
  await page.waitForTimeout(1500);
  const crashInto = async () => {
    for (let i = 0; i < 120; i++) {
      const s = await snap();
      if (s.status === 'crashed') return true;
      const target = await page.evaluate(
        ({ scrollX, x }) =>
          window.__SPACE_MISSION_ENDLESS__
            .rocks()
            .find((r) => r.x > x + 40 && r.x < scrollX + 1300),
        s,
      );
      if (target) {
        await page.evaluate(
          (t) => window.__SPACE_MISSION_ENDLESS__.teleport(t.x - t.radius - 30, t.y),
          target,
        );
        await page.keyboard.down('ArrowRight');
        await page.waitForTimeout(400);
        await page.keyboard.up('ArrowRight');
      } else {
        await page.waitForTimeout(400);
      }
    }
    return false;
  };
  if (!(await crashInto())) fail('could not crash into a rock');
  step = 'results';
  await page.getByTestId('endless-results').waitFor({ timeout: 10000 });
  const score = (await page.getByTestId('endless-score').innerText()).split('\n')[0];
  const furthest = await page.getByTestId('endless-furthest').innerText();
  const best = await page.getByTestId('endless-best').innerText();
  const banked = (await page.getByTestId('coins-banked').count()) > 0;
  if (!furthest.includes('Mercury') && !furthest.includes('Venus')) fail(`furthest "${furthest}"`);
  if (!best.startsWith('My best:')) fail(`best line "${best}"`);
  if ((await page.locator('.results-warning').count()) > 0) {
    fail(`results warning: ${await page.locator('.results-warning').first().innerText()}`);
  }
  log(
    `crash → results: score ${score}, furthest "${furthest.trim()}", ${banked ? 'coins banked' : 'no coins'}, "${best.trim()}"`,
  );

  step = 'run again';
  const before = await snap();
  await page.getByTestId('endless-run-again').click();
  await waitFor(() => !document.querySelector('[data-testid=endless-results]'));
  await waitForHook();
  await waitFor((seed) => {
    const s = window.__SPACE_MISSION_ENDLESS__?.snapshot();
    return s && s.seed !== seed && (s.status === 'countdown' || s.status === 'playing');
  }, before.seed);
  const again = await snap();
  if (again.bestLineX === null) fail('no "Your best" line after a saved run');
  log(`Run again: new seed ${again.seed}, "Your best" line at x=${Math.round(again.bestLineX)}`);

  step = 'title';
  await page.keyboard.press('KeyR'); // R restarts a run in progress too
  await waitForStatus('countdown');
  await crashInto();
  await page.getByTestId('endless-results').waitFor({ timeout: 10000 });
  await page.keyboard.press('Escape');
  await page.getByTestId('endless').waitFor({ timeout: 10000 });
  const titleBest = await page.getByTestId('endless-title-best').innerText();
  if (!titleBest.startsWith('My best:')) fail(`title best "${titleBest}"`);
  log(`Esc → title shows "${titleBest.trim()}"`);
} catch (error) {
  problems.push(error instanceof Error ? error.message : String(error));
}

await browser.close();
console.log(`Deep Space Run smoke in ${((Date.now() - started) / 1000).toFixed(1)} s`);
if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s):\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('Deep Space Run smoke OK: no console errors or warnings, no failed requests.');
