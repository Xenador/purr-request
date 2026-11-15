import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { conditions: ['development'] },
  test: {
    globalSetup: ['./test/global-setup.ts'],
    setupFiles: ['./test/setup.ts'],
    fileParallelism: false,
    hookTimeout: 60_000,
    testTimeout: 20_000,
    coverage: {
      include: ['src/**'],
      exclude: ['src/server.ts', 'src/scripts/**'],
      thresholds: { lines: 80, statements: 80 },
    },
  },
});
