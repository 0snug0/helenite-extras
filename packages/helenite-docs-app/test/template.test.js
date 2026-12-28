// @vitest-environment node
// create-helenite --template app-docs: scaffold a project, build it with Vite, and check what the docs build promises:
// the pages are docs.json's, an unsupported component warns (and shows a notice), images are inlined with a size
// limit, and the web export. Also the renderer's navigation helpers, and that Apps/Helenite Docs builds and exports to
// the web (not in git: CI builds it into each release).
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { componentsUsed, frontmatter, navigationOf, pagesOf } from "../../create-helenite/templates/app-docs/vite.docs.mjs";
import { indexPage, indexSite, redirectsOf } from "../../create-helenite/templates/app-docs/vite.docs-index.mjs";
import { backlinks, contentsItems, linkTarget, outlineItems, resolvePage, tocItems, trailOf } from "../../create-helenite/templates/app-docs/src/docs/nav.js";
import { decodeQuery, encodeQuery, excerpt, search } from "../../create-helenite/templates/app-docs/src/docs/search.js";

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
		expect(quick).toMatch(/<h2 id="add-a-page">/);
		expect(quick).toContain("On this page");
		expect(quick).not.toContain("Compare layout");
		expect(quick).toContain('aria-label="Copy a link to this section"');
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

	it("lists the whole contents, each tab a group, and where a page sits for its breadcrumbs", () => {
		expect(contentsItems(site).filter((i) => i.group).map((i) => [i.text, i.level])).toEqual([["Guides", 1], ["Start", 2], ["More", 2], ["Deep", 3], ["API", 1]]);
		expect(trailOf(site, "guides/c").map((i) => i.text)).toEqual(["Guides", "More", "Deep", "guides/c"]);
		expect(trailOf(site, "guides/c")[0].id).toBe("@guides/index");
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
		expect(linkTarget("#Top of it", "guides/a", site)).toEqual({ kind: "page", page: "guides/a", at: "top-of-it" });
		expect(linkTarget("/guides/b#deep-part", "api/index", site)).toEqual({ kind: "page", page: "guides/b", at: "deep-part" });
		expect(linkTarget("/old/b", "api/index", { ...site, redirects: { "old/b": "guides/b" } })).toEqual({ kind: "page", page: "guides/b" });
		expect(resolvePage({ page: "old/b" }, { ...site, redirects: { "old/b": "guides/b" } }).page.path).toBe("guides/b");
	});

	it("reads frontmatter and the components a page uses", () => {
		const [fm, rest] = frontmatter('---\ntitle: "Hi"\ndescription: A page\n---\nBody');
		expect(fm).toEqual({ title: "Hi", description: "A page" });
		expect(rest.trim()).toBe("Body");
		expect(componentsUsed("<Note>x</Note>\n```\n<Fake />\n```\n`<Inline>` <Card title=\"a\"/>")).toEqual(["Note", "Card"]);
	});
});

