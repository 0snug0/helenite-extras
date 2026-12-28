// Search over the build's index (each page's `sections`): a small scorer, no library and no DOM. A word of the query
// matches the start of a word in a section's page title, heading or text, or in the page's `keywords` (its opening
// section only). Small words are ignored when others are left. Sections with every word come first, then those with
// most of them. Only when nothing matches at all may a word of five letters or more be one letter off.
import { tabOf } from "./nav.js";

/** The most rows a search shows. */
export const MAX_RESULTS = 30;
/** The longest query kept (a route value holds 200 characters, and each of these may take several). */
const MAX_QUERY = 60;
const EXCERPT = 140;
/** The most rows one page takes. */
const PAGE_ROWS = 3;
/** The shortest word that may be one letter off. */
const TYPO_MIN = 5;
/** Words a question is made of, ignored unless they are all there is. */
const SMALL = new Set("a an the is are am be do does did how what when where why which who can could should would will i my me you your it its to of in on at for with from and or if this that there".split(" "));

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

/** True when `a` is `b` with at most one letter added, left out or changed. */
function oneOff(a, b) {
	if (Math.abs(a.length - b.length) > 1) return false;
	let i = 0;
	while (i < a.length && a[i] === b[i]) i++;
	const skipA = a.length >= b.length ? 1 : 0;
	const skipB = b.length >= a.length ? 1 : 0;
	return a.slice(i + skipA) === b.slice(i + skipB);
}

/** The start of the first word of lower-case `text` that begins like `word`, one letter off: `[from, to]`, or null. */
function nearly(text, word) {
	if (word.length < TYPO_MIN) return null;
	for (const m of text.matchAll(/[\p{L}\p{N}]+/gu)) {
		for (const n of [word.length, word.length + 1, word.length - 1]) {
			const part = m[0].slice(0, n);
			if (oneOff(part, word)) return [m.index, m.index + part.length];
		}
	}
	return null;
}

/** Where `word` is in `text` as `[from, to]`, or null. With `typos`, a word that is nearly it counts. */
function match(text, word, typos) {
	const at = startOf(text, word);
	if (at >= 0) return [at, at + word.length];
	return typos ? nearly(text, word) : null;
}

/** The parts of `line` to mark for `words`: `[from, to]` pairs, in order, not overlapping. */
export function matchesIn(line, words, typos = false) {
	const text = line.toLowerCase();
	const found = [];
	for (const word of words) {
		let from = 0;
		for (let hit = match(text, word, typos); hit; hit = match(text.slice(from), word, typos)) {
			found.push([hit[0] + from, hit[1] + from]);
			from += hit[1];
		}
	}
	const out = [];
	for (const [from, to] of found.sort((a, b) => a[0] - b[0] || b[1] - a[1])) {
		const last = out.at(-1);
		if (last && from <= last[1]) last[1] = Math.max(last[1], to);
		else out.push([from, to]);
	}
	return out;
}

/** Every section that has all of `words`, or most of them. */
function sectionsWith(site, words, typos) {
	const found = [];
	site.pages.forEach((page, order) => {
		const title = page.title.toLowerCase();
		const keywords = String(page.keywords ?? "").toLowerCase();
		const intro = page.sections?.find((s) => !s.id) ?? { id: "", heading: "", text: page.description ?? "" };
		const sections = [intro, ...(page.sections ?? []).filter((s) => s.id)];
		for (const s of sections) {
			const heading = s.heading.toLowerCase();
			const text = s.text.toLowerCase();
			let score = 0;
			let hits = 0;
			let own = !s.id;
			let at = -1;
			for (const w of words) {
				const inTitle = !!match(title, w, typos);
				const inKeywords = !s.id && !!match(keywords, w, typos);
				const inHeading = !!match(heading, w, typos);
				const inText = match(text, w, typos);
				if (!inTitle && !inKeywords && !inHeading && !inText) continue;
				hits++;
				if (inHeading || inText) own = true;
				if (at < 0 && inText) at = inText[0];
				score += (inTitle ? (s.id ? 5 : 100) : 0) + (inKeywords && !inTitle ? 90 : 0) + (inHeading ? 50 : 0) + (inText ? 10 : 0);
			}
			if (hits * 2 <= words.length || !own) continue;
			found.push({ page, s, score, hits, order, at: Math.max(0, at) });
		}
	});
	return found;
}

/**
 * The sections that match `q`, best first, at most `MAX_RESULTS` and `PAGE_ROWS` a page: `{ page, at, title, sub,
 * matches, tab }`. `title` is "Page › Heading" (the page alone for its opening text), `sub` the text around the first
 * match, `matches` the `[from, to]` pairs of `sub` to mark, `tab` the tab's short name. A page's title counts for its
 * opening section only, so a word in the title does not list every section.
 */
export function search(site, q) {
	const all = wordsOf(q);
	const telling = all.filter((w) => !SMALL.has(w));
	const words = telling.length ? telling : all;
	if (!words.length) return [];
	let typos = false;
	let found = sectionsWith(site, words, typos);
	if (!found.length && words.some((w) => w.length >= TYPO_MIN)) {
		typos = true;
		found = sectionsWith(site, words, typos);
	}
	found.sort((a, b) => b.hits - a.hits || b.score - a.score || a.order - b.order);
	const taken = new Map();
	const rows = [];
	for (const { page, s, at } of found) {
		const n = taken.get(page.path) ?? 0;
		if (n >= PAGE_ROWS) continue;
		taken.set(page.path, n + 1);
		const tab = tabOf(site, page.path);
		const sub = excerpt(s.text || page.description || "", at);
		rows.push({
			page: page.path, at: s.id,
			title: s.id ? `${page.title} › ${s.heading}` : page.title,
			sub, matches: matchesIn(sub, words, typos),
			tab: tab ? tab.short || tab.title : "",
		});
		if (rows.length === MAX_RESULTS) break;
	}
	return rows;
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
