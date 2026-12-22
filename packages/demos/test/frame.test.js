// A demo's data: every demo is well formed and uses only kinds the scene draws, and a frame is the sum of its steps.
import { describe, expect, it } from "vitest";
import { DEMOS, DEMO_NAMES, durationOf, frameAt, typeIn } from "../src/index.js";

const KINDS = ["button", "heading", "text", "checks", "chips", "question", "code", "app", "message", "system", "board", "ticket", "widget", "sidepanel", "site", "browser", "phone"];

describe("the demos", () => {
	it("are the ones the designs name", () => {
		expect(DEMO_NAMES).toEqual(["write", "agent", "queue", "build", "theme", "widget", "plugin", "webapp", "recipes", "activities", "groceries", "mobile"]);
	});

	it.each(DEMO_NAMES)("%s is timed steps of known items", (name) => {
		const demo = DEMOS[name];
		expect(demo.name).toBe(name);
		expect(demo.label).toBeTruthy();
		expect(demo.steps.length).toBeGreaterThan(3);
		for (const step of demo.steps) {
			expect(step.ms).toBeGreaterThan(0);
			for (const item of step.add ?? []) {
				expect(item.id).toBeTruthy();
				expect(KINDS).toContain(item.kind);
			}
		}
		// A loop is long enough to read and short enough to watch.
		expect(durationOf(demo)).toBeGreaterThan(6000);
		// A demo with a title card is a video of its own, 25 to 35 s with its cards.
		expect(durationOf(demo)).toBeLessThanOrEqual(demo.title ? 30500 : 19999);
		// A video's caption is one large line.
		if (demo.title) for (const step of demo.steps) expect((step.caption ?? "").length).toBeLessThanOrEqual(45);
		// Every step says something, and the last frame has something to show.
		for (let i = 0; i < demo.steps.length; i++) expect(frameAt(demo, i).caption).toBeTruthy();
		expect(frameAt(demo, demo.steps.length - 1).items.length).toBeGreaterThan(0);
	});

	it.each(DEMO_NAMES)("%s only changes or removes items it has added", (name) => {
		const known = new Set();
		for (const step of DEMOS[name].steps) {
			for (const id of [...(step.remove ?? []), ...Object.keys(step.set ?? {})]) expect(known.has(id)).toBe(true);
			for (const id of step.remove ?? []) known.delete(id);
			for (const item of step.add ?? []) known.add(item.id);
		}
	});
});

describe("frameAt", () => {
	const demo = {
		head: "A.md",
		rail: { title: "Vault", items: ["A.md"], active: "A.md" },
		steps: [
			{ ms: 1, caption: "One", add: [{ id: "a", kind: "text", text: "a" }] },
			{ ms: 1, add: [{ id: "b", kind: "text", text: "b" }] },
			{ ms: 1, caption: "Three", head: "B.md", rail: { active: null }, set: { a: { text: "A" }, gone: { text: "x" } } },
			{ ms: 1, remove: ["b"] },
		],
	};

	it("adds, changes and removes items in step order", () => {
		expect(frameAt(demo, 0).items).toEqual([{ id: "a", kind: "text", text: "a" }]);
		expect(frameAt(demo, 1).items.map((i) => i.id)).toEqual(["a", "b"]);
		expect(frameAt(demo, 2).items[0]).toEqual({ id: "a", kind: "text", text: "A" });
		expect(frameAt(demo, 3).items.map((i) => i.id)).toEqual(["a"]);
	});

	it("keeps the caption, head and side column until a step changes them", () => {
		expect(frameAt(demo, 1)).toMatchObject({ caption: "One", head: "A.md", rail: { title: "Vault", items: ["A.md"], active: "A.md" } });
		expect(frameAt(demo, 3)).toMatchObject({ caption: "Three", head: "B.md", rail: { title: "Vault", items: ["A.md"], active: null } });
	});

	it("marks what the step itself added or changed", () => {
		expect([...frameAt(demo, 1).fresh]).toEqual(["b"]);
		expect([...frameAt(demo, 2).fresh]).toEqual(["a"]);
		expect([...frameAt(demo, 3).fresh]).toEqual([]);
	});

	it("keeps the accent until a step changes it, and \"none\" takes it away", () => {
		const steps = [{ ms: 1 }, { ms: 1, accent: "violet" }, { ms: 1 }, { ms: 1, accent: "none" }];
		expect(steps.map((_, i) => frameAt({ steps }, i).accent)).toEqual(["", "violet", "violet", ""]);
	});

	it("keeps the window narrow until a step sets false", () => {
		const steps = [{ ms: 1 }, { ms: 1, narrow: true }, { ms: 1 }, { ms: 1, narrow: false }];
		expect(steps.map((_, i) => frameAt({ steps }, i).narrow)).toEqual([false, true, true, false]);
	});

	it("does not change the demo's own data, and stops at the last step", () => {
		const before = JSON.stringify(demo);
		expect(frameAt(demo, 99)).toEqual(frameAt(demo, 3));
		expect(JSON.stringify(demo)).toBe(before);
	});
});

describe("typeIn", () => {
	it("writes the text in pieces, with a caret until it is whole", () => {
		const steps = typeIn({ id: "t", kind: "text", text: "one two three" }, { caption: "Typing", ms: 50, rest: 400 });
		expect(steps[0]).toEqual({ ms: 50, caption: "Typing", add: [{ id: "t", kind: "text", text: "one ", typing: true }] });
		expect(steps[1]).toEqual({ ms: 50, set: { t: { text: "one two " } } });
		expect(steps.at(-1)).toEqual({ ms: 400, set: { t: { text: "one two three", typing: false } } });
		expect(frameAt({ steps }, steps.length - 1).items).toEqual([{ id: "t", kind: "text", text: "one two three", typing: false }]);
	});

	it("adds a single word in one step", () => {
		expect(typeIn({ id: "t", kind: "text", text: "List" }, { caption: "Pick", rest: 300 })).toEqual([{ ms: 300, caption: "Pick", add: [{ id: "t", kind: "text", text: "List", typing: false }] }]);
	});
});
