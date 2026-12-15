// Helenite Docs' piece of the Vite config, shared by the build (vite.config.mjs) and the tests (vitest.config.ts):
// Preact's JSX, and the docs build of create-helenite's app-docs template reading extras/docs/site. The renderer is used
// from the template itself (not a copy), so Helenite Docs and every scaffolded docs app draw pages the same way.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import docs from "./vite.docs.mjs";

const here = dirname(fileURLToPath(import.meta.url));
export const template = join(here, "../create-helenite/templates/app-docs");

/** The components Helenite Docs adds to the renderer's own (src/App.jsx): the product demos of @helenite/demos. */
export const EXTRA = ["Demo"];

export default {
	entry: "src/main.jsx",
	oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
	plugins: [docs({ content: join(here, "../../docs/site"), unsupported: join(template, "src/docs/unsupported.jsx"), components: EXTRA })],
	// The renderer and the pages sit outside this package: resolve preact and the kit from here.
	resolve: {
		dedupe: ["preact"],
		alias: { "@helenite/ui-kit": join(here, "node_modules/@helenite/ui-kit") },
	},
};
