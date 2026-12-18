import {defineConfig} from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true, // ArchUnit registers its matchers on the global expect.
    include: ['tests/**/*.test.ts'],
    // The full suite includes the terminal scenarios from vitest.e2e.config.ts.
    testTimeout: 120_000,
    hookTimeout: 120_000
  }
});
