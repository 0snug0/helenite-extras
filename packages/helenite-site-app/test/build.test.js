// @vitest-environment node
// The builds: the committed Apps/Helenite Site is fresh, build:web writes the three pages (drawn, readable without
// script, with the favicon and the logo), and the renderer files copied from create-helenite's app-site template are
// still the template's, so the site draws pages the way every scaffolded site does.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const here = join(import.meta.dirname, "..");
const templates = join(here, "../create-helenite/templates");
const base = join(here, `node_modules/.site-build-${process.pid}`);
const vite = join(here, "node_modules/vite/bin/vite.js");
const read = (p) => readFileSync(p, "utf8");
afterAll(() => rmSync(base, { recursive: true, force: true }));

describe("Helenite Site builds", () => {
	it("the committed Apps/Helenite Site build is fresh", () => {
		const out = join(base, "fresh");
		mkdirSync(out, { recursive: true });
		execFileSync(process.execPath, [vite, "build"], { cwd: here, env: { ...process.env, NODE_ENV: "production", HELENITE_SITE_OUT: out }, stdio: "pipe" });
		const app = join(here, "../../Apps/Helenite Site");
		// The bundler names each module in a comment by its path from the output folder: leave those out of the comparison.
		const code = (p) => read(p).replace(/^\/\/ [^\n]*node_modules\/[^\n]*$/gm, "");
		for (const f of ["view.js", "view.css", "app.md"]) expect(code(join(out, f)), `${f} is stale: run pnpm --filter @helenite/helenite-site-app build`).toBe(code(join(app, f)));
		expect(readdirSync(app).sort()).toEqual(["app.md", "view.css", "view.js"]);
	});

	it("build:web writes Home, Features and Download as drawn pages, with the favicon", () => {
		execFileSync(process.execPath, ["scripts/build-web.mjs"], { cwd: here, stdio: "pipe" });
		const web = join(here, "web");
		expect(readdirSync(web).sort()).toEqual(["download", "favicon.svg", "features", "helenite.css", "index.html", "view.css", "view.js", "web.js"]);
		const home = read(join(web, "index.html"));
		expect(home).toContain("<title>Home · helenite</title>");
		expect(home).toContain('<link rel="icon" href="favicon.svg">');
		expect(home).toContain('<h1 class="hel-hero-title">Your notes, your agents and your apps, in one workspace</h1>');
		expect(home).toMatch(/<span class="hsite-name"><img class="hsite-logo is-light"[^>]*><img class="hsite-logo is-dark"/);
		expect(home).toMatch(/<a class="hel-tab[^"]*"[^>]*href="features\/">Features<\/a>/);
		expect(home).toMatch(/<a class="hel-button[^"]*mod-cta"[^>]*href="download\/">/);
		const features = read(join(web, "features/index.html"));
		expect(features).toContain('<h2 id="agents">Agents</h2>');
		expect(features).toContain('<link rel="icon" href="../favicon.svg">');
		const download = read(join(web, "download/index.html"));
		expect(download).toContain("Not public yet");
		expect(download).toMatch(/<a class="hel-button"[^>]*href="\.\.\/features\/">/);
		expect(read(join(web, "favicon.svg"))).toBe(read(join(here, "content/favicon.svg")));
	});

	it("keeps the app-site template's renderer, MDX build and web export unchanged", () => {
		const same = [
			["vite.site.mjs", "app-site/vite.site.mjs"],
			["vite.mdx.mjs", "app-docs/vite.mdx.mjs"],
			["src/App.jsx", "app-site/src/App.jsx"],
			["src/site/Site.jsx", "app-site/src/site/Site.jsx"],
			["src/site/SiteBar.jsx", "app-site/src/site/SiteBar.jsx"],
			["src/site/sections.jsx", "app-site/src/site/sections.jsx"],
			["src/site/links.js", "app-site/src/site/links.js"],
			["src/site/site.css", "app-site/src/site/site.css"],
			["src/site/unsupported.jsx", "app-site/src/site/unsupported.jsx"],
			["src/site/Part.jsx", "app-docs/src/docs/Part.jsx"],
			["src/site/scroll.js", "app-docs/src/docs/scroll.js"],
			["scripts/build-web.mjs", "web/scripts/build-web.mjs"],
			["src/web/web.js", "web/src/web/web.js"],
		];
		for (const [mine, theirs] of same) expect(read(join(here, mine)), `${mine} differs from templates/${theirs}: copy it again`).toBe(read(join(templates, theirs)));
		for (const f of ["helenite-mark.svg", "helenite-mark-dark.svg", "favicon.svg"]) expect(existsSync(join(here, "content", f)), f).toBe(true);
	});
});
