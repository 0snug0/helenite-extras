// The site's piece of the Vite config: Preact's JSX, and the site build (vite.site.mjs), which turns content/
// (site.json and .mdx pages) into the `site:pages` module. In helenite-extras `@helenite/ui-kit` is the workspace
// package (a scaffolded project gets a bundled ui-kit.js instead); the build bundles it into view.js either way.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import site from "./vite.site.mjs";

const here = dirname(fileURLToPath(import.meta.url));

export default {
	entry: "src/main.jsx",
	oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
	plugins: [site({ content: join(here, "content"), unsupported: join(here, "src/site/unsupported.jsx") })],
	resolve: { dedupe: ["preact"], alias: { "@helenite/ui-kit": join(here, "node_modules/@helenite/ui-kit") } },
};
