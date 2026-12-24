import { defineConfig } from 'vitest/config';

// The plugin runs against made-up `obsidian` and `helenite` modules (test/obsidian.ts): no app runtime.
export default defineConfig({
  resolve: { alias: Object.fromEntries(['obsidian', 'helenite'].map((m) => [m, new URL('./test/obsidian.ts', import.meta.url).pathname])) },
  test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'node', include: ['test/**/*.test.ts'] },
});
