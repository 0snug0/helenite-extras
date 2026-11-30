import { defineConfig } from 'vitest/config';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The pure-logic tests need none of this; plugin.test.ts loads the built plugin into a real Helenite App under jsdom.
// The app (the repository that mounts extras/, or HELENITE_APP) holds the runtime that test loads. Without it, only the
// pure-logic tests run.
const appRoot = process.env.HELENITE_APP ? `${process.env.HELENITE_APP.replace(/\/+$/, '')}/` : fileURLToPath(new URL('../../../../', import.meta.url));
const hasApp = existsSync(`${appRoot}packages/obsidian-api/src/index.ts`);
const api = `${appRoot}packages/obsidian-api/src/index.ts`;
const helenite = `${appRoot}packages/obsidian-api/src/helenite-module.ts`;

export default defineConfig({
  resolve: { alias: { obsidian: api, helenite, '@app': appRoot.replace(/\/$/, '') } },
  server: hasApp ? { fs: { allow: [appRoot, fileURLToPath(new URL('../../../', import.meta.url))] } } : {},
  test: {
    globalSetup: ['../../../scripts/vitest-cleanup.mjs'],
    environment: 'jsdom',
    include: ['test/**/*.test.ts'],
    exclude: hasApp ? [] : ['test/plugin.test.ts'],
    setupFiles: hasApp ? [`${appRoot}plugins/core-build/test/setup.ts`] : [],
    testTimeout: 20000,
  },
});
