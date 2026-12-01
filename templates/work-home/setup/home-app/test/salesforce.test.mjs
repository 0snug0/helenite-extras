import { test } from "node:test";
import assert from "node:assert/strict";
import { salesforceBlock } from "../src/lib/salesforce.js";

const body = `### Salesforce Context
<!-- BEGIN SALESFORCE -->
- **Account:** [BCIT](https://sf.example/Account/1/view) · _Prospect_ · Education · owner Sarah Brufke
- **Opportunity:** [BCIT- CNAPP](https://sf.example/Opportunity/2/view) · 2 Discovery (open) · — · close 2027-05-05 · owner Sarah Brufke
- _Matched by customer attendee email. Synced 2026-11-19 11:16._
<!-- END SALESFORCE -->`;

test("the Salesforce block: a label, the linked name and the text after it", () => {
	const rows = salesforceBlock(body);
	assert.deepEqual(rows.map((r) => r.label), ["Account", "Opportunity"], "the sync line has no label");
	assert.equal(rows[0].name, "BCIT");
	assert.equal(rows[0].url, "https://sf.example/Account/1/view");
	assert.equal(rows[0].rest, "Prospect · Education · owner Sarah Brufke");
	assert.equal(rows[1].rest, "2 Discovery (open) · — · close 2027-05-05 · owner Sarah Brufke");
});

test("a note without the block has no rows", () => {
	assert.deepEqual(salesforceBlock("# Notes\n- **Account:** x"), []);
	assert.deepEqual(salesforceBlock(null), []);
});
