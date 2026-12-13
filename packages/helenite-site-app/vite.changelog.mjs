// The site's changelog is the docs' changelog: one file, docs/site/start/changelog.mdx, in Mintlify's format (an
// `<Update label="13 December 2026" description="...">` per entry, newest first). This turns it into the virtual
// module `site:changelog` ({ Content, entries }), compiled by the same MDX build as the pages, so the Changelog page
// shows the same entries and nothing is written twice. With no file, or no entry in it, the page says so.
import { existsSync, readFileSync } from "node:fs";

const VIRTUAL = "site:changelog";
const RESOLVED = "\0site:changelog";

/** How many entries a changelog holds: its `<Update>` blocks, outside code fences. */
export function entriesIn(source) {
	const text = String(source).replace(/^(```|~~~)[\s\S]*?^\1/gm, "").replace(/`[^`\n]*`/g, "");
	return [...text.matchAll(/<Update[\s>]/g)].length;
}

export default function changelog({ file }) {
	return {
		name: "helenite-site-changelog",
		enforce: "pre",
		resolveId(id) {
			return id === VIRTUAL ? RESOLVED : null;
		},
		load(id) {
			if (id !== RESOLVED) return null;
			// Only a file that is there is watched: Vite's dev server (the tests) takes a watched file for an import.
			if (existsSync(file)) this.addWatchFile(file);
			const entries = existsSync(file) ? entriesIn(readFileSync(file, "utf8")) : 0;
			if (!entries) return "export const Content = null;\nexport const entries = 0;\n";
			return `import Content from ${JSON.stringify(file)};\nexport { Content };\nexport const entries = ${entries};\n`;
		},
	};
}
