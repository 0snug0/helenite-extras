import { defineConfig } from 'vitest/config';

// Kinds, order and the facts line are plain functions: no app runtime.
export default defineConfig({ test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'node', include: ['test/**/*.test.ts'] } });
