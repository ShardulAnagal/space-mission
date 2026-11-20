// Offline smoke check: the game must be fully playable as a static copy with no server, the way
// web portals and the itch.io playtest host it. Uses the locally installed Google Chrome
// (playwright-core). Starts its own tiny static server; no dev server or database needed.
//
// Two runs:
//   A. The normal production build (apps/client/dist, `npm run build`) with the API down:
//      same-origin /api answers 502 like a stopped backend behind a proxy. Only the browser's own
//      "Failed to load resource" lines for those few /api requests are allowed; no app errors,
//      and no retry loops (a hard cap on /api requests).
//   B. The playtest zip (`npm run build:playtest`), unzipped and served from a subfolder inside
//      an iframe (like itch.io): zero network requests to any API and zero console messages.
//
// Each run: title → galaxy → Solar System → plays Mercury for real with the keyboard → results
// (saved locally, Venus unlocks) → leaderboards, level intro leaderboard, log in, create account
// (calm "Online features are unavailable right now") → Settings → then, with a save that has
// every level completed, opens every playable level. Run B also checks "Copy my results".
//
// Usage: node scripts/smoke-offline.mjs [--only A|B] [--out ./smoke-output/offline]
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, stat } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const only = option('--only', '');
const outDir = path.resolve(option('--out', path.join(root, 'smoke-output/offline')));
await mkdir(outDir, { recursive: true });

// Every playable stage, in play order, from the shared catalogue (built by `npm run build`).
const { getMvpPlanets } = await import('../packages/shared/dist/index.js');
const LEVELS = getMvpPlanets().map((planet) => planet.id);
const OFFLINE_TEXT = 'Online features are unavailable right now';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
};

