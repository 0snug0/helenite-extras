import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { globalSetup: ['../../scripts/vitest-cleanup.mjs'], environment: 'jsdom', include: ['test/**/*.test.ts'], passWithNoTests: true } });
