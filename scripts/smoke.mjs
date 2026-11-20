// Browser smoke test: drives the client in the locally installed Google Chrome (via playwright-core,
// no browser download), fails on any console error or warning, and saves screenshots.
//
// Usage: node scripts/smoke.mjs [--url http://localhost:5173] [--out ./smoke-output] [--play]
//   (no flag)  loads the title screen only.
//   --play     clicks through title > galaxy > Solar System > Mercury demo > play > results >
//              back to map as a guest; creates an account (guest progress carries over); plays
//              Venus; checks the leaderboard; logs out and back in; plays every Milky Way level
//              briefly (no weapon anywhere); crashes after a checkpoint and checks the respawn;
//              runs the combat checks on the Andromeda drafts from the dev menu; then exercises
//              the dev tools.
//              Works in both progression modes: it asks the server (GET /api/config) whether
//              review mode is on (PROGRESSION_LOCKS_ENABLED=false) and checks the maps accordingly.
// Needs `npm run dev` running with the database up (`npm run db:up`), since accounts are real.
// The smoke_* account it creates is deleted again at the end, even when a check fails.
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
// Every playable stage, in play order, from the shared catalogue (built by `npm run build`).
import { getMvpPlanets } from '../packages/shared/dist/index.js';

const PLAYABLE = getMvpPlanets().map((planet) => planet.id);

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const url = option('--url', 'http://localhost:5173').replace(/\/$/, '');
const outDir = path.resolve(option('--out', 'smoke-output'));
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
// A fresh context = empty localStorage, so the run starts as a brand-new guest.
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();

const problems = [];
page.on('console', (msg) => {
  if (msg.type() === 'error' || msg.type() === 'warning') {
    problems.push(`[console.${msg.type()}] ${msg.text()}`);
  }
});
page.on('pageerror', (err) => problems.push(`[pageerror] ${err.message}`));

const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const expect = (condition, message) => {
  if (!condition) throw new Error(message);
};
const debug = () => page.evaluate(() => window.__SPACE_MISSION_DEBUG__.snapshot());
const waitForGame = () =>
  page.waitForFunction(() => window.__SPACE_MISSION_DEBUG__?.ready === true, null, {
    timeout: 10000,
  });
const waitForStatus = (status) =>
  page.waitForFunction((s) => window.__SPACE_MISSION_DEBUG__?.snapshot().status === s, status, {
    timeout: 10000,
  });
const pathname = () => new URL(page.url()).pathname;

/**
 * Plays the current level "for real" as far as the rules go: collects every coin via the dev
 * teleport, waits until the run is slower than the level's minimum plausible time (the server
 * rejects faster runs), then crosses the finish gate.
 */
async function finishLevel() {
  await waitForStatus('playing');
  const layout = await page.evaluate(() => window.__SPACE_MISSION_DEBUG__.layout());
  for (const coin of layout.coins) {
    await page.evaluate(
      ([x, y]) => window.__SPACE_MISSION_DEBUG__.teleport(x, y),
      [coin.x, coin.y],
    );
    await page.waitForTimeout(120);
  }
  const collected = await debug();
  expect(collected.coins === layout.coins.length, `collected ${collected.coins} coins`);
  await page.waitForFunction(
    (ms) => window.__SPACE_MISSION_DEBUG__.snapshot().elapsedMs > ms,
    layout.minPlausibleTimeSeconds * 1000 + 300,
    { timeout: 20000 },
  );
  await page.evaluate(
    (x) => window.__SPACE_MISSION_DEBUG__.teleport(x, 450),
    layout.finish.x + layout.finish.width / 2,
  );
  await page.waitForSelector('[data-testid="results"][data-outcome="complete"]', { timeout: 5000 });
  await page.waitForTimeout(1200); // let the animations play
  return layout;
}

/**
 * The once-per-save "Milky Way complete" celebration, checked as a guest with the server cut off
 * (every /api/ request fails): a save with every stage but Kepler-90 h completed, then a real
 * finish of h (coins by teleport, slower than its minimum time) shows the celebration once; the
 * save remembers it, so finishing h again goes straight to the results.
 */
