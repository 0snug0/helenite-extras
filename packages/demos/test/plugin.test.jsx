// The plugin demo: what its steps leave on the window, and the side panel's view.
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMOS, Demo, durationOf, frameAt } from "../src/index.js";

const demo = DEMOS.plugin;
const root = document.createElement("div");
document.body.appendChild(root);
afterEach(() => {
	act(() => render(null, root));
	vi.useRealTimers();
});

describe("the plugin demo", () => {
	it("is about 18 s, keeps the theme's colour and ends on the panel", () => {
		expect(durationOf(demo)).toBeGreaterThan(17_000);
		expect(durationOf(demo)).toBeLessThan(20_000);
		const end = frameAt(demo, demo.steps.length - 1);
		expect(end.accent).toBe("");
		expect(end.caption).toBe("Your workspace, your tools");
		expect(end.items.map((item) => item.id)).toEqual(["ask", "picked", "code", "reloaded", "side"]);
	});

	it("draws the word counts and the button in the side panel", () => {
		vi.useFakeTimers();
		act(() => render(<Demo name="plugin" loop={false} />, root));
		act(() => { vi.advanceTimersByTime(durationOf(demo)); });
		const side = root.querySelector(".product-demo-side");
		for (const text of ["Word count", "Trip", "120", "Recipes", "340", "Garden", "85", "Count again"]) expect(side.textContent).toContain(text);
	});
});
