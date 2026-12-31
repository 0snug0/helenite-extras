// The web shim's dialogs (web-shim/modal.js): what an app's `api.ui.modal` shows in a browser, and what it answers.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { modalOf } from "../packages/create-helenite/web-shim/modal.js";

/** A DOM, from the package that has one; null before `pnpm install`. */
function windowOf() {
	try {
		const { Window } = createRequire(new URL("../packages/community-hub/package.json", import.meta.url))("happy-dom");
		return new Window();
	} catch {
		return null;
	}
}
const skip = !windowOf() && "run pnpm install";
const setup = () => {
	const win = windowOf();
	const box = () => win.document.querySelector("dialog");
	const press = (text) => [...box().querySelectorAll("button")].find((b) => b.textContent === text).click();
	return { win, modal: modalOf(win), box, press };
};
const FIELDS = [
	{ id: "title", kind: "text", label: "Title", value: "Dune" },
	{ id: "read", kind: "checkbox", label: "Read", value: true },
	{ id: "status", kind: "select", label: "Status", options: [{ value: "later", label: "To read" }, { value: "now", label: "Reading" }] },
	{ id: "how", kind: "choice", label: "How", options: [{ value: "paper", label: "On paper" }, { value: "ear", label: "By ear" }, { value: "no", label: "Sold out", disabled: true }] },
	{ id: "tags", kind: "multi", label: "Tags", value: ["b"], options: [{ value: "a", label: "A" }, { value: "b", label: "B" }] },
];
const ACTIONS = [{ id: "cancel", label: "Not now" }, { id: "add", label: "Add", primary: true }];

test("every kind of field answers its value", { skip }, async () => {
	const { modal, box, press } = setup();
	const answer = modal({ title: "Add a book", fields: FIELDS, actions: ACTIONS });
	assert.equal(box().querySelector(".modal-title").textContent, "Add a book");
	box().querySelector("input[type=text]").value = "Emma";
	box().querySelector("input[type=checkbox]").click();
	box().querySelector("select").value = "now";
	const [paper, ear, sold, a] = box().querySelectorAll("[role=option]");
	for (const row of [paper, ear, sold, a]) row.click();
	assert.deepEqual([paper, ear, sold].map((r) => r.getAttribute("aria-selected")), ["false", "true", "false"]);
	press("Add");
	assert.deepEqual(await answer, { action: "add", values: { title: "Emma", read: false, status: "now", how: "ear", tags: ["a", "b"] } });
	assert.equal(box(), null);
});

test("Cancel, Escape and the next dialog answer null", { skip }, async () => {
	const { win, modal, box, press } = setup();
	const first = modal({ title: "One", actions: ACTIONS });
	press("Not now");
	assert.deepEqual(await first, { action: null, values: {} });
	const second = modal({ title: "Two" });
	assert.deepEqual([...box().querySelectorAll("button")].map((b) => b.textContent), ["Cancel", "OK"]);
	box().dispatchEvent(new win.Event("cancel", { cancelable: true }));
	assert.equal((await second).action, null);
	const third = modal({ title: "Three" });
	const fourth = modal({ title: "Four" });
	assert.equal((await third).action, null);
	assert.equal(win.document.querySelectorAll("dialog").length, 1);
	press("OK");
	assert.equal((await fourth).action, "ok");
});

test("Enter in a text field presses the main button", { skip }, async () => {
	const { win, modal, box } = setup();
	const answer = modal({ title: "Name", fields: [FIELDS[0]], actions: ACTIONS });
	box().querySelector("input").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", cancelable: true }));
	assert.deepEqual(await answer, { action: "add", values: { title: "Dune" } });
});

test("what an app says is only ever text, and it cannot ask for a secret", { skip }, async () => {
	const { modal, box } = setup();
	const html = "<img src=x onerror=alert(1)>";
	void modal({ title: html, body: [{ text: html }, { code: html }, { list: [html, "two"] }], fields: [{ id: "a", kind: "text", label: html }], actions: [{ id: "ok", label: html, danger: true }] });
	assert.equal(box().querySelector("img"), null);
	assert.deepEqual([...box().querySelectorAll("li")].map((x) => x.textContent), [html, "two"]);
	await assert.rejects(modal({ title: "Key", fields: [{ id: "k", kind: "text", label: "Key", secret: true }] }), { code: "secret-field" });
});
