// Search: the box at the right end of the sticky toolbar (under 480px an icon that swaps the tabs for the box), and
// the results, a screen that takes the page's place. The query is in the route (`q`), so the tab's Back and Forward
// buttons walk a search like any page, and a result opens `{ page, at }`.
import { button, emptyState, listRow, searchInput } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { search } from "./search.js";

/**
 * Draws the search controls into the toolbar `bar`. Wide: the box at the end of the row. Narrow and closed: a search
 * icon button there. Narrow and open: the box across the row and a close button (the caller leaves the tabs out).
 * Returns the input, or null when only the icon shows.
 */
export function drawSearchBox(bar, { narrow, open, value, focus, onSearch, onOpen, onClose }) {
	if (narrow && !open) {
		button(bar, { variant: "icon", icon: "search", label: "Search docs", onClick: onOpen }).el.classList.add("hdocs-search-open");
		return null;
	}
	const box = bar.ownerDocument.createElement("div");
	box.className = narrow ? "hdocs-search is-fill" : "hdocs-search";
	bar.appendChild(box);
	const input = searchInput(box, { placeholder: "Search docs", value, onSearch });
	if (narrow) button(bar, { variant: "icon", icon: "x", label: "Close search", onClick: onClose }).el.classList.add("hdocs-search-close");
	if (focus) input.focus();
	return input;
}

/** The results for `q`: a count, then one `ui.listRow` per matching section; `ui.emptyState` when nothing matches. */
export function Results({ site, q, openAt }) {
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
					const row = listRow(el, { title: r.title, sub: r.sub || undefined, meta: r.tab, onClick: () => openAt(r.page, r.at) });
					// The web export (npm run build:web) draws each row as a plain link.
					row.dataset.href = `/${r.page}${r.at ? `#${r.at}` : ""}`;
				}
			}} deps={[q, site]} />
		</section>
	);
}
