import { defineConfig } from 'vitest/config';

// Nothing here reaches a cloud account: the provider's tool is test/fake-firebase.mjs, and the access rules run in
// Google's Firestore emulator when FIRESTORE_EMULATOR_HOST names one (scripts/firestore-emulator.mjs starts it).
export default defineConfig({ test: { globalSetup: ['../../../scripts/vitest-cleanup.mjs'], environment: 'node', include: ['test/**/*.test.ts'], testTimeout: 60_000 } });
