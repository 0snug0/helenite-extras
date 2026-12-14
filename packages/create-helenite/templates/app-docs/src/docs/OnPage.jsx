// "On this page": the open page's `##` and `###` headings (`ui.toc`). A panel beside the page where there is room, a
// column of ticks that shows the list on hover where there is less, and a folded panel above the page in a narrow pane.
// A heading is a screen of its own (the route's `section`), so the tab's Back and Forward buttons walk the jumps.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { toc } from "@helenite/ui-kit";
import { Part } from "./Part.jsx";
import { scrollerOf } from "./scroll.js";

/** The heading with this id inside the docs (ids are slugs: letters, digits and "-"). */
const headingEl = (root, id) => root?.querySelector(`.hdocs-page [id="${id}"]`) ?? null;

/** Scrolls the page to a heading; it stops under the sticky bar (docs.css gives headings the margin). */
export function jumpTo(root, id) {
	headingEl(root, id)?.scrollIntoView?.({ block: "start" });
}

/**
 * The heading the reader is at: the route's `section` when a jump was just made, then the last heading scrolled past
 * the top of the pane. `ref` is the docs' root.
 */
export function useActiveHeading(ref, headings, section, path) {
	const [active, setActive] = useState(null);
	useEffect(() => {
		setActive(section || headings[0]?.id || null);
		const root = ref.current;
		if (!root || headings.length < 2) return undefined;
		const doc = root.ownerDocument;
		const win = doc.defaultView;
		let queued = false;
		const look = () => {
			queued = false;
			const box = scrollerOf(root);
			const top = box && box !== doc.scrollingElement ? box.getBoundingClientRect().top : 0;
			const line = top + (parseFloat(root.style.getPropertyValue("--hdocs-top")) || 0) + 32;
			let at = headings[0].id;
			for (const h of headings) {
				const el = headingEl(root, h.id);
				if (el && el.getBoundingClientRect().top <= line) at = h.id;
			}
			setActive(at);
		};
		// Scroll events do not bubble: listening in the capture phase hears whichever element scrolls the app.
		const on = () => { if (!queued) { queued = true; win.requestAnimationFrame(look); } };
		doc.addEventListener("scroll", on, { passive: true, capture: true });
		return () => doc.removeEventListener("scroll", on, { capture: true });
	}, [headings, section, path]); // eslint-disable-line react-hooks/exhaustive-deps
	return active;
}

/** `mode`: "panel", "ticks" or "fold" (a panel that starts folded and folds again once a heading is chosen). */
export function OnPage({ headings, active, mode, onSelect }) {
	const handle = useRef(null);
	useLayoutEffect(() => handle.current?.setActive(active), [active]);
	const pick = useRef(onSelect);
	pick.current = onSelect;
	const items = useMemo(() => {
		const top = Math.min(...headings.map((h) => h.level));
		return headings.map((h) => ({ id: h.id, text: h.text, level: h.level - top + 1 }));
	}, [headings]);
	return (
		<div class={`hdocs-otp is-${mode}`}>
			<Part draw={(el) => {
				handle.current = toc(el, {
					items, active, variant: mode === "ticks" ? "ticks" : "panel", title: "On this page", collapsed: mode === "fold",
					onSelect: (id) => { pick.current(id); if (mode === "fold") handle.current?.setCollapsed(true); },
				});
				return { cleanup: () => { handle.current = null; } };
			}} deps={[mode, items]} />
		</div>
	);
}

/**
 * Sits inside the drawn page and takes the reader to the route's `section`: when the page opens for a heading that was
 * asked for (`pending`, a ref the docs set when a link, a search result or the address names one), and whenever the
 * section changes on the open page (a jump, Back, Forward). A page come back to with Back or Forward keeps the place
 * it was left at (scroll.js), and going back from a heading to the page itself returns to its top.
 */
export function Jump({ section, pending }) {
	const ref = useRef(null);
	const was = useRef(null);
	useLayoutEffect(() => {
		const root = ref.current?.closest(".hdocs-app");
		if (!root) return;
		const opening = was.current === null;
		if (section && (!opening || pending.current === section)) jumpTo(root, section);
		else if (!section && was.current) {
			const box = scrollerOf(root);
			if (box) box.scrollTop = 0;
		}
		if (opening) pending.current = "";
		was.current = section;
	}, [section]); // eslint-disable-line react-hooks/exhaustive-deps
	return <span ref={ref} hidden />;
}
