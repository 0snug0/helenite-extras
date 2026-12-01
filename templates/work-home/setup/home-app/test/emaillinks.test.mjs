import test from "node:test";
import assert from "node:assert/strict";
import { archiveAt, archiveDue, hostLabel, lateNotice, linksOf } from "../src/lib/emaillinks.js";

const HOUR = 3600_000;

test("lateNotice: marked or worded", () => {
	assert.equal(lateNotice({ "Late-Notice": true }), true);
	assert.equal(lateNotice({}, "Re: Sync", "Sam says they are running a few minutes late to the call"), true);
	assert.equal(lateNotice({}, "Running 5 minutes late"), true);
	assert.equal(lateNotice({}, "Joining late", ""), true);
	assert.equal(lateNotice({}, "NDA questions", "Sarah asks whether Eric has sent the POC setup information"), false);
	assert.equal(lateNotice({}, "Contract is late", "The invoice is late and the customer asks for a quote"), false);
});

test("archiveAt and archiveDue: an hour after it arrived, or Auto-Archive-At", () => {
	const received = Date.parse("2026-12-01T09:00:00");
	assert.equal(archiveAt({}, received, "Running late", ""), received + HOUR);
	assert.equal(archiveAt({ "Late-Notice": true, "Auto-Archive-At": "2026-12-01T10:30:00" }, received, "x", ""), Date.parse("2026-12-01T10:30:00"));
	assert.equal(archiveAt({}, received, "NDA questions", ""), 0);
	const row = { status: "open", received, subject: "Running late", reason: "" };
	assert.equal(archiveDue(row, {}, received + HOUR - 1), false);
	assert.equal(archiveDue(row, {}, received + HOUR), true);
	assert.equal(archiveDue({ ...row, status: "archived" }, {}, received + 2 * HOUR), false);
});

test("hostLabel names common hosts", () => {
	assert.equal(hostLabel("https://hire.lever.co/x"), "Lever");
	assert.equal(hostLabel("https://www.example.org/a"), "example.org");
});

const note = `<!-- BEGIN EMAIL LINKS -->
- [Scorecard](https://docs.google.com/document/d/1)
- [Bad](javascript:alert(1))
<!-- END EMAIL LINKS -->
<!-- BEGIN EMAIL THREAD -->
> [!quote]- 1. a@b.c · Thu Oct 15, 9:33 AM
> 📎 Role Scorecard.pdf
>
> Feedback goes in https://hire.lever.co/interviews/9.
<!-- END EMAIL THREAD -->`;

test("linksOf: block links, thread links, attachments, calendar and Gmail", () => {
	const fm = { Subject: "Preparation for Panel Interview", Due: "2026-10-23", "Gmail-Url": "https://mail.google.com/mail/u/0/#all/abc" };
	const out = linksOf(fm, note);
	assert.deepEqual(out.map((l) => l.label), ["Scorecard", "Lever", "Attachment: Role Scorecard.pdf", "Interview day on your calendar", "Open thread in Gmail"]);
	assert.equal(out.find((l) => l.kind === "calendar").href, "https://calendar.google.com/calendar/u/0/r/day/2026/10/23");
	assert.equal(out.some((l) => l.href.startsWith("javascript")), false);
});
