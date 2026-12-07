// The docs app's piece of the Vite config: Preact's JSX, and the docs build (vite.docs.mjs), which turns content/
// (docs.json and .mdx pages) into the `docs:site` module. `@helenite/ui-kit` is ui-kit.js, the kit bundled by
// create-helenite (an app frame cannot resolve package names, and the kit is not on npm).
import { fileURLToPath } from "node:url";
import docs from "./vite.docs.mjs";

export default {
	entry: "src/main.jsx",
	oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
	esbuild: { jsx: "automatic", jsxImportSource: "preact" }, // the same, for a Vite that still uses esbuild
	plugins: [docs({ content: "content" })],
	resolve: { alias: { "@helenite/ui-kit": fileURLToPath(new URL("./ui-kit.js", import.meta.url)) } },
};
