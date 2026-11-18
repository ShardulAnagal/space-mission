import { defaultClientConditions } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
  plugins: [react()],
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
      '/api': 'http://127.0.0.1:3000',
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
