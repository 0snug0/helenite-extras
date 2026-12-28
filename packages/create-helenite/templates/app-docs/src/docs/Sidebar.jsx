// The contents (`ui.toc`, its groups folding): one tab's, beside the page under the bar's tabs, or the whole docs in one
// list, each tab a group (layout B, and the contents a narrow pane opens above the page). Layout B has no bar, so its
// sidebar starts with the docs' name, the app's icon buttons and the search box.
import { useLayoutEffect, useMemo, useRef } from "preact/hooks";
import { toc } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { drawNewsButton } from "./News.jsx";
import { drawSearchBox } from "./Search.jsx";
import { drawTools } from "./TopBar.jsx";
import { contentsItems, groupIds, tocItems } from "./nav.js";

const NO_TOOLS = [];

/**
 * `whole`: every tab in one list (its groups start folded, but for the ones the open page is in) and not `tab` alone.
 * `head`: draw the name, `tools` and the search box (`search`, Search.jsx) above the list. `onClose`: the list's head
 * closes the contents. `marked`: the pages with something new, which get a dot. `news`: the button for the head.
 */
export function Sidebar({ site, tab, whole, active, open, head, tools = NO_TOOLS, search, onClose, marked, news }) {
	const handle = useRef(null);
	useLayoutEffect(() => handle.current?.setActive(active), [active]);
	const act = useRef({ open, onClose, news });
	act.current = { open, onClose, news };
	const fresh = useRef(null);
	useLayoutEffect(() => { if (news) fresh.current?.set(news); });
	const items = useMemo(() => (whole ? contentsItems(site) : tocItems(site, tab)), [site, whole, tab?.id]); // eslint-disable-line react-hooks/exhaustive-deps
	const dotted = () => (marked?.size ? items.map((i) => (marked.has(i.id) ? { ...i, dot: { label: "New" } } : i)) : items);
	const dots = useRef(marked);
	useLayoutEffect(() => {
		if (dots.current === marked) return;
		dots.current = marked;
		const list = handle.current?.el.querySelector(".hel-toc-list");
		const top = list?.scrollTop ?? 0;
		handle.current?.setItems(dotted());
		if (list) list.scrollTop = top;
	}, [marked]); // eslint-disable-line react-hooks/exhaustive-deps
	// Which groups are folded is kept while the list is redrawn (another tab, a resize): the reader's own choices stay.
	const folded = useRef(null);
	const mode = useRef(whole);
	if (!folded.current || mode.current !== whole) folded.current = new Set(whole ? groupIds(items) : []);
	mode.current = whole;
	return (
		<nav class={`hdocs-nav${whole ? " is-whole" : ""}`} aria-label="Contents">
			{head && (
				<Part draw={(el) => {
					const top = el.ownerDocument.createElement("div");
					top.className = "hdocs-side-head";
					const name = el.ownerDocument.createElement("span");
					name.className = "hdocs-name";
					name.textContent = site.navigation.name;
					name.title = site.navigation.name;
					top.appendChild(name);
					drawTools(top, tools);
					if (act.current.news) {
						fresh.current = drawNewsButton(top, () => act.current.news.toggle());
						fresh.current.set(act.current.news);
					}
					el.appendChild(top);
					const unbox = drawSearchBox(el, search);
					return { cleanup: () => { fresh.current = null; unbox(); } };
				}} deps={[site, tools, !news]} />
			)}
			<div class="hdocs-nav-list">
			<Part draw={(el) => {
				handle.current = toc(el, {
					items: dotted(), active, variant: "panel", title: whole ? "Contents" : tab?.title || "Contents",
					collapsedGroups: [...folded.current],
					onGroupToggle: (id, shut) => { if (shut) folded.current.add(id); else folded.current.delete(id); },
					onSelect: (id) => act.current.open(id),
					...(onClose ? { onCollapse: () => act.current.onClose() } : {}),
				});
				return { cleanup: () => { handle.current = null; } };
			}} deps={[items, !!onClose]} />
			</div>
		</nav>
	);
}
