// Search: the box (in the bar, or at the top of layout B's sidebar) and the results, a screen that takes the page's
// place. The query is in the route (`q`), so the tab's Back and Forward buttons walk a search like any page, and a
// result opens `{ page, at }`.
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { emptyState, listRow, searchInput } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { search } from "./search.js";

/** True where typing `/` is text, not the shortcut: a text box, or anything the reader can edit. */
const typing = (el) => !!el && (el.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(el.tagName ?? ""));

/**
 * The docs' one search box, wherever it is drawn: `box.current` is `{ input, live }`, where `live` holds the route's
 * query and `onSearch`. The box shows the route's query (Back, Forward, a link) and `/` puts the cursor in it.
 */
export function useSearchBox(q, onSearch) {
	const box = useRef({ input: null, live: {} });
	box.current.live = { q, onSearch };
	useLayoutEffect(() => {
		const el = box.current.input;
		if (!el || el.value.trim() === q) return;
		el.value = q;
		el.dispatchEvent(new Event("input", { bubbles: true }));
	}, [q]);
	useEffect(() => {
		const onKey = (e) => {
			const input = box.current.input;
			if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || !input?.isConnected || typing(e.target)) return;
			e.preventDefault();
			input.focus();
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, []);
	return box;
}

/** Draws the search box into `parent` for `box` (from useSearchBox). Returns a cleanup. */
export function drawSearchBox(parent, box) {
	const wrap = parent.ownerDocument.createElement("div");
	wrap.className = "hdocs-search";
	wrap.title = "Search docs (/)";
	parent.appendChild(wrap);
	const input = searchInput(wrap, { placeholder: "Search docs", value: box.current.live.q, onSearch: (v) => box.current.live.onSearch(v) });
	box.current.input = input;
	return () => { if (box.current.input === input) box.current.input = null; };
}

/** The results for `q`: a count, then one `ui.listRow` per matching section; `ui.emptyState` when nothing matches. */
export function Results({ site, q, open }) {
	return (
		<section class="hdocs-results" aria-label="Search results">
			<Part draw={(el) => {
				const rows = search(site, q);
				if (!rows.length) {
					emptyState(el, `No pages match “${q}”.`);
					return;
				}
				const count = el.ownerDocument.createElement("p");
				count.className = "hdocs-count";
				count.textContent = `${rows.length} result${rows.length === 1 ? "" : "s"} for “${q}”`;
				el.appendChild(count);
				for (const r of rows) {
					const row = listRow(el, { title: r.title, sub: r.sub || undefined, meta: r.tab, onClick: () => open(r.page, r.at) });
					// The web export (npm run build:web) draws each row as a plain link.
					row.dataset.href = `/${r.page}${r.at ? `#${r.at}` : ""}`;
				}
			}} deps={[q, site]} />
		</section>
	);
}
