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

/** A remark step that keeps a code fence's meta (```js app.js -> "app.js") for the renderer's code block title. */
function remarkCodeMeta() {
	const walk = (node) => {
		if (node.type === "code" && node.meta) node.data = { ...node.data, hProperties: { ...node.data?.hProperties, "data-meta": node.meta } };
		for (const child of node.children ?? []) walk(child);
	};
	return walk;
}

/** A remark step that draws an `<img>` written as JSX through the renderer's `img`, like `![alt](src)`. */
function remarkImages() {
	const walk = (node) => {
		if (/^mdxJsx/.test(node.type) && node.name === "img" && node.data) delete node.data._mdxExplicitJsx;
		for (const child of node.children ?? []) walk(child);
	};
	return walk;
}

/**
 * The Vite plugins that compile the pages. `content` is the pages' folder (relative to the project, or absolute);
 * `supported` the component names the renderer draws; `unsupported` the module whose `unsupported(name)` draws the
 * notice for any other; `kind` names the app in messages ("docs app", "site").
 */
export default function mdxPages({ content = "content", supported = new Set(), unsupported, kind = "app" } = {}) {
	let root = process.cwd();
	let dir = "";
	const mdxPlugin = mdx({ jsxImportSource: "preact", remarkPlugins: [remarkGfm, remarkCodeMeta, remarkImages], development: false });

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
	return [pre, { ...mdxPlugin, enforce: "pre" }];
}
