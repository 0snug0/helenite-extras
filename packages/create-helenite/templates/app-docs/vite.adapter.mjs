// The docs app's piece of the Vite config: Preact's JSX, and the docs build (vite.docs.mjs), which turns content/
// (docs.json and .mdx pages) into the `docs:site` module. `@helenite/ui-kit` is the npm package (a
// dependency in package.json): the build bundles it into view.js, since an app frame cannot resolve package names.
import docs from "./vite.docs.mjs";

export default {
	entry: "src/main.jsx",
	oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
	esbuild: { jsx: "automatic", jsxImportSource: "preact" }, // the same, for a Vite that still uses esbuild
	plugins: [docs({ content: "content" })],
};
