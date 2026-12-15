// "On this page": the page's `h2` and `h3` as a second `ui.toc`. `mode` is "panel" (a column at the far side where
// there is room), "ticks" (a column of ticks that shows the list on hover) or "fold" (a folded panel above the page in
// a narrow pane). The heading in view is marked as the page scrolls. A click scrolls to the heading and is a step in
// the tab's history (`{ page, at }`). Not drawn for a page with fewer than two headings.
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { toc } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { outlineItems } from "./nav.js";
import { headingInView } from "./headings.js";
import { scrollerOf } from "./scroll.js";

export function Outline({ page, at, mode, onSelect }) {
	const handle = useRef(null);
	const box = useRef(null);
	const items = outlineItems(page);
	// A heading the page does not have marks none: the first is the one being read.
	const known = items.some((i) => i.id === at) ? at : "";
	const live = useRef({ at: known, onSelect });
	live.current = { at: known, onSelect };

	// The heading being read: the last one at or above the line under the bar.
	useEffect(() => {
		const root = box.current?.closest(".hdocs-app");
		const scroller = scrollerOf(root);
		if (!root || !scroller || !items.length) return undefined;
		const target = scroller === scroller.ownerDocument.scrollingElement ? scroller.ownerDocument : scroller;
		let queued = false;
		const mark = () => { queued = false; handle.current?.setActive(headingInView(root, items.map((i) => i.id), live.current.at) ?? null); };
		const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(mark); } };
		target.addEventListener("scroll", onScroll, { passive: true });
		return () => target.removeEventListener("scroll", onScroll);
	}, [page.path, mode]); // eslint-disable-line react-hooks/exhaustive-deps
	useLayoutEffect(() => { if (known) handle.current?.setActive(known); }, [known, page.path]);

	if (!items.length) return null;
	return (
		<div class={`hdocs-otp is-${mode}`} ref={box}>
			<Part draw={(el) => {
				handle.current = toc(el, {
					items, active: known || items[0].id, variant: mode === "ticks" ? "ticks" : "panel", title: "On this page", collapsed: mode === "fold",
					onSelect: (id) => { live.current.onSelect(id); if (mode === "fold") handle.current?.setCollapsed(true); },
				});
				return { cleanup: () => { handle.current = null; } };
			}} deps={[page.path, mode]} />
		</div>
	);
}
