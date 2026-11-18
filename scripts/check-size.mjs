/**
 * Size budget for the production client build (apps/client/dist, or a folder given as the
 * first argument). The "initial download" is everything needed to reach the title screen and
 * play the first level: index.html, the entry script, its stylesheet, and every chunk it
 * preloads or imports statically. Lazy chunks are counted only in the total.
 *
 * Fails (exit 1) if the initial download exceeds BUDGET_BYTES uncompressed.
 * Run after a build: npm run check:size   (part of npm run check, which builds first)
 */
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const BUDGET_BYTES = 8 * 1024 * 1024;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.resolve(process.argv[2] ?? path.join(root, 'apps/client/dist'));

async function files(dir) {
  const out = [];
  for (const name of await readdir(dir)) {
    const full = path.join(dir, name);
    if ((await stat(full)).isDirectory()) out.push(...(await files(full)));
    else out.push(full);
  }
  return out;
}

let html;
try {
  html = await readFile(path.join(dist, 'index.html'), 'utf8');
} catch {
  console.error(`No build found at ${dist}. Run "npm run build" first.`);
  process.exit(1);
}

/** Resolves an asset URL from index.html or a chunk ("/assets/x.js", "./assets/x.js", "./x.js"). */
const resolve = (from, url) =>
  url.startsWith('/') ? path.join(dist, url) : path.resolve(path.dirname(from), url);

const initial = new Set([path.join(dist, 'index.html')]);
const queue = [];
for (const [, url] of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)) {
  queue.push(resolve(path.join(dist, 'index.html'), url));
}
while (queue.length > 0) {
  const file = queue.pop();
  if (initial.has(file)) continue;
  initial.add(file);
  if (!file.endsWith('.js')) continue;
  const code = await readFile(file, 'utf8');
  // Static imports only (`import"./x.js"`, `from"./x.js"`); dynamic `import("./x.js")` is lazy.
  for (const [, url] of code.matchAll(/(?:\bfrom|\bimport)\s*["'](\.{1,2}\/[^"']+\.js)["']/g)) {
    queue.push(resolve(file, url));
  }
}

const sizeOf = async (file) => {
  const data = await readFile(file);
  return { raw: data.length, gzip: gzipSync(data, { level: 9 }).length };
};
const sum = async (list) => {
  let raw = 0;
  let gzip = 0;
  for (const file of list) {
    const s = await sizeOf(file);
    raw += s.raw;
    gzip += s.gzip;
  }
  return { raw, gzip };
};
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const mb = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`;

const all = await files(dist);
const initialSize = await sum([...initial]);
const totalSize = await sum(all);
console.log('Initial download (title screen + first level):');
for (const file of [...initial].sort()) {
  const s = await sizeOf(file);
  console.log(
    `  ${path.relative(dist, file).padEnd(36)} ${kb(s.raw).padStart(11)}  (gzip ${kb(s.gzip)})`,
  );
}
console.log(
  `  ${'total'.padEnd(36)} ${mb(initialSize.raw).padStart(11)}  (gzip ${mb(initialSize.gzip)})`,
);
console.log(`Whole build: ${all.length} files, ${mb(totalSize.raw)} (gzip ${mb(totalSize.gzip)})`);
console.log(`Budget: initial download ≤ ${mb(BUDGET_BYTES)} uncompressed`);
if (initialSize.raw > BUDGET_BYTES) {
  console.error(`Size budget exceeded by ${mb(initialSize.raw - BUDGET_BYTES)}.`);
  process.exit(1);
}
console.log('Size OK.');
