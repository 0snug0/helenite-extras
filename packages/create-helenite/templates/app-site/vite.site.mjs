// The site build: reads content/site.json (the site's name, its pages in order, the bar's button and the footer) and
// turns it into the virtual module `site:pages`, which the renderer in src/site/ draws with Helenite's design-system
// parts. The pages compile through the shared MDX build (vite.mdx.mjs): one view.js, images inlined, no network.
//
//   import site from "./vite.site.mjs";
//   plugins: [site({ content: "content" })]
//
// site.json: { "name", "logo", "logoDark", "favicon", "pages": [{ "page": "index", "title": "Home" }, ...],
// "action": { "text", "href" }, "footer" }. A page with "tab": false is not in the bar (the bar's button, or a link in
// a page, opens it). An entry with "href" and no "page" is a link in the bar: { "title": "Docs", "href":
// "helenite://app/my-docs", "web": "/docs/" } opens that app in Helenite and, on the web, the address in "web". `logo` is an image in content/ drawn before the name (`logoDark` instead of
// it in dark mode), built into view.js; `favicon` is the web export's tab icon. A page's file is content/<page>.mdx; its
// route is `{ page }`, and on the web its address is /<page>/ ("index" is /).
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, isAbsolute, join, relative, resolve } from "node:path";
import mdxPages, { frontmatter } from "./vite.mdx.mjs";

/** The sections and blocks the renderer draws (src/site/sections.jsx). Any other component shows a notice. */
export const SUPPORTED = new Set(["Hero", "Features", "Feature", "Faq", "Question", "Cta", "Note", "Info", "Tip", "Warning", "Check", "Danger"]);

const VIRTUAL = "site:pages";
const RESOLVED = "\0site:pages";
const PAGE = /^[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*$/;

const IMAGES = { ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };
/** The logo is drawn in the bar of every page, and built into view.js: over this it fails the build. */
export const LOGO_LIMIT = 100 * 1024;
/** An image path in content/ ("/brand/mark.svg" or "mark.svg" are "brand/mark.svg"...), or "" when it is not one. */
const imageIn = (v) => (typeof v === "string" && !/^(?:[a-z]+:|\/\/)/i.test(v) && IMAGES[extname(v).toLowerCase()] ? v.replace(/^\/+/, "") : "");

/**
 * site.json as the renderer reads it: `{ name, logo, logoDark, favicon, footer, action, pages: [{ page, title }], tabs }`,
 * bad entries left out. `tabs` is the bar, in order: `{ title, page }` for a page and `{ title, href, web }` for a link. `logo`, `logoDark` and `favicon` are image paths in content/, or "" when not set.
 */
export function siteOf(config, warn = () => {}) {
	const seen = new Set();
	const pages = [];
	const tabs = [];
	for (const p of Array.isArray(config.pages) ? config.pages : []) {
		if (p && typeof p === "object" && p.page == null && typeof p.href === "string") {
			if (typeof p.title !== "string" || !p.title) { warn(`site.json: the link to ${p.href} needs a "title"`); continue; }
			// "web" is an address under the site's root ("/docs/"); anything else is left out.
			const web = typeof p.web === "string" && /^\/(?!\/)/.test(p.web) ? p.web : "";
			if (p.web != null && !web) warn(`site.json: "web" of ${p.title} must be a path of the site, such as "/docs/"`);
			tabs.push({ title: p.title, href: p.href, web });
			continue;
		}
		const page = typeof p === "string" ? p : p?.page;
		if (typeof page !== "string" || !PAGE.test(page)) { warn(`site.json: "${page}" is not a page name (lowercase letters, digits, hyphens and slashes)`); continue; }
		if (seen.has(page)) { warn(`site.json lists ${page} twice`); continue; }
		seen.add(page);
		const title = (typeof p === "object" && p.title) || page.split("/").pop();
		pages.push({ page, title });
		if (typeof p !== "object" || p.tab !== false) tabs.push({ title, page });
	}
	const action = config.action && typeof config.action.text === "string" && typeof config.action.href === "string" ? { text: config.action.text, href: config.action.href, ...(config.action.quiet ? { quiet: true } : {}) } : null;
	const images = {};
	for (const key of ["logo", "logoDark", "favicon"]) {
		images[key] = imageIn(config[key]);
		if (config[key] != null && !images[key]) warn(`site.json: ${key} "${config[key]}" is not an image in content/ (.svg, .png, .webp or .jpg)`);
	}
	return { name: typeof config.name === "string" ? config.name : "", ...images, footer: typeof config.footer === "string" ? config.footer : "", action, pages, tabs };
}

/** Every page name in site.json order. */
export const pagesOf = (site) => site.pages.map((p) => p.page);

/** `components`: the names of sections the app adds to the renderer's own (`<Site components={...}>`). */
export default function site({ content = "content", unsupported = "src/site/unsupported.jsx", components = [] } = {}) {
	let root = process.cwd();
	let dir = "";
	const load = {
		name: "helenite-site",
		enforce: "pre",
		configResolved(config) {
			root = config.root;
			dir = isAbsolute(content) ? content : resolve(root, content);
		},
		resolveId(id) {
			return id === VIRTUAL ? RESOLVED : null;
		},
		load(id) {
			if (id !== RESOLVED) return null;
			const file = join(dir, "site.json");
			this.addWatchFile(file);
			if (!existsSync(file)) this.error(`no site.json in ${relative(root, dir) || "."}`);
			const config = siteOf(JSON.parse(readFileSync(file, "utf8")), (m) => this.warn(m));
			const lines = [];
			const pages = [];
			const missing = new Set();
			config.pages.forEach(({ page, title }, i) => {
				const found = [`${page}.mdx`, `${page}.md`].map((f) => join(dir, f)).find((f) => existsSync(f));
				if (!found) {
					this.warn(`site.json lists ${page}, but there is no ${page}.mdx`);
					missing.add(page);
					return;
				}
				const [fm] = frontmatter(readFileSync(found, "utf8"));
				lines.push(`import P${i} from ${JSON.stringify(found)};`);
				pages.push(`{ page: ${JSON.stringify(page)}, title: ${JSON.stringify(title)}, description: ${JSON.stringify(fm.description ?? "")}, Content: P${i} }`);
			});
			// The logos are built into view.js as data: URLs, like a page's images: the app frame loads no other file.
			const inline = (rel) => {
				if (!rel) return "";
				const path = join(dir, rel);
				if (!existsSync(path)) { this.warn(`site.json: logo ${rel} not found in ${relative(root, dir) || "."}`); return ""; }
				this.addWatchFile(path);
				const size = statSync(path).size;
				if (size > LOGO_LIMIT) this.error(`site.json: logo ${rel} is ${Math.round(size / 1024)} KB, over the ${LOGO_LIMIT / 1024} KB limit for a logo`);
				return `data:${IMAGES[extname(path).toLowerCase()]};base64,${readFileSync(path).toString("base64")}`;
			};
			const { name, footer, action } = config;
			const tabs = config.tabs.filter((t) => !missing.has(t.page));
			const logo = inline(config.logo);
			const logoDark = logo ? inline(config.logoDark) : "";
			return `${lines.join("\n")}\nexport const site = ${JSON.stringify({ name, logo, logoDark, footer, action, tabs })};\nexport const pages = [${pages.join(",\n")}];\n`;
		},
	};
	return [load, ...mdxPages({ content, supported: new Set([...SUPPORTED, ...components]), unsupported, kind: "site" })];
}
