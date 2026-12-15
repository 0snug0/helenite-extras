// "On this page": the page's `h2` and `h3` as a second `ui.toc`. A column at the right from 1040px; under that, a
// folded panel under Contents. The heading in view is marked as the page scrolls. A click scrolls to the heading and
// is a step in the tab's history (`{ page, at }`). Not drawn for a page with fewer than two headings.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { toc } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { outlineItems } from "./nav.js";
import { headingInView } from "./headings.js";
import { scrollerOf } from "./scroll.js";

export function Outline({ page, at, column, onSelect }) {
	const handle = useRef(null);
	const box = useRef(null);
	const [folded, setFolded] = useState(true);
	const items = outlineItems(page);
	const live = useRef(at);
	live.current = at;

	// The heading being read: the last one at or above the line under the toolbar.
	useEffect(() => {
		const root = box.current?.closest(".hdocs-app");
		const scroller = scrollerOf(root);
		if (!root || !scroller || !items.length) return undefined;
		const target = scroller === scroller.ownerDocument.scrollingElement ? scroller.ownerDocument : scroller;
		let queued = false;
		const mark = () => { queued = false; handle.current?.setActive(headingInView(root, items.map((i) => i.id), live.current) ?? null); };
		const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(mark); } };
		target.addEventListener("scroll", onScroll, { passive: true });
		return () => target.removeEventListener("scroll", onScroll);
	}, [page.path, column]); // eslint-disable-line react-hooks/exhaustive-deps
	useLayoutEffect(() => { if (at) handle.current?.setActive(at); }, [at, page.path]);

	if (!items.length) return null;
	return (
		<div class={column ? "hdocs-outline" : "hdocs-outline is-folded"} ref={box}>
			<Part draw={(el) => {
				handle.current = toc(el, {
					items, active: at || null, variant: "panel", title: "On this page", collapsed: !column && folded,
					onSelect: (id) => { onSelect(id); if (!column) setFolded(true); },
					...(column ? {} : { onCollapse: (next) => setFolded(next) }),
				});
				return { cleanup: () => { handle.current = null; } };
			}} deps={[page.path, column, folded]} />
		</div>
	);
}
