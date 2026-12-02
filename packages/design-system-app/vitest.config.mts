import { defineConfig } from "vitest/config";
import adapter from "./vite.adapter.mjs";

export default defineConfig({
	oxc: adapter.oxc,
	test: { globalSetup: ["../../scripts/vitest-cleanup.mjs"], environment: "happy-dom", include: ["test/**/*.test.{js,jsx}"] },
});
