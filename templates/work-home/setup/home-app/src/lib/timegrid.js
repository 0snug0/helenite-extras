// The pure part of the time grid (components/TimeGrid.js): which days a view shows, which events pass the filters, the
// hours the grid spans, where each event sits (overlapping events side by side) and where the now-line is. Events are
// the schedule's `{ id, date, start, end, endDate, allDay, response }` with local "YYYY-MM-DD" and "HH:MM".
import { addDays, parseYmd, startOfWeek, ymd } from "./dates.js";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY = 24 * 60;

/** "13:30" to 810, or NaN. */
export function minutesOf(hhmm) {
	const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm ?? ""));
	return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
}

/** A Date's minutes since its midnight. */
export const minutesNow = (d) => d.getHours() * 60 + d.getMinutes();

// ---- views: Day, a few days from the chosen one (`multi`), and the week; the days sit side by side in a strip ----

export const VIEWS = ["day", "multi", "week"];

/** The route's view (`view`), "multi" (today and the next days) by default. */
export const viewOf = (route = {}) => (VIEWS.includes(route.view) ? route.view : "multi");

/** The multi-day view's number of days: the setting, kept to 2 to 5 (3 by default). */
export const multiCountOf = (s = {}) => Math.min(5, Math.max(2, Math.round(Number(s.multiDayCount)) || 3));

/** How many days a view fits in the width, and the least column width: `{ count, minPx }`. */
export const viewSize = (view, multiCount = 3) => (view === "week" ? { count: 5, minPx: 150 } : view === "multi" ? { count: multiCount, minPx: 170 } : { count: 1, minPx: 0 });

/** The view's label in the toggle: "Day", "3 days", "Week". */
export const viewLabel = (view, multiCount = 3) => (view === "week" ? "Week" : view === "multi" ? `${multiCount} days` : "Day");

/** Days ‹ and › move: a week in the week view, else one. */
export const stepOf = (view) => (view === "week" ? 7 : 1);

/**
 * The columns that fit `width` pixels (the gutter left out): `count` days sharing it, each at least `minPx`; when they
 * do not fit, fewer whole days (one at least). `{ visible, colPx }`.
 */
export function columnLayout(width, count, minPx = 0) {
	const w = Math.max(0, Number(width) || 0);
	const visible = Math.max(1, Math.min(count, minPx > 0 ? Math.floor(w / minPx) : count));
	return { visible, colPx: Math.max(minPx, w / visible) };
}

const range = (from, n) => Array.from({ length: n }, (_, i) => ymd(addDays(from, i)));

/**
 * The strip of days a view draws for `date`, and where it opens: `{ days, index }`. Day: the day. Multi: 14 days from
 * the date. Week: the week before to the week after (21 days), open on the date. `keep` (the strip on screen) is kept
 * while the date is inside it with a week to its right (and, for the week, a day to its left), so a scroll that moves
 * the date does not rebuild the strip.
 */
export function stripOf(view, date, keep = null) {
	const d = parseYmd(date);
	if (!d) return { days: [], index: 0 };
	if (view !== "multi" && view !== "week") return { days: [ymd(d)], index: 0 };
	if (keep?.view === view) {
		const i = keep.days.indexOf(ymd(d));
		if (i >= (view === "week" ? 1 : 0) && i + 7 <= keep.days.length) return { days: keep.days, index: i };
	}
	if (view === "multi") return { days: range(d, 14), index: 0 };
	const days = range(addDays(startOfWeek(d), -7), 21);
	return { days, index: days.indexOf(ymd(d)) };
}

/** The strip's first whole column at `scrollLeft`. */
export const indexAt = (scrollLeft, colPx, length) => Math.max(0, Math.min(length - 1, Math.round((Number(scrollLeft) || 0) / (colPx || 1))));

/** The date the view opens on: the week's Monday for the week view, else the date itself. */
export const openDate = (view, date) => (view === "week" && parseYmd(date) ? ymd(startOfWeek(parseYmd(date))) : date);

/** The toolbar's title for the days on screen: "Monday, November 30, 2026", or "Nov 30 – Dec 2, 2026". */
export function rangeTitle(days) {
	const list = (Array.isArray(days) ? days : [days]).map(parseYmd).filter(Boolean);
	if (!list.length) return "";
	const a = list[0];
	const b = list[list.length - 1];
	if (list.length === 1) return `${WEEKDAYS[a.getDay()]}, ${MONTHS[a.getMonth()]} ${a.getDate()}, ${a.getFullYear()}`;
	const short = (x) => `${MONTHS[x.getMonth()].slice(0, 3)} ${x.getDate()}`;
	return `${short(a)} – ${short(b)}, ${b.getFullYear()}`;
}

/** The route of the schedule: view (left out for the day) and date, with the filters that differ from the defaults. */
export function scheduleParams({ view = "multi", date, filters = FILTER_DEFAULTS }) {
	return { page: "today", ...(view !== "multi" ? { view } : {}), ...(date ? { date } : {}), ...filterParams(filters) };
}

// ---- filters, kept in the route as "1" / "0" so Back and Forward restore them ----

export const FILTER_DEFAULTS = Object.freeze({ declined: false, noresp: true, hidden: false });

/** The filters a route holds: `{ declined, noresp, hidden }`, each a boolean (absent keys take the defaults). */
export function filtersOf(route = {}) {
	const out = {};
	for (const [k, d] of Object.entries(FILTER_DEFAULTS)) out[k] = route[k] === "1" ? true : route[k] === "0" ? false : d;
	return out;
}

