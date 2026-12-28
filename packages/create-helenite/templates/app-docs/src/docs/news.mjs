// What is new in the docs since the reader last looked: plain functions over `docs:site` and what was seen, which is
// `{ since, pages: { <path>: [<heading id>] } }`. A heading counts once, by its id, so a reworded one is new once. No
// DOM and no store, so it is tested on its own.
import { redirected } from "./links.mjs";

/** Headings nearly every page has: a new one is not news. */
const COMMON = new Set(["open it", "settings", "limits", "related"]);

const counts = (h) => !COMMON.has(h.text.trim().toLowerCase());
const ids = (page) => (page.headings ?? []).map((h) => h.id);
const union = (a = [], b = []) => [...new Set([...a, ...b])];

/** Everything there is now, as seen. */
export const seenAll = (site, now) => ({ since: now, pages: Object.fromEntries(site.pages.map((p) => [p.path, ids(p)])) });

/** What a stored value holds, or null when it is not one. */
export const readSeen = (value) =>
	value && typeof value === "object" && value.pages && typeof value.pages === "object" && !Array.isArray(value.pages)
		? { since: Number(value.since) || 0, pages: Object.fromEntries(Object.entries(value.pages).filter(([, v]) => Array.isArray(v))) }
		: null;

/** Two tabs of the docs write the same store: what either has seen stays seen. */
export const mergeSeen = (a, b) => {
	if (!a) return b;
	const pages = { ...a.pages };
	for (const [path, list] of Object.entries(b.pages)) pages[path] = union(pages[path], list);
	return { since: Math.max(a.since, b.since), pages };
};

/** What was seen by today's paths: a moved page (docs.json `redirects`) keeps what was seen under its old one. */
function byPath(site, seen) {
	const out = new Map();
	for (const [path, list] of Object.entries(seen.pages)) {
		const to = redirected(site, path);
		out.set(to, union(out.get(to), list));
	}
	return out;
}

/** The first sentence of a stretch of plain text. */
export const firstSentence = (text = "") => (/^.*?[.!?](?=\s|$)/.exec(text.trim())?.[0] ?? text.trim());

const textOf = (page, id) => page.sections?.find((s) => s.id === id)?.text ?? "";

/**
 * What is new: `count`, `paths` (the pages with something new) and `tabs`, in docs.json's order, each
 * `{ id, title, items: [{ page, at, title, meta, sub }] }`. A new page is one item; otherwise each new heading is.
 */
export function compare(site, seen) {
	const none = { count: 0, paths: new Set(), tabs: [] };
	if (!seen) return none;
	const had = byPath(site, seen);
	const pages = new Map(site.pages.map((p) => [p.path, p]));
	const done = new Set();
	const paths = new Set();
	const tabs = [];
	let count = 0;
	for (const tab of site.navigation.tabs) {
		const items = [];
		for (const entry of tab.groups.flatMap((g) => g.entries)) {
			const page = pages.get(entry.page);
			if (!page || done.has(page.path)) continue;
			done.add(page.path);
			const old = had.get(page.path);
			if (!old) {
				items.push({ page: page.path, at: "", title: page.title, meta: "New page", sub: page.description || firstSentence(textOf(page, "")) });
				continue;
			}
			const known = new Set(old);
			for (const h of page.headings ?? []) {
				if (!known.has(h.id) && counts(h)) items.push({ page: page.path, at: h.id, title: h.text, meta: page.title, sub: firstSentence(textOf(page, h.id)) });
			}
		}
		if (!items.length) continue;
		for (const i of items) paths.add(i.page);
		count += items.length;
		tabs.push({ id: tab.id, title: tab.title || site.navigation.name, items });
	}
	return { count, paths, tabs };
}

/** `seen` after the reader opened `path`; the same object when there was nothing to add. */
export function markRead(site, seen, path, now) {
	const page = site.pages.find((p) => p.path === path);
	if (!seen || !page) return seen;
	const old = byPath(site, seen).get(path);
	const known = new Set(old);
	if (old && ids(page).every((id) => known.has(id))) return seen;
	const next = { since: seen.since, pages: { ...seen.pages, [path]: union(old, ids(page)) } };
	// Catching up starts the count again from today.
	if (compare(site, seen).count && !compare(site, next).count) next.since = now;
	return next;
}

/** `seen` after "Mark all as read". */
export const markAll = (site, seen, now) => mergeSeen(seen, seenAll(site, now));

/** "24 December", with the year when it is not this one. */
export function sinceText(since, now = Date.now()) {
	if (!since) return "";
	const then = new Date(since);
	return then.toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(then.getFullYear() === new Date(now).getFullYear() ? {} : { year: "numeric" }) });
}
