import { test } from "node:test";
import assert from "node:assert/strict";
import { hide, isHidden, ownerOf, mergeSchedule, parseScheduleJson, parseScheduleNote, splitRow, to24h, unhide, weekOf } from "../src/lib/schedule.js";

const NOTE = `---
Type: Schedule
Synced: 2026-12-30T11:43:08-08:00
---
# Schedule

## Wednesday, Dec 30 — today

| Time | Meeting | Owner | Link |
|---|---|---|---|
| 1:30 PM – 2:00 PM | Team sync | jordan |  |
| 8:00 AM – 9:00 AM | Acme \\| Demo | sam | [join](https://example.com/j/1) |
| All day | Offsite | sam |  |

## Thursday, Dec 31

_Nothing scheduled._

## Friday, Jan 1

| Time | Meeting | Owner | Link |
|---|---|---|---|
| 12:00 PM – 12:30 PM | New year call | sam |  |
`;

test("to24h and splitRow", () => {
	assert.equal(to24h("1:30 PM"), "13:30");
	assert.equal(to24h("12:00 AM"), "00:00");
	assert.equal(to24h("12:15 pm"), "12:15");
	assert.equal(to24h("9 AM"), "09:00");
	assert.equal(to24h("All day"), "");
	assert.deepEqual(splitRow("| a | b \\| c | d |"), ["a", "b | c", "d"]);
});

test("parses the schedule note: days, sorted events, escaped pipes, links, all-day, year roll-over", () => {
	const { days, synced } = parseScheduleNote(NOTE);
	assert.ok(synced.startsWith("2026-12-30"));
	assert.deepEqual(days.map((d) => d.date), ["2026-12-30", "2026-12-31", "2027-01-01"]);
	const [first] = days;
	assert.deepEqual(first.events.map((e) => [e.start, e.end, e.title]), [["", "", "Offsite"], ["08:00", "09:00", "Acme | Demo"], ["13:30", "14:00", "Team sync"]]);
	assert.equal(first.events[1].link, "https://example.com/j/1");
	assert.equal(first.events[0].allDay, true);
	assert.equal(days[1].events.length, 0);
	assert.match(first.events[2].id, /^2026-12-30-13:30-team-sync$/);
});

test("a note without Synced takes the year from now", () => {
	const { days } = parseScheduleNote("## Monday, Mar 2\n\n| Time | Meeting |\n|---|---|\n| 9:00 AM – 9:30 AM | Standup |\n", new Date(2026, 2, 1));
	assert.equal(days[0].date, "2026-03-02");
	assert.equal(days[0].events[0].title, "Standup");
});

test("parses today's JSON into local days and times, with ids and series", () => {
	const start = new Date(2026, 10, 30, 13, 30);
	const end = new Date(2026, 10, 30, 14, 0);
	const json = JSON.stringify({ date: "2026-11-30", events: [
		{ id: "abc_20261130T213000Z", series: "abc", summary: "Team sync", start: start.toISOString(), end: end.toISOString(), organizer: "jordan@example.com", account: "Acme" },
		{ id: "allday", summary: "Holiday", start: "2026-11-30", end: "2026-12-01" },
	] });
	const today = parseScheduleJson(json);
	assert.equal(today.date, "2026-11-30");
	assert.deepEqual(today.events.map((e) => [e.title, e.start, e.allDay]), [["Holiday", "", true], ["Team sync", "13:30", false]]);
	assert.equal(today.events[1].owner, "jordan");
	assert.equal(today.events[1].series, "abc");
	assert.equal(parseScheduleJson("not json"), null);
	assert.equal(parseScheduleJson("{}"), null);
});

test("the JSON's day replaces the note's; weekOf fills a Monday-to-Sunday week", () => {
	const note = parseScheduleNote(NOTE);
	const merged = mergeSchedule(note.days, { date: "2026-12-30", events: [{ id: "x", title: "From JSON" }] });
	assert.deepEqual(merged.find((d) => d.date === "2026-12-30").events.map((e) => e.title), ["From JSON"]);
	assert.equal(merged.length, 3);
	const week = weekOf(merged, new Date(2026, 11, 28));
	assert.deepEqual(week.map((d) => d.date), ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
	assert.equal(week[2].events[0].title, "From JSON");
	assert.equal(week[0].events.length, 0);
});

test("hide one event or its series, and unhide both", () => {
	const ev = { id: "e1", series: "s1" };
	const other = { id: "e2", series: "s1" };
	let h = hide(undefined, ev);
	assert.ok(isHidden(ev, h) && !isHidden(other, h));
	h = hide(h, ev, { series: true });
	assert.ok(isHidden(other, h));
	assert.deepEqual(hide(h, ev), h, "hiding twice adds nothing");
	h = unhide(h, other);
	assert.ok(!isHidden(other, h));
	assert.ok(isHidden(ev, h), "its own id is still hidden");
	assert.deepEqual(unhide(h, ev), { events: [], series: [] });
});

test("a shared calendar's generated id is not shown as the owner", () => {
	assert.equal(ownerOf("jordan.lee@example.com"), "jordan.lee");
	assert.equal(ownerOf("c_0d621b572ce5b2edfaecd10403c7930576a2a15ada0972074aab9edaf2e5bbd3@group.calendar.google.com"), "");
	assert.equal(ownerOf("example.com_5r76phtk30lib34i4b4fjntii0"), "");
	assert.equal(ownerOf(""), "");
});