async function milkyWayComplete() {
  const { getLevel, getPlanetById } = await import('../packages/shared/dist/index.js');
  const context2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context2.route('**/api/**', (route) => route.abort());
  const p = await context2.newPage();
  p.on('console', (msg) => {
    if (msg.type() !== 'error' && msg.type() !== 'warning') return;
    const where = msg.location()?.url ?? '';
    // The server is cut off on purpose: the browser's own failed-request lines are expected.
    if (msg.text().startsWith('Failed to load resource') && where.includes('/api/')) return;
    problems.push(`[offline guest console.${msg.type()}] ${msg.text()}`);
  });
  p.on('pageerror', (err) => problems.push(`[offline guest pageerror] ${err.message}`));
  const levels = {};
  for (const id of PLAYABLE.filter((levelId) => levelId !== 'kepler90-h')) {
    const level = getLevel(id);
    levels[id] = {
      bestStars: getPlanetById(id).isDemo ? 0 : 3,
      bestTimeMs: level.parTimeSeconds * 1000 - 500,
      bestCoins: level.coins.length,
      bestScore: level.coins.length * 100,
      completions: 1,
    };
  }
  const now = new Date().toISOString();
  const save = JSON.stringify({
    version: 2,
    guestId: '2b6c1e3a-5d4f-4a7b-9c8d-1e2f3a4b5c6d',
    createdAt: now,
    updatedAt: now,
    progress: { levels },
  });
  await p.goto(`${url}/`, { waitUntil: 'networkidle' });
  await p.evaluate((data) => localStorage.setItem('space-mission:save', data), save);
  const finishFinale = async () => {
    await p.goto(`${url}/play/kepler90-h`, { waitUntil: 'networkidle' });
    await p.waitForFunction(
      () => window.__SPACE_MISSION_DEBUG__?.snapshot().status === 'playing',
      null,
      { timeout: 15000 },
    );
    const layout = await p.evaluate(() => window.__SPACE_MISSION_DEBUG__.layout());
    for (const coin of layout.coins) {
      await p.evaluate(([x, y]) => window.__SPACE_MISSION_DEBUG__.teleport(x, y), [coin.x, coin.y]);
      await p.waitForTimeout(120);
    }
    await p.waitForFunction(
      (ms) => window.__SPACE_MISSION_DEBUG__.snapshot().elapsedMs > ms,
      layout.minPlausibleTimeSeconds * 1000 + 300,
      { timeout: 25000 },
    );
    await p.evaluate(
      (x) => window.__SPACE_MISSION_DEBUG__.teleport(x, 450),
      layout.finish.x + layout.finish.width / 2,
    );
  };
  await finishFinale();
  const celebration = await p.waitForSelector('[data-testid="milky-way-complete"]', {
    timeout: 8000,
  });
  const text = await celebration.innerText();
  expect(text.includes('Milky Way complete!'), 'celebration title');
  expect(text.includes('90 / 90 stars'), `celebration stars: ${text}`);
  expect(text.includes('From Earth'), 'celebration journey line');
  expect(
    text.includes('Weapons unlock in the next galaxy. Coming soon.'),
    'celebration Andromeda teaser',
  );
  await p.waitForTimeout(1600); // let the chime play
  await p.screenshot({ path: path.join(outDir, 'milky-way-complete.png') });
  await p.keyboard.press('Enter');
  await p.waitForSelector('[data-testid="results"][data-outcome="complete"]', { timeout: 5000 });
  const saved = await p.evaluate(() => localStorage.getItem('space-mission:save'));
  expect(saved?.includes('"kepler90-h"'), 'the finale was not saved locally');
  // Remembered: a second finish of the finale shows the results, not the celebration.
  await finishFinale();
  await p.waitForSelector('[data-testid="results"][data-outcome="complete"]', { timeout: 8000 });
  expect(
    !(await p.$('[data-testid="milky-way-complete"]')),
    'the celebration must show only once per save',
  );
  await context2.close();
  console.log('Milky Way complete: shown once for an offline guest (90 / 90 stars), remembered');
}

async function fillAuth(path, username, password) {
  await page.goto(`${url}${path}`, { waitUntil: 'networkidle' });
  await page.fill('[data-testid="auth-username"]', username);
  await page.fill('[data-testid="auth-password"]', password);
  await page.click('[data-testid="auth-submit"]');
  await page.waitForURL('**/galaxy', { timeout: 10000 });
}

