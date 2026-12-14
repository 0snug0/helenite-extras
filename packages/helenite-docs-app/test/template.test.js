// @vitest-environment node
// create-helenite --template app-docs: scaffold a project, build it with Vite, and check what the docs build promises:
// the pages are docs.json's, an unsupported component warns (and shows a notice), images are inlined with a size
// limit. Also the renderer's navigation helpers, and that Apps/Helenite Docs builds (not in git: CI builds it into each release).
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { componentsUsed, frontmatter, headingIds, navigationOf, pagesOf, slugOf } from "../../create-helenite/templates/app-docs/vite.docs.mjs";
import { contentsItems, linkTarget, resolvePage, tocItems, trailOf } from "../../create-helenite/templates/app-docs/src/docs/nav.js";

const here = join(import.meta.dirname, "..");
// Inside this package, so vite, preact and the MDX build resolve from its node_modules (a user runs npm install).
const base = join(here, `node_modules/.app-docs-${process.pid}`);
const vite = join(here, "node_modules/vite/bin/vite.js");
afterAll(() => rmSync(base, { recursive: true, force: true }));

function scaffold(name) {
	const dir = join(base, name);
	const r = spawnSync(process.execPath, [join(here, "../create-helenite/bin.mjs"), dir, "--template", "app-docs", "--name", "Docs X", "--packages-version", "9.9.9"], { encoding: "utf8" });
	expect(r.status, r.stderr).toBe(0);
	return dir;
}
const build = (dir) => spawnSync(process.execPath, [vite, "build"], { cwd: dir, encoding: "utf8", env: { ...process.env, NODE_ENV: "production" } });

