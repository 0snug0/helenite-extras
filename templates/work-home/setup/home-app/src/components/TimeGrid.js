// A calendar's time grid: a strip of days side by side (one for the day view), each with a header of weekday and date
// (today's in a filled circle), a strip of all-day events, overlapping events side by side and a now-line on today; an
// hour gutter on the left. One scroll box for both directions: the wheel scrolls the hours at once, sideways scrolls the
// days and snaps to a day. Plain DOM in the UI kit's style (`timeGrid(parent, options)`), so a page draws it from a
// <Kit>. It knows nothing about what an event means: the caller fills each card (`drawEvent`) and names its classes
// (`classOf`). The geometry is lib/timegrid.js.
import { renderIcon } from "../ui-kit.js";
import { allDayOn, boxOf, columnLayout, hourRange, indexAt, layoutDay, nowTop, topOf } from "../lib/timegrid.js";
import { parseYmd, ymd } from "../lib/dates.js";

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const KEEP_MS = 10 * 60 * 1000; // a scroll made in the last 10 minutes survives a redraw
const GUTTER = 48; // the hour gutter, in pixels
const SHORT = 30; // a meeting shorter than this (minutes) shows its first line only
const SETTLE_MS = 200; // the sideways scroll has settled when it has not moved for this long

const div = (parent, cls, text) => {
	const el = parent.ownerDocument.createElement("div");
	if (cls) el.className = cls;
	if (text !== undefined) el.textContent = text;
	parent.appendChild(el);
	return el;
};
const hourLabel = (h) => `${h % 12 || 12} ${h < 12 || h === 24 ? "AM" : "PM"}`;

/**
 * Draws the grid into `parent` and returns a cleanup.
 *
 * - `days`: the strip's "YYYY-MM-DD" columns; `index`: the one it opens on; `count` and `minPx`: how many days share the
 *   width and the least column width (fewer whole days show when they do not fit).
 * - `events`: what to place (timed and all-day), already filtered.
 * - `drawEvent(card, item)`: fills a card; `item` is `{ ev, a, b, lane, lanes }`. `classOf(ev)`: the card's extra classes.
 * - `tooltipOf(ev)`: the hover text (lines split by "\n"); `allDayText(ev)`: an all-day chip's text.
 * - `onRange(days)`: the days on screen, when they change; `onSettle(date)`: the first day on screen once a sideways
 *   scroll has settled.
 * - `hourPx` (120) per hour, `windowHours` (3) visible before it scrolls; `now()` the clock; `empty` the text with no
 *   timed event; `memory`: an object the caller keeps across redraws (the scroll position).
 */
