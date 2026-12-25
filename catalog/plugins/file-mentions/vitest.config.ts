import { defineConfig } from 'vitest/config';

// Pure logic and DOM walking: jsdom is enough, and nothing needs the Helenite app.
export default defineConfig({ test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'jsdom', include: ['test/**/*.test.ts'], passWithNoTests: true } });