describe("app-docs template", () => {
	it("scaffolds a docs project that builds into build/view.js and build/view.css", () => {
		const dir = scaffold("plain");
		const r = build(dir);
		expect(r.status, r.stderr + r.stdout).toBe(0);
		const js = readFileSync(join(dir, "build/view.js"), "utf8");
		expect(js).toContain("Quickstart");
		expect(js).not.toMatch(/from\s*["'](?:preact|@helenite)/);
		// The search index (each page's headings and text) and the heading ids are built in.
		expect(js).toContain("Search docs");
		expect(js).toContain("write-a-page");
		expect(js).toMatch(/Each page is an \.mdx file/);
		expect(readFileSync(join(dir, "build/view.css"), "utf8")).toContain("hdocs-pager");
		expect(readFileSync(join(dir, "app.md"), "utf8")).toMatch(/^id: docs-x$/m);
		expect(JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).scripts).toMatchObject({ dev: "vite build --watch", mint: "cd content && npx mint dev" });
	});

	it("exports the fresh project as a website: each page drawn, with search, breadcrumbs and its headings' ids", () => {
		const dir = scaffold("web");
		expect(build(dir).status).toBe(0);
		const r = spawnSync(process.execPath, ["scripts/build-web.mjs"], { cwd: dir, encoding: "utf8" });
		expect(r.status, r.stderr + r.stdout).toBe(0);
		const home = readFileSync(join(dir, "web/index.html"), "utf8");
		expect(home).toContain('title="Search docs (/)"');
		expect(home).toContain('class="hel-breadcrumbs hdocs-crumbs"');
		const quick = readFileSync(join(dir, "web/quickstart/index.html"), "utf8");
		expect(quick).toMatch(/<h2 id="write-a-page">/);
		expect(quick).toContain("On this page");
		expect(quick).not.toContain("Compare layout");
	});

	it("warns about a component Helenite does not show, and draws a notice for it", () => {
		const dir = scaffold("unknown");
		writeFileSync(join(dir, "content/quickstart.mdx"), '---\ntitle: "Q"\n---\n\n<ParamField path="id">The id.</ParamField>\n\n`<NotATag>` stays text.\n');
		const r = build(dir);
		expect(r.status, r.stderr).toBe(0);
		expect(r.stdout + r.stderr).toMatch(/quickstart\.mdx: <ParamField> is not shown in Helenite/);
		expect(r.stdout + r.stderr).not.toMatch(/NotATag/);
		expect(readFileSync(join(dir, "build/view.js"), "utf8")).toContain("is not shown in Helenite");
	});

	it("inlines a small image, and fails the build for one over 2 MB", () => {
		const dir = scaffold("images");
		mkdirSync(join(dir, "content/images"));
		writeFileSync(join(dir, "content/images/dot.png"), Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64"));
		writeFileSync(join(dir, "content/quickstart.mdx"), '---\ntitle: "Q"\n---\n\n![A dot](/images/dot.png)\n');
		expect(build(dir).status).toBe(0);
		expect(readFileSync(join(dir, "build/view.js"), "utf8")).toContain("data:image/png;base64,iVBOR");
		writeFileSync(join(dir, "content/images/big.png"), Buffer.alloc(2 * 1024 * 1024 + 1));
		writeFileSync(join(dir, "content/quickstart.mdx"), '---\ntitle: "Q"\n---\n\n<img src="/images/big.png" alt="Big" />\n');
		const r = build(dir);
		expect(r.status).not.toBe(0);
		expect(r.stdout + r.stderr).toMatch(/big\.png is 2048 KB, over the 2 MB limit/);
	});
});

describe("docs navigation", () => {
	const nav = navigationOf({
		name: "N",
		navigation: { tabs: [
			{ tab: "Guides", short: "G", groups: [{ group: "Start", pages: ["guides/index", "guides/a"] }, { group: "More", pages: ["guides/b", { group: "Deep", pages: ["guides/c"] }] }] },
			{ tab: "API", groups: [{ group: "Ref", pages: ["api/index"] }] },
		] },
	});
	const site = { navigation: nav, pages: pagesOf(nav).map((path) => ({ path, title: path })) };

	it("reads docs.json's tabs, groups and nested groups", () => {
		expect(nav.tabs.map((t) => [t.id, t.title, t.short])).toEqual([["guides", "Guides", "G"], ["api", "API", undefined]]);
		expect(pagesOf(nav)).toEqual(["guides/index", "guides/a", "guides/b", "guides/c", "api/index"]);
		expect(pagesOf(navigationOf({ navigation: { pages: ["index", "x"] } }))).toEqual(["index", "x"]);
	});

	it("lists a tab with several groups as groups and their pages", () => {
		expect(tocItems(site, nav.tabs[0]).map((i) => [i.text, i.level])).toEqual([
			["Start", 1], ["guides/index", 2], ["guides/a", 2], ["More", 1], ["guides/b", 2], ["Deep", 2], ["guides/c", 3],
		]);
		expect(tocItems(site, nav.tabs[1]).map((i) => [i.text, i.level])).toEqual([["api/index", 1]]);
	});

	it("maps routes: a path, an old group and feature, a group alone, nothing, and an unknown page", () => {
		expect(resolvePage({ page: "guides/a" }, site).page.path).toBe("guides/a");
		expect(resolvePage({ page: "guides", feature: "b" }, site).page.path).toBe("guides/b");
		expect(resolvePage({ page: "api" }, site).page.path).toBe("api/index");
		expect(resolvePage({}, site).page.path).toBe("guides/index");
		expect(resolvePage({ page: "gone" }, site)).toEqual({ page: null, unknown: true });
	});

	it("sends a link to a page, an app or the web", () => {
		expect(linkTarget("/guides/a", "api/index", site)).toEqual({ kind: "page", page: "guides/a" });
		expect(linkTarget("./b.mdx", "guides/a", site)).toEqual({ kind: "page", page: "guides/b" });
		expect(linkTarget("../api", "guides/a", site)).toEqual({ kind: "page", page: "api/index" });
		expect(linkTarget("helenite://app/plugin-studio", "x", site)).toEqual({ kind: "app", id: "plugin-studio" });
		expect(linkTarget("https://mintlify.com", "x", site)).toEqual({ kind: "url", url: "https://mintlify.com" });
		expect(linkTarget("#top", "x", site)).toEqual({ kind: "anchor", section: "top" });
		expect(linkTarget("/guides/a#install", "api/index", site)).toEqual({ kind: "page", page: "guides/a", section: "install" });
	});

	it("reads frontmatter and the components a page uses", () => {
		const [fm, rest] = frontmatter('---\ntitle: "Hi"\ndescription: A page\n---\nBody');
		expect(fm).toEqual({ title: "Hi", description: "A page" });
		expect(rest.trim()).toBe("Body");
		expect(componentsUsed("<Note>x</Note>\n```\n<Fake />\n```\n`<Inline>` <Card title=\"a\"/>")).toEqual(["Note", "Card"]);
	});
});

describe("Helenite Docs on the web", () => {
	it("build:web keeps the template's export script, and exports docs/site with a root that leads to the first page", () => {
		const read = (p) => readFileSync(p, "utf8");
		expect(read(join(here, "scripts/build-web.mjs")), "scripts/build-web.mjs differs from templates/web: copy it again").toBe(read(join(here, "../create-helenite/templates/web/scripts/build-web.mjs")));
		execFileSync(process.execPath, [vite, "build"], { cwd: here, env: { ...process.env, NODE_ENV: "production" }, stdio: "pipe" });
		execFileSync(process.execPath, ["scripts/web-shim.mjs"], { cwd: here, stdio: "pipe" });
		execFileSync(process.execPath, ["scripts/build-web.mjs"], { cwd: here, stdio: "pipe" });
		const web = join(here, "web");
		for (const f of ["index.html", "view.js", "view.css", "web.js", "helenite.css", "start/quickstart/index.html", "agents/reusable/index.html"]) expect(existsSync(join(web, f)), f).toBe(true);
		expect(read(join(web, "index.html"))).toContain('<meta http-equiv="refresh" content="0; url=start/quickstart/">');
		const page = read(join(web, "agents/reusable/index.html"));
		expect(page).toContain("<title>Reusable agents · Helenite Docs</title>");
		expect(page).toContain('aria-label="Compare layout"');
		expect(page).toContain('title="Search docs (/)"');
		expect(page).toMatch(/<a class="hel-tab[^"]*"[^>]*href="\.\.\/\.\.\/write\/">Write<\/a>/);
		expect(page).toMatch(/<h2 id="[a-z0-9-]+">/);
		// The icons a narrow pane and an open search box draw are sent with the page.
		for (const icon of ["menu", "search", "file-text", "columns-2"]) expect(page).toContain(`"${icon}":[`);
	});
});

describe("Apps/Helenite Docs", () => {
	it("builds from the current source and docs/site", () => {
		const out = join(base, "fresh");
		mkdirSync(out, { recursive: true });
		execFileSync(process.execPath, [vite, "build"], { cwd: here, env: { ...process.env, NODE_ENV: "production", HELENITE_DOCS_OUT: out }, stdio: "pipe" });
		for (const f of ["view.js", "view.css", "app.md"]) expect(existsSync(join(out, f)), f).toBe(true);
		expect(readFileSync(join(out, "app.md"), "utf8")).toBe(readFileSync(join(here, "app.md"), "utf8"));
	});
});