export function timeGrid(parent, o) {
	const { days, events, drawEvent, classOf = () => "", tooltipOf = () => "", allDayText = (ev) => ev.title ?? "" } = o;
	const count = o.count ?? days.length;
	const minPx = o.minPx ?? 0;
	const hourPx = o.hourPx ?? 120;
	const windowHours = o.windowHours ?? 3;
	const now = o.now ?? (() => new Date());
	const memory = o.memory ?? {};
	const doc = parent.ownerDocument;
	const win = doc.defaultView;
	const cleanups = [];
	const listen = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); };
	const done = () => { for (const c of cleanups) c(); root.remove(); };

	const root = div(parent, "home-tg");
	root.style.setProperty("--home-tg-gutter", `${GUTTER}px`);
	root.style.setProperty("--home-tg-days", String(days.length));
	if (days.length > 1) root.classList.add("is-strip");
	const timed = events.filter((ev) => !ev.allDay && days.includes(ev.date));
	const range = hourRange(timed);
	const today = ymd(now());

	const scroll = div(root, "home-tg-scroll");
	const inner = div(scroll, "home-tg-inner");
	const top = div(inner, "home-tg-top");
	const head = div(top, "home-tg-head");
	div(head, "home-tg-gutter");
	for (const d of days) {
		const date = parseYmd(d);
		const hd = div(head, `home-tg-hd${d === today ? " is-today" : ""}`);
		hd.dataset.date = d;
		div(hd, "home-tg-dow", DOW[date.getDay()]);
		div(hd, "home-tg-dom", String(date.getDate()));
	}
	const allDay = days.map((d) => allDayOn(events, d));
	if (allDay.some((list) => list.length)) {
		const strip = div(top, "home-tg-allday");
		div(strip, "home-tg-gutter");
		days.forEach((d, i) => {
			const cell = div(strip, "home-tg-allday-day");
			for (const ev of allDay[i]) {
				const chip = div(cell, `home-tg-chip ${classOf(ev)}`.trim(), allDayText(ev));
				chip.title = allDayText(ev);
			}
		});
	}

	// Column widths: `count` days share the width, at least `minPx` each; recomputed when the box resizes, keeping the
	// first day on screen.
	let colPx = 0;
	let visible = 1;
	let first = Math.max(0, Math.min(o.index ?? 0, days.length - 1));
	const shown = () => days.slice(first, first + visible);
	root.style.setProperty("--home-tg-count", String(count));
	root.style.setProperty("--home-tg-min", `${minPx}px`);
	// CSS sizes the columns (style.css, .home-tg-inner); this only says how many whole columns fit and reads back the
	// width it got, for the scroll position and the title.
	const size = () => {
		const width = scroll.clientWidth - GUTTER;
		if (width <= 0) return false;
		const next = columnLayout(width, count, minPx);
		if (next.visible !== visible) root.style.setProperty("--home-tg-count", String(next.visible));
		const col = scroll.querySelector(".home-tg-col");
		const px = (col && col.getBoundingClientRect().width) || next.colPx;
		if (px === colPx && next.visible === visible) return false;
		colPx = px;
		visible = next.visible;
		scroll.scrollLeft = first * colPx;
		return true;
	};
	const report = () => o.onRange?.(shown());
	size();
	report();

	let body = null;
	let fit = () => {};
	if (!range) div(inner, "home-tg-empty", o.empty ?? "No meetings in this range.");
	else {
		const { h0, h1, first: firstMin } = range;
		body = div(inner, "home-tg-body");
		body.style.height = `${(h1 - h0) * hourPx}px`;
		const hours = div(body, "home-tg-hours");
		for (let h = h0; h <= h1; h++) {
			const label = div(hours, "home-tg-hour", hourLabel(h));
			label.style.top = `${(h - h0) * hourPx + (h === h0 ? 8 : 0)}px`;
		}
		const cols = new Map();
		for (const d of days) {
			const col = div(body, `home-tg-col${d === today ? " is-today" : ""}`);
			col.dataset.date = d;
			for (let h = h0; h < h1; h++) div(col, "home-tg-line").style.top = `${(h - h0) * hourPx}px`;
			cols.set(d, col);
		}

		// Hover text: one tip for the grid, under the card, at once (a native title waits about a second).
		const tip = div(root, "home-tip");
		tip.hidden = true;
		const showTip = (card, text) => {
			if (!text || card.classList.contains("is-open")) return;
			tip.replaceChildren(...text.split("\n").map((line) => { const l = doc.createElement("div"); l.textContent = line; return l; }));
			const r = card.getBoundingClientRect();
			const base = root.getBoundingClientRect();
			tip.style.left = `${r.left - base.left + r.width / 2}px`;
			tip.style.top = `${Math.min(r.bottom, scroll.getBoundingClientRect().bottom) - base.top + 6}px`;
			tip.hidden = false;
		};
		const hideTip = () => { tip.hidden = true; };
		listen(scroll, "scroll", hideTip, { passive: true });

		const collapse = () => root.querySelectorAll(".home-ev.is-open").forEach((c) => c.classList.remove("is-open"));
		for (const d of days) {
			const col = cols.get(d);
			for (const item of layoutDay(timed.filter((ev) => ev.date === d))) {
				const box = boxOf(item, h0, hourPx);
				const short = item.b - item.a < SHORT;
				const card = div(col, `home-ev${short ? " is-short" : ""} ${classOf(item.ev)}`.trim());
				card.dataset.event = item.ev.id;
				card.style.top = `${box.top}px`;
				card.style.height = `${box.height}px`;
				card.style.setProperty("--home-ev-h", `${box.height}px`);
				card.style.left = `calc(${box.left * 100}% + 1px)`;
				card.style.width = `calc(${box.width * 100}% - 3px)`;
				drawEvent(card, item);
				const text = tooltipOf(item.ev);
				card.addEventListener("mouseenter", () => showTip(card, text));
				card.addEventListener("mouseleave", hideTip);
				// A click on the card itself (not a link or a button) opens it, so its cut-off lines wrap; again closes it.
				card.addEventListener("click", (e) => {
					if (e.target.closest("a, button, [role=link]")) return;
					const was = card.classList.contains("is-open");
					collapse();
					hideTip();
					if (!was) card.classList.add("is-open");
				});
			}
		}
		listen(doc, "pointerdown", (e) => { if (!e.target.closest?.(".home-ev.is-open")) collapse(); }, true);
		listen(doc, "keydown", (e) => { if (e.key === "Escape") collapse(); }, true);

		// The now-line, on today's column only, moved every minute.
		const todayCol = cols.get(today);
		if (todayCol) {
			const line = div(todayCol, "home-tg-now");
			const place = () => {
				const t = nowTop(now(), h0, h1, hourPx);
				line.hidden = t === null;
				if (t !== null) line.style.top = `${t}px`;
			};
			place();
			const timer = win.setInterval(place, 60000);
			cleanups.push(() => win.clearInterval(timer));
		}

		// The box shows `windowHours`. First open: an hour before now when today is on screen, else the first meeting; a
		// recent scroll is kept.
		fit = () => { scroll.style.maxHeight = `${windowHours * hourPx + (top.offsetHeight || 40)}px`; };
		fit();
		const placeTop = () => {
			const keep = memory.scroll != null && memory.touchedAt && Date.now() - memory.touchedAt < KEEP_MS;
			if (keep) { scroll.scrollTop = memory.scroll; return; }
			const m = shown().includes(today) ? Math.max(now().getHours() * 60 + now().getMinutes() - 60, h0 * 60) : firstMin;
			scroll.scrollTop = Math.max(0, topOf(m, h0, hourPx) - 2);
		};
		placeTop();
		const raf = win.requestAnimationFrame?.(() => { fit(); size(); placeTop(); report(); }); // sizes settle once laid out
		cleanups.push(() => raf && win.cancelAnimationFrame?.(raf));
	}

	// Scrolling: up and down is remembered; sideways updates the title at once and reports the first day once it settles.
	let lastTop = scroll.scrollTop;
	let settle = null;
	listen(scroll, "scroll", () => {
		if (scroll.scrollTop !== lastTop) { lastTop = scroll.scrollTop; memory.scroll = lastTop; memory.touchedAt = Date.now(); }
		if (!colPx && !size()) return;
		if (days.length < 2) return;
		const i = indexAt(scroll.scrollLeft, colPx, days.length);
		if (i !== first) { first = i; report(); }
		win.clearTimeout(settle);
		settle = win.setTimeout(() => { memory.scroll = scroll.scrollTop; memory.touchedAt = Date.now(); o.onSettle?.(days[first]); }, SETTLE_MS);
	}, { passive: true });
	cleanups.push(() => win.clearTimeout(settle));

	if (win.ResizeObserver) {
		const ro = new win.ResizeObserver(() => { if (size()) report(); fit(); });
		ro.observe(scroll);
		cleanups.push(() => ro.disconnect());
	}
	return done;
}

/** A person icon and a name, for a card's organizer (inline, at the end of a line). */
export function personLine(parent, name) {
	const span = parent.ownerDocument.createElement("span");
	span.className = "home-ev-owner";
	const icon = parent.ownerDocument.createElement("span");
	icon.className = "home-ev-icon";
	renderIcon(icon, "user-round");
	span.append(icon, name);
	parent.appendChild(span);
	return span;
}
