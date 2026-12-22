import { defineConfig } from 'vitest/config';

// Parsing, the report files and the ticket call, over a temporary folder: no app runtime.
export default defineConfig({ test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'node', include: ['test/**/*.test.ts'] } });
