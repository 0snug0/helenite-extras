import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS } from "../src/lib/settings.js";
import { accountNames, accountNote, accountStatus, accountsMet, nextMeetings, prepNoteFor, linkTarget, matchMeeting, meetingsBetween, normalizeTitle, parseColumns, similarity, splitParts } from "../src/lib/meetings.js";

const s = { ...DEFAULTS };
const note = (path, fm) => ({ path, basename: path.split("/").pop().replace(/\.md$/, ""), mtime: 0, fm: { Type: "Meeting", ...fm } });

const notes = [
	note("Meetings/2026/11/20261130-Acme _ Demo.md", { Date: "2026-11-30", Alias: "Acme <> Demo", Account: "Acme" }),
	note("Meetings/2026/11/20261130-Weekly sync.md", { Date: "2026-11-30", "Event-id": "series1" }),
	note("Meetings/2026/11/20261124-Globex kickoff.md", { Date: "2026-11-24", Account: "Globex", Owner: "Riley" }),
	note("Meetings/2026/11/20261120-Acme pricing.md", { Date: "2026-11-20", Account: "Acme", Owner: "Sam" }),
	note("Meetings/2026/11/20261103-Initech intro.md", { Date: "2026-11-03", Account: ["Initech"] }),
	note("Meetings/2026/11/20261125-Globex demo 2.md", { Date: "2026-11-25", "Part-Of": "[[20261124-Globex kickoff]]" }),
	note("Meetings/2026/11/20261125-Globex demo 3.md", { Date: "2026-11-25", "Part-Of": "[[20261124-Globex kickoff]]", "Part-Kept": true }),
	note("Meetings/2026/10/20261001-Old part 2.md", { Date: "2026-10-01", "Part-Of": "[[20261001-Old part]]" }),
	{ path: "Meetings/x.md", basename: "x", fm: { Type: "Email", Date: "2026-11-30", Account: "Nope" } },
];

test("the next meeting of each account, and an account note's status", () => {
	const next = nextMeetings(notes, s, "2026-11-21", "2026-12-31");
	assert.equal(next.get("Acme")?.date, "2026-11-30", "the earliest on or after the start");
	assert.equal(next.get("Globex")?.date, "2026-11-24");
	assert.equal(next.has("Initech"), false, "before the start");
	assert.equal(nextMeetings(notes, s, "2027-01-01", "2027-02-01").size, 0);
	assert.equal(accountStatus({ fm: { "Account-Status": ["active"] } }, s), "active");
	assert.equal(accountStatus(null, s), "");
});

test("titles normalise the separators sync tools disagree on", () => {
	assert.equal(normalizeTitle("20261130-Acme _ Demo"), "acme demo");
	assert.equal(normalizeTitle("Acme <> Demo"), "acme demo");
	assert.equal(similarity("Acme __ Bastion", "Acme <> Bastion"), 1);
	assert.ok(similarity("Acme demo", "Globex kickoff") < 0.5);
	assert.equal(similarity("", "x"), 0);
});

test("an event finds its note by event id, by its series id, then by day and title", () => {
	assert.equal(matchMeeting({ id: "series1", date: "2026-12-07", title: "Other" }, notes, s)?.basename, "20261130-Weekly sync");
	assert.equal(matchMeeting({ id: "series1_20261130T193000Z", date: "2026-11-30", title: "x" }, notes, s)?.basename, "20261130-Weekly sync");
	assert.equal(matchMeeting({ id: "zzz", date: "2026-11-30", title: "Acme | Demo" }, notes, s)?.basename, "20261130-Acme _ Demo");
	assert.equal(matchMeeting({ id: "zzz", date: "2026-11-29", title: "Acme | Demo" }, notes, s), null, "another day");
	assert.equal(matchMeeting({ id: "zzz", date: "2026-11-30", title: "Lunch" }, notes, s), null);
});

test("accounts met in a window: one row per account, newest first, with extra columns", () => {
	const rows = accountsMet(notes, s, { start: "2026-11-16", end: "2026-11-30", columns: parseColumns("Owner:AE") });
	assert.deepEqual(rows.map((r) => r.account), ["Acme", "Globex"]);
	assert.deepEqual(rows[0].meetings.map((m) => m.date), ["2026-11-30", "2026-11-20"]);
	assert.equal(rows[0].extra.AE, "Sam", "the newest meeting that has the field");
	assert.equal(rows[1].meetings[0].title, "Globex kickoff");
	assert.deepEqual(accountsMet(notes, s, { start: "2026-11-01", end: "2026-11-05" }).map((r) => r.account), ["Initech"]);
	assert.deepEqual(accountsMet(notes, { ...s, accountField: "Nope" }, { start: "2026-01-01", end: "2026-12-31" }), []);
});

test("columns, link targets and account notes", () => {
	assert.deepEqual(parseColumns(" A:Owner , B ,"), [{ field: "A", label: "Owner" }, { field: "B", label: "B" }]);
	assert.deepEqual(parseColumns(""), []);
	assert.equal(linkTarget("[[Folder/Note.md|label]]"), "Note");
	assert.equal(linkTarget(["[[Note#Heading]]"]), "Note");
	assert.equal(linkTarget("Plain"), "Plain");
	const accounts = [{ path: "Accounts/Active/Acme/Acme.md", basename: "Acme" }];
	assert.equal(accountNote(accounts, "acme ")?.path, "Accounts/Active/Acme/Acme.md");
	assert.equal(accountNote(accounts, ""), null);
});

test("split parts: part-of set, part-kept not, within the window", () => {
	const parts = splitParts(notes, s, "2026-11-09");
	assert.equal(parts.length, 1);
	assert.equal(parts[0].title, "Globex demo 2");
	assert.equal(parts[0].firstPath, "Meetings/2026/11/20261124-Globex kickoff.md");
	assert.equal(parts[0].firstTitle, "Globex kickoff");
	assert.equal(meetingsBetween(notes, s, "2026-11-30", "2026-11-30").length, 2, "an email note is not a meeting");
});

test("the prep note of a meeting: by event id (or its series), else the same day and a like title", () => {
	const prep = (path, fm) => ({ path, basename: path.split("/").pop().replace(/\.md$/, ""), fm: { Type: "Prep", ...fm } });
	const notes = [
		{ path: "Accounts/Active/Acme/Acme.md", basename: "Acme", fm: { Type: "Account" } },
		prep("Accounts/Active/Acme/Prep/2026-11-30 - Demo.md", { "Event-id": "abc", Date: "2026-11-30", Meeting: "Demo" }),
		prep("Accounts/Active/Acme/Prep/2026-11-30 - Pricing.md", { Date: "2026-11-30", Meeting: "Acme | Pricing review" }),
	];
	assert.equal(prepNoteFor({ id: "abc_20261130T170000Z", title: "Other", date: "2026-11-30" }, notes, s)?.basename, "2026-11-30 - Demo");
	assert.equal(prepNoteFor({ id: "zzz", title: "Acme <> Pricing review", date: "2026-11-30" }, notes, s)?.basename, "2026-11-30 - Pricing");
	assert.equal(prepNoteFor({ id: "zzz", title: "Acme <> Pricing review", date: "2026-12-01" }, notes, s), null);
	assert.equal(prepNoteFor({ id: "zzz", title: "Demo", date: "2026-11-30" }, notes, s), null, "a note with another event id is another meeting");
	assert.deepEqual(accountNames([...notes, { path: "Accounts/Active/Globex/Globex.md", basename: "Globex" }]), ["Acme", "Globex"]);
});
