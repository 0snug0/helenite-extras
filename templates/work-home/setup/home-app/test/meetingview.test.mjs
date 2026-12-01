import { test } from "node:test";
import assert from "node:assert/strict";
import { attendeeOf, countItems, parseMeeting, toneOf } from "../src/lib/meetingview.js";

const note = `---
Type: Meeting
---
### Attendees
* sarah@sysdig.com
### Agenda
*
### Zoom AI Companion Notes
<!-- BEGIN ZOOM NOTES -->
#### Action Items
- **Sarah:** follow up
-
- **Lugo:** check [docs](https://x.example/a_b_c)
#### Scope
- about 70 hosts
### Zoom AI Companion Notes
#### Decisions & Commitments
- Quote covers **100 units**
`;

test("a meeting note: sections and sub-sections, repeats merged, empty bullets and comments dropped", () => {
	const s = parseMeeting(note);
	assert.deepEqual(s.map((x) => x.title), ["Attendees", "Zoom AI Companion Notes"], "Agenda is empty");
	const zoom = s[1];
	assert.deepEqual(zoom.subs.map((u) => u.title), ["Action Items", "Scope", "Decisions & Commitments"]);
	assert.equal(countItems(zoom.subs[0].blocks), 2);
	assert.deepEqual(zoom.subs.map((u) => u.tone), ["action", "", "decision"]);
	const link = zoom.subs[0].blocks.flatMap((b) => b.items).flat().find((t) => t.t === "ext");
	assert.equal(link.url, "https://x.example/a_b_c");
});

test("tones and attendees", () => {
	assert.equal(toneOf("Objections & Gaps"), "watch");
	assert.equal(toneOf("Scope and Pricing"), "");
	assert.deepEqual(attendeeOf("sarah.brufke@sysdig.com"), { name: "Sarah Brufke", email: "sarah.brufke@sysdig.com", internal: true });
	assert.equal(attendeeOf("fraser_robertson@bcit.ca").internal, false);
});
