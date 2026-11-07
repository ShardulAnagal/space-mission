import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Resolve @space-mission/shared to its TypeScript source so tests don't need a prior build.
    conditions: ['source'],
  },
  ssr: {
    resolve: {
      conditions: ['source'],
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