/** Static server: `dir` at `prefix`, optional SPA fallback, /api/* → 502 (backend stopped). */
function serve(dir, prefix, { spa, host }) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    if (url.pathname.startsWith('/api/')) {
      res.writeHead(502, { 'content-type': 'text/plain' }).end('Bad gateway (API stopped)');
      return;
    }
    if (host && url.pathname === '/') {
      res.writeHead(200, { 'content-type': MIME['.html'] }).end(host);
      return;
    }
    if (!url.pathname.startsWith(prefix)) {
      res.writeHead(404).end('Not found');
      return;
    }
    let file = path.join(dir, decodeURIComponent(url.pathname.slice(prefix.length)));
    if (!file.startsWith(dir)) {
      res.writeHead(403).end();
      return;
    }
    let found = existsSync(file) && (await stat(file)).isFile();
    if (!found && (spa || url.pathname === prefix)) {
      file = path.join(dir, 'index.html');
      found = true;
    }
    if (!found) {
      res.writeHead(404).end('Not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/** A guest save with every MVP level completed (3 stars), so every level can be opened. */
async function fullSave() {
  const { getLevel, getPlanetById } = await import('../packages/shared/dist/index.js');
  const levels = {};
  for (const id of LEVELS) {
    const level = getLevel(id);
    const demo = getPlanetById(id).isDemo;
    levels[id] = {
      bestStars: demo ? 0 : 3,
      bestTimeMs: level.parTimeSeconds * 1000 - 500,
      bestCoins: level.coins.length,
      bestScore: level.coins.length * 100,
      completions: 1,
    };
  }
  const now = new Date().toISOString();
  return JSON.stringify({
    version: 2,
    guestId: '7f1e2d3c-4b5a-4c6d-8e7f-9a0b1c2d3e4f',
    createdAt: now,
    updatedAt: now,
    progress: { levels },
  });
}

const failures = [];

async function runCase({ name, dir, prefix, spa, iframe, hash, strict, maxApiRequests, onlineUi }) {
  const host = iframe
    ? `<!doctype html><title>Portal host</title><link rel="icon" href="data:,"><body style="margin:0;background:#222">` +
      `<iframe id="game" src="${prefix}index.html" style="width:1280px;height:760px;border:0" ` +
      `allow="clipboard-write; autoplay; fullscreen"></iframe></body>`
    : undefined;
  const server = await serve(dir, prefix, { spa, host });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  const page = await context.newPage();
  const problems = [];
  const apiRequests = [];
  page.on('request', (r) => {
    if (r.url().includes('/api/')) apiRequests.push(r.url());
  });
  page.on('console', (msg) => {
    if (msg.type() !== 'error' && msg.type() !== 'warning') return;
    const where = msg.location()?.url ?? '';
    const browserApiNoise =
      !strict && msg.text().startsWith('Failed to load resource') && where.includes('/api/');
    if (!browserApiNoise) problems.push(`[console.${msg.type()}] ${msg.text()} ${where}`);
  });
  page.on('pageerror', (err) => problems.push(`[pageerror] ${err.message}`));
  const shot = (label) => page.screenshot({ path: path.join(outDir, `${name}-${label}.png`) });
  const expect = (ok, message) => {
    if (!ok) throw new Error(message);
  };

  // The game: the page itself, or the iframe inside the portal page.
  const app = () => (iframe ? page.frame({ url: /index\.html/ }) : page.mainFrame());
  const routeUrl = (route) =>
    hash ? `${prefix}index.html#${route}` : `${prefix}${route.slice(1)}`;
  const go = async (route) => {
    if (iframe) {
      await app().goto(`${origin}${routeUrl(route)}`);
    } else {
      await page.goto(`${origin}${routeUrl(route)}`);
    }
    await page.waitForTimeout(400);
  };
  const text = async (selector) =>
    (await app().waitForSelector(selector, { timeout: 8000 })).innerText();
  const status = (id) => app().getAttribute(`[data-testid="planet-${id}"]`, 'data-status');

  try {
    await page.goto(iframe ? `${origin}/` : `${origin}${routeUrl('/')}`);
    await app().waitForSelector('[data-testid="play"]', { timeout: 10000 });
    await page.waitForTimeout(800);
    // Online-only UI: in a build with online features (A) it is there and calm; a static build
    // without them (B) shows none of it.
    if (onlineUi) {
      const serverText = await text('[data-testid="server-status"]');
      expect(serverText.includes(OFFLINE_TEXT), `title server status: ${serverText}`);
      expect(Boolean(await app().$('[data-testid="login-link"]')), 'A: Log in button shown');
      expect(Boolean(await app().$('[data-testid="register-link"]')), 'A: Create account shown');
    } else {
      for (const id of ['server-status', 'login-link', 'register-link', 'account-bar']) {
        expect(!(await app().$(`[data-testid="${id}"]`)), `B: no ${id} in a static build`);
      }
    }
    await shot('title');
    // Dev tools never reach players: no button, no /dev route, no Andromeda drafts.
    expect(!(await app().$('[data-testid="dev-tools"]')), 'no Dev tools button on the title');
    await go('/dev');
    expect((await text('h1')).includes('Lost in space'), '/dev is not a route in this build');
    await go('/play/draft-combat-hr8799-e');
    expect(!(await app().$('canvas')), 'an Andromeda draft URL does not start a level');
    await go('/');
    await app().waitForSelector('[data-testid="play"]');

    // Title → galaxy → Solar System → Mercury intro → play.
    await app().click('[data-testid="play"]');
    await app().waitForSelector('[data-testid="system-sol"]');
    expect(
      Boolean(await app().$('[data-testid="global-leaderboard"]')) === onlineUi,
      `galaxy leaderboard button shown: ${!onlineUi}`,
    );
    expect(!(await app().$('[data-testid="review-banner"]')), 'no review banner (locks ON)');
    expect(
      (await app().getAttribute('[data-testid="system-hr8799"]', 'data-locked')) === 'true',
      'locks ON: HR 8799 starts locked',
    );
    await app().click('[data-testid="system-sol"]');
    await app().waitForSelector('[data-testid="planet-sol-mercury-demo"]');
    await app().click('[data-testid="planet-sol-mercury-demo"]');
    await app().waitForSelector('[data-testid="launch"]');
    // Level intro → its leaderboard tab: calm offline message (no tab in a static build).
    if (onlineUi) {
      await app().click('[data-testid="intro-leaderboard-tab"]');
      expect(
        (await text('[data-testid="online-unavailable"]')).includes(OFFLINE_TEXT),
        'intro leaderboard',
      );
    } else {
      expect(
        !(await app().$('[data-testid="intro-leaderboard-tab"]')),
        'B: no intro leaderboard tab',
      );
    }
    await app().click('[data-testid="launch"]');
    await app().waitForSelector('canvas', { timeout: 10000 });
    await app().click('canvas'); // focus the game (inside the iframe too)
    // Fly Mercury for real: after the countdown, hold right and tap thrust until the gate.
    // Debug keys do nothing here: G god mode, K skip to boss, H refill, ` overlay, 1 gravity.
    for (const key of ['g', 'k', 'h', 'Backquote', 'Digit1', 'Digit0'])
      await page.keyboard.press(key);
    expect(
      await app().evaluate(() => !('__SPACE_MISSION_DEBUG__' in window)),
      'no debug hook in this build',
    );
    await page.waitForTimeout(2300);
    await page.keyboard.down('ArrowRight');
    for (let i = 0; i < 40 && !(await app().$('[data-testid="results"]')); i++) {
      await page.keyboard.down('ArrowUp');
      await page.waitForTimeout(140);
      await page.keyboard.up('ArrowUp');
      await page.waitForTimeout(260);
    }
    await page.keyboard.up('ArrowRight');
    await app().waitForSelector('[data-testid="results"][data-outcome="complete"]', {
      timeout: 10000,
    });
    await page.waitForTimeout(800);
    await shot('results');
    expect(
      Boolean(await app().$('[data-testid="results-leaderboard-tab"]')) === onlineUi,
      `results leaderboard tab shown: ${!onlineUi}`,
    );
    await app().click('[data-testid="back-to-map"]');
    await app().waitForSelector('[data-testid="planet-sol-venus-demo"]');
    expect((await status('sol-mercury-demo')) === 'completed', 'Mercury saved locally');
    expect((await status('sol-venus-demo')) === 'unlocked', 'Venus unlocked offline');
    // Deep Space Run stays locked until Earth is completed (locks ON).
    await go('/');
    const endlessLocked = await text('[data-testid="endless-locked"]');
    expect(endlessLocked.includes('Finish Earth to unlock'), `locked text: ${endlessLocked}`);
    expect(await app().isDisabled('[data-testid="endless"]'), 'Deep Space Run button disabled');
    await go('/endless');
    await app().waitForSelector('[data-testid="play"]', { timeout: 8000 });
    // The title has its own (preview) canvas: check for the title and no run instead.
    expect(
      !(await app().$('[data-testid="endless-howto"]')) &&
        !(await app().$('[data-testid="phaser-container"]:not(.title-backdrop *)')),
      'a locked /endless goes back to the title',
    );

    // Online screens: one calm message each, nothing else.
    await go('/leaderboards');
    expect(
      (await text('[data-testid="online-unavailable"]')).includes(OFFLINE_TEXT),
      'global leaderboard',
    );
    await shot('leaderboard');
    await go('/login');
    expect(
      (await text('[data-testid="online-unavailable"]')).includes(OFFLINE_TEXT),
      'login screen',
    );
    await go('/register');
    expect(
      (await text('[data-testid="online-unavailable"]')).includes(OFFLINE_TEXT),
      'register screen',
    );
    await shot('register');
    await go('/settings');
    await app().waitForSelector('[data-testid="reduced-motion"]');
    await shot('settings');

    // Refresh on every route: each one reloads to the same screen (never "Lost in space").
    const screens = [
      ['/', '[data-testid="play"]'],
      ['/galaxy', '[data-testid="system-sol"]'],
      ['/system/sol', '[data-testid="planet-sol-venus-demo"]'],
      ['/level/sol-venus-demo', '[data-testid="launch"]'],
      ['/play/sol-venus-demo', 'canvas'],
      ['/settings', '[data-testid="reduced-motion"]'],
      ['/leaderboards', '[data-testid="online-unavailable"]'],
      ['/login', '[data-testid="online-unavailable"]'],
      ['/register', '[data-testid="online-unavailable"]'],
    ];
    for (const [route, selector] of screens) {
      await go(route);
      await app().evaluate(() => location.reload());
      await app().waitForSelector(selector, { timeout: 10000 });
      expect(!(await app().$('text=Lost in space')), `refresh on ${route} lost the route`);
    }
    // Back button: title → galaxy → system → level → play, then back returns to the level.
    await go('/');
    await app().click('[data-testid="play"]');
    await app().click('[data-testid="system-sol"]');
    await app().click('[data-testid="planet-sol-venus-demo"]');
    await app().click('[data-testid="launch"]');
    await app().waitForSelector('canvas', { timeout: 10000 });
    // history.back() in the game's frame = the browser's Back button (joint session history;
    // page.goBack() would wait for a top-level load that an iframe's hash change never makes).
    await app().evaluate(() => history.back());
    await app().waitForSelector('[data-testid="launch"]', { timeout: 10000 });
    await app().evaluate(() => history.back());
    await app().waitForSelector('[data-testid="planet-sol-venus-demo"]', { timeout: 10000 });

    // Run B: "Copy my results" and the feedback link.
    if (iframe) {
      await go('/');
      await app().waitForSelector('[data-testid="copy-results"]');
      // "Send feedback" appears only when the build was given VITE_FEEDBACK_URL.
      const feedback = await app().$('[data-testid="send-feedback"]');
      const wanted = Boolean(process.env.VITE_FEEDBACK_URL);
      expect(Boolean(feedback) === wanted, `feedback link shown: ${Boolean(feedback)}`);
      if (feedback) {
        const href = await feedback.getAttribute('href');
        expect(href === process.env.VITE_FEEDBACK_URL, `feedback link: ${href}`);
      }
      await app().click('[data-testid="copy-results"]');
      await page.waitForTimeout(400);
      const copied = (await app().$('[data-testid="results-copied"]'))
        ? await app().evaluate(() => navigator.clipboard.readText())
        : await app().inputValue('[data-testid="results-text"]');
      expect(copied.includes('playtest results'), `copied text: ${copied}`);
      expect(copied.includes('Mercury (training): completed'), `copied Mercury: ${copied}`);
      expect(/attempts [1-9]/.test(copied), `attempts counted: ${copied}`);
      console.log(`  "Copy my results" →\n${copied.replace(/^/gm, '    ')}`);
      await shot('copy-results');
    }

    // Every level opens and runs, from a save with everything completed.
    const save = await fullSave();
    await app().evaluate((data) => localStorage.setItem('space-mission:save', data), save);
    // Reload so the app reads the new save (hash navigation alone keeps the page in memory).
    await go('/');
    await app().evaluate(() => location.reload());
    await page.waitForTimeout(500);
    await app().waitForSelector('[data-testid="play"]', { timeout: 10000 });
    for (const id of LEVELS) {
      await go(`/play/${id}`);
      await app().waitForSelector('canvas', { timeout: 10000 });
      await page.waitForTimeout(1200);
      expect(
        !(await app().$('[data-testid="intro-name"]')),
        `${id} should be playable, not locked`,
      );
    }
    await shot('kepler90-b');

    // Deep Space Run (Earth is completed in this save): how-to card, a real run until the
    // first crash, results, "My best" on the title, the route survives a refresh.
    await go('/');
    await app().waitForSelector('[data-testid="endless"]:not([disabled])', { timeout: 8000 });
    await app().click('[data-testid="endless"]');
    await app().waitForSelector('[data-testid="endless-howto"]', { timeout: 8000 });
    await app().click('[data-testid="endless-howto"]');
    await app().waitForSelector('canvas', { timeout: 10000 });
    await app().click('canvas');
    expect(
      await app().evaluate(() => !('__SPACE_MISSION_ENDLESS__' in window)),
      'no Deep Space Run test hook in this build',
    );
    await page.keyboard.press('g'); // dev god mode: nothing in this build
    await page.waitForTimeout(2300);
    const runStart = Date.now();
    // Sweep up and down until something is hit (one life).
    for (let i = 0; i < 160 && !(await app().$('[data-testid="endless-results"]')); i++) {
      await page.keyboard.down('ArrowUp');
      await page.waitForTimeout(500 + (i % 3) * 150);
      await page.keyboard.up('ArrowUp');
      await page.waitForTimeout(700);
    }
    await app().waitForSelector('[data-testid="endless-results"]', { timeout: 10000 });
    const furthest = await text('[data-testid="endless-furthest"]');
    const endlessBest = await text('[data-testid="endless-best"]');
    expect(endlessBest.startsWith('My best:'), `endless best: ${endlessBest}`);
    expect(!(await app().$('.results-warning')), 'endless run saved without a warning');
    await shot('endless-results');
    console.log(
      `  Deep Space Run: crashed after ${((Date.now() - runStart) / 1000).toFixed(0)} s, furthest ${furthest.trim()}, "${endlessBest.trim()}"`,
    );
    await page.keyboard.press('Escape');
    await app().waitForSelector('[data-testid="endless-title-best"]', { timeout: 8000 });
    await go('/endless');
    await app().evaluate(() => location.reload());
    await app().waitForSelector('canvas', { timeout: 10000 });
    expect(!(await app().$('[data-testid="endless-howto"]')), 'the how-to card shows only once');
    if (iframe) {
      await go('/');
      await app().click('[data-testid="copy-results"]');
      await page.waitForTimeout(400);
      const copied = (await app().$('[data-testid="results-copied"]'))
        ? await app().evaluate(() => navigator.clipboard.readText())
        : await app().inputValue('[data-testid="results-text"]');
      expect(copied.includes('Deep Space Run: best score'), `copied endless best: ${copied}`);
    }
    expect(
      apiRequests.length <= maxApiRequests,
      `${apiRequests.length} API requests (max ${maxApiRequests}): ${apiRequests.slice(0, 5).join(', ')}`,
    );
    console.log(
      `${name}: all screens calm, Mercury played, ${LEVELS.length} levels opened, Deep Space Run played, ${apiRequests.length} API request(s)`,
    );
  } catch (error) {
    problems.push(`[smoke] ${error instanceof Error ? error.message : String(error)}`);
    await shot('failure').catch(() => undefined);
  } finally {
    await browser.close();
    server.close();
  }
  for (const p of problems) failures.push(`${name}: ${p}`);
}

if (only !== 'B') {
  const dir = path.join(root, 'apps/client/dist');
  if (!existsSync(path.join(dir, 'index.html'))) {
    console.error('No production build: run "npm run build" first.');
    process.exit(1);
  }
  // Each page load asks the server a few things once (/config, /auth/me, /health): about two
  // requests per level opened, plus the menus. The cap grows with the level count and still
  // catches any retry loop (one would add many requests per page). The dev-tools checks load
  // three more pages (/dev, a draft URL, the title), and the refresh checks 19 more, up to 3
  // requests each.
  await runCase({
    name: 'A-production-api-down',
    dir,
    prefix: '/',
    spa: true,
    iframe: false,
    hash: false,
    strict: false,
    // Deep Space Run adds 6 page loads (title twice, /endless locked, run, reload, title).
    maxApiRequests: 25 + 3 * (3 + 19 + 6) + 2 * LEVELS.length,
    onlineUi: true,
  });
}
if (only !== 'A') {
  const zip = (await import('node:fs'))
    .readdirSync(path.join(root, 'build/playtest'))
    .find((f) => f.endsWith('.zip'));
  if (!zip) {
    console.error('No playtest zip: run "npm run build:playtest" first.');
    process.exit(1);
  }
  const unpacked = await mkdtemp(path.join(os.tmpdir(), 'playtest-'));
  execFileSync('unzip', ['-q', path.join(root, 'build/playtest', zip), '-d', unpacked]);
  const html = await readFile(path.join(unpacked, 'index.html'), 'utf8');
  if (!html.includes('./assets/')) failures.push('B: index.html does not use relative asset paths');
  await runCase({
    name: 'B-playtest-zip-iframe',
    dir: unpacked,
    prefix: '/games/space-mission/',
    spa: false,
    iframe: true,
    hash: true,
    strict: true,
    maxApiRequests: 0,
    onlineUi: false,
  });
}

if (failures.length > 0) {
  console.error(`\n${failures.length} problem(s):\n${failures.join('\n')}`);
  process.exit(1);
}
console.log('Offline smoke OK: no console errors.');
