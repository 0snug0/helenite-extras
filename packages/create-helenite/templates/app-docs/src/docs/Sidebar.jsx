// The contents (`ui.toc`, its groups folding): one tab's, beside the page under the bar's tabs, or the whole docs in one
// list, each tab a group (layout B, and the contents a narrow pane opens above the page). Layout B has no bar, so its
// sidebar starts with the docs' name, the app's icon buttons and the search box.
import { useLayoutEffect, useMemo, useRef } from "preact/hooks";
import { toc } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { searchBox } from "./SearchBox.js";
import { drawTools } from "./TopBar.jsx";
import { contentsItems, groupIds, tocItems } from "./nav.js";

const NO_TOOLS = [];

/**
 * `whole`: every tab in one list (its groups start folded, but for the ones the open page is in) and not `tab` alone.
 * `head`: draw the name, `tools` and search above the list. `onClose`: the list's head closes the contents.
 */
export function Sidebar({ site, tab, whole, active, open, head, tools = NO_TOOLS, onClose }) {
	const handle = useRef(null);
	useLayoutEffect(() => handle.current?.setActive(active), [active]);
	const act = useRef({ open, onClose });
	act.current = { open, onClose };
	const items = useMemo(() => (whole ? contentsItems(site) : tocItems(site, tab)), [site, whole, tab?.id]); // eslint-disable-line react-hooks/exhaustive-deps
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
					el.appendChild(top);
					const find = searchBox(el, { site, open: (path, section) => act.current.open(path, section) });
					return { cleanup: find.cleanup };
				}} deps={[site, tools]} />
			)}
			<div class="hdocs-nav-list">
			<Part draw={(el) => {
				handle.current = toc(el, {
					items, active, variant: "panel", title: whole ? "Contents" : tab?.title || "Contents",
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
