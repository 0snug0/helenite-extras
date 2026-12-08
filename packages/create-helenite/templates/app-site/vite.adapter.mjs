// The site's piece of the Vite config: Preact's JSX, and the site build (vite.site.mjs), which turns content/
// (site.json and .mdx pages) into the `site:pages` module. `@helenite/ui-kit` is the npm package (a
// dependency in package.json): the build bundles it into view.js, since an app frame cannot resolve package names.
import site from "./vite.site.mjs";

export default {
	entry: "src/main.jsx",
	oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
	esbuild: { jsx: "automatic", jsxImportSource: "preact" }, // the same, for a Vite that still uses esbuild
	plugins: [site({ content: "content" })],
};