describe("docs index", () => {
	const source = [
		'---', 'title: "Formatting"', '---', '',
		'Formatting beyond the basics. See [files](/guides/b) and [the fold](#fold-a-callout).', '',
		'## Callouts', '', 'A **callout** is a `quoted` block. <Note title="Mind this">Read [more](./missing).</Note>', '',
		'```md', '> [!note] [not a link](/nowhere)', '## Not a heading', '```', '',
		'### Fold a callout', '', '- Add `-` after the type.', '', '## Callouts', '', 'Again, with a link to [a heading](/guides/b#gone).',
	].join("\n");

	it("reads a page's headings, its text by section and its links", () => {
		const page = indexPage(source);
		expect(page.headings).toEqual([
			{ id: "callouts", text: "Callouts", level: 2 }, { id: "fold-a-callout", text: "Fold a callout", level: 3 }, { id: "callouts-2", text: "Callouts", level: 2 },
		]);
		expect(page.sections.map((s) => s.id)).toEqual(["", "callouts", "fold-a-callout", "callouts-2"]);
		expect(page.sections[0].text).toBe("Formatting beyond the basics. See files and the fold.");
		expect(page.sections[1].text).toMatch(/^A callout is a quoted block\. Mind this Read more\./);
		expect(page.sections[1].text).toContain("Not a heading");
		expect(page.sections[2].text).toBe("Add - after the type.");
		expect(page.links).toEqual(["/guides/b", "#fold-a-callout", "./missing", "/guides/b#gone"]);
	});

	it("indexes a folder: who links where, and the links that lead nowhere", () => {
		const dir = join(base, "index");
		mkdirSync(join(dir, "guides"), { recursive: true });
		writeFileSync(join(dir, "guides/a.mdx"), source);
		writeFileSync(join(dir, "guides/b.mdx"), '---\ntitle: "B"\n---\n\nBack to [A](./a#callouts) and [moved](/old/a). ![shot](/images/x.png)\n');
		const { pages, broken } = indexSite(dir, ["guides/a", "guides/b", "guides/none"], redirectsOf({ redirects: [{ source: "/old/a", destination: "/guides/a" }] }));
		expect([...pages.keys()]).toEqual(["guides/a", "guides/b"]);
		expect(pages.get("guides/b").linkedFrom).toEqual(["guides/a"]);
		expect(pages.get("guides/a").linkedFrom).toEqual(["guides/b"]);
		expect(broken).toEqual([
			"guides/a: link to ./missing, but there is no page guides/missing",
			'guides/a: link to /guides/b#gone, but guides/b has no heading "gone"',
		]);
	});

	const nav = navigationOf({ navigation: { tabs: [{ tab: "Guides", short: "G", groups: [{ group: "G", pages: ["guides/a", "guides/b"] }] }, { tab: "API", groups: [{ group: "R", pages: ["api/index"] }] }] } });
	const site = {
		navigation: nav,
		pages: [
			{ path: "guides/a", title: "Formatting", description: "", ...indexPage(source), linkedFrom: ["api/index"] },
			{ path: "guides/b", title: "Files", description: "Where files go", headings: [{ id: "one", text: "One", level: 2 }], sections: [{ id: "", heading: "", text: "A callout here too." }], linkedFrom: [] },
			{ path: "api/index", title: "Callout API", description: "", headings: [], sections: [{ id: "", heading: "", text: "Nothing about it." }], linkedFrom: [] },
		],
	};

	it("scores a search: the title first, then a heading, then text; every word must match a word's start", () => {
		expect(search(site, "callout").map((r) => [r.title, r.tab])).toEqual([
			["Callout API", "API"], ["Formatting › Callouts", "G"], ["Formatting › Fold a callout", "G"], ["Formatting › Callouts", "G"], ["Files", "G"],
		]);
		expect(search(site, "callout")[1]).toMatchObject({ page: "guides/a", at: "callouts" });
		expect(search(site, "fold type").map((r) => r.at)).toEqual(["fold-a-callout"]);
		expect(search(site, "allout").map((r) => r.title)).toContain("Callout API");
		expect(search(site, "zebra")).toEqual([]);
		expect(search(site, "callout zebra")).toEqual([]);
		// Small words are ignored, most of the words are enough, and a page takes at most three rows.
		expect(search(site, "how do i fold a callout")[0].title).toBe("Formatting › Fold a callout");
		expect(search(site, "fold type zebra").map((r) => r.at)).toEqual(["fold-a-callout"]);
		expect(search(site, "callout").filter((r) => r.page === "guides/a").length).toBeLessThanOrEqual(3);
		// One letter off only when nothing matches, and the match is marked in the row's text.
		const [near] = search(site, "calout");
		expect(near.title).toBe("Callout API");
		const [hit] = search(site, "callot here");
		expect(hit.matches.map(([a, b]) => hit.sub.slice(a, b).toLowerCase())).toContain("here");
		expect(search(site, "  ")).toEqual([]);
		// A word in the title lists the page once, not every section of it.
		expect(search(site, "formatting").map((r) => r.title)).toEqual(["Formatting"]);
		expect(search(site, "files")[0].sub).toBe("A callout here too.");
	});

	it("cuts one line of text around the match, and carries a query in a route value", () => {
		const long = `${"word ".repeat(60)}needle ${"more ".repeat(60)}`.trim();
		const line = excerpt(long, long.indexOf("needle"));
		expect(line).toMatch(/^….*needle.*…$/);
		expect(line.length).toBeLessThan(150);
		expect(excerpt("short", 0)).toBe("short");
		for (const q of ["fold a", "a/b: c?", "héllo (x)*", "it's ~ok!"]) {
			expect(encodeQuery(q)).toMatch(/^[\w.:/-]+$/);
			expect(decodeQuery(encodeQuery(q))).toBe(q);
		}
		expect(decodeQuery(":ZZ")).toBe(":ZZ");
	});

	it("lists a page's headings for On this page, none under two, and the pages that link to it", () => {
		expect(outlineItems(site.pages[0]).map((i) => [i.id, i.level])).toEqual([["callouts", 1], ["fold-a-callout", 2], ["callouts-2", 1]]);
		expect(outlineItems(site.pages[1])).toEqual([]);
		expect(backlinks(site, site.pages[0])).toEqual([{ path: "api/index", title: "Callout API", tab: "API" }]);
		expect(backlinks(site, site.pages[1])).toEqual([]);
	});
});

