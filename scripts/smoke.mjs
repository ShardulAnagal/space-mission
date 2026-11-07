// Browser smoke test: loads the client in the locally installed Google Chrome (via playwright-core,
// no browser download), fails on console errors, and saves screenshots.
//
// Usage: node scripts/smoke.mjs [--url http://localhost:5173] [--out ./smoke-output] [--play]
//   --play  also clicks "Play test level", flies the ship for a few seconds, and checks it moved.
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const url = option('--url', 'http://localhost:5173');
const outDir = path.resolve(option('--out', 'smoke-output'));
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

const problems = [];
page.on('console', (msg) => {
  if (msg.type() === 'error' || msg.type() === 'warning') {
    problems.push(`[console.${msg.type()}] ${msg.text()}`);
  }
});
page.on('pageerror', (err) => problems.push(`[pageerror] ${err.message}`));

try {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('canvas, [data-testid="play-test-level"]', { timeout: 10000 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(outDir, 'title.png'), fullPage: true });
  console.log(`title screen OK -> ${path.join(outDir, 'title.png')}`);

  if (flag('--play')) {
    await page.click('[data-testid="play-test-level"]');
    await page.waitForSelector('canvas', { timeout: 10000 });
    await page.waitForFunction(() => window.__SPACE_MISSION_DEBUG__?.ready === true, null, {
      timeout: 10000,
    });
    const before = await page.evaluate(() => window.__SPACE_MISSION_DEBUG__.snapshot());
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(900);
    await page.keyboard.up('ArrowUp');
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(outDir, 'play.png') });
    await page.keyboard.up('ArrowRight');
    const after = await page.evaluate(() => window.__SPACE_MISSION_DEBUG__.snapshot());
    console.log('ship before:', JSON.stringify(before));
    console.log('ship after: ', JSON.stringify(after));
    if (!(after.x > before.x + 100)) throw new Error('Ship did not move right as expected');
    if (!(after.cameraScrollX > before.cameraScrollX)) throw new Error('Camera did not follow');

    // Debug overlay + pause screenshot.
    await page.keyboard.press('Backquote');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, 'debug.png') });
    await page.keyboard.press('Backquote');
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(300);
    const paused = await page.evaluate(() => window.__SPACE_MISSION_DEBUG__.snapshot());
    await page.screenshot({ path: path.join(outDir, 'paused.png') });
    if (paused.status !== 'paused') throw new Error(`Expected paused, got ${paused.status}`);
    await page.keyboard.press('KeyP');

    // Switch planet to Jupiter (key 5) and confirm gravity changed.
    await page.keyboard.press('Digit5');
    await page.waitForTimeout(500);
    const jupiter = await page.evaluate(() => window.__SPACE_MISSION_DEBUG__.snapshot());
    console.log('after key 5:', JSON.stringify(jupiter));
    if (jupiter.planet !== 'Jupiter') throw new Error(`Expected Jupiter, got ${jupiter.planet}`);

    // Coin pickup, crash, retry and finish via the dev teleport hook.
    const hook = (fn) => page.evaluate(fn);
    await page.keyboard.press('Digit3'); // back to Earth (restarts the level)
    await page.waitForTimeout(400);
    await hook(() => window.__SPACE_MISSION_DEBUG__.teleport(1750, 460)); // onto coin c05
    await page.waitForTimeout(200);
    const coin = await hook(() => window.__SPACE_MISSION_DEBUG__.snapshot());
    if (coin.coins !== 1) throw new Error(`Expected 1 coin, got ${coin.coins}`);
    await hook(() => window.__SPACE_MISSION_DEBUG__.teleport(1750, 220)); // into asteroid a1
    await page.waitForTimeout(1100);
    const crashed = await hook(() => window.__SPACE_MISSION_DEBUG__.snapshot());
    await page.screenshot({ path: path.join(outDir, 'crashed.png') });
    if (crashed.status !== 'crashed') throw new Error(`Expected crashed, got ${crashed.status}`);
    await page.keyboard.press('KeyR');
    await page.waitForTimeout(400);
    const retried = await hook(() => window.__SPACE_MISSION_DEBUG__.snapshot());
    if (retried.status !== 'ready' || retried.coins !== 0) throw new Error('Retry did not reset');
    await page.keyboard.down('ArrowRight'); // start the timer
    await page.waitForTimeout(300);
    await hook(() => window.__SPACE_MISSION_DEBUG__.teleport(6900, 450));
    await page.waitForTimeout(800);
    await page.keyboard.up('ArrowRight');
    const done = await hook(() => window.__SPACE_MISSION_DEBUG__.snapshot());
    await page.screenshot({ path: path.join(outDir, 'complete.png') });
    if (done.status !== 'complete') throw new Error(`Expected complete, got ${done.status}`);

    // Dev tuning panel: open it and change thrust live.
    await page.click('text=Tuning (dev)');
    const thrust = page.locator('.tuning-row', { hasText: 'Thrust' }).locator('input');
    await thrust.fill('3000');
    await page.waitForTimeout(200);
    const shown = await page
      .locator('.tuning-row', { hasText: 'Thrust' })
      .locator('output')
      .innerText();
    if (shown !== '3000') throw new Error(`Tuning slider did not update (shows ${shown})`);
    await page.screenshot({ path: path.join(outDir, 'tuning.png') });
    console.log(
      `gameplay OK -> ${outDir}/play.png, debug.png, paused.png, crashed.png, complete.png, tuning.png`,
    );
  }
} catch (error) {
  problems.push(`[smoke] ${error instanceof Error ? error.message : String(error)}`);
} finally {
  await browser.close();
}

if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s):\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('No console errors or warnings.');
