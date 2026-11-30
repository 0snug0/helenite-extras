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

/**
 * The days a view shows, as "YYYY-MM-DD": the day itself, or the week's Monday to Friday plus a Saturday or Sunday only
 * when it has a timed event.
 */
export function visibleDays(view, date, events = []) {
	const day = parseYmd(date);
	if (!day) return [];
	if (view !== "week") return [ymd(day)];
	const monday = startOfWeek(day);
	const out = [];
	for (let i = 0; i < 7; i++) {
		const d = ymd(addDays(monday, i));
		if (i < 5 || events.some((e) => !e.allDay && e.date === d)) out.push(d);
	}
	return out;
}

/** The toolbar's title: "Monday, November 30, 2026", or "Nov 30 – Dec 6, 2026" for the week. */
export function rangeTitle(view, date) {
	const d = parseYmd(date);
	if (!d) return "";
	if (view !== "week") return `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
	const a = startOfWeek(d);
	const b = addDays(a, 6);
	const short = (x) => `${MONTHS[x.getMonth()].slice(0, 3)} ${x.getDate()}`;
	return `${short(a)} – ${short(b)}, ${b.getFullYear()}`;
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
