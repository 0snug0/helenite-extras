// The site build: reads content/site.json (the site's name, its pages in order, the bar's button and the footer) and
// turns it into the virtual module `site:pages`, which the renderer in src/site/ draws with Helenite's design-system
// parts. The pages compile through the shared MDX build (vite.mdx.mjs): one view.js, images inlined, no network.
//
//   import site from "./vite.site.mjs";
//   plugins: [site({ content: "content" })]
//
// site.json: { "name", "pages": [{ "page": "index", "title": "Home" }, ...], "action": { "text", "href" }, "footer" }.
// A page's file is content/<page>.mdx; its route is `{ page }`, and on the web its address is /<page>/ ("index" is /).
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import mdxPages, { frontmatter } from "./vite.mdx.mjs";

/** The sections and blocks the renderer draws (src/site/sections.jsx). Any other component shows a notice. */
export const SUPPORTED = new Set(["Hero", "Features", "Feature", "Faq", "Question", "Cta", "Note", "Info", "Tip", "Warning", "Check", "Danger"]);

const VIRTUAL = "site:pages";
const RESOLVED = "\0site:pages";
const PAGE = /^[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*$/;

/** site.json as the renderer reads it: `{ name, footer, action, pages: [{ page, title }] }`, bad entries left out. */
export function siteOf(config, warn = () => {}) {
	const seen = new Set();
	const pages = [];
	for (const p of Array.isArray(config.pages) ? config.pages : []) {
		const page = typeof p === "string" ? p : p?.page;
		if (typeof page !== "string" || !PAGE.test(page)) { warn(`site.json: "${page}" is not a page name (lowercase letters, digits, hyphens and slashes)`); continue; }
		if (seen.has(page)) { warn(`site.json lists ${page} twice`); continue; }
		seen.add(page);
		pages.push({ page, title: (typeof p === "object" && p.title) || page.split("/").pop() });
	}
	const action = config.action && typeof config.action.text === "string" && typeof config.action.href === "string" ? { text: config.action.text, href: config.action.href } : null;
	return { name: typeof config.name === "string" ? config.name : "", footer: typeof config.footer === "string" ? config.footer : "", action, pages };
}

/** Every page name in site.json order. */
export const pagesOf = (site) => site.pages.map((p) => p.page);

export default function site({ content = "content", unsupported = "src/site/unsupported.jsx" } = {}) {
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
			config.pages.forEach(({ page, title }, i) => {
				const found = [`${page}.mdx`, `${page}.md`].map((f) => join(dir, f)).find((f) => existsSync(f));
				if (!found) {
					this.warn(`site.json lists ${page}, but there is no ${page}.mdx`);
					return;
				}
				const [fm] = frontmatter(readFileSync(found, "utf8"));
				lines.push(`import P${i} from ${JSON.stringify(found)};`);
				pages.push(`{ page: ${JSON.stringify(page)}, title: ${JSON.stringify(title)}, description: ${JSON.stringify(fm.description ?? "")}, Content: P${i} }`);
			});
			const { name, footer, action } = config;
			return `${lines.join("\n")}\nexport const site = ${JSON.stringify({ name, footer, action })};\nexport const pages = [${pages.join(",\n")}];\n`;
		},
	};
	return [load, ...mdxPages({ content, supported: SUPPORTED, unsupported, kind: "site" })];
}
