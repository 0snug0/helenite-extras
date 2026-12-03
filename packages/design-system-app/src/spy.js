// Which component the reader is at, for the table of contents, and scrolling one into view. DOM only, so it is tested
// with plain numbers in place of layout.

/** How far below the scroller's top a section's top may sit and still count as reached, in px. */
export const SLACK = 24;

/**
 * The id (`data-section`) of the section the reader is at in `scroller`: the last whose top has reached the scroller's
 * top. Scrolled to the bottom, the last section counts as reached, since it may never reach the top.
 */
export function sectionAt(scroller, sections) {
	if (!sections.length) return null;
	const top = scroller.getBoundingClientRect().top + SLACK;
	if (scroller.scrollHeight > scroller.clientHeight && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) {
		return sections.at(-1).dataset.section;
	}
	let at = sections[0];
	for (const s of sections) {
		if (s.getBoundingClientRect().top <= top) at = s;
		else break;
	}
	return at.dataset.section;
}

/** Scrolls `scroller` so `section` starts at its top. Only the scroller moves, never the page around it. */
export function scrollToSection(scroller, section) {
	scroller.scrollTop += section.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
}

/** Whether `section` shows at least partly in `scroller`. */
export function inView(scroller, section) {
	const box = scroller.getBoundingClientRect();
	const r = section.getBoundingClientRect();
	return r.bottom > box.top && r.top < box.bottom;
}
