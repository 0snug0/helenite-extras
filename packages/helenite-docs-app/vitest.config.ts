import { defineConfig } from "vitest/config";
// The JSX transform is the Preact adapter's (vite.adapter.mjs); the build settings in vite.config.mjs are not needed here.
export default defineConfig({
	oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
	test: { globalSetup: ["../../scripts/vitest-cleanup.mjs"], environment: "happy-dom", environmentOptions: { happyDOM: { url: "http://localhost/" } }, include: ["test/**/*.test.{js,jsx}"] },
});
