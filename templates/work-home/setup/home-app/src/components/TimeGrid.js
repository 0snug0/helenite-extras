// A calendar's time grid for one day or a few: a header of weekday and date (today's in a filled circle), a strip of
// all-day events, an hour gutter fitted to the events, one column per day with overlapping events side by side, and a
// now-line on today. Plain DOM in the UI kit's style (`timeGrid(parent, options)`), so a page draws it from a <Kit>. It
// knows nothing about what an event means: the caller fills each card (`drawEvent`) and names its classes (`classOf`).
// The geometry is lib/timegrid.js.
import { renderIcon } from "../ui-kit.js";
import { allDayOn, boxOf, hourRange, layoutDay, nowTop, topOf } from "../lib/timegrid.js";
import { parseYmd, ymd } from "../lib/dates.js";

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FOCUS_MS = 5 * 60 * 1000; // a click in the grid lets the wheel scroll it for 5 idle minutes
const KEEP_MS = 10 * 60 * 1000; // a scroll made in the last 10 minutes survives a redraw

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
 * - `days`: the "YYYY-MM-DD" columns; `events`: what to place (timed and all-day), already filtered.
 * - `drawEvent(card, item)`: fills a card; `item` is `{ ev, a, b, lane, lanes }`. `classOf(ev)`: the card's extra classes.
 * - `tooltipOf(ev)`: the hover text (lines split by "\n"); `allDayText(ev)`: an all-day chip's text.
 * - `hourPx` (130) per hour, `windowHours` (3) visible before it scrolls; `now()` the clock; `empty` the text with no
 *   timed event; `memory`: an object the caller keeps across redraws (scroll position, focus).
 */
export function timeGrid(parent, o) {
	const { days, events, drawEvent, classOf = () => "", tooltipOf = () => "", allDayText = (ev) => ev.title ?? "" } = o;
	const hourPx = o.hourPx ?? 130;
	const windowHours = o.windowHours ?? 3;
	const now = o.now ?? (() => new Date());
	const memory = o.memory ?? {};
	const doc = parent.ownerDocument;
	const win = doc.defaultView;
	const cleanups = [];
	const listen = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); };

	const root = div(parent, "home-tg");
	const timed = events.filter((ev) => !ev.allDay && days.includes(ev.date));
	const range = hourRange(timed);
	const today = ymd(now());

	const scroll = div(root, "home-tg-scroll");
	const top = div(scroll, "home-tg-top");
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
	if (!range) {
		div(scroll, "home-tg-empty", o.empty ?? "No meetings in this range.");
		return () => { for (const c of cleanups) c(); root.remove(); };
	}

	const { h0, h1, first } = range;
	const body = div(scroll, "home-tg-body");
	body.style.height = `${(h1 - h0) * hourPx}px`;
	const hours = div(body, "home-tg-hours");
	for (let h = h0; h <= h1; h++) {
		const label = div(hours, "home-tg-hour", hourLabel(h));
		label.style.top = `${(h - h0) * hourPx + (h === h0 ? 8 : 0)}px`;
	}
	const cols = new Map();
	for (const d of days) {
		const col = div(body, "home-tg-col");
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

	const collapse = () => root.querySelectorAll(".home-ev.is-open").forEach((c) => c.classList.remove("is-open"));
	for (const d of days) {
		const col = cols.get(d);
		for (const item of layoutDay(timed.filter((ev) => ev.date === d))) {
			const box = boxOf(item, h0, hourPx);
			const card = div(col, `home-ev ${classOf(item.ev)}`.trim());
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

	// The window shows `windowHours`; the wheel scrolls the page until a click lands in the grid, and a click elsewhere
	// gives it back.
	const fit = () => { scroll.style.maxHeight = `${windowHours * hourPx + (top.offsetHeight || 40)}px`; };
	fit();
	let idle = null;
	const release = () => { memory.focusUntil = 0; scroll.classList.remove("is-focused"); };
	const arm = () => { win.clearTimeout(idle); idle = win.setTimeout(release, Math.max(0, (memory.focusUntil ?? 0) - Date.now())); };
	const focus = () => { scroll.classList.add("is-focused"); memory.touchedAt = Date.now(); memory.focusUntil = Date.now() + FOCUS_MS; arm(); };
	cleanups.push(() => win.clearTimeout(idle));
	listen(scroll, "pointerdown", focus);
	listen(scroll, "wheel", () => { if (scroll.classList.contains("is-focused")) focus(); }, { passive: true });
	listen(scroll, "scroll", () => { memory.scroll = scroll.scrollTop; hideTip(); });
	listen(doc, "pointerdown", (e) => { if (!root.contains(e.target)) release(); }, true);
	if ((memory.focusUntil ?? 0) > Date.now()) { scroll.classList.add("is-focused"); arm(); }

	// First open: an hour before now when today is shown, else the first meeting. A recent scroll is kept.
	const place0 = () => {
		fit();
		const keep = memory.scroll != null && memory.touchedAt && Date.now() - memory.touchedAt < KEEP_MS;
		if (keep) { scroll.scrollTop = memory.scroll; return; }
		const m = days.includes(today) ? Math.max(now().getHours() * 60 + now().getMinutes() - 60, h0 * 60) : first;
		scroll.scrollTop = Math.max(0, topOf(m, h0, hourPx) - 2);
	};
	place0();
	const raf = win.requestAnimationFrame?.(place0); // the header's height and scrollTop settle once the grid is laid out
	cleanups.push(() => raf && win.cancelAnimationFrame?.(raf));

	return () => { for (const c of cleanups) c(); root.remove(); };
}

/** A person icon and a name, for a card's owner line. */
export function personLine(parent, name) {
	const line = div(parent, "home-ev-line home-ev-owner");
	renderIcon(div(line, "home-ev-icon"), "user");
	line.appendChild(parent.ownerDocument.createTextNode(name));
	return line;
}
