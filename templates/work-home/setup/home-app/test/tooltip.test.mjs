// Tooltips: what text an element gives, where the tip is put, and that the delay is half a second.
import assert from "node:assert/strict";
import { test } from "node:test";
import { TIP_DELAY_MS, tipOf, tipPosition } from "../src/lib/tooltip.js";

const fake = (attrs = {}, { tag = "DIV", text = "", data = {} } = {}) => ({
	tagName: tag,
	dataset: data,
	textContent: text,
	getAttribute: (k) => attrs[k] ?? null,
});

test("the delay is half a second", () => assert.equal(TIP_DELAY_MS, 500));

test("tipOf: data-tip, then title, then an icon-only button's aria-label", () => {
	assert.equal(tipOf(fake({ title: "T" }, { data: { tip: "D" } })), "D");
	assert.equal(tipOf(fake({ title: "T" })), "T");
	assert.equal(tipOf(fake({ "aria-label": "Dismiss" }, { tag: "BUTTON" })), "Dismiss");
	assert.equal(tipOf(fake({ "aria-label": "Dismiss" }, { tag: "BUTTON", text: "Open" })), "");
	assert.equal(tipOf(fake({ "aria-label": "x" })), "");
});

test("tipPosition: below and centred, kept inside the view, above when there is no room below", () => {
	const view = { width: 800, height: 600 };
	assert.deepEqual(tipPosition({ left: 100, width: 20, top: 100, bottom: 120 }, { width: 60, height: 20 }, view), { left: 80, top: 126 });
	assert.equal(tipPosition({ left: 0, width: 10, top: 100, bottom: 120 }, { width: 100, height: 20 }, view).left, 4);
	assert.equal(tipPosition({ left: 780, width: 10, top: 100, bottom: 120 }, { width: 100, height: 20 }, view).left, 696);
	assert.equal(tipPosition({ left: 100, width: 20, top: 570, bottom: 590 }, { width: 60, height: 20 }, view).top, 544);
});
