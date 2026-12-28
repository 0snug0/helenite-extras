// The site's changelog is the docs' changelog: one file, docs/site/start/changelog.mdx, newest first. An entry is a
// `## 13 December 2026` section (what the docs app, `mint` and any markdown reader show as it is), or Mintlify's
// `<Update label="13 December 2026" description="...">` block. This turns it into the virtual
// module `site:changelog` ({ Content, entries, areas, newest }), compiled by the same MDX build as the pages, so the
// Changelog page shows the same entries and nothing is written twice. With no file, or no entry in it, the page says
// so. A line starts with its area in bold ("**Plan.** ..."): the page narrows to one area, and Home shows the newest line.
import { existsSync, readFileSync } from "node:fs";

const VIRTUAL = "site:changelog";
const RESOLVED = "\0site:changelog";

const bare = (source) => String(source).replace(/^(```|~~~)[\s\S]*?^\1/gm, "").replace(/`[^`\n]*`/g, "");

/** The areas a line may start with, as they are written and as the route names them. */
export const AREAS = ["Plan", "Agents", "Build", "Write"];
const LINE = new RegExp(`^[-*] +(?:\\*\\*(${AREAS.join("|")})\\.\\*\\* *)?(.*)$`);

/** The `##` sections of a changelog as `{ label, body }`, outside code fences; what stands before the first is left out. */
function sectionsIn(source) {
	const fm = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(source)?.[0] ?? "";
	const out = [];
	let fence = null;
	for (const line of source.slice(fm.length).split(/\r?\n/)) {
		const mark = /^(```|~~~)/.exec(line)?.[1];
		if (mark && (!fence || fence === mark)) fence = fence ? null : mark;
		const heading = fence || mark ? null : /^## +(.+?)\s*$/.exec(line);
		if (heading) out.push({ label: heading[1], body: [] });
		else out.at(-1)?.body.push({ text: line, code: !!(fence || mark) });
	}
	return { fm, sections: out };
}

/** Each day's list lines as `{ area, text, links }`: `area` is "plan" and so on, or "" for a line that names none. */
export function linesOf(source) {
	return sectionsIn(String(source)).sections.map(({ label, body }) => ({
		label,
		lines: body.filter((l) => !l.code).map((l) => LINE.exec(l.text)).filter(Boolean).map(([, area = "", text]) => ({
			area: area.toLowerCase(),
			text,
			links: [...text.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)].map((m) => ({ text: m[1], href: m[2] })),
		})),
	}));
}

/** A line in short, for Home: plain words, up to the first comma, colon or full stop. */
export function shortOf(text) {
	const plain = String(text).replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[`*]/g, "");
	return plain.split(/[,.;:](?:\s|$)/)[0].trim();
}

/** How many entries a changelog holds: its `<Update>` blocks, or else its `##` sections, outside code fences. */
export function entriesIn(source) {
	const text = bare(source);
	return [...text.matchAll(/<Update[\s>]/g)].length || [...text.matchAll(/^## +\S/gm)].length;
}

/**
 * A changelog written as `##` sections, as `<Update label areas>` blocks: each heading becomes an entry's label, the
 * text under it the entry and `areas` the areas its lines name. What stands before the first heading (an introduction)
 * is left out: the page has its own. Links to docs pages (`/write/editor#fold-a-section`) are kept: the site opens them
 * in the docs. A file that already uses `<Update>` is returned as it is.
 */
export function asUpdates(source) {
	const text = String(source);
	if (/<Update[\s>]/.test(bare(text))) return text;
	const { fm, sections } = sectionsIn(text);
	const days = linesOf(text);
	const blocks = sections.map((s, i) => {
		const areas = [...new Set(days[i].lines.map((l) => l.area).filter(Boolean))];
		return `<Update label=${JSON.stringify(s.label)} areas=${JSON.stringify(areas.join(" "))}>\n\n${s.body.map((l) => l.text).join("\n").trim()}\n\n</Update>`;
	});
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
			const source = existsSync(file) ? readFileSync(file, "utf8") : "";
			const entries = entriesIn(source);
			if (!entries) return 'export const Content = null;\nexport const entries = 0;\nexport const areas = [];\nexport const newest = "";\n';
			const lines = linesOf(source).flatMap((d) => d.lines);
			const areas = [...new Set(lines.map((l) => l.area).filter(Boolean))];
			return `import Content from ${JSON.stringify(file)};\nexport { Content };\nexport const entries = ${entries};\nexport const areas = ${JSON.stringify(areas)};\nexport const newest = ${JSON.stringify(shortOf(lines[0]?.text ?? ""))};\n`;
		},
	};
}
