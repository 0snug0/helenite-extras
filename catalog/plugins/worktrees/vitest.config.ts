import { defineConfig } from 'vitest/config';

// The checks run against real git repositories made in a temporary folder, so they need git but not the Helenite app.
export default defineConfig({ test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'node', include: ['test/**/*.test.ts'], testTimeout: 60_000 } });
