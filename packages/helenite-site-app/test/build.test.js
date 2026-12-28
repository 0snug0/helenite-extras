// @vitest-environment node
// The builds: Vite builds Apps/Helenite Site (not in git: CI builds it into each release), build:web writes the four
// pages (drawn, readable without script, with the favicon and the logo) and copies the docs and library exports in
// when they are built, and the renderer files copied from create-helenite's app-site template are still the
// template's, so the site draws pages the way every scaffolded site does. src/App.jsx is the site's own: it adds the
// site's sections (src/extra/) to the template's renderer.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const here = join(import.meta.dirname, "..");
const templates = join(here, "../create-helenite/templates");
const base = join(here, `node_modules/.site-build-${process.pid}`);
const vite = join(here, "node_modules/vite/bin/vite.js");
const read = (p) => readFileSync(p, "utf8");
afterAll(() => rmSync(base, { recursive: true, force: true }));

describe("Helenite Site builds", () => {
	it("builds the app: view.js, view.css and the app.md copy", () => {
		const out = join(base, "fresh");
		mkdirSync(out, { recursive: true });
		execFileSync(process.execPath, [vite, "build"], { cwd: here, env: { ...process.env, NODE_ENV: "production", HELENITE_SITE_OUT: out }, stdio: "pipe" });
		expect(readdirSync(out).sort()).toEqual(["app.md", "view.css", "view.js"]);
		expect(read(join(out, "app.md"))).toBe(read(join(here, "app.md")));
	});

	it("build:web writes Home, Demo, Features, Changelog and Download as drawn pages, with the favicon", () => {
		execFileSync(process.execPath, ["scripts/build-web.mjs"], { cwd: here, stdio: "pipe" });
		const web = join(here, "web");
		expect(readdirSync(web).sort()).toEqual(["changelog", "demo", "download", "favicon.svg", "features", "helenite.css", "index.html", "view.css", "view.js", "web.js"]);
		const home = read(join(web, "index.html"));
		expect(home).toContain("<title>Home · helenite</title>");
		expect(home).toContain('<link rel="icon" href="favicon.svg">');
		expect(home).toContain('<h1 class="hel-hero-title">Work with your harness, not around it</h1>');
		expect(home).toMatch(/<span class="hsite-name"><img class="hsite-logo is-light"[^>]*><img class="hsite-logo is-dark"/);
		expect(home).toMatch(/<a class="hel-tab[^"]*"[^>]*href="features\/">Features<\/a>/);
		// Library and Docs are plain links to the two exports beside the pages, and the live page opens them the same way.
		expect(home).toMatch(/<a class="hel-tab[^"]*"[^>]*href="library\/">Library<\/a>/);
		expect(home).toMatch(/<a class="hel-tab[^"]*"[^>]*href="docs\/">Docs<\/a>/);
		expect(home).toContain('"apps":{"community-hub":"library/","helenite-docs":"docs/"}');
		// No public build yet: the demo leads, and the bar's button is quiet.
		expect(home).toMatch(/<a class="hel-button[^"]*mod-cta"[^>]*href="demo\/">/);
		expect(home).toMatch(/<a class="hel-button"[^>]*href="download\/">/);
		expect(home).toMatch(/<a class="hel-button[^"]*hsite-more"[^>]*href="features\/#plan">/);
		expect(home).not.toContain('aria-label="Compare layout"');
		expect(home.match(/<figure [^>]*class="product-demo"/g).length).toBe(4);
		// Without script the intro's play button is a link to the file.
		expect(home).toMatch(/<a class="hel-button[^"]*hsite-play"[^>]*href="https:\/\/0snug0\.github\.io\/helenite-extras\/intro\/helenite-intro\.mp4"/);
		// The demo is drawn at its start, and ships the icons its later steps need (the kit carries the others itself).
		const demo = read(join(web, "demo/index.html"));
		expect(demo).toContain("Open the work queue");
		const shipped = JSON.parse(/id="helenite-web">(.*?)<\/script>/.exec(demo)[1]).icons;
		for (const icon of ["play", "book-open", "folder-search", "git-merge", "message-square", "list-checks"]) expect(shipped[icon], icon).toBeTruthy();
		const features = read(join(web, "features/index.html"));
		expect(features).toMatch(/<section [^>]*id="build"/);
		expect(features).toContain('<link rel="icon" href="../favicon.svg">');
		expect(features).toMatch(/<a class="hel-button[^"]*hsite-more"[^>]*href="\.\.\/docs\/ship\/">/);
		expect(features).toMatch(/<a class="hel-button[^"]*hsite-open"[^>]*href="\.\.\/docs\/ship\/queue\/"/);
		expect(features).toMatch(/<a class="hel-button[^"]*hsite-open"[^>]*href="\.\.\/library\/"/);
		const changelog = read(join(web, "changelog/index.html"));
		expect(changelog).toContain('<h1 class="hel-hero-title">Changelog</h1>');
		const download = read(join(web, "download/index.html"));
		expect(download).toContain("Not public yet");
		expect(download).toMatch(/<a class="hel-button[^"]*mod-cta"[^>]*href="\.\.\/demo\/">/);
		expect(download).toMatch(/<a class="hel-button"[^>]*href="\.\.\/docs\/">/);
		expect(download).toContain("What do I need?");
		expect(read(join(web, "favicon.svg"))).toBe(read(join(here, "content/favicon.svg")));
	});

	it("copies the docs and library exports into the site's export when they are built, and says which is not", () => {
		const web = join(base, "web");
		const docs = join(base, "docs-export");
		mkdirSync(join(web, "library"), { recursive: true });
		writeFileSync(join(web, "library/stale.html"), "old");
		mkdirSync(join(docs, "start"), { recursive: true });
		writeFileSync(join(docs, "index.html"), "<h1>Docs</h1>");
		writeFileSync(join(docs, "start/index.html"), "<h1>Start</h1>");
		const env = { ...process.env, HELENITE_SITE_EXPORTS: JSON.stringify({ docs, library: join(base, "not-built") }) };
		const out = execFileSync(process.execPath, ["scripts/web-exports.mjs", "--web", web], { cwd: here, env, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
		expect(out).toContain("copied /docs/ into web/");
		expect(read(join(web, "docs/index.html"))).toBe("<h1>Docs</h1>");
		expect(read(join(web, "docs/start/index.html"))).toBe("<h1>Start</h1>");
		// An export that is not built leaves nothing behind, not even an older copy.
		expect(existsSync(join(web, "library"))).toBe(false);
	});

	it("keeps the app-site template's renderer, MDX build and web export unchanged", () => {
		const same = [
			["vite.site.mjs", "app-site/vite.site.mjs"],
			["vite.mdx.mjs", "app-docs/vite.mdx.mjs"],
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
