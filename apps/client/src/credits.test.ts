import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../../..');
const script = path.join(root, 'scripts/check-credits.mjs');
const run = () => {
  try {
    return { ok: true, out: execFileSync('node', [script], { encoding: 'utf8', stdio: 'pipe' }) };
  } catch (error) {
    return { ok: false, out: String((error as { stderr?: string }).stderr ?? error) };
  }
};

describe('asset credits check', () => {
  it('passes for the current assets', () => {
    expect(run()).toMatchObject({ ok: true });
  });

  it('fails when an asset file has no CREDITS entry', () => {
    const publicDir = path.join(root, 'apps/client/public');
    const assetsDir = path.join(publicDir, 'assets');
    const created = [publicDir, assetsDir].filter((d) => !existsSync(d));
    const dir = path.join(assetsDir, '__credits-test__');
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, 'uncredited.png'), 'x');
    try {
      const result = run();
      expect(result.ok).toBe(false);
      expect(result.out).toContain(
        'missing CREDITS.md entry: apps/client/public/assets/__credits-test__/uncredited.png',
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
      // Remove only the (empty) folders this test created, deepest first.
      for (const d of created.reverse()) rmdirSync(d);
    }
  });
});
