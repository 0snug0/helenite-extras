// The docs build: reads a Mintlify docs folder (docs.json and .mdx pages) and turns it into the virtual module
// `docs:site`, which the renderer in src/docs/ draws with Helenite's design-system parts. Every page compiles into the
// one view.js (MDX through @mdx-js/rollup, JSX for Preact), and local images are inlined as data: URLs, so the app
// needs no extra file, no network and no change to the app sandbox.
//
//   import docs from "./vite.docs.mjs";
//   plugins: [docs({ content: "content" })]
//
// docs.json: Mintlify's `navigation.tabs[].groups[].pages` (or `navigation.groups` / `navigation.pages` without tabs).
// A tab may add `short`, a name for narrow panes (Mintlify ignores keys it does not know). `colors`, `logo` and `theme`
// are ignored: the app follows Helenite's theme, light or dark.
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import mdx from "@mdx-js/rollup";
import remarkGfm from "remark-gfm";

/** The Mintlify components the renderer draws (src/docs/components.jsx). Any other one shows a notice. */
export const SUPPORTED = new Set([
	"Note", "Info", "Tip", "Warning", "Check", "Danger",
	"Card", "CardGroup", "Columns", "Tabs", "Tab", "Accordion", "AccordionGroup", "Steps", "Step", "Frame", "CodeGroup",
]);
/** An image over this many bytes makes a build warning; over IMAGE_FAIL the build fails. */
export const IMAGE_WARN = 300 * 1024;
export const IMAGE_FAIL = 2 * 1024 * 1024;

const VIRTUAL = "docs:site";
const RESOLVED = "\0docs:site";
const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".svg": "image/svg+xml" };

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** `--- key: value ---` at the top of a page: the keys Mintlify uses are one-line strings. Returns [data, rest]. */
export function frontmatter(source) {
	const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
	if (!m) return [{}, source];
	const data = {};
	for (const line of m[1].split(/\r?\n/)) {
		const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
		if (!kv) continue;
		let v = kv[2].trim();
		if (/^(["']).*\1$/.test(v)) v = v.slice(1, -1);
		data[kv[1]] = v;
	}
	// Keep the line count, so MDX errors point at the right line of the file.
	return [data, "\n".repeat(m[0].split("\n").length - 1) + source.slice(m[0].length)];
}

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

/** The capitalised JSX tags a page uses (`<Note>`, `<Card ...>`), outside code fences and inline code. */
export function componentsUsed(source) {
	const text = source.replace(/^(```|~~~)[\s\S]*?^\1/gm, "").replace(/`[^`\n]*`/g, "");
	return [...new Set([...text.matchAll(/<([A-Z][A-Za-z0-9]*)[\s/>]/g)].map((m) => m[1]))];
}

/** A remark step that keeps a code fence's meta (```js app.js -> "app.js") for the renderer's code block title. */
function remarkCodeMeta() {
	const walk = (node) => {
		if (node.type === "code" && node.meta) node.data = { ...node.data, hProperties: { ...node.data?.hProperties, "data-meta": node.meta } };
		for (const child of node.children ?? []) walk(child);
	};
	return walk;
}

/**
 * The Vite plugin. `content` is the docs folder (docs.json and the pages), relative to the project. `unsupported` is
 * the module whose `unsupported(name)` draws the notice for a component Helenite does not show.
 */
export default function docs({ content = "content", unsupported = "src/docs/unsupported.jsx" } = {}) {
	let root = process.cwd();
	let dir = "";
	const mdxPlugin = mdx({ jsxImportSource: "preact", remarkPlugins: [remarkGfm, remarkCodeMeta], development: false });

	/** Inlines a local image as a data: URL, warning over IMAGE_WARN and failing over IMAGE_FAIL. */
	const inline = (ctx, src, file) => {
		if (/^(?:[a-z]+:|\/\/|#)/i.test(src)) return src;
		const path = src.startsWith("/") ? join(dir, src) : resolve(dirname(file), src);
		const type = MIME[extname(path).toLowerCase()];
		if (!type || !existsSync(path)) {
			ctx.warn(`${relative(root, file)}: image ${src} not found`);
			return src;
		}
		const size = statSync(path).size;
		const where = `${relative(root, file)}: image ${src} is ${Math.round(size / 1024)} KB`;
		if (size > IMAGE_FAIL) ctx.error(`${where}, over the ${IMAGE_FAIL / 1024 / 1024} MB limit for an image in a docs app`);
		if (size > IMAGE_WARN) ctx.warn(`${where}; images are built into view.js, so keep them small`);
		return `data:${type};base64,${readFileSync(path).toString("base64")}`;
	};

	const pre = {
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
			pagesOf(navigation).forEach((path, i) => {
				const page = join(dir, `${path}.mdx`);
				const md = join(dir, `${path}.md`);
				const found = existsSync(page) ? page : existsSync(md) ? md : null;
				if (!found) {
					this.warn(`docs.json lists ${path}, but there is no ${path}.mdx`);
					return;
				}
				const [fm] = frontmatter(readFileSync(found, "utf8"));
				lines.push(`import P${i} from ${JSON.stringify(found)};`);
				pages.push(`{ path: ${JSON.stringify(path)}, title: ${JSON.stringify(fm.title || path.split("/").pop())}, description: ${JSON.stringify(fm.description ?? "")}, Content: P${i} }`);
			});
			return `${lines.join("\n")}\nexport const navigation = ${JSON.stringify(navigation)};\nexport const pages = [${pages.join(",\n")}];\n`;
		},
		transform(code, id) {
			if (!/\.mdx?$/.test(id.split("?")[0])) return null;
			const [fm, body] = frontmatter(code);
			let text = body
				.replace(/(!\[[^\]]*\]\()([^)\s]+)((?:\s+"[^"]*")?\))/g, (_, a, src, b) => `${a}${inline(this, src, id)}${b}`)
				.replace(/(<img\b[^>]*?\bsrc=)(["'])([^"']+)\2/g, (_, a, q, src) => `${a}${q}${inline(this, src, id)}${q}`);
			const unknown = componentsUsed(text).filter((n) => !SUPPORTED.has(n));
			for (const name of unknown) this.warn(`${relative(root, id)}: <${name}> is not shown in Helenite`);
			const notice = resolve(root, unsupported);
			const head = [`export const frontmatter = ${JSON.stringify(fm)};`];
			if (unknown.length) {
				head.unshift(`import { unsupported as __unsupported } from ${JSON.stringify(notice)};`);
				for (const name of unknown) head.push(`export const ${name} = __unsupported(${JSON.stringify(name)});`);
			}
			text = `${head.join("\n")}\n\n${text}`;
			return { code: text, map: null };
		},
	};
	return [pre, { ...mdxPlugin, enforce: "pre" }];
}
