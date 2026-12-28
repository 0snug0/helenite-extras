// The docs index, made at build time from the pages' source: each page's headings (for "On this page" and links to a
// heading), its text by section (for search), and which pages link to it ("Linked from"). It also finds links to a
// page or a heading that is not there. Text work only, no DOM and no MDX compile, so a test can run it on a folder.
//
//   const { pages, broken } = indexSite(dir, navigation, redirects)
//   pages.get("guides/start") -> { headings: [{ id, text, level }], sections: [{ id, heading, text }], linkedFrom: [path] }
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { frontmatter } from "./vite.mdx.mjs";
import { linkTarget, slugOf } from "./src/docs/links.mjs";

/** docs.json's `redirects` (`[{ source: "/old", destination: "/new" }]`, Mintlify's key) as `{ old: new }`. */
export function redirectsOf(config) {
	const clean = (s) => String(s ?? "").split(/[?#]/)[0].replace(/^\/+|\/+$/g, "").replace(/\.mdx?$/, "");
	const out = {};
	for (const r of Array.isArray(config.redirects) ? config.redirects : []) {
		const from = clean(r?.source);
		const to = clean(r?.destination);
		if (from && to && from !== to) out[from] = to;
	}
	return out;
}

/** A line of markdown as the words a reader sees: no tags, link targets, images' addresses or marks. */
export function plain(text) {
	return text
		.replace(/<([A-Za-z][\w.]*)\b([^>]*)>/g, (_, __, attrs) => [...attrs.matchAll(/\b(?:title|caption|alt)=(["'])(.*?)\1/g)].map((m) => ` ${m[2]} `).join(""))
		.replace(/<\/[A-Za-z][\w.]*>/g, " ")
		.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
		.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
		.replace(/\[\^[^\]]+\]:?/g, "")
		.replace(/^\s*(?:[-*+]|\d+\.)\s+(?:\[[ xX]\]\s+)?/gm, "")
		.replace(/^\s*>\s?/gm, "")
		.replace(/^\s*\|?[\s:|-]*-{3,}[\s:|-]*$/gm, "")
		.replace(/[*~`]+/g, "")
		.replace(/[_|]/g, " ")
		.replace(/\{\/\*[\s\S]*?\*\/\}/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

/** The links a stretch of markdown makes: `[text](href)` and `href="…"`, not images and not inside inline code. */
function linksIn(text) {
	const bare = text.replace(/`[^`\n]*`/g, "");
	const out = [];
	for (const m of bare.matchAll(/(?<!!)\[[^\]]*\]\(\s*([^)\s]+)(?:\s+"[^"]*")?\s*\)/g)) out.push(m[1]);
	for (const m of bare.matchAll(/\bhref=(["'])([^"']+)\1/g)) out.push(m[2]);
	return out;
}

/**
 * One page's source as `{ headings, sections, links }`. A section is the text from one `##` or `###` heading to the
 * next; the first, with id "", is what comes before any heading. Code fences count as text and make no links.
 */
export function indexPage(source) {
	const [, body] = frontmatter(source);
	const headings = [];
	const sections = [{ id: "", heading: "", lines: [] }];
	const links = [];
	const used = new Map();
	let fence = null;
	for (const line of body.split(/\r?\n/)) {
		const mark = /^\s*(```+|~~~+)/.exec(line);
		if (mark) {
			if (!fence) fence = mark[1][0];
			else if (mark[1][0] === fence) fence = null;
			continue;
		}
		if (fence) {
			sections.at(-1).lines.push(line.replace(/[*_~`|<>]/g, " "));
			continue;
		}
		if (/^(?:import|export)\s/.test(line)) continue;
		const h = /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
		links.push(...linksIn(line));
		if (!h) {
			sections.at(-1).lines.push(plain(line));
			continue;
		}
		const text = plain(h[2]);
		const base = slugOf(text) || "section";
		const n = (used.get(base) ?? 0) + 1;
		used.set(base, n);
		const id = n > 1 ? `${base}-${n}` : base;
		headings.push({ id, text, level: h[1].length });
		sections.push({ id, heading: text, lines: [] });
	}
	return {
		headings,
		sections: sections.map((s) => ({ id: s.id, heading: s.heading, text: s.lines.join(" ").replace(/\s+/g, " ").trim() })).filter((s) => s.id || s.text),
		links: [...new Set(links)],
	};
}

/** The file of a page path in the docs folder (`.mdx`, then `.md`), or null. */
export function fileOf(dir, path) {
	for (const ext of [".mdx", ".md"]) if (existsSync(join(dir, `${path}${ext}`))) return join(dir, `${path}${ext}`);
	return null;
}

/**
 * The index of a docs folder: `pages` (path -> `{ headings, sections, linkedFrom }`, in `paths` order) and `broken`, one
 * line of words per link to a page or heading that is not there. `paths` are docs.json's pages; `redirects` as
 * `redirectsOf` gives them, so a link to a moved page counts for the page it moved to.
 */
export function indexSite(dir, paths, redirects = {}) {
	const read = new Map();
	for (const path of paths) {
		const file = fileOf(dir, path);
		if (file) read.set(path, indexPage(readFileSync(file, "utf8")));
	}
	const site = { pages: [...read.keys()].map((path) => ({ path })), redirects };
	const pages = new Map([...read].map(([path, p]) => [path, { headings: p.headings, sections: p.sections, linkedFrom: [] }]));
	const broken = [];
	for (const [from, p] of read) {
		for (const href of p.links) {
			const to = linkTarget(href, from, site);
			if (to?.kind !== "page") continue;
			const target = pages.get(to.page);
			if (!target) {
				// A file beside the pages (an image, a download) is not a page.
				if (/\.[a-z0-9]+$/i.test(href.split(/[?#]/)[0]) && !/\.mdx?$/i.test(href.split(/[?#]/)[0])) continue;
				broken.push(`${from}: link to ${href}, but there is no page ${to.page}`);
				continue;
			}
			if (to.at && !target.headings.some((h) => h.id === to.at)) broken.push(`${from}: link to ${href}, but ${to.page} has no heading "${to.at}"`);
			if (to.page !== from && !target.linkedFrom.includes(from)) target.linkedFrom.push(from);
		}
	}
	return { pages, broken };
}
