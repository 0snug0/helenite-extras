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

/** The height of the sticky toolbar at the top of the app, which a heading must clear. */
const barHeight = (root) => root?.querySelector(".hel-toolbar.is-sticky")?.offsetHeight ?? 0;

/** The element of a heading id inside the page, or null. */
const headingEl = (root, id) => [...(root?.querySelectorAll(".hdocs-page :is(h2, h3)[id]") ?? [])].find((h) => h.id === id) ?? null;

/** Scrolls so the heading sits just under the sticky toolbar. Returns false when the heading is not drawn (yet). */
export function scrollToHeading(root, id) {
	const el = headingEl(root, id);
	const box = scrollerOf(root);
	if (!el || !box) return false;
	const top = box === box.ownerDocument.scrollingElement ? 0 : box.getBoundingClientRect().top;
	box.scrollTop += el.getBoundingClientRect().top - top - barHeight(root) - 8;
	return true;
}

/**
 * Of `ids`, the last heading at or above the line under the toolbar: the one being read. Null above the first. At the
 * end of the page the last headings cannot reach that line: there `prefer` (the heading the reader jumped to) wins
 * while it is in view, else the last heading in view.
 */
export function headingInView(root, ids, prefer = "") {
	const box = scrollerOf(root);
	if (!box) return null;
	const doc = box === box.ownerDocument.scrollingElement;
	const top = doc ? 0 : box.getBoundingClientRect().top;
	const line = top + barHeight(root) + 16;
	const bottom = top + box.clientHeight;
	const atEnd = box.scrollTop > 0 && box.scrollTop + box.clientHeight >= box.scrollHeight - 2;
	let found = null;
	const below = [];
	for (const id of ids) {
		const y = headingEl(root, id)?.getBoundingClientRect().top;
		if (y === undefined) continue;
		if (y <= line) found = id;
		else if (y < bottom) below.push(id);
	}
	if (atEnd && below.length && found !== prefer) return below.includes(prefer) ? prefer : below.at(-1);
	return found;
}