describe("search over docs/site", () => {
	const dir = join(here, "../../docs/site");
	const config = JSON.parse(readFileSync(join(dir, "docs.json"), "utf8"));
	const navigation = navigationOf(config);
	const index = indexSite(dir, pagesOf(navigation), redirectsOf(config));
	const site = {
		navigation,
		pages: pagesOf(navigation).map((path) => {
			const [fm] = frontmatter(readFileSync(join(dir, `${path}.mdx`), "utf8"));
			return { path, ...fm, ...index.pages.get(path) };
		}),
	};

	it.each([
		["dark mode", "write/appearance", ""],
		["shortcut", "write/hotkeys", ""],
		["how do i stop the queue", "ship/queue", "start-pause-or-stop-the-queue"],
		["what is an initiative", "ship/queue-initiatives", ""],
		["permision", "agents/permissions", ""],
	])("finds the page for %s among the first three", (q, page, at) => {
		expect(search(site, q).slice(0, 3)).toContainEqual(expect.objectContaining({ page, at }));
	});

	it.each([
		["stop queue", "ship/queue", "start-pause-or-stop-the-queue"],
		["install plugin", "write/community-plugins", "install-a-plugin"],
	])("keeps the first result of %s", (q, page, at) => {
		expect(search(site, q)[0]).toMatchObject({ page, at });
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

	it("build:web keeps the template's export script, and exports docs/site with a root that leads to the first page", () => {
		const read = (p) => readFileSync(p, "utf8");
		expect(read(join(here, "scripts/build-web.mjs")), "scripts/build-web.mjs differs from templates/web: copy it again").toBe(read(join(here, "../create-helenite/templates/web/scripts/build-web.mjs")));
		execFileSync(process.execPath, [vite, "build"], { cwd: here, env: { ...process.env, NODE_ENV: "production" }, stdio: "pipe" });
		execFileSync(process.execPath, ["scripts/web-shim.mjs"], { cwd: here, stdio: "pipe" });
		execFileSync(process.execPath, ["scripts/build-web.mjs"], { cwd: here, stdio: "pipe" });
		const web = join(here, "web");
		for (const f of ["index.html", "view.js", "view.css", "web.js", "helenite.css", "start/index.html", "agents/reusable/index.html"]) expect(existsSync(join(web, f)), f).toBe(true);
		expect(read(join(web, "index.html"))).toContain('<meta http-equiv="refresh" content="0; url=start/">');
		const page = read(join(web, "agents/reusable/index.html"));
		expect(page).toContain("<title>Reusable agents · Helenite Docs</title>");
		expect(page).not.toContain('aria-label="Compare layout"');
		// A picture opens large, and a heading has its link button.
		expect(page).toContain('class="hdocs-zoom"');
		expect(page).toContain('aria-label="Copy a link to this section"');
		expect(page).toContain('title="Search docs (/)"');
		expect(page).toMatch(/<a class="hel-tab[^"]*"[^>]*href="\.\.\/\.\.\/write\/">Write<\/a>/);
		expect(page).toMatch(/<h2 id="[a-z0-9-]+">/);
		// The icons a narrow pane or the large picture draws are sent with the page.
		for (const icon of ["menu", "x"]) expect(page).toContain(`"${icon}":[`);
	});
});
