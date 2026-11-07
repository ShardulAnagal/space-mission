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
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    // Creates a throwaway database schema for the run and drops it afterwards.
    globalSetup: ['test/globalSetup.ts'],
    // The API test files share that schema, so they run one at a time.
    fileParallelism: false,
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
