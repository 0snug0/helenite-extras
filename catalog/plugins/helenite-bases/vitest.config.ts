import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Nothing here reaches a Cloudflare account: the database is Node's own SQLite (test/fake-d1.ts), and test/d1-local.test.ts
// runs the same queries in Cloudflare's local D1 when WRANGLER names the tool (pnpm test:d1).
const stub = fileURLToPath(new URL('./test/obsidian.ts', import.meta.url));
export default defineConfig({
  resolve: { alias: { obsidian: stub, helenite: stub } },
  test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'node', include: ['test/**/*.test.ts'], testTimeout: 30_000 },
});
