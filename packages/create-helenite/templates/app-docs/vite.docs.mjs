// The docs build: reads a Mintlify docs folder (docs.json and .mdx pages) and turns it into the virtual module
// `docs:site`, which the renderer in src/docs/ draws with Helenite's design-system parts. The pages compile through the
// shared MDX build (vite.mdx.mjs): one view.js, images inlined, no network and no change to the app sandbox.
//
//   import docs from "./vite.docs.mjs";
//   plugins: [docs({ content: "content" })]
//
// docs.json: Mintlify's `navigation.tabs[].groups[].pages` (or `navigation.groups` / `navigation.pages` without tabs).
// A tab may add `short`, a name for narrow panes (Mintlify ignores keys it does not know). `colors`, `logo` and `theme`
// are ignored: the app follows Helenite's theme, light or dark. `redirects` (a moved page) are followed.
// A page's frontmatter may add `keywords`, one line of other words people search it by (Mintlify's key).
// Each page also carries the build's index (vite.docs-index.mjs): `headings`, `sections` and `linkedFrom`.
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileOf, indexSite, redirectsOf } from "./vite.docs-index.mjs";
import mdxPages, { componentsUsed, frontmatter, IMAGE_FAIL, IMAGE_WARN } from "./vite.mdx.mjs";

export { componentsUsed, frontmatter, IMAGE_FAIL, IMAGE_WARN, indexSite, redirectsOf };

/** The Mintlify components the renderer draws (src/docs/components.jsx). Any other one shows a notice. */
export const SUPPORTED = new Set([
	"Note", "Info", "Tip", "Warning", "Check", "Danger",
	"Card", "CardGroup", "Columns", "Tabs", "Tab", "Accordion", "AccordionGroup", "Steps", "Step", "Frame", "CodeGroup",
]);

const VIRTUAL = "docs:site";
const RESOLVED = "\0docs:site";

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** Flattens a Mintlify `pages` list (page paths, or nested `{ group, pages }`) into entries with a level. */
function entriesOf(pages, level, out) {
	for (const p of pages ?? []) {
		if (typeof p === "string") out.push({ page: p.replace(/^\/+/, "").replace(/\.mdx?$/, ""), level });
		else if (p && Array.isArray(p.pages)) {
			out.push({ heading: p.group ?? "", level });
			entriesOf(p.pages, level + 1, out);
		}
	}
	return out;
}

/** docs.json as the renderer's navigation: `{ name, tabs: [{ id, title, short, groups: [{ title, entries }] }] }`. */
export function navigationOf(config) {
	const nav = config.navigation ?? {};
	const groupsOf = (list) => (list ?? []).map((g) => ({ title: g.group ?? "", entries: entriesOf(g.pages, 1, []) }));
	const raw = Array.isArray(nav.tabs) && nav.tabs.length
		? nav.tabs.map((t) => ({ title: t.tab ?? "", short: t.short, groups: t.groups ? groupsOf(t.groups) : [{ title: "", entries: entriesOf(t.pages, 1, []) }] }))
		: [{ title: config.name ?? "Docs", groups: nav.groups ? groupsOf(nav.groups) : [{ title: "", entries: entriesOf(nav.pages, 1, []) }] }];
	const used = new Set();
	const tabs = raw.map((t, i) => {
		// The tab's id is the folder its first page sits in ("agents/index" -> "agents"), so old links by group still work.
		const first = t.groups.flatMap((g) => g.entries).find((e) => e.page)?.page ?? "";
		let id = first.includes("/") ? first.split("/")[0] : slug(t.title) || `tab-${i + 1}`;
		if (used.has(id)) id = `${id}-${i + 1}`;
		used.add(id);
		return { id, title: t.title, ...(t.short ? { short: t.short } : {}), groups: t.groups };
	});
	return { name: config.name ?? "", tabs };
}

/** Every page path in docs.json order, each once. */
export const pagesOf = (navigation) => [...new Set(navigation.tabs.flatMap((t) => t.groups.flatMap((g) => g.entries.filter((e) => e.page).map((e) => e.page))))];

/**
 * The Vite plugin. `content` is the docs folder (docs.json and the pages), relative to the project. `unsupported` is
 * the module whose `unsupported(name)` draws the notice for a component Helenite does not show. `components` names
 * the components the app adds to the renderer's own (it hands them to `<Docs components>`), so a page may use them.
 */
export default function docs({ content = "content", unsupported = "src/docs/unsupported.jsx", components = [] } = {}) {
	let root = process.cwd();
	let dir = "";
	const site = {
		name: "helenite-docs",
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
			const file = join(dir, "docs.json");
			this.addWatchFile(file);
			if (!existsSync(file)) this.error(`no docs.json in ${relative(root, dir) || "."}`);
			const config = JSON.parse(readFileSync(file, "utf8"));
			const navigation = navigationOf(config);
			const redirects = redirectsOf(config);
			const index = indexSite(dir, pagesOf(navigation), redirects);
			for (const line of index.broken) this.warn(line);
			const lines = [];
			const pages = [];
			pagesOf(navigation).forEach((path, i) => {
				const found = fileOf(dir, path);
				if (!found) {
					this.warn(`docs.json lists ${path}, but there is no ${path}.mdx`);
					return;
				}
				// The index is made from the page's text, so a change to it builds this module again.
				this.addWatchFile(found);
				const [fm] = frontmatter(readFileSync(found, "utf8"));
				const { headings, sections, linkedFrom } = index.pages.get(path);
				lines.push(`import P${i} from ${JSON.stringify(found)};`);
				pages.push(`{ path: ${JSON.stringify(path)}, title: ${JSON.stringify(fm.title || path.split("/").pop())}, description: ${JSON.stringify(fm.description ?? "")}, keywords: ${JSON.stringify(fm.keywords ?? "")}, headings: ${JSON.stringify(headings)}, sections: ${JSON.stringify(sections)}, linkedFrom: ${JSON.stringify(linkedFrom)}, Content: P${i} }`);
			});
			return `${lines.join("\n")}\nexport const navigation = ${JSON.stringify(navigation)};\nexport const redirects = ${JSON.stringify(redirects)};\nexport const pages = [${pages.join(",\n")}];\n`;
		},
	};
	return [site, ...mdxPages({ content, supported: new Set([...SUPPORTED, ...components]), unsupported, kind: "docs app" })];
}
