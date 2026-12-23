import { defineConfig } from 'vitest/config';

// Picking, names and folders are plain functions: no app runtime.
export default defineConfig({ test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'node', include: ['test/**/*.test.ts'] } });
