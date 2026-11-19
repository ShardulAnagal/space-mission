import { defaultClientConditions } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { GAME_BRAND } from '../../packages/shared/src/brand.ts';

/** Escapes text for an HTML attribute or text node. */
function html(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export default defineConfig(({ command }) => ({
  // CLIENT_BASE=./ makes every asset path relative, so a static copy works from any subfolder
  // or iframe (web portals, the itch.io playtest zip). The normal build is served from /.
  base: process.env.CLIENT_BASE ?? '/',
  plugins: [
    react(),
    {
      // The page title and meta tags come from the one name constant (GAME_BRAND).
      name: 'game-brand',
      transformIndexHtml: (source) =>
        source
          .replaceAll('%GAME_NAME%', html(GAME_BRAND.name))
          .replaceAll('%GAME_DESCRIPTION%', html(GAME_BRAND.description)),
    },
  ],
  // Review mode safety: a production build never reads VITE_PROGRESSION_LOCKS_ENABLED from
  // apps/client/.env (which is set to false for local review). It uses only a value set in the
  // build environment itself, and defaults to locks ON.
  define:
    command === 'build'
      ? {
          'import.meta.env.VITE_PROGRESSION_LOCKS_ENABLED': JSON.stringify(
            process.env.VITE_PROGRESSION_LOCKS_ENABLED ?? 'true',
          ),
        }
      : {},
  resolve: {
    // Use @space-mission/shared's TypeScript source directly (no separate build step in dev).
    conditions: ['source', ...defaultClientConditions],
  },
  ssr: {
    // Vitest's node environment resolves through the SSR pipeline.
    resolve: { conditions: ['source'] },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      // Forward API calls to the Fastify server so the browser sees a single origin.
      // API_PROXY_TARGET lets a second dev instance use another server port.
      '/api': process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:3000',
    },
  },
  build: {
    // Phaser is large; keep it in its own chunk and silence the size warning for it.
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks: (id) => (id.includes('node_modules/phaser') ? 'phaser' : undefined),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
}));
