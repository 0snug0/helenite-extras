// Tooltips: what text an element gives, where the tip is put, and that the delay is half a second.
import assert from "node:assert/strict";
import { test } from "node:test";
import { TIP_DELAY_MS, hideTip, showTipFor, tipOf, tipPosition } from "../src/lib/tooltip.js";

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

test("tipPosition: a tip wider than the view starts 4 px in", () => {
	const view = { width: 300, height: 600 };
	assert.equal(tipPosition({ left: 100, width: 20, top: 100, bottom: 120 }, { width: 400, height: 20 }, view).left, 4);
});

test("tipPosition: a narrow view (320 x 200) keeps the tip inside at every edge", () => {
	const view = { width: 320, height: 200 };
	const tip = { width: 240, height: 40 };
	const inside = ({ left, top }) => {
		assert.ok(left >= 4 && left + tip.width <= view.width - 4, `left ${left}`);
		assert.ok(top >= 4 && top + tip.height <= view.height - 4, `top ${top}`);
	};
	for (const target of [
		{ left: 0, width: 16, top: 50, bottom: 66 }, // left edge
		{ left: 304, width: 16, top: 50, bottom: 66 }, // right edge
		{ left: 150, width: 16, top: 0, bottom: 16 }, // top edge
		{ left: 150, width: 16, top: 184, bottom: 200 }, // bottom edge: goes above
	]) inside(tipPosition(target, tip, view));
	assert.equal(tipPosition({ left: 0, width: 16, top: 50, bottom: 66 }, tip, view).left, 4);
	assert.equal(tipPosition({ left: 304, width: 16, top: 50, bottom: 66 }, tip, view).left, 76);
	assert.equal(tipPosition({ left: 150, width: 16, top: 184, bottom: 200 }, tip, view).top, 138);
});

test("tipPosition: no room above or below keeps the tip inside the view", () => {
	const view = { width: 320, height: 200 };
	// A tall target filling the view: neither below nor above fits, so it sits at the top edge.
	assert.equal(tipPosition({ left: 100, width: 20, top: 10, bottom: 190 }, { width: 60, height: 40 }, view).top, 4);
	// Below does not fit, above is short of room: kept inside rather than past the top.
	assert.equal(tipPosition({ left: 100, width: 20, top: 30, bottom: 170 }, { width: 60, height: 40 }, view).top, 4);
});

test("tipPosition: a tip taller than the view starts 4 px in", () => {
	assert.equal(tipPosition({ left: 100, width: 20, top: 50, bottom: 70 }, { width: 60, height: 300 }, { width: 320, height: 200 }).top, 4);
});

// A minimal document: a body that holds children, and elements that measure 100 x 20.
const fakeDoc = () => {
	const body = { children: [], append(el) { el.isConnected = true; this.children.push(el); } };
	const doc = {
		body,
		defaultView: { innerWidth: 320, innerHeight: 200 },
		createElement: () => {
			const el = { style: {}, attrs: {}, isConnected: false, textContent: "" };
			el.setAttribute = (k, v) => { el.attrs[k] = v; };
			el.getBoundingClientRect = () => ({ width: 100, height: 20 });
			el.remove = () => { el.isConnected = false; body.children = body.children.filter((c) => c !== el); };
			return el;
		},
	};
	return doc;
};

test("showTipFor: one tip per document; a second replaces the first; owners hide only their own", () => {
	const doc = fakeDoc();
	const card = {}, button = {};
	showTipFor(doc, { left: 0, width: 50, top: 10, bottom: 30 }, "Card", card);
	assert.equal(doc.body.children.length, 1);
	assert.equal(doc.body.children[0].style.left, "4px");
	showTipFor(doc, { left: 10, width: 16, top: 10, bottom: 26 }, "Assign this meeting to an account", button);
	assert.equal(doc.body.children.length, 1);
	assert.equal(doc.body.children[0].textContent, "Assign this meeting to an account");
	hideTip(doc, card); // the card no longer owns the tip
	assert.equal(doc.body.children.length, 1);
	hideTip(doc, button);
	assert.equal(doc.body.children.length, 0);
	showTipFor(doc, { left: 10, width: 16, top: 10, bottom: 26 }, "", button); // no text, no tip
	assert.equal(doc.body.children.length, 0);
});
