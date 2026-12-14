// Search over the docs' index (`index` of `docs:site`: each page's title, description, headings and plain text). Plain
// functions with no DOM, so the ranking is tested on its own. A page is a hit when every word of the query is
// somewhere in it; a word in the title counts most, then one in a heading, then the description, then the text.

const TITLE = 100;
const HEADING = 40;
const DESCRIPTION = 15;
const TEXT = 10;
/** Added when the word starts a word of the field ("trig" in "Triggers"), not only sits inside one. */
const STARTS = 0.5;

const lower = (s) => String(s ?? "").toLowerCase();
/** The words of a query, lower case. */
export const wordsOf = (query) => lower(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** How well `word` is found in `text` (already lower case): 0 not at all, 1 inside a word, 1.5 at the start of one. */
function found(text, word) {
	const at = text.indexOf(word);
	if (at < 0) return 0;
	for (let i = at; i >= 0; i = text.indexOf(word, i + 1)) if (i === 0 || !/[\p{L}\p{N}]/u.test(text[i - 1])) return 1 + STARTS;
	return 1;
}

/** One page against the query's words: its score and the heading to land on, or null when a word is nowhere in it. */
function match(entry, words) {
	const title = lower(entry.title);
	const description = lower(entry.description);
	const lead = lower(entry.lead);
	const sections = (entry.sections ?? []).map((s) => ({ id: s.id, text: s.text, head: lower(s.text), body: lower(s.body) }));
	let score = 0;
	let heading = null;
	let inText = null;
	let onlyTitle = true;
	for (const word of words) {
		const t = found(title, word) * TITLE;
		let h = 0;
		let hit = null;
		for (const s of sections) {
			const n = found(s.head, word) * HEADING;
			if (n > h) { h = n; hit = s; }
		}
		const d = found(description, word) * DESCRIPTION;
		let x = found(lead, word) * TEXT;
		let where = null;
		for (const s of sections) {
			const n = found(s.body, word) * TEXT;
			if (n > x) { x = n; where = s; }
		}
		const best = Math.max(t, h, d, x);
		if (!best) return null;
		score += best;
		if (t < best) onlyTitle = false;
		if (h === best && t < best) heading ??= hit;
		else if (x === best && t < best && h < best && d < best) inText ??= where;
	}
	// The whole query as the title ("chat" for the page Chat) comes before a longer title that only holds it.
	if (title === words.join(" ")) score += TITLE;
	const section = onlyTitle ? null : heading ?? inText;
	return { score, section: section ? { id: section.id, text: section.text } : null };
}

/**
 * The pages that match `query`, best first: `[{ path, title, section, score }]`. `section` (`{ id, text }`) is the
 * heading the hit is under, when the words were found in a heading or in the text below one and not in the title.
 * Equal scores keep the docs' order.
 */
export function search(index, query, { limit = 8 } = {}) {
	const words = wordsOf(query);
	if (!words.length) return [];
	const hits = [];
	index.forEach((entry, order) => {
		const m = match(entry, words);
		if (m) hits.push({ path: entry.path, title: entry.title, section: m.section, score: m.score, order });
	});
	hits.sort((a, b) => b.score - a.score || a.order - b.order);
	return hits.slice(0, limit).map(({ order, ...hit }) => hit);
}

/**
 * The hits as `ui.omnibox` groups, one per docs.json tab in the order of its best hit (no group titles when the docs
 * have one tab). With no hit, one row that says so (`none: true`: choosing it does nothing).
 */
export function resultGroups(hits, site, query) {
	if (!hits.length) return [{ rows: [{ title: `No pages match “${String(query).trim()}”`, icon: "search", none: true }] }];
	const { tabs } = site.navigation;
	const tabOf = (path) => tabs.find((t) => t.groups.some((g) => g.entries.some((e) => e.page === path))) ?? tabs[0];
	const groups = new Map();
	for (const hit of hits) {
		const tab = tabOf(hit.path);
		const key = tab?.id ?? "";
		if (!groups.has(key)) groups.set(key, { ...(tabs.length > 1 && tab?.title ? { title: tab.title } : {}), rows: [] });
		groups.get(key).rows.push({ title: hit.title, icon: "file-text", ...(hit.section ? { meta: hit.section.text } : {}), path: hit.path, section: hit.section?.id ?? "" });
	}
	return [...groups.values()];
}
