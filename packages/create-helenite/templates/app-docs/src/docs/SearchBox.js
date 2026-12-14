// The docs' search box: `ui.omnibox` over the index built into view.js (search.js ranks). A click or `/` opens it;
// picking a row opens that page, at the heading the hit is under. No network.
import { omnibox } from "@helenite/ui-kit";
import { resultGroups, search } from "./search.js";

/** True where typing `/` is text, not the shortcut: a text box, or anything the reader can edit. */
const typing = (el) => !!el && (el.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(el.tagName ?? ""));

/**
 * Draws the box into `parent`. `site` is `docs:site`; `open(path, section)` shows a page. Returns `{ el, cleanup }`.
 */
export function searchBox(parent, { site, open }) {
	const doc = parent.ownerDocument;
	const box = omnibox(parent, {
		icon: "search",
		placeholder: "Search docs",
		label: "Search docs",
		onQuery: (query) => box.setResults(query.trim() ? resultGroups(search(site.index ?? [], query), site, query) : []),
		onChoose: (row) => { if (!row.none) open(row.path, row.section); },
	});
	box.el.classList.add("hdocs-find");
	box.el.title = "Search docs (/)";
	box.locationEl.classList.add("hdocs-muted");
	box.locationEl.textContent = "Search docs";
	const onKey = (e) => {
		if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || typing(e.target) || !box.el.isConnected) return;
		e.preventDefault();
		box.open();
	};
	doc.addEventListener("keydown", onKey);
	return { el: box.el, box, cleanup: () => doc.removeEventListener("keydown", onKey) };
}
