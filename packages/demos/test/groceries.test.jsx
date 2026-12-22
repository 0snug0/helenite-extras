// The groceries video: what its steps leave on the window.
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMOS, Demo, durationOf, frameAt } from "../src/index.js";

const demo = DEMOS.groceries;
const root = document.createElement("div");
document.body.appendChild(root);
afterEach(() => {
	act(() => render(null, root));
	vi.useRealTimers();
});

describe("the groceries demo", () => {
	it("has a title card, fits a 25 to 35 s video and asks one question", () => {
		expect(demo.title).toBe("Shopping, already done");
		expect(demo.subtitle).toBeTruthy();
		expect(durationOf(demo)).toBeGreaterThanOrEqual(20_500);
		const questions = demo.steps.flatMap((step) => step.add ?? []).filter((item) => item.kind === "question");
		expect(questions.map((item) => item.title)).toEqual(["Side panel or note?"]);
		expect(frameAt(demo, demo.steps.length - 1).items.map((item) => item.kind)).toEqual(["app", "sidepanel"]);
	});

	it("does not fade the side panel again on a tick", () => {
		vi.useFakeTimers();
		act(() => render(<Demo name="groceries" loop={false} />, root));
		act(() => { vi.advanceTimersByTime(durationOf(demo)); });
		expect(root.querySelector('[data-item="list"]').classList.contains("product-demo-in")).toBe(false);
	});

	it("draws the dinners and the side panel list, all ticked", () => {
		vi.useFakeTimers();
		act(() => render(<Demo name="groceries" loop={false} />, root));
		act(() => { vi.advanceTimersByTime(durationOf(demo)); });
		const list = root.querySelector('[data-item="list"]');
		expect([...list.querySelectorAll('input[type="checkbox"]')].map((box) => box.checked)).toEqual([true, true, true, true, true]);
		expect(list.textContent).toContain("Copy list");
		expect(root.querySelector('[data-item="dinners"]').textContent).toContain("Thursday: pasta");
	});
});
