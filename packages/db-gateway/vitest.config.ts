import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { globalSetup: ['../../scripts/vitest-cleanup.mjs'], include: ['test/**/*.test.ts'], passWithNoTests: true } });
