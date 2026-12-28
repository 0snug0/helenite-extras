// Search: the box (in the bar, or at the top of layout B's sidebar) and the results, a screen that takes the page's
// place. The query is in the route (`q`), so the tab's Back and Forward buttons walk a search like any page, and a
// result opens `{ page, at }`. By keyboard: Down goes from the box into the rows, Up and Down walk them, and Enter in
// the box opens the first.
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { emptyState, listRow, searchInput } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { search } from "./search.js";

/** True where typing `/` is text, not the shortcut: a text box, or anything the reader can edit. */
const typing = (el) => !!el && (el.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(el.tagName ?? ""));

const rowsIn = (el) => [...(el?.querySelectorAll(".hel-list-row") ?? [])];

/** The keys of the search box: Enter opens the first result of what is typed, Down goes into the rows. */
function boxKeys(e, box) {
	const input = e.currentTarget;
	if (e.isComposing || (e.key !== "Enter" && e.key !== "ArrowDown") || !input.value.trim()) return;
	e.preventDefault();
	const { q, onSearch, onFirst } = box.current.live;
	const value = input.value;
	if (e.key === "Enter") {
		// The box's own Enter has searched already, so the results are a step of the route for Back.
		onFirst(value);
		return;
	}
	const rows = rowsIn(input.closest(".hdocs-app")?.querySelector(".hdocs-results"));
	if (value.trim() === q) rows[0]?.focus();
	else {
		// The results are not drawn yet: they take the focus when they are.
		box.current.focusRows = true;
		onSearch(value);
	}
}

/** Up and Down walk the rows, and Up on the first goes back to the box. */
function rowKeys(e, box) {
	const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
	const rows = rowsIn(e.currentTarget);
	const i = rows.indexOf(e.target);
	if (!step || i < 0) return;
	e.preventDefault();
	if (i + step < 0) box.current.input?.focus();
	else rows[i + step]?.focus();
}

/** The highlighted row is the focused one, else the first: the one Enter in the box opens. */
function highlight(results, row) {
	const rows = rowsIn(results);
	const on = rows.includes(row) ? row : rows[0];
	for (const r of rows) r.classList.toggle("is-active", r === on);
}

/**
 * The docs' one search box, wherever it is drawn: `box.current` is `{ input, live }`, where `live` holds the route's
 * query, `onSearch` and `onFirst` (open the first result). The box shows the route's query (Back, Forward, a link) and `/` puts the cursor in it.
 */
export function useSearchBox(q, onSearch, onFirst) {
	const box = useRef({ input: null, live: {} });
	box.current.live = { q, onSearch, onFirst };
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
	input.addEventListener("keydown", (e) => boxKeys(e, box));
	box.current.input = input;
	return () => { if (box.current.input === input) box.current.input = null; };
}

/** The results for `q`: a count, then one `ui.listRow` per matching section; `ui.emptyState` when nothing matches. */
export function Results({ site, q, open, box }) {
	return (
		<section
			class="hdocs-results" aria-label="Search results"
			onKeyDown={(e) => rowKeys(e, box)}
			onFocusIn={(e) => highlight(e.currentTarget, e.target)}
			onFocusOut={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) highlight(e.currentTarget); }}
		>
			<Part draw={(el) => {
				const rows = search(site, q);
				const focus = box.current.focusRows;
				box.current.focusRows = false;
				if (!rows.length) {
					emptyState(el, `No pages match “${q}”. Try fewer words.`);
					return;
				}
				const count = el.ownerDocument.createElement("p");
				count.className = "hdocs-count";
				count.textContent = `${rows.length} result${rows.length === 1 ? "" : "s"} for “${q}”`;
				el.appendChild(count);
				rows.forEach((r, i) => {
					const row = listRow(el, { title: r.title, sub: r.sub || undefined, subMatches: r.matches, subLines: 2, meta: r.tab, active: !i, onClick: () => open(r.page, r.at) });
					// The web export (npm run build:web) draws each row as a plain link.
					row.dataset.href = `/${r.page}${r.at ? `#${r.at}` : ""}`;
					if (focus && !i) row.focus();
				});
			}} deps={[q, site]} />
		</section>
	);
}
