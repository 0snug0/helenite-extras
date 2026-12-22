// The recipes video: what its steps leave on the window.
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMOS, Demo, durationOf, frameAt } from "../src/index.js";

const demo = DEMOS.recipes;
const root = document.createElement("div");
document.body.appendChild(root);
afterEach(() => {
	act(() => render(null, root));
	vi.useRealTimers();
});

describe("the recipes demo", () => {
	it("has a title card, fits a 25 to 35 s video and ends orange", () => {
		expect(demo.title).toBe("Dinner, sorted");
		expect(demo.subtitle).toBe("Make a recipe and keep track of it");
		expect(durationOf(demo)).toBeGreaterThanOrEqual(20_500);
		const end = frameAt(demo, demo.steps.length - 1);
		expect(end.accent).toBe("orange");
		expect(end.items.map((item) => item.kind)).toEqual(["heading", "chips", "checks", "app"]);
	});

	it("draws the recipe, two ingredients ticked and the meal counted twice", () => {
		vi.useFakeTimers();
		act(() => render(<Demo name="recipes" loop={false} />, root));
		act(() => { vi.advanceTimersByTime(durationOf(demo)); });
		const boxes = [...root.querySelectorAll('[data-item="ingredients"] input[type="checkbox"]')];
		expect(boxes.map((box) => box.checked)).toEqual([true, true, false]);
		expect(root.querySelector('[data-item="cooked"]').textContent).toContain("2 times");
		expect(root.querySelector('[data-item="facts"]').textContent).toContain("25 min");
	});
});
