// The MDX build shared by the content templates (app-docs, app-site): each .mdx page compiles into the one view.js
// (MDX through @mdx-js/rollup, JSX for Preact), its frontmatter becomes `export const frontmatter`, local images are
// inlined as data: URLs, and a component the renderer does not draw gets a notice instead, with a build warning. So the
// app needs no extra file, no network and no change to the app sandbox.
//
//   import mdxPages from "./vite.mdx.mjs";
//   plugins: [...mdxPages({ content: "content", supported: new Set(["Hero"]), unsupported: "src/site/unsupported.jsx" })]
//
// create-helenite copies this file into app-docs and app-site projects; this copy (templates/app-docs) is the one source.
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import mdx from "@mdx-js/rollup";
import remarkGfm from "remark-gfm";

/** An image over this many bytes makes a build warning; over IMAGE_FAIL the build fails. */
export const IMAGE_WARN = 300 * 1024;
export const IMAGE_FAIL = 2 * 1024 * 1024;

const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".svg": "image/svg+xml" };

/** `--- key: value ---` at the top of a page: one-line strings. Returns [data, rest]. */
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

/** The capitalised JSX tags a page uses (`<Note>`, `<Card ...>`), outside code fences and inline code. */
export function componentsUsed(source) {
	const text = source.replace(/^(```|~~~)[\s\S]*?^\1/gm, "").replace(/`[^`\n]*`/g, "");
	return [...new Set([...text.matchAll(/<([A-Z][A-Za-z0-9]*)[\s/>]/g)].map((m) => m[1]))];
}

/** A heading's id from its text: lower case, accents dropped, words joined by "-", at most 60 characters. */
export const slugOf = (text) => String(text).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");

/** The ids of a page's headings, in order and each once on the page: a repeat gets "-2", "-3"; one with no letters is "section". */
export function headingIds(texts) {
	const used = new Set();
	return texts.map((text) => {
		const base = slugOf(text) || "section";
		let id = base;
		for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
		used.add(id);
		return id;
	});
}

/** The most text kept for one section of a page in its outline (the search index is built into view.js). */
const SECTION_TEXT = 4000;

/**
 * A remark step that reads a page's outline into `store` (by file path): each top-level `##` and `###` gets an id (set
 * on the element, so a link can land on it) and the words under it; the words before the first one are the `lead`.
 * Code fences are left out; a component's `title` and `caption` count as words.
 */
function remarkOutline(store) {
	const textOf = (node) => (node.type === "text" || node.type === "inlineCode" ? node.value : (node.children ?? []).map(textOf).join(""));
	const words = (node, out) => {
		if (node.type === "code" || node.type === "mdxjsEsm" || node.type === "mdxFlowExpression" || node.type === "mdxTextExpression") return;
		if (node.type === "text" || node.type === "inlineCode") out.push(node.value);
		for (const a of node.attributes ?? []) if ((a.name === "title" || a.name === "caption") && typeof a.value === "string") out.push(a.value);
		for (const child of node.children ?? []) words(child, out);
	};
	const squash = (list) => list.join(" ").replace(/\s+/g, " ").trim().slice(0, SECTION_TEXT);
	return (tree, file) => {
		const heads = tree.children.filter((n) => n.type === "heading" && (n.depth === 2 || n.depth === 3));
		const ids = headingIds(heads.map(textOf));
		const lead = [];
		const sections = [];
		for (const node of tree.children) {
			const i = heads.indexOf(node);
			if (i < 0) {
				words(node, sections.length ? sections[sections.length - 1].words : lead);
				continue;
			}
			node.data = { ...node.data, hProperties: { ...node.data?.hProperties, id: ids[i] } };
			sections.push({ id: ids[i], text: textOf(node).replace(/\s+/g, " ").trim(), level: node.depth, words: [] });
		}
		store.set(file.path, { lead: squash(lead), headings: sections.map(({ words: w, ...h }) => ({ ...h, body: squash(w) })) });
	};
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
 * The Vite plugins that compile the pages. `content` is the pages' folder (relative to the project, or absolute);
 * `supported` the component names the renderer draws; `unsupported` the module whose `unsupported(name)` draws the
 * notice for any other; `kind` names the app in messages ("docs app", "site"). With `outline`, each page also exports
 * `outline` (`{ lead, headings: [{ id, text, level, body }] }`) and its `##` and `###` headings carry those ids.
 */
export default function mdxPages({ content = "content", supported = new Set(), unsupported, kind = "app", outline = false } = {}) {
	let root = process.cwd();
	let dir = "";
	const outlines = new Map();
	const mdxPlugin = mdx({ jsxImportSource: "preact", remarkPlugins: [remarkGfm, remarkCodeMeta, ...(outline ? [[remarkOutline, outlines]] : [])], development: false });
	const compile = typeof mdxPlugin.transform === "function" ? mdxPlugin.transform : mdxPlugin.transform?.handler;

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
		if (size > IMAGE_FAIL) ctx.error(`${where}, over the ${IMAGE_FAIL / 1024 / 1024} MB limit for an image in a ${kind}`);
		if (size > IMAGE_WARN) ctx.warn(`${where}; images are built into view.js, so keep them small`);
		return `data:${type};base64,${readFileSync(path).toString("base64")}`;
	};

	const pre = {
		name: "helenite-mdx-pages",
		enforce: "pre",
		configResolved(config) {
			root = config.root;
			dir = isAbsolute(content) ? content : resolve(root, content);
		},
		transform(code, id) {
			if (!/\.mdx?$/.test(id.split("?")[0])) return null;
			const [fm, body] = frontmatter(code);
			let text = body
				.replace(/(!\[[^\]]*\]\()([^)\s]+)((?:\s+"[^"]*")?\))/g, (_, a, src, b) => `${a}${inline(this, src, id)}${b}`)
				.replace(/(<img\b[^>]*?\bsrc=)(["'])([^"']+)\2/g, (_, a, q, src) => `${a}${q}${inline(this, src, id)}${q}`);
			const unknown = componentsUsed(text).filter((n) => !supported.has(n));
			for (const name of unknown) this.warn(`${relative(root, id)}: <${name}> is not shown in Helenite`);
			const head = [`export const frontmatter = ${JSON.stringify(fm)};`];
			if (unknown.length && unsupported) {
				head.unshift(`import { unsupported as __unsupported } from ${JSON.stringify(resolve(root, unsupported))};`);
				for (const name of unknown) head.push(`export const ${name} = __unsupported(${JSON.stringify(name)});`);
			}
			text = `${head.join("\n")}\n\n${text}`;
			return { code: text, map: null };
		},
	};
	// The compiled page, with its outline added as an export once the remark step above has read it.
	const compiled = {
		...mdxPlugin,
		enforce: "pre",
		async transform(code, id, ...rest) {
			const out = await compile.call(this, code, id, ...rest);
			const found = outline && out ? outlines.get(id) ?? outlines.get(id.split("?")[0]) : null;
			return found ? { ...out, code: `${out.code}\nexport const outline = ${JSON.stringify(found)};\n` } : out;
		},
	};
	return [pre, compiled];
}
