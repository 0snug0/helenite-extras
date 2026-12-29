import { defineConfig } from 'vitest/config';

// Places, zoom steps, matching and the packed files need no app runtime.
export default defineConfig({ test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'node', include: ['test/**/*.test.ts'] } });
