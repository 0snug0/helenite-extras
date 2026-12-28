// The site's piece of the Vite config: Preact's JSX, and the site build (vite.site.mjs), which turns content/
// (site.json and .mdx pages) into the `site:pages` module. In helenite-extras `@helenite/ui-kit` is the workspace
// package (a scaffolded project gets a bundled ui-kit.js instead); the build bundles it into view.js either way, with
// the product demos (`@helenite/demos`). The Changelog page reads the docs' changelog (vite.changelog.mjs).
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import changelog from "./vite.changelog.mjs";
import site from "./vite.site.mjs";

const here = dirname(fileURLToPath(import.meta.url));

/** The sections this site adds to the app-site renderer's own (src/extra/sections.jsx). */
export const EXTRA = ["Opening", "Demo", "Showcase", "GetHelenite", "Changelog", "Update", "Simulator"];

export default {
	entry: "src/main.jsx",
	oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
	plugins: [
		changelog({ file: join(here, "../../docs/site/start/changelog.mdx") }),
		site({ content: join(here, "content"), unsupported: join(here, "src/site/unsupported.jsx"), components: EXTRA }),
	],
	resolve: { dedupe: ["preact"], alias: { "@helenite/ui-kit": join(here, "node_modules/@helenite/ui-kit") } },
};
