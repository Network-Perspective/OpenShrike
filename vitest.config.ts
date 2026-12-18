import {defineConfig} from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // The full suite includes the terminal scenarios from vitest.e2e.config.ts.
    testTimeout: 120_000,
    hookTimeout: 120_000
  }
});
