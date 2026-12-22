// The chores and bills video: a chore ticked, the water bill from Late to Paid, then the same two cards on the web.
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMOS, Demo, durationOf, frameAt } from "../src/index.js";

const demo = DEMOS.chores;
const root = document.createElement("div");
document.body.appendChild(root);
afterEach(() => {
	act(() => render(null, root));
	vi.useRealTimers();
});

const until = (caption) => demo.steps.slice(0, demo.steps.findIndex((step) => step.caption === caption)).reduce((sum, step) => sum + step.ms, 0);
const play = (ms) => {
	vi.useFakeTimers();
	act(() => render(<Demo name="chores" loop={false} />, root));
	act(() => { vi.advanceTimersByTime(ms); });
};
const statuses = (id) => [...root.querySelectorAll(`[data-item="${id}"] .hel-list-row-status`)].map((chip) => chip.textContent);
const ticked = (id) => [...root.querySelectorAll(`[data-item="${id}"] input[type="checkbox"]`)].map((box) => box.checked);

describe("the chores demo", () => {
	it("has a title card and runs as long as a video", () => {
		expect(demo.title).toBe("The house, on one page");
		expect(demo.subtitle).toBeTruthy();
		expect(durationOf(demo)).toBeGreaterThanOrEqual(20_500);
	});

	it("starts with a chore open and the water bill late", () => {
		play(until("Chores and bills, side by side"));
		expect(ticked("chores")).toEqual([true, true, false]);
		expect(statuses("bills")).toEqual(["Due Fri", "Paid", "Late"]);
	});

	it("ticks the chore and pays the water bill", () => {
		play(until("Ask for a web page"));
		expect(ticked("chores")).toEqual([true, true, true]);
		expect(statuses("bills")).toEqual(["Due Fri", "Paid", "Paid"]);
	});

	it("ends as a web page with both cards", () => {
		const end = frameAt(demo, demo.steps.length - 1);
		expect(end.items.map((item) => item.kind)).toEqual(["browser"]);
		play(durationOf(demo));
		expect(root.querySelector(".product-demo-url").textContent).toBe("ourhome.example");
		expect(ticked("web")).toEqual([true, true, true]);
		expect(statuses("web")).toEqual(["Due Fri", "Paid", "Paid"]);
	});
});
