// Each page keeps its own scroll position: leaving a page remembers where it was, coming back (a contents entry, Back
// or Forward) puts it there again, and a page not seen yet opens at the top.
import { useLayoutEffect, useRef } from "preact/hooks";

/** The element that scrolls the app: the nearest scrolling ancestor, or the frame's document. */
export function scrollerOf(el) {
	for (let n = el?.parentElement; n; n = n.parentElement) {
		const y = getComputedStyle(n).overflowY;
		if ((y === "auto" || y === "scroll") && n.scrollHeight > n.clientHeight) return n;
	}
	return el?.ownerDocument.scrollingElement ?? null;
}

export function useScrollPerPage(ref, path) {
	const seen = useRef(new Map());
	const current = useRef(path);
	useLayoutEffect(() => {
		const box = scrollerOf(ref.current);
		if (!box) return undefined;
		current.current = path;
		box.scrollTop = seen.current.get(path) ?? 0;
		const target = box === box.ownerDocument.scrollingElement ? box.ownerDocument : box;
		const save = () => { if (current.current === path) seen.current.set(path, box.scrollTop); };
		target.addEventListener("scroll", save, { passive: true });
		return () => target.removeEventListener("scroll", save);
	}, [path]); // eslint-disable-line react-hooks/exhaustive-deps
}
