// The docs build: reads a Mintlify docs folder (docs.json and .mdx pages) and turns it into the virtual module
// `docs:site`, which the renderer in src/docs/ draws with Helenite's design-system parts. The pages compile through the
// shared MDX build (vite.mdx.mjs): one view.js, images inlined, no network and no change to the app sandbox.
//
//   import docs from "./vite.docs.mjs";
//   plugins: [docs({ content: "content" })]
//
// `docs:site` exports `navigation` (docs.json), `pages` (`{ path, title, description, headings, Content }`, the headings
// being the page's `##` and `###` with their ids) and `index`, what search reads: each page's title, description,
// headings and plain text (`{ path, title, description, lead, sections: [{ id, text, level, body }] }`).
//
// docs.json: Mintlify's `navigation.tabs[].groups[].pages` (or `navigation.groups` / `navigation.pages` without tabs).
// A tab may add `short`, a name for narrow panes (Mintlify ignores keys it does not know). `colors`, `logo` and `theme`
// are ignored: the app follows Helenite's theme, light or dark.
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import mdxPages, { componentsUsed, frontmatter, headingIds, IMAGE_FAIL, IMAGE_WARN, slugOf } from "./vite.mdx.mjs";

export { componentsUsed, frontmatter, headingIds, IMAGE_FAIL, IMAGE_WARN, slugOf };

/** The Mintlify components the renderer draws (src/docs/components.jsx). Any other one shows a notice. */
export const SUPPORTED = new Set([
	"Note", "Info", "Tip", "Warning", "Check", "Danger",
	"Card", "CardGroup", "Columns", "Tabs", "Tab", "Accordion", "AccordionGroup", "Steps", "Step", "Frame", "CodeGroup",
]);

const VIRTUAL = "docs:site";
const RESOLVED = "\0docs:site";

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
		let id = first.includes("/") ? first.split("/")[0] : slugOf(t.title) || `tab-${i + 1}`;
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
			const navigation = navigationOf(JSON.parse(readFileSync(file, "utf8")));
			const lines = [];
			const pages = [];
			const index = [];
			pagesOf(navigation).forEach((path, i) => {
				const page = join(dir, `${path}.mdx`);
				const md = join(dir, `${path}.md`);
				const found = existsSync(page) ? page : existsSync(md) ? md : null;
				if (!found) {
					this.warn(`docs.json lists ${path}, but there is no ${path}.mdx`);
					return;
				}
				const [fm] = frontmatter(readFileSync(found, "utf8"));
				const head = `path: ${JSON.stringify(path)}, title: ${JSON.stringify(fm.title || path.split("/").pop())}, description: ${JSON.stringify(fm.description ?? "")}`;
				lines.push(`import P${i}, { outline as O${i} } from ${JSON.stringify(found)};`);
				pages.push(`{ ${head}, headings: O${i}.headings.map(({ id, text, level }) => ({ id, text, level })), Content: P${i} }`);
				index.push(`{ ${head}, lead: O${i}.lead, sections: O${i}.headings }`);
			});
			return `${lines.join("\n")}\nexport const navigation = ${JSON.stringify(navigation)};\nexport const pages = [${pages.join(",\n")}];\nexport const index = [${index.join(",\n")}];\n`;
		},
	};
	return [site, ...mdxPages({ content, supported: new Set([...SUPPORTED, ...components]), unsupported, kind: "docs app", outline: true })];
}
