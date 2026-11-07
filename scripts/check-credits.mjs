// Fails if any file under apps/client/public/assets/ has no row in CREDITS.md's "Asset files"
// table, or if a row points at a file that doesn't exist. Run: npm run check:credits
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assetsDir = path.join(root, 'apps/client/public/assets');

async function listFiles(dir) {
  let entries;
  try {
    entries = await readdir(dir);
  } catch {
    return []; // no assets folder = no assets
  }
  const files = [];
  for (const name of entries) {
    if (name.startsWith('.')) continue;
    const full = path.join(dir, name);
    if ((await stat(full)).isDirectory()) files.push(...(await listFiles(full)));
    else files.push(path.relative(root, full).split(path.sep).join('/'));
  }
  return files;
}

const credits = await readFile(path.join(root, 'CREDITS.md'), 'utf8');
const section = credits.split('## Asset files')[1]?.split('\n## ')[0] ?? '';
const credited = new Set(
  section
    .split('\n')
    .filter((line) => line.startsWith('|') && !line.includes('---'))
    .map((line) => line.split('|')[1]?.trim().replace(/`/g, ''))
    .filter((file) => file && file !== 'File'),
);

const files = await listFiles(assetsDir);
const problems = [
  ...files.filter((f) => !credited.has(f)).map((f) => `missing CREDITS.md entry: ${f}`),
  ...[...credited]
    .filter((f) => !files.includes(f))
    .map((f) => `CREDITS.md lists a missing file: ${f}`),
];
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Credits OK: ${files.length} asset file(s), all credited.`);