/** The route params for a set of filters: only the ones that differ from the defaults. */
export function filterParams(filters) {
	const out = {};
	for (const [k, d] of Object.entries(FILTER_DEFAULTS)) if (!!filters[k] !== d) out[k] = filters[k] ? "1" : "0";
	return out;
}

/** The own response, with no response meaning accepted (a schedule without responses, or a meeting one organizes). */
export const responseOf = (ev) => (["accepted", "tentative", "needsAction", "declined"].includes(ev.response) ? ev.response : "accepted");

/**
 * The events the filters let through: a hidden one only with `hidden`, a declined one only with `declined`, one with no
 * response only with `noresp`. `isHidden(ev)` says whether the user hid it.
 */
export function filterEvents(events, filters, isHidden = () => false) {
	return events.filter((ev) => {
		if (isHidden(ev)) return !!filters.hidden;
		const r = responseOf(ev);
		if (r === "declined") return !!filters.declined;
		if (r === "needsAction") return !!filters.noresp;
		return true;
	});
}

/** An event's span on its day in minutes, `{ a, b }`: an end on a later day is midnight, and the least is 15 minutes. */
export function spanOf(ev) {
	const a = minutesOf(ev.start);
	let b = minutesOf(ev.end);
	if (Number.isNaN(b) || (ev.endDate && ev.endDate !== ev.date) || b < a) b = DAY;
	return { a, b: Math.max(b, a + 15) };
}

/**
 * The hours the grid spans: from the first event's start to the last one's end, out to whole hours, at least one.
 * `{ h0, h1, first }` (`first`: the earliest start in minutes); null when there is no timed event.
 */
export function hourRange(events) {
	let lo = DAY;
	let hi = 0;
	for (const ev of events) {
		if (ev.allDay) continue;
		const { a, b } = spanOf(ev);
		if (Number.isNaN(a)) continue;
		lo = Math.min(lo, a);
		hi = Math.max(hi, Math.min(b, DAY));
	}
	if (lo === DAY && hi === 0) return null;
	const h0 = Math.floor(lo / 60);
	return { h0, h1: Math.min(24, Math.max(h0 + 1, Math.ceil(hi / 60))), first: lo };
}

/**
 * One day's timed events laid out: sorted by start (longer first), packed into lanes so overlapping events sit side by
 * side, each cluster of overlapping events sharing the width. `[{ ev, a, b, lane, lanes }]`.
 */
export function layoutDay(events) {
	const items = events
		.filter((ev) => !ev.allDay && !Number.isNaN(minutesOf(ev.start)))
		.map((ev) => ({ ev, ...spanOf(ev), lane: 0, lanes: 1 }))
		.sort((x, y) => x.a - y.a || y.b - x.b);
	let cluster = [];
	let end = -1;
	const flush = () => {
		const lanes = [];
		for (const it of cluster) {
			let i = lanes.findIndex((e) => e <= it.a);
			if (i < 0) { i = lanes.length; lanes.push(0); }
			lanes[i] = it.b;
			it.lane = i;
		}
		for (const it of cluster) it.lanes = lanes.length;
		cluster = [];
	};
	for (const it of items) {
		if (cluster.length && it.a >= end) { flush(); end = -1; }
		cluster.push(it);
		end = Math.max(end, it.b);
	}
	flush();
	return items;
}

/** Pixels from the grid's top for `minutes`, with `hourPx` per hour from hour `h0`. */
export const topOf = (minutes, h0, hourPx) => ((minutes - h0 * 60) * hourPx) / 60;

/**
 * A laid-out event's box: `{ top, height, left, width }`, top and height in pixels, left and width as fractions of the
 * column (0 to 1). The height is at least `minPx`, and 2px short of the next event.
 */
export function boxOf(item, h0, hourPx, minPx = 24) {
	const top = topOf(item.a, h0, hourPx);
	return { top, height: Math.max(minPx, topOf(item.b, h0, hourPx) - top - 2), left: item.lane / item.lanes, width: 1 / item.lanes };
}

/** The now-line's top in pixels, or null when the time is outside the grid's hours. */
export function nowTop(now, h0, h1, hourPx) {
	const m = minutesNow(now);
	return m >= h0 * 60 && m <= h1 * 60 ? topOf(m, h0, hourPx) : null;
}

/** The day after an all-day event's last day ("YYYY-MM-DD"; its end date is exclusive, as the calendar writes it). */
const allDayEnd = (ev) => (ev.endDate && ev.endDate > ev.date ? ev.endDate : ymd(addDays(parseYmd(ev.date), 1)));

/** The all-day events on a day (a multi-day one is on each of its days). */
export const allDayOn = (events, date) => events.filter((ev) => ev.allDay && ev.date <= date && date < allDayEnd(ev));

/** Has the event ended by `now`? */
export function isPast(ev, now) {
	if (ev.allDay) return allDayEnd(ev) <= ymd(now);
	const end = ev.endDate || ev.date;
	const today = ymd(now);
	if (end !== today) return end < today;
	return spanOf(ev).b <= minutesNow(now);
}

/** "jordan.lee" or "jordan.lee@example.com" to "Jordan". */
export function firstName(owner) {
	const n = String(owner ?? "").split("@")[0].split(/[._-]/)[0];
	return n ? n[0].toUpperCase() + n.slice(1) : "";
}
