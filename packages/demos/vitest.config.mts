import { defineConfig } from "vitest/config";
// Preact's JSX, as the apps that use this package build it.
export default defineConfig({
	oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
	resolve: { dedupe: ["preact"] },
	test: { globalSetup: ["../../scripts/vitest-cleanup.mjs"], environment: "happy-dom", include: ["test/**/*.test.{js,jsx}"] },
});
