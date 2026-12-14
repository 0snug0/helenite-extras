// @vitest-environment node
// The words in docs/site: every page docs.json lists is there and nothing is left out of it, every link between pages
// lands on a page, every image is a small WebP in docs/site/images with alt text, and no page uses a component the
// renderer does not draw or lists internal package names.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { componentsUsed, frontmatter, navigationOf, pagesOf, SUPPORTED } from "../../create-helenite/templates/app-docs/vite.docs.mjs";
import { EXTRA } from "../vite.adapter.mjs";
import { linkTarget } from "../../create-helenite/templates/app-docs/src/docs/nav.js";

const site = join(import.meta.dirname, "../../../docs/site");
const navigation = navigationOf(JSON.parse(readFileSync(join(site, "docs.json"), "utf8")));
const listed = pagesOf(navigation);
const known = { pages: listed.map((path) => ({ path })), navigation };

/** Every .mdx under docs/site, as a docs.json path. */
function filesIn(dir, out = []) {
	for (const e of readdirSync(dir, { withFileTypes: true })) {
		if (e.isDirectory()) filesIn(join(dir, e.name), out);
		else if (e.name.endsWith(".mdx")) out.push(relative(site, join(dir, e.name)).replace(/\.mdx$/, ""));
	}
	return out;
}
const files = filesIn(site).sort();
const read = (path) => readFileSync(join(site, `${path}.mdx`), "utf8");
/** A page's text without code fences and inline code, where a link or a tag is only an example. */
const prose = (path) => frontmatter(read(path))[1].replace(/^(```|~~~)[\s\S]*?^\1/gm, "").replace(/`[^`\n]*`/g, "");

/** Each picture a page shows: `![alt](src)` and `<img src alt>`. */
function imagesOf(path) {
	const text = prose(path);
	return [
		...[...text.matchAll(/!\[([^\]]*)\]\(([^)\s]+)/g)].map((m) => ({ alt: m[1], src: m[2] })),
		...[...text.matchAll(/<img\b[^>]*>/g)].map((m) => ({ alt: /\balt="([^"]*)"/.exec(m[0])?.[1] ?? "", src: /\bsrc="([^"]*)"/.exec(m[0])?.[1] ?? "" })),
	];
}

/** Images over this size are refused, and all of them together over TOTAL: they are built into view.js. */
const IMAGE_MAX = 150 * 1024;
const TOTAL_MAX = 6 * 1024 * 1024;

describe("docs/site", () => {
	it("has a page for every docs.json entry, and lists every page", () => {
		expect(listed.filter((p) => !existsSync(join(site, `${p}.mdx`)))).toEqual([]);
		expect(files.filter((f) => !listed.includes(f))).toEqual([]);
	});

	it("has the six tabs of the design, and nested groups", () => {
		expect(navigation.tabs.map((t) => t.title)).toEqual(["Start", "Write", "Agents", "Plan and ship", "Build apps", "Reference"]);
		expect(navigation.tabs.some((t) => t.groups.some((g) => g.entries.some((e) => e.heading !== undefined)))).toBe(true);
	});

	it("gives every page a title and a description, and no h1 of its own", () => {
		const bad = files.filter((f) => {
			const [fm, body] = frontmatter(read(f));
			return !fm.title || !fm.description || /^# /m.test(body.replace(/^(```|~~~)[\s\S]*?^\1/gm, ""));
		});
		expect(bad).toEqual([]);
	});

	it("links only to pages that exist", () => {
		const broken = [];
		for (const f of files) {
			const text = prose(f);
			const hrefs = [...text.matchAll(/(?<!!)\[[^\]]*\]\(([^)\s]+)/g), ...text.matchAll(/\bhref="([^"]+)"/g)].map((m) => m[1]);
			for (const href of hrefs) {
				const to = linkTarget(href, f, known);
				if (!to) broken.push(`${f}: ${href}`);
				else if (to.kind === "page" && !listed.includes(to.page)) broken.push(`${f}: ${href}`);
			}
		}
		expect(broken).toEqual([]);
	});

	it("uses only components the renderer draws", () => {
		// The renderer's own, and what Helenite Docs adds to them: <Demo>, the product demos (packages/demos).
		expect(EXTRA).toEqual(["Demo"]);
		const allowed = new Set([...SUPPORTED, ...EXTRA]);
		const unknown = files.flatMap((f) => componentsUsed(frontmatter(read(f))[1]).filter((n) => !allowed.has(n)).map((n) => `${f}: <${n}>`));
		expect(unknown).toEqual([]);
	});

	it("shows only small WebP images from docs/site/images, each with alt text and inside a captioned Frame", () => {
		const bad = [];
		const used = new Set();
		for (const f of files) {
			for (const { alt, src } of imagesOf(f)) {
				const file = src.startsWith("/") ? join(site, src) : resolve(dirname(join(site, f)), src);
				used.add(file);
				if (!src.startsWith("/images/") || !src.endsWith(".webp")) bad.push(`${f}: ${src} is not a .webp in /images`);
				else if (!existsSync(file)) bad.push(`${f}: ${src} is missing`);
				else if (statSync(file).size > IMAGE_MAX) bad.push(`${f}: ${src} is over 150 KB`);
				if (!alt.trim()) bad.push(`${f}: ${src} has no alt text`);
			}
			const frames = [...prose(f).matchAll(/<Frame\b([^>]*)>/g)];
			if (imagesOf(f).length !== frames.length || frames.some((m) => !/\bcaption="[^"]+"/.test(m[1]))) bad.push(`${f}: each image needs its own <Frame caption>`);
		}
		expect(bad).toEqual([]);
		const dir = join(site, "images");
		const all = existsSync(dir) ? readdirSync(dir).filter((n) => !n.startsWith(".")).map((n) => join(dir, n)) : [];
		expect(all.filter((p) => !used.has(p)).map((p) => relative(site, p))).toEqual([]);
		expect(all.reduce((n, p) => n + statSync(p).size, 0)).toBeLessThanOrEqual(TOTAL_MAX);
	});

	it("names no internal package list, and writes the changelog as dated sections", () => {
		expect(files.filter((f) => /where it lives/i.test(read(f)))).toEqual([]);
		const headings = [...prose("start/changelog").matchAll(/^## +(.+)$/gm)].map((m) => m[1]);
		expect(headings.length).toBeGreaterThan(0);
		expect(headings.filter((h) => !/^\d{1,2} [A-Z][a-z]+ \d{4}$/.test(h))).toEqual([]);
		const days = headings.map((h) => Date.parse(h));
		expect([...days].sort((a, b) => b - a)).toEqual(days);
	});
});
