import { defineConfig } from 'vitest/config';

// Reading, order and the facts line need no app runtime.
export default defineConfig({ test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'node', include: ['test/**/*.test.ts'] } });
