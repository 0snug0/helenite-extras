import { defineConfig } from 'vitest/config';

// Pure parsing tests: no app runtime. The shared setup ends any process a test leaves behind.
export default defineConfig({
  test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], include: ['test/**/*.test.ts'] },
});
