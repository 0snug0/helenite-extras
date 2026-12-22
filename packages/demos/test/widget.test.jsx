// The widget demo: what its steps leave on the window, and that the side panel outlives a narrow one.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMOS, Demo, durationOf, frameAt } from "../src/index.js";

const demo = DEMOS.widget;
const root = document.createElement("div");
document.body.appendChild(root);
afterEach(() => {
	act(() => render(null, root));
	vi.useRealTimers();
});

describe("the widget demo", () => {
	it("is about 18 s and ends orange on the daily note, with both widgets", () => {
		expect(durationOf(demo)).toBeGreaterThan(17_000);
		expect(durationOf(demo)).toBeLessThan(20_000);
		const end = frameAt(demo, demo.steps.length - 1);
		expect(end.accent).toBe("orange");
		expect(end.caption).toBe("A widget, made by asking");
		expect(end.rail.active).toBe("Daily note");
		expect(end.items.map((item) => item.kind).sort()).toEqual(["heading", "sidepanel", "system", "widget"]);
	});

	it("draws the side panel and the note's widget", () => {
		vi.useFakeTimers();
		act(() => render(<Demo name="widget" loop={false} />, root));
		act(() => { vi.advanceTimersByTime(durationOf(demo)); });
		const side = root.querySelector(".product-demo-side");
		expect(side.textContent).toContain("2 of 3 done");
		const boxes = [...root.querySelectorAll('[data-item="today"] input[type="checkbox"]')];
		expect(boxes.map((box) => box.checked)).toEqual([true, true, false]);
	});

	it("keeps the side panel below 480px, where the rail goes", () => {
		const css = readFileSync(join(import.meta.dirname, "../src/demos-panels.css"), "utf8");
		const narrow = css.slice(css.indexOf("@container"));
		expect(narrow).not.toMatch(/\.product-demo-side\s*\{[^}]*display:\s*none/);
	});
});
