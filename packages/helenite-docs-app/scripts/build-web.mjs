// npm run build:web: the app as a static website in web/, never in the vault. Each page is drawn by mounting the built
// view.js in jsdom with the web shim's api (src/web/web.js) and saved as web/<page>/index.html, so it reads without
// script and can be indexed. Beside them: view.js and view.css (the files the vault gets), web.js (which mounts the
// app live over the drawn page) and helenite.css (the design system and the base theme, light or dark by the
// visitor's system). Upload web/ to any static host.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";

const project = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(project, "web");
const fail = (message) => { console.error(`build:web: ${message}`); process.exit(1); };
// helenite.json, when there is one: "appDir" is where the app was built (default build/), "content" the pages' folder
// (default content/).
const config = existsSync(join(project, "helenite.json")) ? JSON.parse(readFileSync(join(project, "helenite.json"), "utf8")) : {};
const content = resolve(project, config.content ?? "content");

/** The app's pages, in order, as `{ page, title, description }`, with the site's name and the app's id. */
async function pagesOf() {
	const id = /^id:\s*(\S+)/m.exec(readFileSync(join(project, "app.md"), "utf8"))?.[1] ?? "app";
	if (existsSync(join(content, "site.json"))) {
		const { siteOf } = await import(pathToFileURL(join(project, "vite.site.mjs")).href);
		const site = siteOf(JSON.parse(readFileSync(join(content, "site.json"), "utf8")));
		const { frontmatter } = await import(pathToFileURL(join(project, "vite.mdx.mjs")).href);
		const pages = site.pages.filter((p) => existsSync(join(content, `${p.page}.mdx`))).map((p) => ({ ...p, description: frontmatter(readFileSync(join(content, `${p.page}.mdx`), "utf8"))[0].description ?? "" }));
		const favicon = site.favicon && existsSync(join(content, site.favicon)) ? join(content, site.favicon) : "";
		if (site.favicon && !favicon) console.warn(`build:web: favicon ${site.favicon} not found in content/`);
		// A link in the bar to a Helenite app that names its web address ("web": "/docs/"): where `openApp` goes on the web.
		const apps = Object.fromEntries((site.tabs ?? []).map((t) => [/^helenite:\/\/app\/([a-z][a-z0-9-]*)/.exec(t.href ?? "")?.[1], String(t.web ?? "").replace(/^\/+/, "")]).filter(([app, web]) => app && web));
		return { id, name: site.name, file: "content/site.json", pages, favicon, apps };
	}
	if (existsSync(join(content, "docs.json"))) {
		const { frontmatter, navigationOf, pagesOf: listed } = await import(pathToFileURL(join(project, "vite.docs.mjs")).href);
		const nav = navigationOf(JSON.parse(readFileSync(join(content, "docs.json"), "utf8")));
		const pages = listed(nav).filter((p) => existsSync(join(content, `${p}.mdx`))).map((page) => {
			const [fm] = frontmatter(readFileSync(join(content, `${page}.mdx`), "utf8"));
			return { page, title: fm.title || page.split("/").pop(), description: fm.description ?? "" };
		});
		return { id, name: nav.name, file: "content/docs.json", pages };
	}
	return fail("no content/site.json or content/docs.json: build:web is for app-site and app-docs projects.");
}

/** Lucide's shapes by icon name ("arrow-right"), from the lucide package, for icons the kit does not carry. */
async function lucide() {
	const mod = await import("lucide");
	const all = mod.icons ?? mod;
	const pascal = (name) => name.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
	return (name) => {
		const node = all[pascal(name)];
		return Array.isArray(node) ? node.filter((n) => Array.isArray(n)).map(([tag, attrs]) => [tag, Object.fromEntries(Object.entries(attrs).filter(([k]) => k !== "key").map(([k, v]) => [k, String(v)]))]) : null;
	};
}

const GLOBALS = ["window", "document", "navigator", "location", "history", "localStorage", "Node", "Element", "HTMLElement", "SVGElement", "Text", "DocumentFragment", "Event", "MouseEvent", "KeyboardEvent", "FocusEvent", "CustomEvent", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"];
const settle = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r, 0)); };

