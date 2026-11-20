/**
 * Builds the playtest version of the game and packages it as a zip for a private itch.io page
 * (see docs/PLAYTEST.md):
 *   - a production build: no dev tools, no dev keys, no review mode;
 *   - progression locks ON; no online features (it never contacts a server);
 *   - relative asset paths and hash URLs, so it works from any subfolder or iframe;
 *   - a single index.html entry at the root of the zip;
 *   - "Copy my results" on the title screen, and "Send feedback" if VITE_FEEDBACK_URL is set.
 *
 * Usage: npm run build:playtest
 *        VITE_FEEDBACK_URL=https://forms.example/xyz npm run build:playtest
 * Output: build/playtest/game/ (the files) and build/playtest/<name>-playtest.zip
 */
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outRoot = path.join(root, 'build/playtest');
const gameDir = path.join(outRoot, 'game');

const run = (cmd, args, env = {}, cwd = root) =>
  execFileSync(cmd, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });

await rm(outRoot, { recursive: true, force: true });
run('npm', ['run', 'build', '-w', '@space-mission/shared']);
run(
  'npx',
  ['vite', 'build', '--outDir', gameDir, '--emptyOutDir'],
  {
    CLIENT_BASE: './',
    VITE_PROGRESSION_LOCKS_ENABLED: 'true',
    VITE_ONLINE_FEATURES: 'false',
    VITE_ROUTER: 'hash',
    VITE_PLAYTEST: 'true',
    VITE_FEEDBACK_URL: process.env.VITE_FEEDBACK_URL ?? '',
  },
  path.join(root, 'apps/client'),
);

async function list(dir) {
  const out = [];
  for (const name of await readdir(dir)) {
    const full = path.join(dir, name);
    if ((await stat(full)).isDirectory()) out.push(...(await list(full)));
    else out.push(full);
  }
  return out;
}

// ── Safety checks on the output ──
const files = await list(gameDir);
const html = await readFile(path.join(gameDir, 'index.html'), 'utf8');
const problems = [];
if (/(?:src|href)="\/(?!\/)/.test(html)) problems.push('index.html has absolute asset paths');
const forbidden = [
  'draft-combat', // Andromeda drafts
  '__SPACE_MISSION_DEBUG__', // debug hook
  'Tuning (dev)',
  'Unlock everything',
  'gravity override',
  'prototype-test',
];
for (const file of files.filter((f) => f.endsWith('.js'))) {
  const code = await readFile(file, 'utf8');
  for (const text of forbidden) {
    if (code.includes(text)) problems.push(`${path.basename(file)} contains dev text "${text}"`);
  }
  if (/fetch\(`?\/api/.test(code)) problems.push(`${path.basename(file)} calls /api directly`);
}
if (problems.length > 0) {
  console.error(`Playtest build failed its checks:\n${problems.join('\n')}`);
  process.exit(1);
}
run('node', ['scripts/check-size.mjs', gameDir]);
run('node', ['scripts/check-no-dev.mjs', gameDir]);

// ── Zip (store paths relative to the game folder; index.html at the root) ──
const name = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')).name;
const zipPath = path.join(outRoot, `${name}-playtest.zip`);
const entries = [];
const central = [];
let offset = 0;
const dosTime = (() => {
  const d = new Date();
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
})();
for (const file of files.sort()) {
  const data = await readFile(file);
  const nameBytes = Buffer.from(path.relative(gameDir, file).split(path.sep).join('/'));
  const compressed = deflateRawSync(data, { level: 9 });
  const crc = crc32(data);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0x0800, 6); // UTF-8 names
  local.writeUInt16LE(8, 8); // deflate
  local.writeUInt16LE(dosTime.time, 10);
  local.writeUInt16LE(dosTime.date, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(compressed.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(nameBytes.length, 26);
  local.writeUInt16LE(0, 28);
  entries.push(local, nameBytes, compressed);
  const header = Buffer.alloc(46);
  header.writeUInt32LE(0x02014b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(20, 6);
  header.writeUInt16LE(0x0800, 8);
  header.writeUInt16LE(8, 10);
  header.writeUInt16LE(dosTime.time, 12);
  header.writeUInt16LE(dosTime.date, 14);
  header.writeUInt32LE(crc, 16);
  header.writeUInt32LE(compressed.length, 20);
  header.writeUInt32LE(data.length, 24);
  header.writeUInt16LE(nameBytes.length, 28);
  header.writeUInt32LE(offset, 42);
  central.push(header, nameBytes);
  offset += local.length + nameBytes.length + compressed.length;
}
const centralSize = central.reduce((n, b) => n + b.length, 0);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(centralSize, 12);
end.writeUInt32LE(offset, 16);
await mkdir(outRoot, { recursive: true });
await writeFile(zipPath, Buffer.concat([...entries, ...central, end]));
console.log(`\nPlaytest build: ${path.relative(root, gameDir)}/`);
console.log(`Zip for itch.io: ${path.relative(root, zipPath)} (${files.length} files)`);
console.log(
  process.env.VITE_FEEDBACK_URL
    ? `"Send feedback" links to ${process.env.VITE_FEEDBACK_URL}`
    : 'No VITE_FEEDBACK_URL set: the "Send feedback" link is hidden.',
);
