// Each page keeps its own scroll position: leaving a page remembers where it was, coming back (a contents entry, Back
// or Forward) puts it there again, and a page not seen yet opens at the top.
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";

/** The element that scrolls the app: the nearest scrolling ancestor, or the frame's document. */
export function scrollerOf(el) {
	for (let n = el?.parentElement; n; n = n.parentElement) {
		const y = getComputedStyle(n).overflowY;
		if ((y === "auto" || y === "scroll") && n.scrollHeight > n.clientHeight) return n;
	}
	return el?.ownerDocument.scrollingElement ?? null;
}

/** Scrolls `box` so the element with the id `at` is at the top, under anything stuck there. */
function reveal(root, box, at) {
	const el = [...(root?.querySelectorAll("[id]") ?? [])].find((n) => n.id === at);
	if (!el) return false;
	const top = box === box.ownerDocument.scrollingElement ? 0 : box.getBoundingClientRect().top;
	const stuck = root.querySelector(".hel-toolbar.is-sticky")?.offsetHeight ?? 0;
	box.scrollTop += el.getBoundingClientRect().top - top - stuck;
	return true;
}

/**
 * `at` is the id of a section of the page to open at, the first time: `{ page, at }` has a place of its own. The result's
 * `to(page, at)` forgets that place, so following a link to a section goes to it again.
 */
export function useScrollPerPage(ref, path, at) {
	const seen = useRef(new Map());
	const key = at ? `${path}#${at}` : path;
	const current = useRef(key);
	// Counts the links followed to the section already open, which change no key.
	const [again, setAgain] = useState(0);
	useLayoutEffect(() => {
		const box = scrollerOf(ref.current);
		if (!box) return undefined;
		current.current = key;
		const saved = seen.current.get(key);
		const place = () => {
			if (saved !== undefined || !at || !reveal(ref.current, box, at)) box.scrollTop = saved ?? 0;
		};
		place();
		// Parts drawn a render later make the page taller, which moves a section and lets a low place be reached.
		const frame = requestAnimationFrame(place);
		const target = box === box.ownerDocument.scrollingElement ? box.ownerDocument : box;
		const save = () => { if (current.current === key) seen.current.set(key, box.scrollTop); };
		target.addEventListener("scroll", save, { passive: true });
		return () => { cancelAnimationFrame(frame); target.removeEventListener("scroll", save); };
	}, [key, again]); // eslint-disable-line react-hooks/exhaustive-deps
	return useMemo(() => ({
		to(page, section) {
			const next = `${page}#${section}`;
			seen.current.delete(next);
			if (next === current.current) setAgain((n) => n + 1);
		},
	}), []);
}
