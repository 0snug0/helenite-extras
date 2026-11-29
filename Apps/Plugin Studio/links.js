// Where a link in the docs points inside Plugin Studio. No DOM, so the tests run it in Node.
import { GUIDES } from "./docs.js";

/** GitHub's anchor for a heading ("ui.button" -> "uibutton"), which the docs' own links use. */
const githubSlug = (s) => s.toLowerCase().replace(/[^\w\- ]/g, "").replace(/ /g, "-");

/** Finds the guide and section a docs link points at, from the guide it appears in: `./plugins.md#settings`. */
export function resolveDocLink(fromGuide, href) {
	const [path, hash = ""] = href.split("#");
	const from = GUIDES.find((g) => g.id === fromGuide);
	let guide = from;
	if (path) {
		const parts = from ? from.file.split("/").slice(0, -1) : ["docs", "dev"];
		for (const seg of path.split("/")) {
			if (seg === "..") parts.pop();
			else if (seg && seg !== ".") parts.push(seg);
		}
		const file = parts.join("/");
		guide = GUIDES.find((g) => g.file === file);
	}
	if (!guide) return null;
	const section = hash ? guide.sections.find((s) => s.id === hash || githubSlug(s.title) === hash) : null;
	return section ? { guide: guide.id, section: section.id } : { guide: guide.id };
}
