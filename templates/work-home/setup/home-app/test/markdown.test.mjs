import { test } from "node:test";
import assert from "node:assert/strict";
import { blocks, inline, section, stripFrontmatter } from "../src/lib/markdown.js";

const REVIEW = `---
Type: WeeklyReview
---
# Weekly Review · 2026-W48

## Summary
Your busiest thread was **[[Acme|Acme Corp]]**. It went well.

- one *point*
- two with \`code\`

## Accounts
- Acme
`;

test("a section's body, to the next heading of its level", () => {
	assert.equal(section(REVIEW, "summary"), "Your busiest thread was **[[Acme|Acme Corp]]**. It went well.\n\n- one *point*\n- two with `code`");
	assert.equal(section(REVIEW, "Missing"), "");
	assert.ok(!stripFrontmatter(REVIEW).includes("WeeklyReview"));
});

test("inline tokens: bold holding a link, italics, code; snake_case stays text", () => {
	assert.deepEqual(inline("a **[[Acme|Acme Corp]]** b"), [
		{ t: "text", text: "a " }, { t: "bold", children: [{ t: "link", target: "Acme", text: "Acme Corp" }] }, { t: "text", text: " b" },
	]);
	assert.deepEqual(inline("[[Folder/Note#Part]]"), [{ t: "link", target: "Folder/Note", text: "Note" }]);
	assert.deepEqual(inline("file_name_here"), [{ t: "text", text: "file_name_here" }]);
	assert.deepEqual(inline("*x* `y`"), [{ t: "italic", children: [{ t: "text", text: "x" }] }, { t: "text", text: " " }, { t: "code", text: "y" }]);
});

test("blocks: paragraphs, lists and headings", () => {
	const b = blocks(section(REVIEW, "Summary"));
	assert.deepEqual(b.map((x) => x.type), ["p", "list"]);
	assert.equal(b[1].items.length, 2);
	assert.deepEqual(blocks("### Head\nline one\nline two\n- item").map((x) => x.type), ["h", "p", "list"]);
	assert.equal(blocks("line one\nline two")[0].inline[0].text, "line one line two");
});
