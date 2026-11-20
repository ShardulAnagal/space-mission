// Fails if a built client contains any dev tool: the title's Dev tools button, the dev menu,
// the Andromeda drafts, the debug hook, the tuning panel, or a working debug key (G god mode,
// K skip to boss, H refill, ` debug overlay, 1–8 / 0 gravity override).
//
// Three checks per build folder:
//   1. no dev-only text anywhere in its JavaScript or HTML;
//   2. every dev method (godMode, skipToBoss, spawn, ...) is compiled to an empty body;
//   3. the keyboard bindings of every flight scene (the levels and Deep Space Run) are exactly
//      R, P and ESC (extracted from the bundle).
//
// Usage: node scripts/check-no-dev.mjs [buildDir ...]
//        (default: apps/client/dist, plus build/playtest/game when it exists)
import { existsSync } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const dirs =
  args.length > 0
    ? args.map((d) => path.resolve(d))
    : [path.join(root, 'apps/client/dist'), path.join(root, 'build/playtest/game')].filter(
        (d, i) => i === 0 || existsSync(d),
      );

/** Text that exists only inside dev-only code paths. */
export const FORBIDDEN_TEXT = [
  'dev-tools', // the title screen's Dev tools button (data-testid)
  'Dev tools',
  'Unlock everything', // dev menu
  'dev:unlock-all',
  'Andromeda draft',
  'draft-combat', // Andromeda draft level ids
  'Flight test',
  'prototype-test', // the Phase 1 test level
  '__SPACE_MISSION_DEBUG__', // debug hook
  '__SPACE_MISSION_ENDLESS__', // Deep Space Run test hook
  'Dev run (god mode', // Deep Space Run unsaved-run note
  'Tuning (dev)',
  'gravity override',
  'God mode',
  'god mode',
  'BACKTICK', // the debug overlay key
  'skipToBoss',
  '+scout',
];

/** Methods that must compile to `name(...){}` (their bodies sit behind import.meta.env.DEV). */
export const EMPTY_METHODS = [
  'devGodMode',
  'devSkipToBoss',
  'devSpawn',
  'devDamageBoss',
  'setGodMode',
  'forceBoss',
  'skipWavesBefore',
  'selectGravity',
  'toggleDebug',
];

/** Keys a player build may bind inside a level. */
export const ALLOWED_KEYS = ['ESC', 'P', 'R'];

async function list(dir) {
  const out = [];
  for (const name of await readdir(dir)) {
    const full = path.join(dir, name);
    if ((await stat(full)).isDirectory()) out.push(...(await list(full)));
    else out.push(full);
  }
  return out;
}

/**
 * Keys bound with a `keydown-${key}` helper, for every scene in this file that defines one
 * (levels and Deep Space Run); null if a helper can't be read.
 */
export function boundKeys(code) {
  const keys = new Set();
  let found = false;
  for (let at = code.indexOf('`keydown-${'); at >= 0; at = code.indexOf('`keydown-${', at + 1)) {
    const one = boundKeysAt(code, at);
    if (!one) return null;
    found = true;
    for (const key of one) keys.add(key);
  }
  return found ? [...keys].sort() : null;
}

function boundKeysAt(code, at) {
  // The helper is defined, then called once per key: helper(`KEY`, () => ...). Look a little
  // way past the helper for those calls (the scene's other methods follow soon after).
  const window = code.slice(at, at + 1500);
  const helper =
    /(?:let|const|var|,)\s*([\w$]+)=\([\w$]+,[\w$]+\)=>\{[\w$.]+\.on\(`keydown-\$\{/.exec(
      code.slice(Math.max(0, at - 200), at + 20),
    );
  if (!helper) return null;
  const name = helper[1].replace(/\$/g, '\\$');
  const keys = new Set();
  for (const m of window.matchAll(new RegExp(`(?<![\\w$.])${name}\\(\`([A-Z0-9_]+)\``, 'g'))) {
    keys.add(m[1]);
  }
  return [...keys].sort();
}

export async function checkBuild(dir) {
  const problems = [];
  if (!existsSync(path.join(dir, 'index.html'))) return [`${dir}: no index.html (build first)`];
  const files = (await list(dir)).filter((f) => /\.(js|html)$/.test(f));
  let keysChecked = false;
  const seenMethods = new Set();
  for (const file of files) {
    const code = await readFile(file, 'utf8');
    const rel = path.relative(root, file);
    // The Phaser vendor chunk has its own key-code table (BACKTICK, ...): engine text, not ours.
    const vendor = path.basename(file).startsWith('phaser-');
    for (const text of vendor ? [] : FORBIDDEN_TEXT) {
      if (code.includes(text)) problems.push(`${rel} contains dev-only text "${text}"`);
    }
    for (const method of EMPTY_METHODS) {
      for (const m of code.matchAll(new RegExp(`[;}]${method}\\(([\\w$,]*)\\)\\{(.?)`, 'g'))) {
        seenMethods.add(method);
        if (m[2] !== '}') problems.push(`${rel}: dev method ${method}() has a body in this build`);
      }
    }
    if (file.endsWith('.js') && code.includes('`keydown-${')) {
      const keys = boundKeys(code);
      if (!keys) {
        problems.push(`${rel}: could not find the level key bindings (update check-no-dev.mjs)`);
        continue;
      }
      keysChecked = true;
      const extra = keys.filter((k) => !ALLOWED_KEYS.includes(k));
      if (extra.length > 0) problems.push(`${rel}: debug keys bound in this build: ${extra}`);
      if (keys.length === 0) problems.push(`${rel}: no level keys found (update check-no-dev.mjs)`);
    }
  }
  if (!keysChecked) problems.push(`${dir}: level key bindings not found in any script`);
  for (const method of EMPTY_METHODS) {
    if (!seenMethods.has(method)) {
      problems.push(`${dir}: method ${method}() not found (renamed? update check-no-dev.mjs)`);
    }
  }
  return problems;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  let failed = false;
  for (const dir of dirs) {
    const problems = await checkBuild(dir);
    if (problems.length > 0) {
      failed = true;
      console.error(`✗ ${path.relative(root, dir)}:\n  ${problems.join('\n  ')}`);
    } else {
      console.log(`✓ ${path.relative(root, dir)}: no dev tools, keys bound: ${ALLOWED_KEYS}`);
    }
  }
  if (failed) process.exit(1);
}