/** The smoke_* account this run creates; deleted again at the end (even after a failure). */
let smokeAccount = null;

/** Deletes the smoke account through the API (logs in first, in case the session is gone). */
async function deleteSmokeAccount() {
  if (!smokeAccount) return;
  const status = await page
    .evaluate(async ({ username, password }) => {
      const headers = { 'content-type': 'application/json' };
      await fetch('/api/auth/login', {
        method: 'POST',
        headers,
        body: JSON.stringify({ username, password }),
      });
      const response = await fetch('/api/auth/account', {
        method: 'DELETE',
        headers,
        body: JSON.stringify({ password }),
      });
      return response.status;
    }, smokeAccount)
    .catch((error) => String(error));
  if (status === 204) console.log(`account ${smokeAccount.username} deleted again`);
  else problems.push(`[smoke] could not delete ${smokeAccount.username}: ${status}`);
}

try {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="play"]', { timeout: 10000 });
  await page.waitForTimeout(800);
  await shot('title');
  console.log('title screen OK');

  if (flag('--play')) {
    // ── Which progression mode is the server in? ──
    const serverConfig = await page.evaluate(() => fetch('/api/config').then((r) => r.json()));
    const review = serverConfig.progressionLocksEnabled === false;
    console.log(`progression locks ${review ? 'OFF (review mode)' : 'ON'}`);

    // ── Title > galaxy > Solar System ──
    await page.click('[data-testid="play"]');
    await page.waitForSelector('[data-testid="system-sol"]');
    expect(pathname() === '/galaxy', `expected /galaxy, got ${pathname()}`);
    const status = (id) => page.getAttribute(`[data-testid="planet-${id}"]`, 'data-status');
    const systemIds = ['sol', 'hr8799', '55cnc', 'trappist1', 'kepler90'];
    const lockedSystems = [];
    for (const id of systemIds) {
      if ((await page.getAttribute(`[data-testid="system-${id}"]`, 'data-locked')) === 'true') {
        lockedSystems.push(id);
      }
    }
    const banner = await page.$('[data-testid="review-banner"]');
    expect(
      !(await page.$('[data-testid="locks-mismatch"]')),
      'client and server lock settings differ',
    );
    if (review) {
      expect(banner !== null, 'review mode: the galaxy map should show the review banner');
      expect(
        (await banner.innerText()) === 'Review mode: all levels unlocked',
        'review banner text',
      );
      expect(lockedSystems.length === 0, `review mode: locked systems ${lockedSystems}`);
      await shot('galaxy-review');
      // Every system map: every playable level open, everything else "coming soon".
      const mvp = new Set(PLAYABLE);
      let open = 0;
      for (const id of systemIds) {
        await page.goto(`${url}/system/${id}`, { waitUntil: 'networkidle' });
        await page.waitForSelector('[data-testid^="planet-"]');
        const planets = await page.$$eval('[data-testid^="planet-"]', (els) =>
          els.map((el) => [el.dataset.testid.slice('planet-'.length), el.dataset.status]),
        );
        for (const [planet, state] of planets) {
          const want = mvp.has(planet) ? 'unlocked' : 'coming-soon';
          expect(state === want, `review mode: ${planet} is ${state}, expected ${want}`);
          if (mvp.has(planet)) open += 1;
        }
        if (id === 'kepler90') await shot('system-review-kepler90');
      }
      expect(open === mvp.size, `review mode: ${open} of ${mvp.size} playable levels on the maps`);
      expect(mvp.size === 32, `the whole Milky Way should be playable (${mvp.size} of 32 stages)`);
      for (const id of systemIds) {
        await page.goto(`${url}/system/${id}`, { waitUntil: 'networkidle' });
        await page.waitForSelector('[data-testid^="planet-"]');
        const soon = await page.$$('[data-status="coming-soon"]');
        expect(soon.length === 0, `${id}: ${soon.length} planet(s) still "coming soon"`);
        expect(
          !(await page.textContent('.map-hint'))?.includes('Coming soon'),
          `${id}: the map still mentions "Coming soon"`,
        );
      }
      console.log('all 32 Milky Way stages playable; no "Coming soon" left on any map');
      await page.goto(`${url}/galaxy`, { waitUntil: 'networkidle' });
      await page.waitForSelector('[data-testid="system-sol"]');
    } else {
      expect(banner === null, 'normal mode: no review banner');
      expect(
        lockedSystems.join() === 'hr8799,55cnc,trappist1,kepler90',
        `only the Solar System should start open (locked: ${lockedSystems})`,
      );
    }
    // ── Andromeda teaser: shown after Kepler-90, locked, not clickable ──
    const teaser = await page.$('[data-testid="andromeda-teaser"]');
    expect(teaser !== null, 'the galaxy map should show the Andromeda teaser');
    const teaserText = await teaser.innerText();
    expect(
      teaserText.includes('Andromeda: coming soon') && teaserText.includes('Weapons unlock'),
      `teaser text: ${teaserText}`,
    );
    const teaserTag = await teaser.evaluate((el) => [el.tagName, el.querySelector('button, a')]);
    expect(teaserTag[0] !== 'BUTTON' && teaserTag[1] === null, 'the teaser must not be clickable');
    await teaser.click({ force: true });
    await page.waitForTimeout(300);
    expect(pathname() === '/galaxy', 'clicking the teaser must not navigate');
    await shot('galaxy');
    console.log('Andromeda teaser shown, not clickable');
    await page.click('[data-testid="system-sol"]');
    await page.waitForSelector('[data-testid="planet-sol-mercury-demo"]');
    expect(pathname() === '/system/sol', `expected /system/sol, got ${pathname()}`);
    expect((await status('sol-mercury-demo')) === 'unlocked', 'Mercury demo should be unlocked');
    expect(
      (await status('sol-venus-demo')) === (review ? 'unlocked' : 'locked'),
      `Venus demo should start ${review ? 'unlocked (review mode)' : 'locked'}`,
    );
    await shot('system');
    console.log(
      `galaxy and system maps OK${review ? `: review banner, all ${PLAYABLE.length} levels open` : ''}`,
    );

    // ── Mercury demo: intro, countdown, play, results ──
    await page.click('[data-testid="planet-sol-mercury-demo"]');
    await page.waitForSelector('[data-testid="intro-name"]');
    expect((await page.innerText('[data-testid="intro-name"]')) === 'Mercury', 'intro name');
    await shot('intro');
    await page.keyboard.press('Enter'); // keyboard launch
    await waitForGame();
    expect(pathname() === '/play/sol-mercury-demo', `expected play URL, got ${pathname()}`);
    const counting = await debug();
    expect(counting.status === 'countdown', `expected countdown, got ${counting.status}`);
    await page.waitForTimeout(400);
    await shot('countdown');

    // ── The tutorial: each step appears only after the previous one is done ──
    await waitForStatus('playing');
    const promptNow = async () => (await debug()).prompt ?? '';
    const waitForPrompt = (fragment) =>
      page.waitForFunction(
        (f) => (window.__SPACE_MISSION_DEBUG__.snapshot().prompt ?? '').includes(f),
        fragment,
        { timeout: 5000 },
      );
    await waitForPrompt('to fly upwards');
    await shot('tutorial-thrust');
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(700);
    await page.keyboard.up('ArrowUp');
    await waitForPrompt('steer right');
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(600);
    await page.keyboard.up('ArrowRight');
    await waitForPrompt('collect it');
    await shot('tutorial-coin');
    const first = (await page.evaluate(() => window.__SPACE_MISSION_DEBUG__.layout())).coins[0];
    await page.evaluate(
      ([x, y]) => window.__SPACE_MISSION_DEBUG__.teleport(x, y),
      [first.x, first.y],
    );
    await page.waitForFunction(
      () => !(window.__SPACE_MISSION_DEBUG__.snapshot().prompt ?? '').includes('collect it'),
      null,
      { timeout: 5000 },
    );
    console.log(`tutorial steps appeared in order (now: "${await promptNow()}")`);
    const layout = await finishLevel();
    const coinsText = await page.innerText('[data-testid="results-coins"]');
    expect(coinsText.startsWith(`${layout.coins.length} / ${layout.coins.length}`), coinsText);
    await shot('results');
    console.log('Mercury demo played and completed');

    // ── Back to map: Venus is unlocked and the result is saved ──
    await page.click('[data-testid="back-to-map"]');
    await page.waitForSelector('[data-testid="planet-sol-venus-demo"]');
    expect(pathname() === '/system/sol', `expected /system/sol, got ${pathname()}`);
    expect((await status('sol-mercury-demo')) === 'completed', 'Mercury should be completed');
    expect((await status('sol-venus-demo')) === 'unlocked', 'Venus should now be unlocked');
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="planet-sol-venus-demo"]');
    expect((await status('sol-venus-demo')) === 'unlocked', 'progress should survive a reload');
    await shot('system-after');
    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-testid="system-sol"]');
    expect(pathname() === '/galaxy', 'Esc on the system map should go to the galaxy');
    const guestWallet = await page.innerText('[data-testid="wallet"]');
    expect(guestWallet.includes(String(layout.coins.length)), `guest wallet shows ${guestWallet}`);
    console.log('back to map, unlock, wallet and save OK');

    // ── Create an account: guest progress carries over ──
    const username = `smoke_${Date.now().toString(36)}`.slice(0, 20);
    const password = 'smoke test password';
    await fillAuth('/register', username, password);
    smokeAccount = { username, password };
    const notice = await page.innerText('[data-testid="save-notice"]');
    expect(notice.includes('1 level'), `merge notice: ${notice}`);
    await page.click('[data-testid="system-sol"]');
    await page.waitForSelector('[data-testid="planet-sol-venus-demo"]');
    expect((await status('sol-mercury-demo')) === 'completed', 'Mercury should carry over');
    expect(
      (await status('sol-venus-demo')) === 'unlocked',
      'Venus should be unlocked on the account',
    );
    await shot('account-system');
    console.log(`account ${username} created; guest progress merged`);

    // ── Play Venus as the account, then check the leaderboard ──
    await page.click('[data-testid="planet-sol-venus-demo"]');
    await page.waitForSelector('[data-testid="launch"]');
    await page.click('[data-testid="launch"]');
    await waitForGame();
    await finishLevel();
    const banked = await page.innerText('[data-testid="coins-banked"]');
    expect(banked.includes('banked'), `coins banked: ${banked}`);
    await page.click('[data-testid="results-leaderboard-tab"]');
    await page.waitForSelector('[data-testid="leaderboard-own"]');
    await page.waitForFunction(
      (name) => document.querySelector('[data-testid="leaderboard"]')?.textContent?.includes(name),
      username,
      { timeout: 5000 },
    );
    const own = await page.innerText('[data-testid="leaderboard-own"]');
    expect(own.startsWith('Your rank: #'), `own rank: ${own}`);
    await shot('results-leaderboard');
    await page.goto(`${url}/leaderboards`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="leaderboard"]');
    await shot('global-leaderboard');
    console.log('Venus played on the account; leaderboard shows the player');

    // ── Log out: back to a fresh guest ──
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.click('[data-testid="logout"]');
    await page.waitForSelector('[data-testid="login-link"]');
    await page.goto(`${url}/system/sol`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="planet-sol-mercury-demo"]');
    expect((await status('sol-mercury-demo')) === 'unlocked', 'logout should start a fresh guest');

    // ── Log back in: progress is there ──
    await fillAuth('/login', username.toUpperCase(), password);
    await page.click('[data-testid="system-sol"]');
    await page.waitForSelector('[data-testid="planet-sol-earth"]');
    expect(
      (await status('sol-venus-demo')) === 'completed',
      'Venus should be saved on the account',
    );
    expect((await status('sol-earth')) === 'unlocked', 'Earth should be unlocked on the account');
    await page.goto(url, { waitUntil: 'networkidle' });
    expect((await page.innerText('[data-testid="account-name"]')) === username, 'account name');
    await shot('title-account');
    console.log('logout and login OK');

    // ── Every Milky Way level plays without console errors, and none has a weapon ──
    const milkyWay = PLAYABLE;
    for (const id of milkyWay) {
      await page.goto(`${url}/play/${id}?dev=1`, { waitUntil: 'networkidle' });
      await waitForGame();
      await waitForStatus('playing');
      // Start from the first checkpoint: level validation guarantees it is a safe spot.
      const { checkpoints } = await page.evaluate(() => window.__SPACE_MISSION_DEBUG__.layout());
      const cp = checkpoints[0];
      await page.evaluate(([x, y]) => window.__SPACE_MISSION_DEBUG__.teleport(x, y), [cp.x, cp.y]);
      await page.keyboard.down('KeyX'); // no weapon: firing must do nothing
      await page.keyboard.down('ArrowRight');
      await page.waitForTimeout(900);
      await page.keyboard.up('ArrowRight');
      await page.keyboard.up('KeyX');
      const snap = await debug();
      expect(snap.combat === null, `${id}: Milky Way levels must have no combat`);
      expect(snap.status === 'playing', `${id}: expected to keep playing, got ${snap.status}`);
      await shot(`level-${id}`);
    }
    console.log(`all ${milkyWay.length} Milky Way levels played; no weapon in any of them`);

    // ── Dev god mode in a Solar System level: no crash, and the result is not saved ──
    await page.goto(`${url}/play/sol-earth?dev=1`, { waitUntil: 'networkidle' });
    await waitForGame();
    await waitForStatus('playing');
    await page.keyboard.press('KeyG');
    await page.evaluate(() => window.__SPACE_MISSION_DEBUG__.teleport(3950, 420)); // into a rock
    await page.waitForTimeout(1200);
    expect((await debug()).status === 'playing', 'god mode: the rock must not crash the ship');
    await shot('god-mode');
    await finishLevel();
    const note = await page.innerText('[data-testid="results"] .results-warning');
    expect(note.includes('god mode was on'), `god mode results note: ${note}`);
    await page.goto(`${url}/system/sol`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="planet-sol-earth"]');
    expect((await status('sol-earth')) === 'unlocked', 'a god mode run must not be saved');
    console.log('god mode: Solar level survived a rock; result not saved');

    // ── Checkpoints: crash after a checkpoint, respawn there with the coins kept ──
    await page.goto(`${url}/play/sol-earth?dev=1`, { waitUntil: 'networkidle' });
    await waitForGame();
    await waitForStatus('playing');
    const earthLayout = await page.evaluate(() => window.__SPACE_MISSION_DEBUG__.layout());
    const teleport = (x, y) =>
      page.evaluate(([px, py]) => window.__SPACE_MISSION_DEBUG__.teleport(px, py), [x, y]);
    // Collect two coins, then fly past the second checkpoint.
    for (const coin of earthLayout.coins.slice(0, 2)) {
      await teleport(coin.x, coin.y);
      await page.waitForTimeout(150);
    }
    const cp2 = earthLayout.checkpoints[1];
    await teleport(cp2.x + 60, cp2.y);
    await page.waitForTimeout(400);
    const beforeCrash = await debug();
    expect(beforeCrash.coins === 2, `expected 2 coins before the crash, got ${beforeCrash.coins}`);
    const rock = earthLayout.asteroids.find((a) => a.id === 'a1');
    await teleport(rock.x, rock.y); // straight into a rock past the checkpoint
    await page.waitForFunction(() => window.__SPACE_MISSION_DEBUG__.snapshot().respawning, null, {
      timeout: 3000,
    });
    await shot('checkpoint-crash');
    await page.waitForFunction(
      () => {
        const s = window.__SPACE_MISSION_DEBUG__.snapshot();
        return !s.respawning && s.crashes === 1;
      },
      null,
      { timeout: 4000 },
    );
    const respawned = await debug();
    expect(respawned.status === 'playing', `after a crash the run continues (${respawned.status})`);
    expect(
      Math.abs(respawned.x - cp2.x) < 40,
      `respawned at x=${respawned.x.toFixed(0)}, checkpoint at ${cp2.x}`,
    );
    expect(respawned.invulnerable, 'the ship should blink (invulnerable) after the respawn');
    expect(respawned.coins === 2, `coins kept through the crash: ${respawned.coins}`);
    expect(respawned.elapsedMs > beforeCrash.elapsedMs + 900, 'the timer keeps running');
    await shot('checkpoint-respawn');
    // Finish with that crash on record: crashes shown, and the hint says what is missing.
    await finishLevel();
    const crashesText = await page.innerText('[data-testid="results-crashes"]');
    expect(crashesText.startsWith('1'), `results crashes: ${crashesText}`);
    const hint = await page.innerText('[data-testid="results"] .results-hint');
    expect(hint.includes('Finish without crashing for ★★★'), `results hint: ${hint}`);
    const resultsText = await page.innerText('[data-testid="results"]');
    if (review) {
      expect(!resultsText.includes('unlocked'), 'review mode: no "unlocked" messages on results');
    }
    await shot('results-crash');
    console.log('checkpoint respawn: back at the checkpoint, coins kept, crash counted and shown');

    // ── Andromeda drafts (dev menu): fire, break a rock, take a hit ──
    await page.goto(`${url}/dev`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="andromeda-drafts"]');
    const draftsHeading = await page.innerText('[data-testid="andromeda-drafts"] h2');
    expect(
      draftsHeading === 'Andromeda drafts (combat, dev only, not saved)',
      `drafts heading: ${draftsHeading}`,
    );
    await shot('dev-menu-drafts');
    const combatChecks = [
      { id: 'draft-combat-hr8799-e', target: [1000, 790], metal: [3000, 230] },
      { id: 'draft-combat-55cnc-e', target: [1650, 320], metal: [2700, 250] },
      { id: 'draft-combat-trappist1-b', target: [1050, 600], metal: [2000, 280] },
      { id: 'draft-combat-kepler90-b', target: [950, 550], metal: [2700, 600] },
    ];
    for (const { id, target, metal } of combatChecks) {
      await page.goto(`${url}/dev`, { waitUntil: 'networkidle' });
      await page.click(`[data-testid="dev-play-${id}"]`);
      await waitForGame();
      await waitForStatus('playing');
      expect(pathname() === `/play/${id}`, `draft URL: ${pathname()}`);
      await page.keyboard.down('KeyX');
      // Hold position level with the target while firing (gravity would pull the ship down).
      for (let i = 0; i < 24; i++) {
        await page.evaluate(([x, y]) => window.__SPACE_MISSION_DEBUG__.teleport(x, y), target);
        await page.waitForTimeout(100);
      }
      await page.keyboard.up('KeyX');
      const fired = (await debug()).combat;
      expect(fired !== null, `${id}: drafts must have combat`);
      expect(fired.shotsFired > 0, `${id}: no shots fired`);
      expect(fired.rocksDestroyed >= 1, `${id}: no rock destroyed`);
      await shot(`combat-${id}`);
      await page.evaluate(([x, y]) => window.__SPACE_MISSION_DEBUG__.teleport(x, y), metal);
      await page.waitForFunction(
        () => window.__SPACE_MISSION_DEBUG__.snapshot().combat.hitsTaken >= 1,
        null,
        {
          timeout: 3000,
        },
      );
      const hit = (await debug()).combat;
      expect(hit.shield === false || hit.hull < 3, `${id}: the hit did no damage`);
    }
    console.log('all 4 Andromeda drafts: fired, broke a rock, took a hit');

    // ── The draft mini-boss: the gate opens only when it is destroyed ──
    await page.goto(`${url}/play/draft-combat-kepler90-b`, { waitUntil: 'networkidle' });
    await waitForGame();
    await waitForStatus('playing');
    await page.evaluate(() => {
      window.__SPACE_MISSION_DEBUG__.godMode(true);
      window.__SPACE_MISSION_DEBUG__.skipToBoss();
    });
    await page.waitForFunction(
      () => window.__SPACE_MISSION_DEBUG__.snapshot().combat.bossAlive,
      null,
      {
        timeout: 5000,
      },
    );
    expect((await debug()).combat.gateLocked, 'the gate must be locked while the boss lives');
    await page.waitForTimeout(2500); // let it fly in
    await page.keyboard.down('KeyX');
    await page.waitForTimeout(1500);
    await page.keyboard.up('KeyX');
    await shot('boss');
    await page.evaluate(() => window.__SPACE_MISSION_DEBUG__.damageBoss(100));
    await page.waitForFunction(
      () => !window.__SPACE_MISSION_DEBUG__.snapshot().combat.gateLocked,
      null,
      {
        timeout: 5000,
      },
    );
    const afterBoss = (await debug()).combat;
    expect(afterBoss.enemiesDestroyed >= 1 && !afterBoss.bossAlive, 'the boss should be destroyed');
    await page.waitForTimeout(800);
    await shot('gate-open');
    // A draft run is never saved, even after the boss: finish and check the note.
    const draftLayout = await page.evaluate(() => window.__SPACE_MISSION_DEBUG__.layout());
    await page.evaluate(
      (x) => window.__SPACE_MISSION_DEBUG__.teleport(x, 450),
      draftLayout.finish.x + draftLayout.finish.width / 2,
    );
    await page.waitForSelector('[data-testid="results"][data-outcome="complete"]', {
      timeout: 5000,
    });
    const draftNote = await page.innerText('[data-testid="results"]');
    expect(draftNote.includes('not saved'), `draft results must say not saved: ${draftNote}`);
    console.log('draft mini-boss destroyed; warp gate opened; draft run not saved');

    // ── Dev tools on the Phase 1 test level ──
    await page.goto(`${url}/dev`, { waitUntil: 'networkidle' });
    await page.click('[data-testid="dev-play-test"]');
    await waitForGame();
    await waitForStatus('playing');
    const before = await debug();
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(900);
    await page.keyboard.up('ArrowUp');
    await page.waitForTimeout(700);
    await page.keyboard.up('ArrowRight');
    const after = await debug();
    expect(after.x > before.x + 100, 'ship did not move right');
    expect(after.cameraScrollX > before.cameraScrollX, 'camera did not follow');

    await page.keyboard.press('Backquote');
    await page.waitForTimeout(300);
    await shot('debug');
    await page.keyboard.press('Backquote');
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(300);
    expect((await debug()).status === 'paused', 'P should pause');
    await shot('paused');
    await page.keyboard.press('KeyP');

    await page.keyboard.press('Digit5'); // Jupiter gravity override (restarts the level)
    await page.waitForTimeout(400);
    expect((await debug()).planet === 'Jupiter', 'key 5 should select Jupiter gravity');
    await page.keyboard.press('Digit0'); // back to the level's own gravity
    await page.waitForTimeout(400);
    expect((await debug()).planet === 'Earth', 'key 0 should restore Earth gravity');

    await waitForStatus('playing');
    await page.evaluate(() => window.__SPACE_MISSION_DEBUG__.teleport(1750, 460)); // coin c05
    await page.waitForTimeout(200);
    expect((await debug()).coins === 1, 'expected 1 coin');
    await page.evaluate(() => window.__SPACE_MISSION_DEBUG__.teleport(1750, 220)); // asteroid a1
    // No checkpoints on the test level: the crash respawns the ship at the start.
    await page.waitForFunction(
      () => window.__SPACE_MISSION_DEBUG__.snapshot().crashes === 1,
      null,
      {
        timeout: 5000,
      },
    );
    await page.waitForFunction(() => !window.__SPACE_MISSION_DEBUG__.snapshot().respawning, null, {
      timeout: 5000,
    });
    const atStart = await debug();
    expect(atStart.x < 260 && atStart.coins === 1, `respawn at the start with the coin kept`);
    await shot('crashed');
    await page.keyboard.press('KeyR'); // R restarts the whole level from scratch
    await waitForStatus('countdown'); // Phaser restarts the scene on its next frame
    const retried = await debug();
    expect(
      retried.status === 'countdown' && retried.coins === 0 && retried.crashes === 0,
      'R did not restart the level',
    );

    await page.click('text=Tuning (dev)');
    const thrust = page.locator('.tuning-row', { hasText: 'Thrust' }).locator('input');
    await thrust.fill('3000');
    await page.waitForTimeout(200);
    const shown = await page
      .locator('.tuning-row', { hasText: 'Thrust' })
      .locator('output')
      .innerText();
    expect(shown === '3000', `tuning slider did not update (shows ${shown})`);
    await shot('tuning');
    console.log('dev tools OK (debug, pause, gravity override, crash and respawn, R, tuning)');
    // Milky Way complete: a guest, offline, finishes Kepler-90 h for the first time.
    await milkyWayComplete();
    console.log(`screenshots -> ${outDir}`);
  }
} catch (error) {
  problems.push(`[smoke] ${error instanceof Error ? error.message : String(error)}`);
  await shot('failure').catch(() => undefined);
} finally {
  await deleteSmokeAccount();
  await browser.close();
}

if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s):\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('No console errors or warnings.');
