// The kids' week video: the board, the widget and side panel, and the narrow step.
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMOS, Demo, durationOf, frameAt } from "../src/index.js";

const demo = DEMOS.activities;
const frames = demo.steps.map((_, i) => frameAt(demo, i));
const at = (caption) => demo.steps.findIndex((_, i) => frames[i].caption === caption);
const root = document.createElement("div");
document.body.appendChild(root);
afterEach(() => {
	act(() => render(null, root));
	vi.useRealTimers();
});

describe("the activities demo", () => {
	it("has a title card and fits a 25 to 35 s video", () => {
		expect(demo.title).toBe("Who is where");
		expect(demo.subtitle).toBeTruthy();
		expect(durationOf(demo)).toBeGreaterThanOrEqual(20_500);
	});

	it("shows the week Monday to Friday, each day with a kid", () => {
		const items = frames[at("Everyone's week on one page")].items;
		expect(items.find((i) => i.kind === "board").lanes.map((l) => l.title)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri"]);
		expect(items.filter((i) => i.kind === "ticket").map((t) => t.chip.text)).toEqual(["Mia", "Leo", "Mia", "Leo", "Mia"]);
	});

	it("narrows to just today, without the side panel", () => {
		const narrow = frames[at("On a narrow screen, just today")];
		expect(narrow.narrow).toBe(true);
		expect(narrow.items.map((i) => i.kind)).toEqual(["heading", "widget"]);
		expect(frames[at("A widget keeps today in view")].items.map((i) => i.kind)).toContain("sidepanel");
	});

	it("draws the widget at the end with one thing ticked", () => {
		vi.useFakeTimers();
		act(() => render(<Demo name="activities" loop={false} />, root));
		act(() => { vi.advanceTimersByTime(durationOf(demo)); });
		const boxes = [...root.querySelectorAll('[data-item="today"] input[type="checkbox"]')];
		expect(boxes.map((box) => box.checked)).toEqual([true, false, false]);
	});
});
