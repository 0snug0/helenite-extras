import test from "node:test";
import assert from "node:assert/strict";
import { bullets, paragraphs, person, thread, linkify } from "../src/lib/emailthread.js";

const note = `<!-- BEGIN EMAIL SUMMARY -->
- One
- Two
<!-- END EMAIL SUMMARY -->
<!-- BEGIN EMAIL THREAD -->
> [!quote]- 1. kamensec@debridge.finance · Fri Nov 27, 5:36 PM
> _To: sarah.brufke@sysdig.com · Cc: a@x.io, "Doe, J" <j@x.io>_
>
> Hi Sarah,
>
> Just checking in on how
> you went.
>
> Thanks,
> Dimitri
<!-- END EMAIL THREAD -->`;

test("thread parses sender, recipients and body", () => {
	const [m] = thread(note);
	assert.equal(m.from.name, "Kamensec");
	assert.equal(m.date, "Fri Nov 27, 5:36 PM");
	assert.equal(m.to[0].email, "sarah.brufke@sysdig.com");
	assert.deepEqual(m.cc.map((c) => c.email), ["a@x.io", "j@x.io"]);
	assert.equal(m.paras[1].text, "Just checking in on how you went.");
	assert.equal(m.paras[2].text, "Thanks,\nDimitri");
});

test("bullets, person, linkify, lists", () => {
	assert.deepEqual(bullets(note, "SUMMARY"), ["One", "Two"]);
	assert.deepEqual(person('"Jo Ann" <j@x.io>'), { name: "Jo Ann", email: "j@x.io" });
	assert.equal(linkify("see https://a.io/x. ok")[1].href, "https://a.io/x");
	assert.deepEqual(paragraphs("- a\n- b")[0].list, ["a", "b"]);
});
