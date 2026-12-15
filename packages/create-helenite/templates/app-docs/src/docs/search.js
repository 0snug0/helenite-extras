// Search over the build's index (each page's `sections`): a small scorer, no library and no DOM. Every word of the query
// must match the start of a word in a section's page title, heading or text. A match in the title ranks first, then
// one in the heading, then one in the text. There is no typo tolerance.
import { tabOf } from "./nav.js";

/** The most rows a search shows. */
export const MAX_RESULTS = 30;
/** The longest query kept (a route value holds 200 characters, and each of these may take several). */
const MAX_QUERY = 60;
const EXCERPT = 140;

/** The query's words, lower case, each once. */
export const wordsOf = (q) => [...new Set(String(q ?? "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean))];

/** Where `word` starts a word in lower-case `text`, or -1. */
function startOf(text, word) {
	for (let i = text.indexOf(word); i >= 0; i = text.indexOf(word, i + 1)) {
		if (i === 0 || !/[\p{L}\p{N}]/u.test(text[i - 1])) return i;
	}
	return -1;
}

/** One line of `text` around `at` (the first match), cut at words, with an ellipsis at each cut end. */
export function excerpt(text, at = 0, length = EXCERPT) {
	if (text.length <= length) return text;
	let from = Math.max(0, at - Math.floor(length / 3));
	if (from > 0) {
		const space = text.indexOf(" ", from);
		from = space >= 0 && space < at ? space + 1 : from;
	}
	let to = Math.min(text.length, from + length);
	if (to < text.length) {
		const space = text.lastIndexOf(" ", to);
		if (space > from + length / 2) to = space;
	}
	return `${from > 0 ? "…" : ""}${text.slice(from, to).trim()}${to < text.length ? "…" : ""}`;
}

/**
 * The sections that match `q`, best first, at most `MAX_RESULTS`: `{ page, at, title, sub, tab }`. `title` is
 * "Page › Heading" (the page alone for its opening text), `sub` one line of text around the match, `tab` the tab's
 * short name. A page's title counts for its opening section only, so a word in the title does not list every section.
 */
export function search(site, q) {
	const words = wordsOf(q);
	if (!words.length) return [];
	const found = [];
	site.pages.forEach((page, order) => {
		const title = page.title.toLowerCase();
		const intro = page.sections?.find((s) => !s.id) ?? { id: "", heading: "", text: page.description ?? "" };
		const sections = [intro, ...(page.sections ?? []).filter((s) => s.id)];
		for (const s of sections) {
			const heading = s.heading.toLowerCase();
			const text = s.text.toLowerCase();
			let score = 0;
			let own = !s.id;
			let at = -1;
			for (const w of words) {
				const inTitle = startOf(title, w) >= 0;
				const inHeading = startOf(heading, w) >= 0;
				const inText = startOf(text, w);
				if (!inTitle && !inHeading && inText < 0) { score = 0; break; }
				if (inHeading || inText >= 0) own = true;
				if (at < 0 && inText >= 0) at = inText;
				score += (inTitle ? (s.id ? 5 : 100) : 0) + (inHeading ? 50 : 0) + (inText >= 0 ? 10 : 0);
			}
			if (!score || !own) continue;
			const tab = tabOf(site, page.path);
			found.push({
				page: page.path, at: s.id, score, order,
				title: s.id ? `${page.title} › ${s.heading}` : page.title,
				sub: excerpt(s.text || page.description || "", Math.max(0, at)),
				tab: tab ? tab.short || tab.title : "",
			});
		}
	});
	return found.sort((a, b) => b.score - a.score || a.order - b.order).slice(0, MAX_RESULTS).map(({ score, order, ...row }) => row);
}

/**
 * A query as a route value: the host keeps only letters, digits and `_ . : / -` in one, so every other character
 * travels as `:` and its UTF-8 bytes in hex ("fold a" -> "fold:20a").
 */
export function encodeQuery(q) {
	const text = String(q ?? "").slice(0, MAX_QUERY);
	return encodeURIComponent(text).replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`).replace(/%/g, ":");
}

/** The query a route value holds. One that does not decode is taken as it is. */
export function decodeQuery(value) {
	const text = String(value ?? "");
	try { return decodeURIComponent(text.replace(/:/g, "%")); } catch { return text; }
}
