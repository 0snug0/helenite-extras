// "New in the docs": what was seen, kept in the app's store (no permission), the bar's button with its count, and the
// list, a screen that takes the page's place (news.mjs says what is new).
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { button, countBadge, emptyState, listGroup, listRow } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { compare, markAll, markRead, mergeSeen, readSeen, seenAll, sinceText } from "./news.mjs";

const KEY = "docs:seen";
const LABEL = "New in the docs";

/**
 * What is new, or null when `on` is false: `{ count, paths, tabs, since, read(path), readAll() }`. The first run stores
 * everything as seen. A store that cannot be read says nothing is new and is not written over; one that cannot be
 * written still counts until the app closes.
 */
export function useNews(api, site, on) {
	const [seen, setSeen] = useState(null);
	const writes = useRef(Promise.resolve());
	const now = useRef(seen);
	const save = useCallback((next) => {
		now.current = next;
		setSeen(next);
		writes.current = writes.current.then(async () => {
			await api.store.set(KEY, mergeSeen(readSeen(await api.store.get(KEY)), next));
		}).catch(() => {});
	}, [api]);
	useEffect(() => {
		if (!on) return undefined;
		let gone = false;
		(async () => {
			const stored = readSeen(await api.store.get(KEY));
			if (gone) return;
			if (stored) { now.current = stored; setSeen(stored); } else save(seenAll(site, Date.now()));
		})().catch(() => {});
		return () => { gone = true; };
	}, [api, site, on, save]);
	const read = useCallback((path) => {
		const next = markRead(site, now.current, path, Date.now());
		if (next !== now.current) save(next);
	}, [site, save]);
	const readAll = useCallback(() => { if (now.current) save(markAll(site, now.current, Date.now())); }, [site, save]);
	const found = useMemo(() => compare(site, seen), [site, seen]);
	return useMemo(() => (on ? { ...found, since: seen?.since ?? 0, ready: !!seen, read, readAll } : null), [on, found, seen, read, readAll]);
}

/** The bar's button, last in it. `set({ count, open })` keeps its count and pressed state. */
export function drawNewsButton(parent, onClick) {
	const b = button(parent, { variant: "icon", icon: "sparkles", label: LABEL, pressed: false, onClick });
	const badge = countBadge(b.el, 0, { overlay: true, label: "new" });
	let last = 0;
	return {
		set({ count, open }) {
			b.setPressed(!!open);
			const label = count ? `${LABEL}, ${count} new` : LABEL;
			b.el.setAttribute("aria-label", label);
			b.el.title = LABEL;
			if (count !== last) badge.set((last = count));
		},
	};
}

/** The list: a count since a date, "Mark all as read", and each tab's new pages and headings. */
export function News({ news, open }) {
	const act = useRef({ open, news });
	act.current = { open, news };
	const date = sinceText(news.since);
	return (
		<section class="hdocs-results hdocs-news" aria-label={LABEL}>
			<Part draw={(el) => {
				if (!news.count) {
					emptyState(el, date ? `Nothing new since ${date}` : "Nothing new");
					return;
				}
				const doc = el.ownerDocument;
				const head = doc.createElement("div");
				head.className = "hdocs-news-head";
				const count = doc.createElement("p");
				count.className = "hdocs-count";
				count.textContent = `${news.count} new${date ? ` since ${date}` : ""}`;
				head.appendChild(count);
				button(head, { variant: "icon", icon: "check-check", label: "Mark all as read", onClick: () => act.current.news.readAll() }).el.title = "Mark all as read";
				el.appendChild(head);
				for (const tab of news.tabs) {
					const group = listGroup(el, { title: tab.title, count: tab.items.length });
					for (const i of tab.items) listRow(group.body, { title: i.title, meta: i.meta, sub: i.sub || undefined, subLines: 2, tooltip: i.sub || i.title, onClick: () => act.current.open(i.page, i.at) });
				}
			}} deps={[news.tabs, date]} />
		</section>
	);
}
