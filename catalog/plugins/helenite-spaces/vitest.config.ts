import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Nothing here runs in the Helenite app. A base space reads the made-up notes the Bases plugin tests with.
const stub = fileURLToPath(new URL('../helenite-bases/test/obsidian.ts', import.meta.url));
export default defineConfig({
  resolve: { alias: { obsidian: stub, helenite: stub } },
  test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'node', include: ['test/**/*.test.ts'] },
});
