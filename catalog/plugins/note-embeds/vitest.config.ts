import { defineConfig } from 'vitest/config';

// Cutting the text and the depth rule are plain functions: no app runtime.
export default defineConfig({ test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'node', include: ['test/**/*.test.ts'] } });
