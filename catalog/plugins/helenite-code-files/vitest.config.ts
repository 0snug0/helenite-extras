import { defineConfig } from 'vitest/config';

// File endings, the checks and the language table are plain functions: no app runtime.
export default defineConfig({ test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'node', include: ['test/**/*.test.ts'] } });
