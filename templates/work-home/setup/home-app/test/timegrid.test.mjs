import { test } from "node:test";
import assert from "node:assert/strict";
import { allDayOn, boxOf, filterEvents, filterParams, filtersOf, firstName, hourRange, isPast, layoutDay, minutesOf, nowTop, rangeTitle, responseOf, spanOf, visibleDays } from "../src/lib/timegrid.js";

const ev = (id, start, end, more = {}) => ({ id, date: "2026-11-30", start, end, allDay: false, ...more });
const lanes = (items) => Object.fromEntries(items.map((it) => [it.ev.id, [it.lane, it.lanes]]));

test("minutes and spans: an end on a later day is midnight, and the least is 15 minutes", () => {
	assert.equal(minutesOf("13:30"), 810);
	assert.ok(Number.isNaN(minutesOf("")));
	assert.deepEqual(spanOf(ev("a", "12:00", "13:05")), { a: 720, b: 785 });
	assert.deepEqual(spanOf(ev("b", "23:00", "01:00", { endDate: "2026-12-01" })), { a: 1380, b: 1440 });
	assert.deepEqual(spanOf(ev("c", "09:00", "09:00")), { a: 540, b: 555 });
});

test("overlapping events share the width of their cluster; the next cluster starts over", () => {
	const items = layoutDay([
		ev("senate", "12:00", "13:05"), ev("senate2", "12:00", "12:55"), ev("sync", "13:30", "14:00"),
		ev("x", "14:00", "15:00"), ev("y", "14:15", "14:45"), ev("z", "14:50", "15:30"), ev("all", "", "", { allDay: true }),
	]);
	assert.deepEqual(items.map((it) => it.ev.id), ["senate", "senate2", "sync", "x", "y", "z"]);
	assert.deepEqual(lanes(items), { senate: [0, 2], senate2: [1, 2], sync: [0, 1], x: [0, 2], y: [1, 2], z: [1, 2] });
	assert.deepEqual(layoutDay([]), []);
});

test("a box is placed from the grid's first hour: top, height 2px short, left and width as fractions", () => {
	const [a, b] = layoutDay([ev("a", "12:00", "13:05"), ev("b", "12:00", "12:55")]);
	assert.deepEqual(boxOf(a, 11, 120), { top: 120, height: 128, left: 0, width: 0.5 });
	assert.deepEqual(boxOf(b, 11, 120), { top: 120, height: 108, left: 0.5, width: 0.5 });
	const [short] = layoutDay([ev("s", "12:00", "12:05")]);
	assert.equal(boxOf(short, 12, 130).height, 30.5, "a 5-minute meeting is drawn as 15 minutes");
	assert.equal(boxOf(short, 12, 60).height, 24, "and at least 24px");
});

test("the hours run from the first start to the last end, out to whole hours", () => {
	assert.deepEqual(hourRange([ev("a", "11:30", "12:00"), ev("b", "13:00", "14:10")]), { h0: 11, h1: 15, first: 690 });
	assert.deepEqual(hourRange([ev("a", "09:00", "09:15")]), { h0: 9, h1: 10, first: 540 });
	assert.deepEqual(hourRange([ev("late", "23:00", "02:00", { endDate: "2026-12-01" })]), { h0: 23, h1: 24, first: 1380 });
	assert.equal(hourRange([ev("all", "", "", { allDay: true })]), null);
	assert.equal(hourRange([]), null);
});

test("the now-line is on the grid's hours only", () => {
	const at = (h, m) => new Date(2026, 10, 30, h, m);
	assert.equal(nowTop(at(12, 45), 11, 15, 130), 130 + (45 * 130) / 60);
	assert.equal(nowTop(at(10, 59), 11, 15, 130), null);
	assert.equal(nowTop(at(15, 0), 11, 15, 130), 4 * 130);
	assert.equal(nowTop(at(15, 1), 11, 15, 130), null);
});

