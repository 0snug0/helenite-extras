import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS } from "../src/lib/settings.js";
import { draftMessage, draftsOf, inboxOf, inboxStatuses } from "../src/lib/lists.js";

const s = { ...DEFAULTS };
const n = (path, fm) => ({ path, basename: path.split("/").pop().replace(/\.md$/, ""), fm });

const emails = [
	n("Inbox/Email/Open/a.md", { Type: "Email", Kind: "compose", Status: "open", "Source-Task": "Send the recap", "Reply-To": ["a@example.com", "b@example.com"], Due: "2026-12-02" }),
	n("Inbox/Email/Open/b.md", { Type: "Email", Kind: "compose", Status: "drafted", Subject: "Pricing", Due: "2026-11-28" }),
	n("Inbox/Email/Open/c.md", { Type: "Email", Kind: "compose", Status: "dismissed" }),
	n("Inbox/Email/Open/d.md", { Type: "Email", Kind: "reply", Status: "open", Subject: "Question", Priority: "low", Received: "2026-11-29T10:00:00" }),
	n("Inbox/Email/Open/e.md", { Type: "Email", Kind: "action", Subject: "Register", Priority: "high", Received: "2026-11-20T10:00:00" }),
	n("Inbox/Email/Closed/f.md", { Type: "Email", Kind: "reply", Status: "done", Subject: "Old" }),
];
const chats = [
	n("Inbox/Slack/Open/x.md", { Type: "Slack", Status: "open", To: "Jordan", "Source-Task": "Tell Jordan" }),
	n("Inbox/Slack/Open/y.md", { Type: "Slack", Status: "sent", To: "Jordan" }),
];

test("drafts: compose emails open or drafted, open chats, soonest due first", () => {
	const rows = draftsOf(emails, chats, s);
	assert.deepEqual(rows.map((r) => [r.kind, r.title, r.due]), [["email", "Pricing", "2026-11-28"], ["email", "Send the recap", "2026-12-02"], ["chat", "Tell Jordan", ""]]);
	assert.equal(rows[1].to, "a@example.com, b@example.com");
	assert.equal(rows[2].to, "Jordan");
});

test("inbox: not compose, by status, high priority first; statuses with counts", () => {
	assert.deepEqual(inboxOf(emails, s).map((r) => r.subject), ["Register", "Question"], "a missing status is open");
	assert.deepEqual(inboxOf(emails, s, "done").map((r) => r.subject), ["Old"]);
	assert.equal(inboxOf(emails, s, "all").length, 3);
	assert.deepEqual(inboxStatuses(emails, s), [{ status: "open", count: 2 }, { status: "done", count: 1 }]);
	assert.deepEqual(inboxStatuses([], s), [{ status: "open", count: 0 }]);
});

test("the message block of a draft", () => {
	assert.equal(draftMessage("x\n<!-- BEGIN SLACK MESSAGE -->\nHi Jordan\n<!-- END SLACK MESSAGE -->\ny"), "Hi Jordan");
	assert.equal(draftMessage("<!-- BEGIN EMAIL REPLY -->Hello<!-- END EMAIL REPLY -->"), "Hello");
	assert.equal(draftMessage("none"), "");
});
