import { defineConfig } from 'vitest/config';

// Matching, the trigger and what Enter writes are plain functions: no app runtime.
export default defineConfig({ test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'node', include: ['test/**/*.test.ts'] } });