/** Buttons that go to a page or the web (`data-href`) become plain links, so the page navigates without script. */
function linksFor(root, rel) {
	const doc = root.ownerDocument;
	// A page's address is its folder (its index.html), so it ends in a slash; "/" alone is the root.
	const local = (href) => {
		if (!href.startsWith("/")) return href;
		const [path, rest = ""] = href.slice(1).split(/(?=[?#])/);
		const page = path.replace(/\/?index$/, "");
		return `${rel}${page && !page.endsWith("/") && !/\.[a-z0-9]+$/i.test(page) ? `${page}/` : page}${rest}` || "./";
	};
	// A button, or a row drawn as one (`role="button"`: a search result, a "Linked from" row).
	for (const b of root.querySelectorAll("[data-href]")) {
		if (b.tagName === "A") continue;
		const a = doc.createElement("a");
		for (const { name, value } of b.attributes) if (!["type", "data-href", "role", "tabindex"].includes(name)) a.setAttribute(name, value);
		a.setAttribute("href", local(b.dataset.href));
		a.append(...b.childNodes);
		b.replaceWith(a);
	}
	for (const a of root.querySelectorAll('a[href^="/"]')) a.setAttribute("href", local(a.getAttribute("href")));
}

const escape = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function main() {
	// The app's build/ folder; a helenite.json with "appDir" (a project from before the source moved into the vault) still wins.
	const built = config.appDir ? resolve(project, config.appDir) : join(project, "build");
	const view = join(built, "view.js");
	if (!existsSync(view)) fail(`no ${relative(project, view) || view}: run npm run build first.`);
	const site = await pagesOf();
	if (!site.pages.length) fail(`there are no pages to export. Add one to ${site.file}.`);
	const { pathOfPage, webApi } = await import(pathToFileURL(join(project, "src/web/web.js")).href);
	const shape = await lucide();
	// The build draws the wide layout; icons only a narrow pane or an open control shows (the bar's menu button, an
	// open search box and its rows) are added up front.
	const icons = Object.fromEntries(["menu", "search", "file-text", "chevron-down", "chevron-right", "x"].map((n) => [n, shape(n)]));
	const answer = async (names) => Object.fromEntries(names.map((n) => [n, (icons[n] ??= shape(n))]).filter(([, s]) => s));

	rmSync(out, { recursive: true, force: true });
	mkdirSync(out, { recursive: true });
	const drawn = [];
	for (const [i, page] of site.pages.entries()) {
		const path = pathOfPage(page.page);
		const dom = new JSDOM('<!doctype html><html><body><div id="app"></div></body></html>', { url: `http://localhost/${path}`, pretendToBeVisual: true });
		for (const k of GLOBALS) Object.defineProperty(globalThis, k, { value: k === "window" ? dom.window : dom.window[k], configurable: true, writable: true });
		const api = webApi({ win: dom.window, config: { id: site.id, pages: site.pages }, icons: answer });
		const { default: mount } = await import(`${pathToFileURL(view).href}?page=${i}`);
		const root = dom.window.document.getElementById("app");
		const stop = mount(root, api);
		await settle();
		await settle(); // icons answered in the first round are drawn in the second
		const depth = path.split("/").filter(Boolean).length;
		const rel = "../".repeat(depth);
		linksFor(root, rel);
		drawn.push({ page, path, rel, html: root.innerHTML });
		stop?.();
		dom.window.close();
	}
	// site.json `favicon`: copied beside the pages as favicon.<ext> and linked from each.
	const icon = site.favicon ? `favicon${extname(site.favicon).toLowerCase()}` : "";
	if (icon) copyFileSync(site.favicon, join(out, icon));
	for (const { page, path, rel, html } of drawn) {
		const title = site.name && site.name !== page.title ? `${page.title} · ${site.name}` : page.title;
		const data = JSON.stringify({ id: site.id, pages: site.pages.map((p) => ({ page: p.page })), ...(Object.keys(site.apps ?? {}).length ? { apps: site.apps } : {}), icons }).replace(/</g, "\\u003c");
		const doc = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
${page.description ? `<meta name="description" content="${escape(page.description)}">\n` : ""}${icon ? `<link rel="icon" href="${rel}${icon}">\n` : ""}<link rel="stylesheet" href="${rel}helenite.css">
<link rel="stylesheet" href="${rel}view.css">
<script type="application/json" id="helenite-web">${data}</script>
<script type="module" src="${rel}web.js"></script>
</head>
<body>
<div id="app">${html}</div>
</body>
</html>
`;
		mkdirSync(join(out, path), { recursive: true });
		writeFileSync(join(out, path, "index.html"), doc);
	}
	// No page at the root (docs whose first page is "start/quickstart"): the root sends the visitor to the first page.
	if (!drawn.some((d) => d.path === "")) {
		const to = drawn[0];
		writeFileSync(join(out, "index.html"), `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${escape(site.name || to.page.title)}</title>\n<meta http-equiv="refresh" content="0; url=${escape(to.path)}">\n<link rel="canonical" href="${escape(to.path)}">\n</head>\n<body>\n<a href="${escape(to.path)}">${escape(to.page.title)}</a>\n</body>\n</html>\n`);
	}
	copyFileSync(view, join(out, "view.js"));
	if (existsSync(join(built, "view.css"))) copyFileSync(join(built, "view.css"), join(out, "view.css"));
	copyFileSync(join(project, "src/web/web.js"), join(out, "web.js"));
	copyFileSync(join(project, "src/web/helenite.css"), join(out, "helenite.css"));
	console.log(`build:web: wrote ${drawn.length} page${drawn.length === 1 ? "" : "s"} to web/ (${drawn.map((d) => `/${d.path}`).join(", ")}). Serve it with: npx serve web`);
}

await main();
process.exit(0);
