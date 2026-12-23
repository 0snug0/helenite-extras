import { defineConfig } from 'vitest/config';

// Mermaid draws without the page; jsdom is for reading its SVG. No app runtime.
export default defineConfig({ test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'jsdom', include: ['test/**/*.test.ts'] } });
