import { test } from "node:test";
import assert from "node:assert/strict";
import { allDayOn, boxOf, columnLayout, filterEvents, filterParams, filtersOf, firstName, hourRange, indexAt, isPast, layoutDay, minutesOf, multiCountOf, nowTop, openDate, rangeTitle, responseOf, scheduleParams, spanOf, stepOf, stripOf, viewLabel, viewOf, viewSize } from "../src/lib/timegrid.js";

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

test("views: day, multi and week from the route; the multi-day count is kept to 2 to 5", () => {
	assert.equal(viewOf({}), "multi");
	assert.equal(viewOf({ view: "multi" }), "multi");
	assert.equal(viewOf({ view: "week" }), "week");
	assert.equal(viewOf({ view: "month" }), "multi");
	assert.deepEqual([multiCountOf({}), multiCountOf({ multiDayCount: 4 }), multiCountOf({ multiDayCount: 9 }), multiCountOf({ multiDayCount: 1 }), multiCountOf({ multiDayCount: "x" })], [3, 4, 5, 2, 3]);
	assert.deepEqual(["day", "multi", "week"].map((v) => viewLabel(v, 3)), ["Day", "3 days", "Week"]);
	assert.equal(viewLabel("multi", 4), "4 days");
	assert.deepEqual(viewSize("multi", 3), { count: 3, minPx: 170 });
	assert.deepEqual(viewSize("week"), { count: 5, minPx: 150 });
	assert.deepEqual(viewSize("day"), { count: 1, minPx: 0 });
	assert.deepEqual([stepOf("day"), stepOf("multi"), stepOf("week")], [1, 1, 7]);
});

test("widths: the days share the width at their least width, else fewer whole days show", () => {
	// a 900px tab and a 1400px one, less the 48px gutter
	assert.deepEqual(columnLayout(852, 3, 170), { visible: 3, colPx: 284 });
	assert.deepEqual(columnLayout(852, 5, 150), { visible: 5, colPx: 170.4 });
	assert.deepEqual(columnLayout(1352, 5, 150), { visible: 5, colPx: 270.4 });
	assert.deepEqual(columnLayout(700, 5, 150), { visible: 4, colPx: 175 });
	assert.deepEqual(columnLayout(400, 3, 170), { visible: 2, colPx: 200 });
	assert.deepEqual(columnLayout(120, 3, 170), { visible: 1, colPx: 170 });
	assert.deepEqual(columnLayout(852, 1, 0), { visible: 1, colPx: 852 });
	assert.deepEqual(columnLayout(0, 3, 170), { visible: 1, colPx: 170 });
	assert.equal(indexAt(568, 284, 14), 2);
	assert.equal(indexAt(600, 284, 14), 2);
	assert.equal(indexAt(-5, 284, 14), 0);
	assert.equal(indexAt(99999, 284, 14), 13);
});

test("strips: the day; 14 days from the date; the week before to the week after, open on the date", () => {
	assert.deepEqual(stripOf("day", "2026-12-05"), { days: ["2026-12-05"], index: 0 });
	const multi = stripOf("multi", "2026-11-30");
	assert.equal(multi.days.length, 14);
	assert.deepEqual([multi.days[0], multi.days[13], multi.index], ["2026-11-30", "2026-12-13", 0]);
	const week = stripOf("week", "2026-11-30");
	assert.equal(week.days.length, 21);
	assert.deepEqual([week.days[0], week.days[20], week.index], ["2026-11-23", "2026-12-13", 7]);
	assert.deepEqual(stripOf("multi", "nope"), { days: [], index: 0 });
	// a scroll that moves the date keeps the strip while there is a week to the right (and a day to the left of a week)
	assert.deepEqual(stripOf("multi", "2026-12-03", { view: "multi", days: multi.days }), { days: multi.days, index: 3 });
	assert.equal(stripOf("multi", "2026-12-10", { view: "multi", days: multi.days }).days[0], "2026-12-10");
	assert.equal(stripOf("multi", "2026-11-29", { view: "multi", days: multi.days }).days[0], "2026-11-29");
	assert.equal(stripOf("week", "2026-12-02", { view: "week", days: week.days }).index, 9);
	assert.equal(stripOf("week", "2026-11-23", { view: "week", days: week.days }).days[0], "2026-11-16");
	assert.equal(stripOf("week", "2026-12-02", { view: "multi", days: multi.days }).days.length, 21);
	assert.equal(openDate("week", "2026-12-03"), "2026-11-30");
	assert.equal(openDate("multi", "2026-12-03"), "2026-12-03");
});

test("titles: one day in full, a few days from the first to the last", () => {
	assert.equal(rangeTitle(["2026-11-30"]), "Monday, November 30, 2026");
	assert.equal(rangeTitle("2026-11-30"), "Monday, November 30, 2026");
	assert.equal(rangeTitle(["2026-11-30", "2026-12-01", "2026-12-02"]), "Nov 30 – Dec 2, 2026");
	assert.equal(rangeTitle(["2026-12-30", "2026-12-31", "2027-01-01"]), "Dec 30 – Jan 1, 2027");
	assert.equal(rangeTitle([]), "");
});

test("the schedule's route: the view (none for the day), the date and the filters off their defaults", () => {
	assert.deepEqual(scheduleParams({ view: "multi", date: "2026-11-30" }), { page: "today", date: "2026-11-30" });
	assert.deepEqual(scheduleParams({ view: "day", date: "2026-12-01", filters: { declined: true, noresp: true, hidden: false } }), { page: "today", view: "day", date: "2026-12-01", declined: "1" });
	const back = scheduleParams({ view: "week", date: "2026-11-30", filters: { declined: false, noresp: false, hidden: true } });
	assert.deepEqual([viewOf(back), back.date, filtersOf(back)], ["week", "2026-11-30", { declined: false, noresp: false, hidden: true }]);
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