test("filters: declined and no response by their toggles, hidden over both; no response counts as accepted", () => {
	const list = [ev("ok", "09:00", "10:00", { response: "accepted" }), ev("maybe", "09:00", "10:00", { response: "tentative" }),
		ev("no", "09:00", "10:00", { response: "declined" }), ev("na", "09:00", "10:00", { response: "needsAction" }),
		ev("bare", "09:00", "10:00"), ev("hid", "09:00", "10:00", { response: "declined" })];
	const hidden = (e) => e.id === "hid";
	const ids = (f) => filterEvents(list, f, hidden).map((e) => e.id);
	assert.deepEqual(ids(filtersOf({})), ["ok", "maybe", "na", "bare"]);
	assert.deepEqual(ids({ declined: true, noresp: false, hidden: false }), ["ok", "maybe", "no", "bare"]);
	assert.deepEqual(ids({ declined: false, noresp: false, hidden: true }), ["ok", "maybe", "bare", "hid"]);
	assert.equal(responseOf({}), "accepted");
	assert.equal(responseOf({ response: "odd" }), "accepted");
});

test("filters travel in the route as 1 and 0, only when they differ from the defaults", () => {
	assert.deepEqual(filtersOf({}), { declined: false, noresp: true, hidden: false });
	assert.deepEqual(filtersOf({ declined: "1", noresp: "0", hidden: "1" }), { declined: true, noresp: false, hidden: true });
	assert.deepEqual(filterParams({ declined: false, noresp: true, hidden: false }), {});
	assert.deepEqual(filterParams({ declined: true, noresp: false, hidden: false }), { declined: "1", noresp: "0" });
	for (const f of [{ declined: true, noresp: false, hidden: true }, { declined: false, noresp: true, hidden: true }]) assert.deepEqual(filtersOf(filterParams(f)), f);
});

test("the week shows Monday to Friday, and a weekend day only with a timed meeting", () => {
	assert.deepEqual(visibleDays("day", "2026-12-05"), ["2026-12-05"]);
	assert.deepEqual(visibleDays("week", "2026-12-02"), ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]);
	const sat = [{ date: "2026-12-05", start: "10:00", allDay: false }, { date: "2026-12-06", allDay: true }];
	assert.deepEqual(visibleDays("week", "2026-11-30", sat).slice(5), ["2026-12-05"]);
	assert.deepEqual(visibleDays("week", "nope"), []);
});

test("titles: the day in full, the week from Monday to Sunday", () => {
	assert.equal(rangeTitle("day", "2026-11-30"), "Monday, November 30, 2026");
	assert.equal(rangeTitle("week", "2026-12-02"), "Nov 30 – Dec 6, 2026");
	assert.equal(rangeTitle("week", "2026-12-30"), "Dec 28 – Jan 3, 2027");
});

test("all-day events are on each day they cover; past, and first names", () => {
	const off = { id: "off", date: "2026-12-02", endDate: "2026-12-04", allDay: true };
	const one = { id: "one", date: "2026-12-02", endDate: "2026-12-02", allDay: true };
	assert.deepEqual(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"].map((d) => allDayOn([off, one], d).map((e) => e.id)), [[], ["off", "one"], ["off"], []]);
	const now = new Date(2026, 11, 2, 12, 30);
	assert.equal(isPast(ev("a", "11:00", "12:00", { date: "2026-12-02" }), now), true);
	assert.equal(isPast(ev("b", "12:00", "13:00", { date: "2026-12-02" }), now), false);
	assert.equal(isPast(ev("c", "09:00", "10:00", { date: "2026-12-01" }), now), true);
	assert.equal(isPast(one, now), false);
	assert.equal(isPast(off, new Date(2026, 11, 4)), true);
	assert.equal(firstName("jordan.lee"), "Jordan");
	assert.equal(firstName("sam@example.com"), "Sam");
	assert.equal(firstName(""), "");
});
