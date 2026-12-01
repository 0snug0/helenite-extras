// The meeting note a calendar click makes: where it goes, what it holds, and when it counts as prepped.
import assert from "node:assert/strict";
import { test } from "node:test";
import { isPrepped, meetingNotePath, meetingNoteText, safeName } from "../src/lib/meetingnote.js";

const s = { meetingsFolder: "Meetings/", typeField: "Type", meetingType: "Meeting", eventIdField: "Event-id", titleField: "Alias", meetingDateField: "Date" };
const ev = { id: "abc_20261202T150000Z", title: "Acme: Q4 plan / review?", date: "2026-12-02", attendees: ["me@example.com", "pat@acme.test", "c_123@group.calendar.google.com", "no-at-sign"] };

test("safeName: path and link characters become dashes, one line, never empty", () => {
	assert.equal(safeName("Acme: Q4 plan / review?"), "Acme- Q4 plan - review-");
	assert.equal(safeName("  a\nb  "), "a b");
	assert.equal(safeName("..."), "Unknown");
	assert.equal(safeName("x".repeat(300)).length, 120);
});

test("meetingNotePath: the folder, the year and month, then the date and title", () => {
	assert.equal(meetingNotePath(ev, s), "Meetings/2026/12/20261202-Acme- Q4 plan - review-.md");
});

test("meetingNoteText: the frontmatter Work Bridge matches by, the real attendees only, the empty sections", () => {
	const text = meetingNoteText(ev, s, { account: "Acme" });
	assert.match(text, /^---\nType: Meeting\nEvent-id: "abc_20261202T150000Z"\nAlias: "Acme- Q4 plan - review-"\nSF-Account: "Acme"\nAttendees:\n {2}- me@example.com\n {2}- pat@acme.test\nDate: 2026-12-02\n---\n/);
	assert.ok(!text.includes("calendar.google.com"));
	assert.ok(text.includes("### Agenda") && text.includes("### Follow ups"));
	assert.ok(!meetingNoteText({ ...ev, attendees: [] }, s).includes("SF-Account"));
	assert.match(meetingNoteText({ ...ev, attendees: [] }, s), /Attendees: \[\]/);
});

test("isPrepped: the Prepped field is set", () => {
	assert.equal(isPrepped({ fm: { Prepped: "2026-12-02" } }), true);
	assert.equal(isPrepped({ fm: {} }), false);
	assert.equal(isPrepped(null), false);
});
