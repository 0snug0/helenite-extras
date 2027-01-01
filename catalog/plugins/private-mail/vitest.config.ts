import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const stub = (name: string) => fileURLToPath(new URL(`./test/stubs/${name}.ts`, import.meta.url));

// Plain logic, and screens drawn with the real design-system parts: it runs without the Helenite app.
export default defineConfig({
  resolve: { alias: { helenite: stub('helenite'), obsidian: stub('obsidian') } },
  test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'node', include: ['test/**/*.test.ts'], passWithNoTests: true },
});
