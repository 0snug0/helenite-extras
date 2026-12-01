import { test } from "node:test";
import assert from "node:assert/strict";
import { accountFor, combineSchedule, hide, isHidden, overridesOf, ownerOf, mergeSchedule, parseScheduleJson, parseScheduleNote, parseScheduleWeek, splitRow, to24h, unhide, weekOf } from "../src/lib/schedule.js";
import { DEFAULTS } from "../src/lib/settings.js";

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

const iso = (d, h, m = 0) => new Date(2026, 11, d, h, m).toISOString();
const WEEK = JSON.stringify({ written: "2026-12-30T20:00:00.000Z", from: "2026-12-30", to: "2027-01-01", events: [
	{ id: "dec1", series: "", summary: "Declined review", start: iso(30, 12), end: iso(30, 13), allDay: false, response: "declined", organizer: "riley@example.com", owner: "riley", attendees: ["riley@example.com"], account: "", account_source: "", link: "", htmlLink: "https://calendar.example.com/dec1", location: "" },
	{ id: "s1_20261230", series: "s1", summary: "Team sync", start: iso(30, 13, 30), end: iso(30, 14), allDay: false, response: "needsAction", organizer: "jordan@example.com", owner: "jordan", attendees: [], account: "Acme", account_source: "attendee-domain", link: "https://example.com/j/2", htmlLink: "", location: "Room 1" },
	{ id: "off", summary: "Offsite", start: "2026-12-30", end: "2027-01-01", allDay: true, response: "accepted" },
	{ id: "late", summary: "Late call", start: iso(30, 23), end: iso(31, 1), response: "tentative" },
] });

test("parses the week's JSON: every day of its window, responses, all-day spans, a meeting past midnight", () => {
	const w = parseScheduleWeek(WEEK);
	assert.deepEqual([w.from, w.to], ["2026-12-30", "2027-01-01"]);
	assert.deepEqual(w.days.map((d) => [d.date, d.events.length]), [["2026-12-30", 4], ["2026-12-31", 0], ["2027-01-01", 0]]);
	const [off, dec, sync, late] = w.days[0].events;
	assert.deepEqual([off.title, off.allDay, off.endDate, off.start], ["Offsite", true, "2027-01-01", ""]);
	assert.deepEqual([dec.response, dec.start, dec.end, dec.owner, dec.htmlLink], ["declined", "12:00", "13:00", "riley", "https://calendar.example.com/dec1"]);
	assert.deepEqual([sync.response, sync.series, sync.account, sync.accountSource, sync.link, sync.location], ["needsAction", "s1", "Acme", "attendee-domain", "https://example.com/j/2", "Room 1"]);
	assert.deepEqual([late.response, late.endDate, late.owner], ["tentative", "2026-12-31", ""]);
	assert.equal(parseScheduleWeek("{}"), null);
	assert.equal(parseScheduleWeek("nope"), null);
	assert.equal(parseScheduleWeek(JSON.stringify({ events: [] })), null, "a window is required");
});

test("the week's JSON wins for its days, today's JSON for its day, the note for the rest", () => {
	const today = JSON.stringify({ date: "2026-12-30", events: [{ id: "t1", summary: "From today", start: iso(30, 9), end: iso(30, 10) }] });
	const both = combineSchedule({ week: WEEK, today, note: NOTE });
	assert.equal(both.responses, true);
	assert.deepEqual(both.days.find((d) => d.date === "2026-12-30").events.map((e) => e.id), ["off", "dec1", "s1_20261230", "late"]);
	assert.equal(both.days.find((d) => d.date === "2027-01-01").events.length, 0, "an empty day of the week's JSON replaces the note's");
	const noWeek = combineSchedule({ week: null, today, note: NOTE });
	assert.equal(noWeek.responses, false);
	assert.deepEqual(noWeek.days.find((d) => d.date === "2026-12-30").events.map((e) => e.title), ["From today"]);
	assert.deepEqual(noWeek.days.find((d) => d.date === "2027-01-01").events.map((e) => e.title), ["New year call"]);
	const noteOnly = combineSchedule({ note: NOTE });
	assert.deepEqual([noteOnly.responses, noteOnly.days.length, noteOnly.synced.slice(0, 10)], [false, 3, "2026-12-30"]);
	assert.equal(combineSchedule({ week: "broken", note: NOTE }).responses, false, "a broken week file falls back");
	assert.deepEqual(combineSchedule({}).days, []);
});

test("the account: the user's override, removed, a guess, the schedule's, the meeting note's", () => {
	const s = { ...DEFAULTS };
	const note = { fm: { Account: "From note" } };
	const ev = { id: "e1", account: "Acme", accountSource: "" };
	assert.deepEqual(accountFor(ev, note, {}, s), { account: "Acme", source: "schedule" });
	assert.deepEqual(accountFor({ ...ev, accountSource: "attendee-domain" }, note, {}, s), { account: "Acme", source: "guess" });
	assert.deepEqual(accountFor(ev, note, { e1: "Globex" }, s), { account: "Globex", source: "override" });
	assert.deepEqual(accountFor(ev, note, { e1: "" }, s), { account: "", source: "removed" });
	assert.deepEqual(accountFor({ id: "e2", account: "" }, note, { e1: "x" }, s), { account: "From note", source: "note" });
	assert.deepEqual(accountFor({ id: "e2", account: "" }, null, {}, s), { account: "", source: "" });
	assert.deepEqual(overridesOf({ "account-override:e1": "Globex", "account-override:e2": "", hidden: { events: [] }, "account-override:e3": 5 }), { e1: "Globex", e2: "" });
	assert.deepEqual(overridesOf(undefined), {});
});
