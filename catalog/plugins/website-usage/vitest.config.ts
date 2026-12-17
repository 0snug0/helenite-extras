import { defineConfig } from 'vitest/config';

// Everything here is pure logic over plain data, so it runs without the Helenite app.
export default defineConfig({ test: { environment: 'node', include: ['test/**/*.test.ts'], passWithNoTests: true } });
