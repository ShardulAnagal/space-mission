import { defaultClientConditions } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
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
    include: ['src/**/*.test.ts'],
  },
});
