// The site's changelog is the docs' changelog: one file, docs/site/start/changelog.mdx, newest first. An entry is a
// `## 13 December 2026` section (what the docs app, `mint` and any markdown reader show as it is), or Mintlify's
// `<Update label="13 December 2026" description="...">` block. This turns it into the virtual
// module `site:changelog` ({ Content, entries }), compiled by the same MDX build as the pages, so the Changelog page
// shows the same entries and nothing is written twice. With no file, or no entry in it, the page says so.
import { existsSync, readFileSync } from "node:fs";

const VIRTUAL = "site:changelog";
const RESOLVED = "\0site:changelog";

const bare = (source) => String(source).replace(/^(```|~~~)[\s\S]*?^\1/gm, "").replace(/`[^`\n]*`/g, "");

/** How many entries a changelog holds: its `<Update>` blocks, or else its `##` sections, outside code fences. */
export function entriesIn(source) {
	const text = bare(source);
	return [...text.matchAll(/<Update[\s>]/g)].length || [...text.matchAll(/^## +\S/gm)].length;
}

/**
 * A changelog written as `##` sections, as `<Update label>` blocks: each heading becomes an entry's label and the text
 * under it the entry. What stands before the first heading (an introduction) is left out: the page has its own, and a
 * link to a docs page (`[text](/build/create)`) becomes its text: those paths are the docs', not the site's. A file that
 * already uses `<Update>` is returned as it is.
 */
export function asUpdates(source) {
	const text = String(source);
	if (/<Update[\s>]/.test(bare(text))) return text;
	const fm = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(text)?.[0] ?? "";
	const out = [];
	let entry = null;
	let fence = null;
	for (const line of text.slice(fm.length).split(/\r?\n/)) {
		const mark = /^(```|~~~)/.exec(line)?.[1];
		if (mark && (!fence || fence === mark)) fence = fence ? null : mark;
		const heading = fence || mark ? null : /^## +(.+?)\s*$/.exec(line);
		if (heading) {
			if (entry) out.push(entry);
			entry = { label: heading[1], lines: [] };
		} else if (entry) entry.lines.push(fence || mark ? line : line.replace(/\[([^\]]+)\]\(\/[^)\s]*\)/g, "$1"));
	}
	if (entry) out.push(entry);
	const blocks = out.map((e) => `<Update label=${JSON.stringify(e.label)}>\n\n${e.lines.join("\n").trim()}\n\n</Update>`);
	return `${fm}\n${blocks.join("\n\n")}\n`;
}

export default function changelog({ file }) {
	return {
		name: "helenite-site-changelog",
		enforce: "pre",
		resolveId(id) {
			return id === VIRTUAL ? RESOLVED : null;
		},
		load(id) {
			// The changelog page itself: its `##` sections as `<Update>` blocks, before the MDX build reads it.
			if (id === file) return asUpdates(readFileSync(file, "utf8"));
			if (id !== RESOLVED) return null;
			// Only a file that is there is watched: Vite's dev server (the tests) takes a watched file for an import.
			if (existsSync(file)) this.addWatchFile(file);
			const entries = existsSync(file) ? entriesIn(readFileSync(file, "utf8")) : 0;
			if (!entries) return "export const Content = null;\nexport const entries = 0;\n";
			return `import Content from ${JSON.stringify(file)};\nexport { Content };\nexport const entries = ${entries};\n`;
		},
	};
}
