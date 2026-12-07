import { defineConfig } from "vitest/config";
import adapter from "./vite.adapter.mjs";
// The same JSX transform, site build (site:pages from content/) and resolution as the app's build.
export default defineConfig({
	oxc: adapter.oxc,
	plugins: adapter.plugins,
	resolve: adapter.resolve,
	test: {
		globalSetup: ["../../scripts/vitest-cleanup.mjs"],
		environment: "jsdom",
		environmentOptions: { jsdom: { url: "http://localhost/" } },
		include: ["test/**/*.test.{js,jsx}"],
		testTimeout: 120_000,
	},
});
